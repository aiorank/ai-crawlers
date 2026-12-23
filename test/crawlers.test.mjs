import { test } from "node:test";
import assert from "node:assert/strict";
import { CRAWLERS, ROBOTS_ONLY_TOKENS, IP_LISTS, CATEGORIES, identify } from "../src/crawlers.mjs";
import { verifyIp, parseIp, parseCidr, ipInCidr, prefixesFromJson } from "../src/ip.mjs";
import { robotsTemplate, TEMPLATES } from "../src/templates.mjs";
import { canFetch } from "../src/robots.mjs";
import { llmsTxtFormat, pageSignals, targetOf, checkSite } from "../src/check.mjs";

test("every crawler is well formed", () => {
  const ids = new Set();
  for (const c of CRAWLERS) {
    assert.ok(!ids.has(c.id), `duplicate ${c.id}`); ids.add(c.id);
    assert.ok(CATEGORIES[c.category], `${c.id} category`);
    assert.ok(c.ipList === null || IP_LISTS[c.ipList], `${c.id} ipList`);
    assert.ok(c.docs === null || /^https:\/\//.test(c.docs), `${c.id} docs`);
    for (const r of c.ipRanges || []) assert.ok(parseCidr(r), `${c.id} range ${r}`);
  }
});

test("identify: whole-word, case-insensitive", () => {
  assert.equal(identify("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)").id, "gptbot");
  assert.equal(identify("Mozilla/5.0 (compatible; claude-searchbot/1.0)").id, "claude-searchbot");
  assert.equal(identify("NotClaudeBot/1.0"), null);
  assert.equal(identify("Mozilla/5.0 (Windows NT 10.0) Chrome/120"), null);
  assert.equal(identify(""), null);
});

test("IP verification", () => {
  const cidrs = prefixesFromJson({ prefixes: [{ ipv4Prefix: "20.171.206.0/24" }, { ipv6Prefix: "2001:db8::/32" }, { junk: 1 }] });
  assert.equal(cidrs.length, 2);
  assert.equal(verifyIp("gptbot", "20.171.206.7", cidrs), "verified");
  assert.equal(verifyIp("gptbot", "::ffff:20.171.206.7", cidrs), "verified");
  assert.equal(verifyIp("gptbot", "2001:db8::1", cidrs), "verified");
  assert.equal(verifyIp("gptbot", "8.8.8.8", cidrs), "failed");
  assert.equal(verifyIp("gptbot", "not-an-ip", cidrs), "failed");
  assert.equal(verifyIp("bytespider", "8.8.8.8", cidrs), "unverifiable");
  assert.equal(verifyIp("gptbot", "8.8.8.8", []), "unverifiable");
  assert.equal(verifyIp("youbot", "68.67.112.40"), "verified"); // range printed on You.com's page
  assert.equal(verifyIp("youbot", "8.8.8.8"), "failed");
  assert.equal(parseIp("256.1.1.1"), null);
  assert.equal(ipInCidr("10.0.0.1", "10.0.0.0/8"), true);
});

test("templates do what they say", () => {
  const search = robotsTemplate("search-not-training");
  assert.equal(canFetch(search, "OAI-SearchBot", "/").allowed, true);
  assert.equal(canFetch(search, "ChatGPT-User", "/").allowed, true);
  assert.equal(canFetch(search, "GPTBot", "/").allowed, false);
  assert.equal(canFetch(search, "Google-Extended", "/").allowed, false);
  const all = robotsTemplate("allow-all-ai");
  for (const c of [...CRAWLERS, ...ROBOTS_ONLY_TOKENS]) assert.equal(canFetch(all, c.token, "/x").allowed, true, c.token);
  const none = robotsTemplate("block-all-ai");
  for (const c of [...CRAWLERS, ...ROBOTS_ONLY_TOKENS]) assert.equal(canFetch(none, c.token, "/x").allowed, false, c.token);
  assert.throws(() => robotsTemplate("nope"));
  assert.equal(Object.keys(TEMPLATES).length, 3);
});

test("llms.txt format", () => {
  assert.deepEqual(llmsTxtFormat("# Acme\n\n- [Pricing](https://acme.com/pricing): plans").issues, []);
  assert.equal(llmsTxtFormat("Acme\nhttps://acme.com").issues.length, 2);
  assert.equal(llmsTxtFormat("<!doctype html><html>").issues.length, 1);
});

test("page signals", () => {
  const h = new Headers({ "x-robots-tag": "noai" });
  const s = pageSignals('<meta name="robots" content="noindex, nofollow">', h);
  assert.equal(s.noindex, true);
  assert.equal(s.noai, true);
  assert.equal(pageSignals("<p>hi</p>", new Headers()).noindex, false);
});

test("targetOf", () => {
  assert.deepEqual(targetOf("example.com"), { origin: "https://example.com", path: "/" });
  assert.deepEqual(targetOf("http://example.com/blog?a=1"), { origin: "http://example.com", path: "/blog?a=1" });
});

const fakeFetch = files => async url => {
  const f = files[new URL(url).pathname];
  if (f === "down") throw Object.assign(new Error("connect ECONNREFUSED"), { name: "Error" });
  return new Response(f?.body ?? "not found", { status: f?.status ?? 404, headers: f?.headers });
};

test("checkSite: rules applied per crawler", async () => {
  const r = await checkSite("acme.com/blog/post", {
    fetchImpl: fakeFetch({
      "/robots.txt": { status: 200, body: "User-agent: GPTBot\nDisallow: /\nUser-agent: *\nAllow: /\nSitemap: https://acme.com/sitemap.xml" },
      "/llms.txt": { status: 200, body: "# Acme\n- [Home](https://acme.com/)" },
      "/blog/post": { status: 200, body: "<html></html>" },
    }),
  });
  assert.equal(r.crawlers.find(c => c.id === "gptbot").allowed, false);
  assert.equal(r.crawlers.find(c => c.id === "oai-searchbot").allowed, true);
  assert.equal(r.llmsTxt.found, true);
  assert.equal(r.robots.sitemaps.length, 1);
  assert.equal(r.page.status, 200);
});

test("checkSite: missing robots.txt = allowed; unreachable = blocked", async () => {
  const missing = await checkSite("acme.com", { skipPage: true, fetchImpl: fakeFetch({}) });
  assert.ok(missing.crawlers.every(c => c.allowed));
  assert.equal(missing.llmsTxt.found, false);
  const down = await checkSite("acme.com", { skipPage: true, fetchImpl: fakeFetch({ "/robots.txt": "down" }) });
  assert.equal(down.robots.unreachable, true);
  assert.ok(down.crawlers.every(c => !c.allowed));
  const err = await checkSite("acme.com", { skipPage: true, fetchImpl: fakeFetch({ "/robots.txt": { status: 503, body: "" } }) });
  assert.ok(err.crawlers.every(c => !c.allowed));
});
