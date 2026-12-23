#!/usr/bin/env node
// ai-crawlers — check which AI crawlers can read a site, identify a user
// agent, verify a crawler's IP, or print a robots.txt template.
import fs from "node:fs";
import readline from "node:readline";
import zlib from "node:zlib";
import { CRAWLERS, CHECKED, identify, crawlerById } from "../src/crawlers.mjs";
import { checkSite, failures } from "../src/check.mjs";
import { SIGNAL_LABELS } from "../src/robots.mjs";
import { createLogAnalyzer } from "../src/logs.mjs";
import { firewallConfig, FIREWALL_FORMATS } from "../src/firewall.mjs";
import { IP_LISTS } from "../src/crawlers.mjs";
import { fetchRanges, verifyIp } from "../src/ip.mjs";
import { robotsTemplate, TEMPLATES } from "../src/templates.mjs";

const HELP = `ai-crawlers (list checked ${CHECKED})

Usage:
  ai-crawlers check <site or URL> [--path /page] [--json]   Which AI crawlers may read the page
        [--fail-on search|any|none|<ids>]                   Exit 3 when those crawlers are blocked (CI)
  ai-crawlers logs <access.log ...> [--no-verify] [--json]  AI crawler visits in your server logs
  ai-crawlers firewall <${FIREWALL_FORMATS.join("|")}>            Rules that refuse fake AI crawlers
  ai-crawlers ua "<user agent>"                             Which AI crawler a user agent claims to be
  ai-crawlers verify <ip> --bot <id> [--json]               Is this IP really that crawler?
  ai-crawlers robots <${Object.keys(TEMPLATES).join("|")}>  Print a robots.txt block
  ai-crawlers list [--json]                                 Every crawler in the list

Examples:
  ai-crawlers check example.com
  ai-crawlers check example.com --fail-on search
  ai-crawlers logs /var/log/nginx/access.log
  ai-crawlers firewall nginx > /etc/nginx/conf.d/ai-crawlers.conf
  ai-crawlers verify 132.196.86.1 --bot gptbot
`;

