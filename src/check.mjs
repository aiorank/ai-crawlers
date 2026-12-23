// Checks one site the way AI crawlers see it: robots.txt rules for every AI
// crawler, llms.txt, and the page's own noindex signals. Read-only: two or
// three GET requests, no API key.
import { CRAWLERS, ROBOTS_ONLY_TOKENS } from "./crawlers.mjs";
import { parseRobots, canFetch, contentSignals } from "./robots.mjs";

// Google plans to read a shared AI-training preference from a robots.txt
// group named "__usage_ai-training" (early 2027, per its crawler docs).
export const TRAINING_PREFERENCE_TOKEN = "__usage_ai-training";

export const USER_AGENT = "ai-crawlers-check/1.0 (+https://github.com/aiorank/ai-crawlers)";

async function get(url, { fetchImpl = fetch, timeoutMs = 15000 } = {}) {
  try {
    const res = await fetchImpl(url, { redirect: "follow", signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": USER_AGENT } });
    const text = (await res.text()).slice(0, 500_000);
    return { status: res.status, ok: res.ok, text, headers: res.headers };
  } catch (e) {
    return { status: 0, ok: false, text: "", error: e.name === "TimeoutError" ? "timed out" : e.message };
  }
}

/** "example.com" / "https://example.com/blog/x" → { origin, path } */
export function targetOf(input) {
  const s = String(input || "").trim();
  const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  return { origin: u.origin, path: `${u.pathname}${u.search}` || "/" };
}

// llms.txt (llmstxt.org): Markdown with an H1 and links to key pages.
export function llmsTxtFormat(text) {
  const t = String(text || "");
  const looksHtml = /^\s*<(!doctype|html)/i.test(t);
  const h1 = !looksHtml && /^#[ \t]+\S/m.test(t);
  const links = looksHtml ? 0 : (t.match(/\[[^\]\n]+\]\(\s*(?:https?:\/\/|\/)[^)\s]+[^)]*\)/g) || []).length;
  const issues = [];
  if (looksHtml) issues.push("The address returns an HTML page, not a Markdown file.");
  else {
    if (!h1) issues.push("No H1 heading: start the file with \"# Your site name\".");
    if (!links) issues.push("No Markdown links: list key pages as \"- [Page name](https://...): one line\".");
  }
  return { h1, links, issues };
}

// Page-level opt-outs that apply on top of robots.txt.
export function pageSignals(html, headers) {
  const metas = [...String(html || "").matchAll(/<meta\s[^>]*>/gi)].map(m => m[0]);
  const robotsMeta = metas
    .filter(m => /name=["']?(robots|googlebot)["']?/i.test(m))
    .map(m => (/content=["']([^"']*)["']/i.exec(m)?.[1] || "").toLowerCase());
  const header = String(headers?.get?.("x-robots-tag") || "").toLowerCase();
  const all = [...robotsMeta, header].join(",");
  return {
    noindex: /\bnoindex\b|\bnone\b/.test(all),
    nosnippet: /\bnosnippet\b/.test(all),
    noai: /\bnoai\b|\bnoimageai\b/.test(all),
    sources: { meta: robotsMeta, header: header || null },
  };
}

/**
 * Full check. → {
 *   target, robots: { status, found, error?, sitemaps },
 *   crawlers: [{ id, token, vendor, category, allowed, matchedRule, group }],
 *   robotsOnly: [{ id, token, allowed, matchedRule }],
 *   signals: { "*": { search, "ai-input", "ai-train", use }, <token>: {...} },
 *   trainingPreference: { allowed } | null   (a "__usage_ai-training" group),
 *   llmsTxt: { status, found, h1, links, issues },
 *   page: { status, noindex, nosnippet, noai } | null
 * }
 */
export async function checkSite(input, { path, fetchImpl = fetch, skipPage = false } = {}) {
  const target = targetOf(input);
  if (path) target.path = path.startsWith("/") ? path : `/${path}`;
  const [robotsRes, llmsRes, pageRes] = await Promise.all([
    get(`${target.origin}/robots.txt`, { fetchImpl }),
    get(`${target.origin}/llms.txt`, { fetchImpl }),
    skipPage ? null : get(`${target.origin}${target.path}`, { fetchImpl }),
  ]);

  // RFC 9309 §2.3.1: a 4xx robots.txt means no rules (everything allowed);
  // 5xx or no answer means crawlers should assume everything is disallowed.
  const unreachable = robotsRes.status === 0 || robotsRes.status >= 500;
  const robotsText = robotsRes.ok ? robotsRes.text : "";
  const parsed = parseRobots(robotsText);
  const verdict = token => unreachable
    ? { allowed: false, matchedRule: null, group: "unreachable" }
    : canFetch(parsed, token, target.path);

  const llms = llmsRes.ok ? llmsTxtFormat(llmsRes.text) : null;
  return {
    target,
    robots: { status: robotsRes.status, found: robotsRes.ok, unreachable, error: robotsRes.error || null, sitemaps: parsed.sitemaps },
    crawlers: CRAWLERS.map(c => ({ id: c.id, token: c.token, vendor: c.vendor, category: c.category, ...verdict(c.token) })),
    robotsOnly: ROBOTS_ONLY_TOKENS.map(c => ({ id: c.id, token: c.token, vendor: c.vendor, ...verdict(c.token) })),
    signals: contentSignals(parsed),
    trainingPreference: parsed.groups.some(g => g.agents.includes(TRAINING_PREFERENCE_TOKEN))
      ? { allowed: canFetch(parsed, TRAINING_PREFERENCE_TOKEN, "/").allowed } : null,
    llmsTxt: { status: llmsRes.status, found: !!llms, ...(llms || { h1: false, links: 0, issues: [] }) },
    page: pageRes ? { status: pageRes.status, ...(pageRes.ok ? pageSignals(pageRes.text, pageRes.headers) : {}) } : null,
  };
}

/**
 * Which crawlers make a check fail. failOn:
 *   "search" (default) — any AI search or user-triggered crawler is blocked
 *   "any"              — any AI crawler at all is blocked
 *   "none"             — never fail
 *   "gptbot,perplexitybot" — any of these crawler ids (or tokens) is blocked
 * A robots.txt that can't be read fails "search" and "any" too.
 * → [{ id, token, category }] (empty = pass)
 */
export function failures(result, failOn = "search") {
  const mode = String(failOn || "search").trim().toLowerCase();
  if (mode === "none") return [];
  const blocked = result.crawlers.filter(c => !c.allowed);
  if (mode === "search") return blocked.filter(c => c.category !== "training");
  if (mode === "any") return blocked;
  const want = new Set(mode.split(",").map(x => x.trim()).filter(Boolean));
  return blocked.filter(c => want.has(c.id) || want.has(c.token.toLowerCase()));
}
