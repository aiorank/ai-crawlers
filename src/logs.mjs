// Reads web server access logs and counts AI crawler visits: hits per
// crawler, real vs fake (by the vendor's published IP ranges), the pages they
// read, error answers, and people who arrived by clicking a link in an AI
// answer. Pure: give it lines, it gives back totals; the CLI streams files.
import { identify } from "./crawlers.mjs";
import { verifyIp } from "./ip.mjs";

// AI assistant sites a visitor can arrive from (the Referer host), and the
// utm_source values some assistants add to links (ChatGPT adds chatgpt.com).
export const AI_REFERRERS = {
  "chatgpt.com": "ChatGPT", "chat.openai.com": "ChatGPT",
  "perplexity.ai": "Perplexity",
  "gemini.google.com": "Gemini",
  "copilot.microsoft.com": "Copilot",
  "claude.ai": "Claude",
};
const UTM_SOURCES = {
  "chatgpt.com": "ChatGPT", chatgpt: "ChatGPT", "perplexity.ai": "Perplexity", perplexity: "Perplexity",
  "gemini.google.com": "Gemini", gemini: "Gemini", "copilot.microsoft.com": "Copilot", copilot: "Copilot",
  "claude.ai": "Claude", claude: "Claude",
};

// nginx/Apache "combined" (and "common", without referer/user agent):
// 1.2.3.4 - - [23/Dec/2026:10:00:00 +0000] "GET /path HTTP/1.1" 200 512 "ref" "ua"
const COMBINED = /^(\S+) \S+ \S+ \[([^\]]+)\] "(?:[A-Z]+ )?(\S*)[^"]*" (\d{3}) \S+(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/;

const pick = (o, keys) => { for (const k of keys) if (o[k] != null && o[k] !== "") return String(o[k]); return ""; };

/** One log line → { ip, time, path, status, referer, ua } or null. */
export function parseLogLine(line) {
  const s = String(line || "").trim();
  if (!s) return null;
  if (s.startsWith("{")) {
    let o;
    try { o = JSON.parse(s); } catch { return null; }
    const req = pick(o, ["request"]);
    const path = pick(o, ["path", "uri", "request_uri", "url", "ClientRequestURI", "ClientRequestPath"]) || (req.split(" ")[1] || "");
    return {
      ip: pick(o, ["ip", "remote_addr", "client_ip", "ClientIP", "remoteIp", "c-ip"]),
      time: pick(o, ["time", "timestamp", "time_local", "@timestamp", "EdgeStartTimestamp"]),
      path,
      status: Number(pick(o, ["status", "status_code", "EdgeResponseStatus", "sc-status"])) || null,
      referer: pick(o, ["referer", "referrer", "http_referer", "ClientRequestReferer"]),
      ua: pick(o, ["ua", "user_agent", "userAgent", "http_user_agent", "ClientRequestUserAgent"]),
    };
  }
  const m = COMBINED.exec(s);
  if (!m) return null;
  return { ip: m[1], time: m[2], path: m[3], status: Number(m[4]), referer: m[5] || "", ua: (m[6] || "").replace(/\\"/g, '"') };
}

const pagePath = p => {
  try { return new URL(p, "http://x").pathname || "/"; } catch { return String(p || "/").split(/[?#]/)[0] || "/"; }
};

/** The AI assistant a visitor came from, by Referer host or utm_source. */
export function aiReferral(referer, path) {
  try {
    const host = new URL(referer).hostname.toLowerCase().replace(/^www\./, "");
    if (AI_REFERRERS[host]) return AI_REFERRERS[host];
  } catch { /* no referer */ }
  try {
    const src = new URL(path || "/", "http://x").searchParams.get("utm_source");
    if (src && UTM_SOURCES[src.toLowerCase()]) return UTM_SOURCES[src.toLowerCase()];
  } catch { /* bad path */ }
  return null;
}

const bump = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n);

/** Running totals; feed it lines, then call summary(). */
export function createLogAnalyzer() {
  const crawlers = new Map(); // id → { crawler, hits, ips: Map, paths: Map, statuses: {}, first, last }
  const referrals = new Map(); // assistant → { visits, pages: Map }
  let lines = 0, parsed = 0;
  return {
    add(line) {
      lines++;
      const r = parseLogLine(line);
      if (!r) return;
      parsed++;
      const c = identify(r.ua);
      if (c) {
        let e = crawlers.get(c.id);
        if (!e) crawlers.set(c.id, e = { crawler: c, hits: 0, ips: new Map(), paths: new Map(), statuses: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 }, first: r.time, last: r.time });
        e.hits++;
        bump(e.ips, r.ip);
        bump(e.paths, pagePath(r.path));
        const band = r.status ? `${String(r.status)[0]}xx` : null;
        if (band in e.statuses) e.statuses[band]++;
        e.last = r.time || e.last;
        return;
      }
      const from = aiReferral(r.referer, r.path);
      if (from) {
        let e = referrals.get(from);
        if (!e) referrals.set(from, e = { visits: 0, pages: new Map() });
        e.visits++;
        bump(e.pages, pagePath(r.path));
      }
    },
    /** The IP lists to load for verification: ids of IP_LISTS. */
    listsNeeded() {
      return [...new Set([...crawlers.values()].map(e => e.crawler.ipList).filter(Boolean))];
    },
    /**
     * ranges: { [ipListId]: cidr[] } from fetchRanges (lists that failed to
     * load leave their crawlers "unverifiable", never "fake").
     */
    summary(ranges = null, { top = 5 } = {}) {
      const topOf = m => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([path, hits]) => ({ path, hits }));
      const rows = [...crawlers.values()].map(e => {
        const verify = { verified: 0, failed: 0, unverifiable: 0 };
        const fakeIps = [];
        for (const [ip, n] of e.ips) {
          const cidrs = e.crawler.ipList ? ranges?.[e.crawler.ipList] : e.crawler.ipRanges;
          const v = ranges || e.crawler.ipRanges ? verifyIp(e.crawler, ip, cidrs) : "unverifiable";
          verify[v] += n;
          if (v === "failed") fakeIps.push({ ip, hits: n });
        }
        return {
          id: e.crawler.id, token: e.crawler.token, vendor: e.crawler.vendor, category: e.crawler.category,
          hits: e.hits, uniqueIps: e.ips.size, ...verify,
          fakeIps: fakeIps.sort((a, b) => b.hits - a.hits).slice(0, top),
          statuses: e.statuses, topPages: topOf(e.paths), first: e.first, last: e.last,
        };
      }).sort((a, b) => b.hits - a.hits);
      return {
        lines, parsed,
        crawlers: rows,
        referrals: [...referrals.entries()].map(([assistant, e]) => ({ assistant, visits: e.visits, topPages: topOf(e.pages) }))
          .sort((a, b) => b.visits - a.visits),
      };
    },
  };
}