const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(`--${name}`); return i === -1 ? null : (args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : true); };
const BOOLEAN_FLAGS = ["--json", "--no-verify", "--summary"];
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--") && !BOOLEAN_FLAGS.includes(args[i - 1])));
const json = !!flag("json");
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = s => paint(32, s), red = s => paint(31, s), dim = s => paint(2, s), bold = s => paint(1, s);
// Pads by visible width, so colored text lines up.
const pad = (s, n) => { const t = String(s); return t + " ".repeat(Math.max(0, n - t.replace(/\x1b\[[0-9;]*m/g, "").length)); };

const n = x => Number(x).toLocaleString("en-US");

// Every IP list the given ids need, loaded in parallel; a list that fails to
// load is left out (its crawlers stay "unverifiable", never "fake").
async function loadRanges(ids) {
  const out = {};
  await Promise.all(ids.map(async id => {
    try { out[id] = await fetchRanges(id); } catch (e) { console.error(dim(`Couldn't load the ${id} IP list: ${e.message}`)); }
  }));
  return out;
}

async function readLines(file, onLine) {
  let input = file === "-" ? process.stdin : fs.createReadStream(file);
  if (file.endsWith(".gz")) input = input.pipe(zlib.createGunzip());
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  for await (const line of rl) onLine(line);
}

function signalText(signals) {
  return Object.entries(signals).map(([k, v]) => `${k}=${v}`).join(", ");
}

function stepSummary(r, failed, failOn) {
  const url = `${r.target.origin}${r.target.path}`;
  const rows = r.crawlers.map(c => `| ${c.allowed ? "✅ allowed" : "❌ blocked"} | \`${c.token}\` | ${c.vendor} | ${c.category} | ${c.matchedRule ? `${c.matchedRule.allow ? "Allow" : "Disallow"}: ${c.matchedRule.path}` : ""} |`);
  return [
    `## AI crawler access for ${url}`,
    "",
    failed.length ? `**${failed.length} crawler(s) blocked** (fail-on: ${failOn}): ${failed.map(c => c.token).join(", ")}` : `All good (fail-on: ${failOn}).`,
    "",
    "| | Crawler | Company | Kind | Rule |", "|---|---|---|---|---|", ...rows,
    "",
    `Checked with [ai-crawlers](https://github.com/aiorank/ai-crawlers), list of ${CHECKED}.`,
    "",
  ].join("\n");
}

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

  if (cmd === "logs") {
    const files = positional.slice(1);
    if (!files.length) throw new Error("Give one or more log files, e.g. ai-crawlers logs /var/log/nginx/access.log (use - for stdin; .gz works)");
    const a = createLogAnalyzer();
    for (const f of files) await readLines(f, line => a.add(line));
    const ranges = flag("no-verify") ? null : await loadRanges(a.listsNeeded());
    const s = a.summary(ranges, { top: Number(flag("top")) || 5 });
    if (json) return void console.log(JSON.stringify(s, null, 2));
    console.log(bold(`\nAI crawler visits in ${files.join(", ")}`));
    console.log(dim(`${n(s.lines)} lines, ${n(s.parsed)} understood${s.parsed < s.lines ? " (other lines aren't in a known log format)" : ""}\n`));
    if (!s.crawlers.length) console.log("No AI crawler visits found.");
    else {
      console.log(dim(`  ${pad("Crawler", 22)} ${pad("Company", 13)} ${pad("Visits", 9)} ${pad("Real", 8)} ${pad("Fake", 8)} ${pad("Unchecked", 10)} Errors`));
      for (const c of s.crawlers) {
        const errors = c.statuses["4xx"] + c.statuses["5xx"];
        console.log(`  ${pad(c.token, 22)} ${pad(c.vendor, 13)} ${pad(n(c.hits), 9)} ${pad(ranges || c.verified ? green(n(c.verified)) : dim("-"), 8)} ${pad(c.failed ? red(n(c.failed)) : "0", 8)} ${pad(n(c.unverifiable), 10)} ${errors ? red(n(errors)) : "0"}`);
      }
      const fakes = s.crawlers.filter(c => c.failed);
      if (fakes.length) {
        console.log(red(`\nFake visits: ${fakes.map(c => `${n(c.failed)} claiming ${c.token}`).join(", ")}.`));
        for (const c of fakes) console.log(dim(`  ${c.token}, busiest fake IPs: ${c.fakeIps.map(x => `${x.ip} (${n(x.hits)})`).join(", ")}`));
        console.log(dim("  To refuse them: ai-crawlers firewall nginx|apache|cloudflare"));
      }
      const erroring = s.crawlers.filter(c => c.statuses["4xx"] + c.statuses["5xx"] > c.hits * 0.1);
      for (const c of erroring) console.log(red(`\n${c.token} got an error on ${Math.round((c.statuses["4xx"] + c.statuses["5xx"]) / c.hits * 100)}% of visits (4xx ${n(c.statuses["4xx"])}, 5xx ${n(c.statuses["5xx"])}).`));
      console.log(bold("\nMost-read pages"));
      for (const c of s.crawlers.slice(0, 5)) console.log(`  ${pad(c.token, 22)} ${c.topPages.map(p => `${p.path} (${n(p.hits)})`).join(", ")}`);
    }
    console.log(bold("\nPeople arriving from AI answers"));
    if (!s.referrals.length) console.log(dim("  None found (needs the Referer field, as in the combined log format)."));
    for (const r of s.referrals) console.log(`  ${pad(r.assistant, 12)} ${pad(n(r.visits), 8)} ${dim(r.topPages.map(p => `${p.path} (${n(p.hits)})`).join(", "))}`);
    if (!ranges) console.log(dim("\nReal vs fake wasn't checked (--no-verify)."));
    console.log(dim("\nSee this every day, with whether AI names you: https://www.aiorank.io/?utm_source=github&utm_medium=referral&utm_campaign=ai-crawlers\n"));
    return;
  }

  if (cmd === "firewall") {
    if (!FIREWALL_FORMATS.includes(arg)) throw new Error(`Give a format: ai-crawlers firewall <${FIREWALL_FORMATS.join("|")}>`);
    const ranges = await loadRanges(Object.keys(IP_LISTS));
    return void process.stdout.write(firewallConfig(arg, ranges));
  }

  if (cmd === "robots") return void process.stdout.write(robotsTemplate(arg || "search-not-training"));

  if (cmd === "check") {
    if (!arg) throw new Error("Give a site, e.g. ai-crawlers check example.com");
    const r = await checkSite(arg, { path: typeof flag("path") === "string" ? flag("path") : undefined });
    const failOn = typeof flag("fail-on") === "string" ? flag("fail-on") : null;
    const failed = failOn ? failures(r, failOn) : [];
    if (failOn && failed.length) process.exitCode = 3;
    if (flag("summary") && process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, stepSummary(r, failed, failOn || "none"));
    if (json) return void console.log(JSON.stringify(failOn ? { ...r, failOn, failed } : r, null, 2));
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
    const siteSignals = r.signals["*"];
    if (siteSignals) {
      console.log(`${bold("Content signals")}: ${signalText(siteSignals)}`);
      for (const [k, v] of Object.entries(siteSignals)) console.log(dim(`  ${pad(k, 9)} ${pad(v, 10)} ${SIGNAL_LABELS[k] || "not a standard signal"}`));
      if (siteSignals["ai-train"] === "no") console.log(dim("  ai-train=no asks AI companies not to train on the site. It doesn't stop AI search crawlers."));
    }
    for (const [agent, sig] of Object.entries(r.signals)) if (agent !== "*") console.log(`${bold(`Content signals for ${agent}`)}: ${signalText(sig)}`);
    if (r.trainingPreference) console.log(`${bold("AI training preference (__usage_ai-training)")}: ${r.trainingPreference.allowed ? green("allowed") : red("disallowed")}`);
    if (failOn) console.log(failed.length ? red(`\nFail (--fail-on ${failOn}): ${failed.map(c => c.token).join(", ")} blocked.`) : green(`\nPass (--fail-on ${failOn}).`));
    if (blockedSearch.length) console.log(red(`\n${blockedSearch.length} AI search or assistant crawler(s) can't read this page, so those assistants can't cite it.`));
    console.log(dim(`\nList checked ${CHECKED}. robots.txt is a request, not a lock: check your firewall or CDN too.`));
    console.log(dim("Track which AI crawlers actually visit, and whether AI names you: https://www.aiorank.io/?utm_source=github&utm_medium=referral&utm_campaign=ai-crawlers\n"));
    return;
  }
  throw new Error(`Unknown command: ${cmd}\n\n${HELP}`);
}

main().catch(e => { console.error(e.message); process.exitCode = 1; });
