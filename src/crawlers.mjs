// The AI crawler list. Every entry was checked against the vendor's own
// documentation (`docs`); every `ipList` URL answered with JSON on `CHECKED`.
// Edit this file, then run `npm run build` to regenerate data/, robots/ and
// the README table.

export const CHECKED = "2026-12-23";

// Vendor-published IP range files. All use the same shape:
// { creationTime, prefixes: [{ ipv4Prefix } | { ipv6Prefix }] }
export const IP_LISTS = {
  openai_gptbot: "https://openai.com/gptbot.json",
  openai_searchbot: "https://openai.com/searchbot.json",
  openai_chatgpt_user: "https://openai.com/chatgpt-user.json",
  anthropic: "https://claude.com/crawling/bots.json",
  perplexity_bot: "https://www.perplexity.ai/perplexitybot.json",
  perplexity_user: "https://www.perplexity.ai/perplexity-user.json",
  google_common: "https://developers.google.com/static/crawling/ipranges/common-crawlers.json",
  google_user_agents: "https://developers.google.com/static/crawling/ipranges/user-triggered-agents.json",
  applebot: "https://search.developer.apple.com/applebot.json",
  ccbot: "https://index.commoncrawl.org/ccbot.json",
  duckassistbot: "https://duckduckgo.com/duckassistbot.json",
  mistral_user: "https://mistral.ai/mistralai-user-ips.json",
  mistral_index: "https://mistral.ai/mistralai-index-ips.json",
  amazon_bot: "https://amzndevresources.com/amazonbot/amazonbot-ip-addresses.json",
  amazon_searchbot: "https://amzndevresources.com/amazonbot/searchbot-ip-addresses.json",
  amazon_user: "https://amzndevresources.com/amazonbot/amznuser-ip-addresses.json",
};

export const CATEGORIES = {
  training: "Collects pages to train AI models",
  search: "Builds an AI search index that answers are drawn from",
  user: "Fetches a page because a person asked an AI assistant something",
};

