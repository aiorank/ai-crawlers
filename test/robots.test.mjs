import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRobots, canFetch } from "../src/robots.mjs";

test("no robots rules: everything allowed", () => {
  assert.equal(canFetch("", "GPTBot", "/").allowed, true);
  assert.equal(canFetch("", "GPTBot", "/").group, "none");
});

test("specific group beats the * group", () => {
  const txt = "User-agent: *\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /";
  assert.equal(canFetch(txt, "GPTBot", "/blog").allowed, true);
  assert.equal(canFetch(txt, "ClaudeBot", "/blog").allowed, false);
  assert.equal(canFetch(txt, "ClaudeBot", "/blog").group, "*");
});

test("token matching is case-insensitive and ignores versions", () => {
  assert.equal(canFetch("User-agent: gptbot/1.2\nDisallow: /", "GPTBot", "/").allowed, false);
});

test("a token never matches a longer token", () => {
  // Claude-User is not ClaudeBot, and the * group still applies to it.
  const txt = "User-agent: ClaudeBot\nDisallow: /\nUser-agent: *\nAllow: /";
  assert.equal(canFetch(txt, "Claude-User", "/").allowed, true);
});

test("consecutive user-agent lines share one group; groups for one token combine", () => {
  const txt = "User-agent: GPTBot\nUser-agent: CCBot\nDisallow: /private\n\nUser-agent: GPTBot\nDisallow: /drafts";
  assert.equal(canFetch(txt, "CCBot", "/private/x").allowed, false);
  assert.equal(canFetch(txt, "GPTBot", "/drafts/a").allowed, false);
  assert.equal(canFetch(txt, "GPTBot", "/blog").allowed, true);
});

test("longest match wins; Allow wins a tie", () => {
  const txt = "User-agent: *\nDisallow: /blog\nAllow: /blog/public";
  assert.equal(canFetch(txt, "GPTBot", "/blog/public/post").allowed, true);
  assert.equal(canFetch(txt, "GPTBot", "/blog/secret").allowed, false);
  assert.equal(canFetch("User-agent: *\nDisallow: /a\nAllow: /a", "GPTBot", "/a").allowed, true);
});

test("* and $ wildcards", () => {
  const txt = "User-agent: *\nDisallow: /*.pdf$\nDisallow: /search*q=";
  assert.equal(canFetch(txt, "GPTBot", "/files/a.pdf").allowed, false);
  assert.equal(canFetch(txt, "GPTBot", "/files/a.pdf?x=1").allowed, true);
  assert.equal(canFetch(txt, "GPTBot", "/search?q=shoes").allowed, false);
});

test("empty Disallow allows everything; comments and sitemaps are handled", () => {
  const txt = "# hello\nUser-agent: GPTBot # inline\nDisallow:\nSitemap: https://example.com/sitemap.xml";
  assert.equal(canFetch(txt, "GPTBot", "/").allowed, true);
  assert.deepEqual(parseRobots(txt).sitemaps, ["https://example.com/sitemap.xml"]);
});

test("percent-encoding is normalised", () => {
  assert.equal(canFetch("User-agent: *\nDisallow: /café", "GPTBot", "/caf%C3%A9/menu").allowed, false);
});
