// Re-checks every source the list relies on (run weekly by
// .github/workflows/verify-sources.yml):
//  - each vendor IP list still answers with JSON prefixes;
//  - each docs page still answers and still names the tokens we cite it for
//    (and any IP range we copied from it).
// Writes a Markdown report to verify-report.md. Exit 1 when something needs
// a person. With --stamp and nothing wrong, moves CHECKED to today and
// rebuilds the generated files, so "last checked" is only ever a real check.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { CRAWLERS, ROBOTS_ONLY_TOKENS, IP_LISTS } from "../src/crawlers.mjs";
import { prefixesFromJson } from "../src/ip.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "Mozilla/5.0 (compatible; ai-crawlers-verify/1.0; +https://github.com/aiorank/ai-crawlers)";
const problems = [];
const lines = [];

async function get(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": UA, accept: "text/html,application/json;q=0.9,*/*;q=0.8" } });
      return { status: res.status, ok: res.ok, url: res.url, text: await res.text() };
    } catch (e) {
      if (attempt) return { status: 0, ok: false, url, text: "", error: e.message };
    }
  }
}

for (const [id, url] of Object.entries(IP_LISTS)) {
  const r = await get(url);
  let n = 0, created = "";
  try { const j = JSON.parse(r.text); n = prefixesFromJson(j).length; created = j.creationTime || ""; } catch {}
  if (!r.ok || !n) problems.push(`IP list \`${id}\` (${url}): ${r.ok ? "no IP ranges in the answer" : r.error || `HTTP ${r.status}`}`);
  lines.push(`| \`${id}\` | ${r.ok && n ? `${n} ranges${created ? `, updated ${created.slice(0, 10)}` : ""}` : "**problem**"} |`);
}

// docs URL → tokens and ranges it should mention
const byDoc = new Map();
for (const c of [...CRAWLERS, ...ROBOTS_ONLY_TOKENS]) {
  if (!c.docs) continue;
  if (!byDoc.has(c.docs)) byDoc.set(c.docs, { tokens: [], ranges: [] });
  byDoc.get(c.docs).tokens.push(c.token);
  byDoc.get(c.docs).ranges.push(...(c.ipRanges || []));
}
const docLines = [];
for (const [url, want] of byDoc) {
  const r = await get(url);
  const text = r.text.toLowerCase();
  const missing = r.ok ? [...want.tokens, ...want.ranges].filter(t => !text.includes(t.toLowerCase())) : [];
  if (!r.ok) problems.push(`Docs page ${url}: ${r.error || `HTTP ${r.status}`}`);
  else if (missing.length) problems.push(`Docs page ${url} no longer mentions: ${missing.join(", ")}`);
  docLines.push(`| ${url} | ${!r.ok ? "**unreachable**" : missing.length ? `**missing ${missing.join(", ")}**` : `ok (${want.tokens.join(", ")})`} |`);
}

const report = [
  `# Source check, ${new Date().toISOString().slice(0, 10)}`,
  "",
  problems.length ? `**${problems.length} problem(s):**\n\n${problems.map(p => `- ${p}`).join("\n")}` : "Everything checked out.",
  "",
  "| IP list | Result |", "|---|---|", ...lines,
  "",
  "| Docs page | Result |", "|---|---|", ...docLines,
  "",
].join("\n");
fs.writeFileSync(path.join(root, "verify-report.md"), report);
console.log(report);

if (problems.length) process.exit(1);
if (process.argv.includes("--stamp")) {
  const file = path.join(root, "src/crawlers.mjs");
  const today = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/export const CHECKED = "[\d-]+";/, `export const CHECKED = "${today}";`));
  execFileSync(process.execPath, [path.join(root, "scripts/build.mjs")], { stdio: "inherit" });
}
