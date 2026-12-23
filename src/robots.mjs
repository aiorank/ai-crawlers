// robots.txt rules as RFC 9309 (the Robots Exclusion Protocol) defines them:
//  - a crawler obeys the group(s) naming its product token; only when none
//    does, the "*" group(s); several groups for the same token are combined;
//  - inside the group the longest matching path wins; on a tie, Allow wins;
//  - "*" matches any characters and "$" anchors the end of the path;
//  - an empty Disallow means nothing is disallowed.

/**
 * robots.txt text → { groups: [{ agents, rules: [{ allow, path }], signals }], sitemaps }
 * signals: the group's Content-Signal line(s) (contentsignals.org, written by
 * Cloudflare's managed robots.txt), e.g. { search: "yes", "ai-train": "no" }.
 */
export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  let current = null;
  let lastWasAgent = false;
  for (const raw of String(text || "").split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) { current = { agents: [], rules: [], signals: {} }; groups.push(current); }
      current.agents.push(value.split(/[\s/]/)[0].toLowerCase());
      lastWasAgent = true;
    } else if (key === "allow" || key === "disallow") {
      lastWasAgent = false;
      if (!current) continue; // rules before any user-agent line belong to no group
      if (key === "disallow" && value === "") continue;
      current.rules.push({ allow: key === "allow", path: value });
    } else if (key === "content-signal") {
      lastWasAgent = false;
      if (!current) continue;
      for (const pair of value.split(",")) {
        const [k, v] = pair.split("=").map(x => x.trim().toLowerCase());
        if (k && v) current.signals[k] = v;
      }
    } else if (key === "sitemap") {
      sitemaps.push(value); // not part of any group
    } else {
      lastWasAgent = false;
    }
  }
  return { groups, sitemaps };
}

function patternToRegex(pattern) {
  let p = pattern;
  const anchored = p.endsWith("$");
  if (anchored) p = p.slice(0, -1);
  const body = p.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

// Percent-encode what a URL path may carry unencoded, so "/café" and
// "/caf%C3%A9" compare equal (RFC 9309 §2.2.2).
const normalizePath = p => {
  try { return encodeURI(decodeURI(p)); } catch { return p; }
};

/**
 * Can `token` (a crawler's product token) fetch `path` under these rules?
 * → { allowed, matchedRule: { allow, path } | null, group: "specific" | "*" | "none" }
 */
export function canFetch(robots, token, path = "/") {
  const parsed = typeof robots === "string" ? parseRobots(robots) : robots;
  const t = String(token || "").toLowerCase();
  let groups = parsed.groups.filter(g => g.agents.includes(t));
  let group = "specific";
  if (!groups.length) { groups = parsed.groups.filter(g => g.agents.includes("*")); group = "*"; }
  if (!groups.length) return { allowed: true, matchedRule: null, group: "none" };
  const target = normalizePath(path.startsWith("/") ? path : `/${path}`);
  let best = null;
  for (const rule of groups.flatMap(g => g.rules)) {
    const rulePath = normalizePath(rule.path);
    if (!patternToRegex(rulePath).test(target)) continue;
    const len = rulePath.length;
    if (!best || len > best.len || (len === best.len && rule.allow && !best.rule.allow)) best = { rule, len };
  }
  return { allowed: best ? best.rule.allow : true, matchedRule: best ? best.rule : null, group };
}

// Content Signals (contentsignals.org): what the site lets collected content
// be used for, on top of the crawl rules. An absent signal neither grants nor
// restricts anything. Only the "*" group's signals are site-wide here; a
// group for one crawler can carry its own.
export const SIGNAL_LABELS = {
  search: "Search results (not AI summaries)",
  "ai-input": "AI answers: grounding, RAG, real-time use",
  "ai-train": "Training or fine-tuning AI models",
  use: "How much may be reused (immediate, reference or full)",
};

/** → { "*": { search: "yes", ... }, gptbot: {...} } — only groups that carry signals. */
export function contentSignals(robots) {
  const parsed = typeof robots === "string" ? parseRobots(robots) : robots;
  const out = {};
  for (const g of parsed.groups) {
    if (!Object.keys(g.signals || {}).length) continue;
    for (const a of g.agents) out[a] = { ...(out[a] || {}), ...g.signals };
  }
  return out;
}