// token: the product token in the user agent and in robots.txt
// (matched case-insensitively as a whole word).
// ipList: key in IP_LISTS, or null when the vendor publishes no
// machine-readable list. ipRanges: CIDRs the vendor prints on its docs page
// when it has no list file (used by verifyIp when there's no ipList).
export const CRAWLERS = [
  { id: "gptbot", token: "GPTBot", vendor: "OpenAI", category: "training", ipList: "openai_gptbot", docs: "https://developers.openai.com/api/docs/bots" },
  { id: "oai-searchbot", token: "OAI-SearchBot", vendor: "OpenAI", category: "search", ipList: "openai_searchbot", docs: "https://developers.openai.com/api/docs/bots" },
  { id: "chatgpt-user", token: "ChatGPT-User", vendor: "OpenAI", category: "user", ipList: "openai_chatgpt_user", docs: "https://developers.openai.com/api/docs/bots" },
  { id: "claudebot", token: "ClaudeBot", vendor: "Anthropic", category: "training", ipList: "anthropic", docs: "https://support.claude.com/en/articles/8896518" },
  { id: "claude-searchbot", token: "Claude-SearchBot", vendor: "Anthropic", category: "search", ipList: "anthropic", docs: "https://support.claude.com/en/articles/8896518" },
  { id: "claude-user", token: "Claude-User", vendor: "Anthropic", category: "user", ipList: "anthropic", docs: "https://support.claude.com/en/articles/8896518" },
  { id: "perplexitybot", token: "PerplexityBot", vendor: "Perplexity", category: "search", ipList: "perplexity_bot", docs: "https://docs.perplexity.ai/guides/bots" },
  { id: "perplexity-user", token: "Perplexity-User", vendor: "Perplexity", category: "user", ipList: "perplexity_user", docs: "https://docs.perplexity.ai/guides/bots" },
  { id: "google-cloudvertexbot", token: "Google-CloudVertexBot", vendor: "Google", category: "search", ipList: "google_common", docs: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers" },
  // Agents on Google's infrastructure acting on a person's request (e.g. Project Mariner).
  { id: "google-agent", token: "Google-Agent", vendor: "Google", category: "user", ipList: "google_user_agents", docs: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers" },
  // Fetches the URLs Gemini Notebook (formerly NotebookLM) users add as sources.
  // Google names no IP list for it specifically.
  { id: "google-gemininotebook", token: "Google-GeminiNotebook", vendor: "Google", category: "user", ipList: null, docs: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers" },
  // Applebot powers Siri, Spotlight and Safari search; Apple's model training
  // is controlled separately with the Applebot-Extended token (below).
  { id: "applebot", token: "Applebot", vendor: "Apple", category: "search", ipList: "applebot", docs: "https://support.apple.com/en-us/119829" },
  { id: "meta-externalagent", token: "meta-externalagent", vendor: "Meta", category: "training", ipList: null, docs: "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/" },
  { id: "meta-webindexer", token: "meta-webindexer", vendor: "Meta", category: "search", ipList: null, docs: "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/" },
  { id: "meta-externalfetcher", token: "meta-externalfetcher", vendor: "Meta", category: "user", ipList: null, docs: "https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/" },
  { id: "ccbot", token: "CCBot", vendor: "Common Crawl", category: "training", ipList: "ccbot", docs: "https://commoncrawl.org/ccbot" },
  // ByteDance publishes no crawler page or IP list we could find.
  { id: "bytespider", token: "Bytespider", vendor: "ByteDance", category: "training", ipList: null, docs: null },
  { id: "amazonbot", token: "Amazonbot", vendor: "Amazon", category: "training", ipList: "amazon_bot", docs: "https://developer.amazon.com/amazonbot" },
  { id: "amzn-searchbot", token: "Amzn-SearchBot", vendor: "Amazon", category: "search", ipList: "amazon_searchbot", docs: "https://developer.amazon.com/amazonbot" },
  { id: "amzn-user", token: "Amzn-User", vendor: "Amazon", category: "user", ipList: "amazon_user", docs: "https://developer.amazon.com/amazonbot" },
  { id: "duckassistbot", token: "DuckAssistBot", vendor: "DuckDuckGo", category: "search", ipList: "duckassistbot", docs: "https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot" },
  { id: "youbot", token: "YouBot", vendor: "You.com", category: "search", ipList: null, ipRanges: ["68.67.112.0/24"], docs: "https://you.com/docs/youbot" },
  // Allen Institute for AI: "used to train open language models".
  { id: "ai2bot", token: "AI2Bot", vendor: "Ai2", category: "training", ipList: null, docs: "https://allenai.org/crawler" },
  { id: "mistralai-user", token: "MistralAI-User", vendor: "Mistral", category: "user", ipList: "mistral_user", docs: "https://docs.mistral.ai/robots" },
  { id: "mistralai-index", token: "MistralAI-Index", vendor: "Mistral", category: "search", ipList: "mistral_index", docs: "https://docs.mistral.ai/robots" },
  { id: "mistralai-training", token: "MistralAI-Training", vendor: "Mistral", category: "training", ipList: null, docs: "https://docs.mistral.ai/robots" },
];

// robots.txt-only tokens: they never appear in a request's user agent. The
// vendor's normal crawler (Googlebot, Applebot) reads them to decide how the
// pages it fetched may be used for AI.
export const ROBOTS_ONLY_TOKENS = [
  { id: "google-extended", token: "Google-Extended", vendor: "Google", controls: "Whether Google may use your pages for its Gemini models. Doesn't affect Google Search.", docs: "https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers" },
  { id: "applebot-extended", token: "Applebot-Extended", vendor: "Apple", controls: "Whether Apple may use pages Applebot fetched to train its AI models. Doesn't affect Apple search features.", docs: "https://support.apple.com/en-us/119829" },
];

const BY_ID = new Map(CRAWLERS.map(c => [c.id, c]));
export const crawlerById = id => BY_ID.get(String(id || "").toLowerCase()) || null;

const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Whole word: "ClaudeBot" must not match "NotClaudeBot", and "Claude-User"
// must not match inside "Claude-User-Foo".
const MATCHERS = CRAWLERS.map(c => ({ crawler: c, re: new RegExp(`(^|[^a-z0-9-])${escapeRe(c.token)}($|[^a-z0-9-])`, "i") }));

/** User agent string → the AI crawler it names, or null. */
export function identify(userAgent) {
  const s = String(userAgent || "");
  if (!s) return null;
  for (const m of MATCHERS) if (m.re.test(s)) return m.crawler;
  return null;
}
