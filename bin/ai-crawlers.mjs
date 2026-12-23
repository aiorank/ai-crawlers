#!/usr/bin/env node
// ai-crawlers — check which AI crawlers can read a site, identify a user
// agent, verify a crawler's IP, or print a robots.txt template.
import { CRAWLERS, CHECKED, identify, crawlerById } from "../src/crawlers.mjs";
import { checkSite } from "../src/check.mjs";
import { fetchRanges, verifyIp } from "../src/ip.mjs";
import { robotsTemplate, TEMPLATES } from "../src/templates.mjs";

const HELP = `ai-crawlers (list checked ${CHECKED})

Usage:
  ai-crawlers check <site or URL> [--path /page] [--json]   Which AI crawlers may read the page
  ai-crawlers ua "<user agent>"                             Which AI crawler a user agent claims to be
  ai-crawlers verify <ip> --bot <id> [--json]               Is this IP really that crawler?
  ai-crawlers robots <${Object.keys(TEMPLATES).join("|")}>  Print a robots.txt block
  ai-crawlers list [--json]                                 Every crawler in the list

Examples:
  npx ai-crawlers check example.com
  npx ai-crawlers verify 20.171.207.1 --bot gptbot
`;

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(`--${name}`); return i === -1 ? null : (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true); };
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !["--json"].includes(args[i - 1])));
const json = !!flag("json");
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = s => paint(32, s), red = s => paint(31, s), dim = s => paint(2, s), bold = s => paint(1, s);
const pad = (s, n) => String(s).padEnd(n);

async function main() {
  const [cmd, arg] = positional;
  if (!cmd || cmd === "help" || flag("help")) return void process.stdout.write(HELP);

  if (cmd === "list") {
    if (json) return void console.log(JSON.stringify(CRAWLERS, null, 2));
    for (const c of CRAWLERS) console.log(`${pad(c.token, 24)} ${pad(c.vendor, 14)} ${pad(c.category, 9)} ${c.ipList || c.ipRanges ? "IP list" : dim("no IP list")}`);
    return;
  }

  if (cmd === "ua") {
    const c = identify(arg);
    if (json) return void console.log(JSON.stringify(c));
    console.log(c ? `${bold(c.token)}: ${c.vendor}, ${c.category} crawler${c.docs ? ` (${c.docs})` : ""}` : "Not an AI crawler in this list.");
    return;
  }

  if (cmd === "verify") {
    const c = crawlerById(flag("bot")) || null;
    if (!arg || !c) throw new Error(`Give an IP and --bot <id>. Ids: ${CRAWLERS.map(x => x.id).join(", ")}`);
    let result = "unverifiable", note = `${c.vendor} publishes no IP list for ${c.token}.`;
    if (c.ipList || c.ipRanges?.length) {
      const cidrs = c.ipList ? await fetchRanges(c.ipList) : c.ipRanges;
      result = verifyIp(c, arg, cidrs);
      note = result === "verified" ? `Inside ${c.vendor}'s published ranges.` : `Not in ${c.vendor}'s published ranges: probably a fake ${c.token}.`;
    }
    if (json) return void console.log(JSON.stringify({ ip: arg, crawler: c.id, result }));
    console.log(`${arg} as ${c.token}: ${result === "verified" ? green(result) : result === "failed" ? red(result) : dim(result)}. ${note}`);
    if (result === "failed") process.exitCode = 2;
    return;
  }

  if (cmd === "robots") return void process.stdout.write(robotsTemplate(arg || "search-not-training"));

  if (cmd === "check") {
    if (!arg) throw new Error("Give a site, e.g. ai-crawlers check example.com");
    const r = await checkSite(arg, { path: typeof flag("path") === "string" ? flag("path") : undefined });
    if (json) return void console.log(JSON.stringify(r, null, 2));
    const url = `${r.target.origin}${r.target.path}`;
    console.log(bold(`\nAI crawler access for ${url}\n`));
    if (r.robots.unreachable) console.log(red(`robots.txt couldn't be read (${r.robots.error || `HTTP ${r.robots.status}`}). Crawlers treat that as "keep out" until it answers.\n`));
    else if (!r.robots.found) console.log(dim(`No robots.txt (HTTP ${r.robots.status}), so every crawler may read the site.\n`));
    for (const cat of ["search", "user", "training"]) {
      const rows = r.crawlers.filter(c => c.category === cat);
      console.log(bold({ search: "AI search & index", user: "Fetches for a person's question", training: "Model training" }[cat]));
      for (const c of rows) {
        const why = c.matchedRule ? dim(`${c.matchedRule.allow ? "Allow" : "Disallow"}: ${c.matchedRule.path}${c.group === "*" ? " (User-agent: *)" : ""}`) : dim(c.group === "none" || c.group === "*" ? "no rule" : "");
        console.log(`  ${c.allowed ? green("allowed") : red("blocked")}  ${pad(c.token, 22)} ${pad(c.vendor, 13)} ${why}`);
      }
    }
    console.log(bold("robots.txt-only controls"));
    for (const c of r.robotsOnly) console.log(`  ${c.allowed ? green("allowed") : red("blocked")}  ${pad(c.token, 22)} ${c.vendor}`);
    const blockedSearch = r.crawlers.filter(c => c.category !== "training" && !c.allowed);
    console.log(`\n${bold("llms.txt")}: ${r.llmsTxt.found ? (r.llmsTxt.issues.length ? red(`found, ${r.llmsTxt.issues.join(" ")}`) : green(`found, ${r.llmsTxt.links} links`)) : dim(`not found (HTTP ${r.llmsTxt.status})`)}`);
    if (r.page) {
      const flags = ["noindex", "nosnippet", "noai"].filter(k => r.page[k]);
      console.log(`${bold("Page")}: HTTP ${r.page.status}${flags.length ? red(`, has ${flags.join(", ")}`) : ""}`);
    }
    console.log(`${bold("Sitemaps in robots.txt")}: ${r.robots.sitemaps.length || dim("none")}`);
    if (blockedSearch.length) console.log(red(`\n${blockedSearch.length} AI search or assistant crawler(s) can't read this page, so those assistants can't cite it.`));
    console.log(dim(`\nList checked ${CHECKED}. robots.txt is a request, not a lock: check your firewall or CDN too.`));
    console.log(dim("Track which AI crawlers actually visit, and whether AI names you: https://www.aiorank.io/?utm_source=github&utm_medium=referral&utm_campaign=ai-crawlers\n"));
    return;
  }
  throw new Error(`Unknown command: ${cmd}\n\n${HELP}`);
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
