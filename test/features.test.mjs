import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRobots, contentSignals } from "../src/robots.mjs";
import { failures } from "../src/check.mjs";
import { parseLogLine, aiReferral, createLogAnalyzer } from "../src/logs.mjs";
import { firewallConfig } from "../src/firewall.mjs";

test("Content-Signal lines belong to their group and don't break the rules", () => {
  const txt = "User-Agent: *\nContent-signal: search=yes, ai-train=no, use=reference\nAllow: /\n\nUser-agent: GPTBot\nContent-Signal: ai-input=no\nDisallow: /";
  assert.deepEqual(contentSignals(txt), { "*": { search: "yes", "ai-train": "no", use: "reference" }, gptbot: { "ai-input": "no" } });
  const p = parseRobots(txt);
  assert.equal(p.groups.length, 2);
  assert.deepEqual(p.groups[0].rules, [{ allow: true, path: "/" }]);
  assert.deepEqual(contentSignals("User-agent: *\nDisallow: /x"), {});
});

const result = crawlers => ({ crawlers });
const row = (id, category, allowed) => ({ id, token: id.toUpperCase(), category, allowed });

test("fail-on: search ignores training crawlers, any and ids are exact, none never fails", () => {
  const r = result([row("gptbot", "training", false), row("oai-searchbot", "search", true), row("perplexitybot", "search", false)]);
  assert.deepEqual(failures(r, "search").map(c => c.id), ["perplexitybot"]);
  assert.deepEqual(failures(r, "any").map(c => c.id), ["gptbot", "perplexitybot"]);
  assert.deepEqual(failures(r, "gptbot").map(c => c.id), ["gptbot"]);
  assert.deepEqual(failures(r, "oai-searchbot"), []);
  assert.deepEqual(failures(r, "none"), []);
  assert.deepEqual(failures(result([row("gptbot", "training", false)])), []);
});

test("log lines: combined, common, JSON and junk", () => {
  const c = parseLogLine('132.196.86.1 - - [23/Dec/2026:10:00:01 +0000] "GET /pricing?x=1 HTTP/1.1" 200 5120 "https://chatgpt.com/" "Mozilla/5.0 (compatible; GPTBot/1.2)"');
  assert.deepEqual(c, { ip: "132.196.86.1", time: "23/Dec/2026:10:00:01 +0000", path: "/pricing?x=1", status: 200, referer: "https://chatgpt.com/", ua: "Mozilla/5.0 (compatible; GPTBot/1.2)" });
  const common = parseLogLine('10.0.0.1 - - [23/Dec/2026:10:00:01 +0000] "GET / HTTP/1.0" 304 -');
  assert.equal(common.status, 304);
  assert.equal(common.ua, "");
  const j = parseLogLine('{"remote_addr":"1.2.3.4","request":"GET /a HTTP/1.1","status":"404","http_user_agent":"ClaudeBot/1.0"}');
  assert.deepEqual([j.ip, j.path, j.status, j.ua], ["1.2.3.4", "/a", 404, "ClaudeBot/1.0"]);
  assert.equal(parseLogLine("not a log line"), null);
  assert.equal(parseLogLine("{broken json"), null);
});

test("AI referrals by Referer host or utm_source", () => {
  assert.equal(aiReferral("https://chatgpt.com/", "/"), "ChatGPT");
  assert.equal(aiReferral("https://www.perplexity.ai/search?q=x", "/"), "Perplexity");
  assert.equal(aiReferral("-", "/pricing?utm_source=chatgpt.com"), "ChatGPT");
  assert.equal(aiReferral("https://www.google.com/", "/"), null);
});

test("log analyzer: real vs fake, unchecked without a list, errors, referrals", () => {
  const a = createLogAnalyzer();
  const line = (ip, path, status, ua, ref = "-") => a.add(`${ip} - - [23/Dec/2026:10:00:01 +0000] "GET ${path} HTTP/1.1" ${status} 1 "${ref}" "${ua}"`);
  line("132.196.86.1", "/a", 200, "GPTBot/1.2");
  line("132.196.86.1", "/a", 200, "GPTBot/1.2");
  line("8.8.8.8", "/b", 404, "GPTBot/1.2");
  line("9.9.9.9", "/", 200, "Bytespider");
  line("1.1.1.1", "/p", 200, "Mozilla/5.0", "https://claude.ai/chat/1");
  assert.deepEqual(a.listsNeeded(), ["openai_gptbot"]);
  const s = a.summary({ openai_gptbot: ["132.196.86.0/24"] });
  const g = s.crawlers.find(c => c.id === "gptbot");
  assert.deepEqual([g.hits, g.verified, g.failed, g.unverifiable, g.statuses["4xx"]], [3, 2, 1, 0, 1]);
  assert.deepEqual(g.topPages[0], { path: "/a", hits: 2 });
  assert.deepEqual(g.fakeIps, [{ ip: "8.8.8.8", hits: 1 }]);
  const b = s.crawlers.find(c => c.id === "bytespider");
  assert.deepEqual([b.verified, b.failed, b.unverifiable], [0, 0, 1]);
  assert.deepEqual(s.referrals, [{ assistant: "Claude", visits: 1, topPages: [{ path: "/p", hits: 1 }] }]);
  // A list that didn't load: unchecked, never fake.
  const s2 = a.summary({});
  assert.equal(s2.crawlers.find(c => c.id === "gptbot").failed, 0);
});

test("firewall configs: only crawlers with ranges, every format", () => {
  const ranges = { openai_gptbot: ["132.196.86.0/24", "2001:db8::/32"] };
  const nginx = firewallConfig("nginx", ranges, { generated: "2026-12-23" });
  assert.match(nginx, /GPTBot\(\$\|\[\^a-z0-9-\]\)" openai_gptbot;/);
  assert.match(nginx, /geo \$ai_ip_openai_gptbot \{\n    default 0;\n    132\.196\.86\.0\/24 1;\n    2001:db8::\/32 1;/);
  assert.match(nginx, /printed_youbot \$ai_ip_printed_youbot;/); // You.com's printed range
  assert.doesNotMatch(nginx, /ClaudeBot/); // anthropic list not given → not filtered
  assert.doesNotMatch(nginx, /Bytespider/);
  const apache = firewallConfig("apache", ranges, { generated: "2026-12-23" });
  assert.match(apache, /<If "%\{HTTP_USER_AGENT\} =~ \/\(\^\|\[\^a-z0-9-\]\)GPTBot\(\$\|\[\^a-z0-9-\]\)\/i && !\(-R '132\.196\.86\.0\/24' \|\| -R '2001:db8::\/32'\)">/);
  const cf = firewallConfig("cloudflare", ranges, { generated: "2026-12-23" });
  assert.match(cf, /lower\(http\.user_agent\) contains "gptbot".*and not cf\.client\.bot/);
  assert.throws(() => firewallConfig("iis", ranges), /Unknown format/);
});
