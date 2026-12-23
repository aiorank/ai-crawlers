// Regenerates data/ai-crawlers.json, robots/*.txt and the crawler table in
// README.md from src/crawlers.mjs. `node scripts/build.mjs --check` fails when
// a generated file is out of date (run in CI).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CRAWLERS, ROBOTS_ONLY_TOKENS, IP_LISTS, CATEGORIES, CHECKED } from "../src/crawlers.mjs";
import { robotsTemplate, TEMPLATES } from "../src/templates.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const check = process.argv.includes("--check");
const stale = [];
const write = (rel, content) => {
  const file = path.join(root, rel);
  const old = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
  if (old === content) return;
  if (check) return void stale.push(rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  console.log(`wrote ${rel}`);
};

write("data/ai-crawlers.json", JSON.stringify({
  checked: CHECKED,
  source: "https://github.com/aiorank/ai-crawlers",
  categories: CATEGORIES,
  crawlers: CRAWLERS.map(c => ({ ...c, ipListUrl: c.ipList ? IP_LISTS[c.ipList] : null })),
  robotsOnlyTokens: ROBOTS_ONLY_TOKENS,
}, null, 2) + "\n");

for (const id of Object.keys(TEMPLATES)) write(`robots/${id}.txt`, robotsTemplate(id));

const label = { training: "Model training", search: "AI search & index", user: "User-triggered" };
const table = [
  "| Crawler (user agent token) | Company | What it does | Published IP list | Docs |",
  "|---|---|---|---|---|",
  ...CRAWLERS.map(c => `| \`${c.token}\` | ${c.vendor} | ${label[c.category]} | ${c.ipList ? `[JSON](${IP_LISTS[c.ipList]})` : c.ipRanges?.length ? `On the docs page (${c.ipRanges.join(", ")})` : "None"} | ${c.docs ? `[${new URL(c.docs).hostname.replace(/^www\./, "")}](${c.docs})` : "None found"} |`),
  "",
  "robots.txt-only tokens (they never show up in a user agent):",
  "",
  "| Token | Company | What it controls |",
  "|---|---|---|",
  ...ROBOTS_ONLY_TOKENS.map(c => `| \`${c.token}\` | ${c.vendor} | ${c.controls} [Docs](${c.docs}) |`),
].join("\n");

const readmePath = "README.md";
const readme = fs.readFileSync(path.join(root, readmePath), "utf8");
const next = readme
  .replace(/<!-- table:start -->[\s\S]*<!-- table:end -->/, `<!-- table:start -->\n${table}\n<!-- table:end -->`)
  .replace(/<!-- count -->\d+<!-- \/count -->/g, `<!-- count -->${CRAWLERS.length}<!-- /count -->`)
  .replace(/<!-- checked -->[\d-]+<!-- \/checked -->/g, `<!-- checked -->${CHECKED}<!-- /checked -->`);
write(readmePath, next);

if (stale.length) { console.error(`Out of date (run npm run build): ${stale.join(", ")}`); process.exit(1); }
