# AI crawlers: the list, robots.txt rules and a free checker

A maintained list of the <!-- count -->26<!-- /count --> AI crawlers that read websites for ChatGPT, Claude, Perplexity, Gemini, Apple, Meta, Amazon, Mistral and others. Each entry links the vendor's own documentation and IP list. Last checked <!-- checked -->2026-12-23<!-- /checked -->.

It comes with a free checker that tells you which AI crawlers your robots.txt lets in. It needs no API key and no sign-up:

```bash
npx github:aiorank/ai-crawlers check example.com
```

Use it to answer three questions:

- **Can AI assistants read my site?** `check` applies your robots.txt to every AI crawler, the way RFC 9309 defines it, and also reads llms.txt and the page's noindex / noai signals.
- **Is that "GPTBot" in my logs real?** `verify` checks the IP against the vendor's published ranges. Anyone can fake a user agent.
- **What should my robots.txt say?** `robots` prints a ready-to-paste block: allow everything, allow AI search but not training, or block everything.

Maintained by [AIORank](https://www.aiorank.io/?utm_source=github&utm_medium=referral&utm_campaign=ai-crawlers), which tracks whether ChatGPT, Gemini, Perplexity and other AI assistants recommend your brand. The list is the one our crawler tracking uses.

## The AI crawler list

There are three kinds of AI crawler, and they matter differently:

- **AI search & index** crawlers build the index AI answers are drawn from. Block them and that assistant can't cite you.
- **User-triggered** fetchers visit a page because a person asked an assistant about it, right now.
- **Model training** crawlers collect pages to train future models. Blocking them doesn't stop you from being cited in AI search.

<!-- table:start -->
| Crawler (user agent token) | Company | What it does | Published IP list | Docs |
|---|---|---|---|---|
| `GPTBot` | OpenAI | Model training | [JSON](https://openai.com/gptbot.json) | [developers.openai.com](https://developers.openai.com/api/docs/bots) |
| `OAI-SearchBot` | OpenAI | AI search & index | [JSON](https://openai.com/searchbot.json) | [developers.openai.com](https://developers.openai.com/api/docs/bots) |
| `ChatGPT-User` | OpenAI | User-triggered | [JSON](https://openai.com/chatgpt-user.json) | [developers.openai.com](https://developers.openai.com/api/docs/bots) |
| `ClaudeBot` | Anthropic | Model training | [JSON](https://claude.com/crawling/bots.json) | [support.claude.com](https://support.claude.com/en/articles/8896518) |
| `Claude-SearchBot` | Anthropic | AI search & index | [JSON](https://claude.com/crawling/bots.json) | [support.claude.com](https://support.claude.com/en/articles/8896518) |
| `Claude-User` | Anthropic | User-triggered | [JSON](https://claude.com/crawling/bots.json) | [support.claude.com](https://support.claude.com/en/articles/8896518) |
| `PerplexityBot` | Perplexity | AI search & index | [JSON](https://www.perplexity.ai/perplexitybot.json) | [docs.perplexity.ai](https://docs.perplexity.ai/guides/bots) |
| `Perplexity-User` | Perplexity | User-triggered | [JSON](https://www.perplexity.ai/perplexity-user.json) | [docs.perplexity.ai](https://docs.perplexity.ai/guides/bots) |
| `Google-CloudVertexBot` | Google | AI search & index | [JSON](https://developers.google.com/static/crawling/ipranges/common-crawlers.json) | [developers.google.com](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) |
| `Google-Agent` | Google | User-triggered | [JSON](https://developers.google.com/static/crawling/ipranges/user-triggered-agents.json) | [developers.google.com](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers) |
| `Google-GeminiNotebook` | Google | User-triggered | None | [developers.google.com](https://developers.google.com/crawling/docs/crawlers-fetchers/google-user-triggered-fetchers) |
| `Applebot` | Apple | AI search & index | [JSON](https://search.developer.apple.com/applebot.json) | [support.apple.com](https://support.apple.com/en-us/119829) |
| `meta-externalagent` | Meta | Model training | None | [developers.facebook.com](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `meta-webindexer` | Meta | AI search & index | None | [developers.facebook.com](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `meta-externalfetcher` | Meta | User-triggered | None | [developers.facebook.com](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers/) |
| `CCBot` | Common Crawl | Model training | [JSON](https://index.commoncrawl.org/ccbot.json) | [commoncrawl.org](https://commoncrawl.org/ccbot) |
| `Bytespider` | ByteDance | Model training | None | None found |
| `Amazonbot` | Amazon | Model training | None | [developer.amazon.com](https://developer.amazon.com/amazonbot) |
| `Amzn-SearchBot` | Amazon | AI search & index | None | [developer.amazon.com](https://developer.amazon.com/amazonbot) |
| `Amzn-User` | Amazon | User-triggered | None | [developer.amazon.com](https://developer.amazon.com/amazonbot) |
| `DuckAssistBot` | DuckDuckGo | AI search & index | [JSON](https://duckduckgo.com/duckassistbot.json) | [duckduckgo.com](https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot) |
| `YouBot` | You.com | AI search & index | On the docs page (68.67.112.0/24) | [you.com](https://you.com/docs/youbot) |
| `AI2Bot` | Ai2 | Model training | None | [allenai.org](https://allenai.org/crawler) |
| `MistralAI-User` | Mistral | User-triggered | [JSON](https://mistral.ai/mistralai-user-ips.json) | [docs.mistral.ai](https://docs.mistral.ai/robots) |
| `MistralAI-Index` | Mistral | AI search & index | [JSON](https://mistral.ai/mistralai-index-ips.json) | [docs.mistral.ai](https://docs.mistral.ai/robots) |
| `MistralAI-Training` | Mistral | Model training | None | [docs.mistral.ai](https://docs.mistral.ai/robots) |

robots.txt-only tokens (they never show up in a user agent):

| Token | Company | What it controls |
|---|---|---|
| `Google-Extended` | Google | Whether Google may use your pages for its Gemini models. Doesn't affect Google Search. [Docs](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers) |
| `Applebot-Extended` | Apple | Whether Apple may use pages Applebot fetched to train its AI models. Doesn't affect Apple search features. [Docs](https://support.apple.com/en-us/119829) |
<!-- table:end -->

The same list as JSON: [`data/ai-crawlers.json`](data/ai-crawlers.json).

Not listed on purpose:

- **Googlebot and Bingbot:** ordinary search crawlers, even though Google's AI Overviews and AI Mode and Microsoft Copilot answer from those search indexes. Blocking them removes you from search too.
- **OAI-AdsBot:** OpenAI's ad landing-page check, not used for answers or training.
- **xAI (Grok):** xAI publishes no crawler token or robots.txt guidance that we could find. Tokens seen elsewhere come from observed traffic, not from xAI.
- **Cohere:** Cohere's crawler page says it doesn't crawl the web to train its models and lists no bot name.
- **Google-NotebookLM:** replaced by Google-GeminiNotebook; Google supported the old token until August 2026.

## Install

You need [Node.js](https://nodejs.org) 18 or later. To see which version you have, run `node -v` in a terminal. If the command isn't found, install the LTS version from nodejs.org first.

**Option 1: run it without installing** (easiest for a one-off check)

```bash
npx github:aiorank/ai-crawlers check example.com
```

npx downloads the tool, runs it and leaves nothing installed. The first run takes a few seconds.

**Option 2: install the `ai-crawlers` command** (if you'll use it often)

```bash
npm install -g https://github.com/aiorank/ai-crawlers/tarball/main
ai-crawlers check example.com
```

Use the tarball link shown here: `npm install -g github:aiorank/ai-crawlers` installs a command that can't find its files on current npm versions. Run the same install again to update, and `npm uninstall -g ai-crawlers` to remove it.

**Option 3: add it to a project** (to use it from your own code, see [Use it as a library](#use-it-as-a-library))

```bash
npm install github:aiorank/ai-crawlers
```

**Or run it from the source**

```bash
git clone https://github.com/aiorank/ai-crawlers.git
cd ai-crawlers
node bin/ai-crawlers.mjs check example.com
```

It has no dependencies, so there's nothing else to install. `npm test` runs the tests.

The examples below use `npx github:aiorank/ai-crawlers`. If you installed the command (option 2), type `ai-crawlers` instead.

## Check your site

```bash
npx github:aiorank/ai-crawlers check example.com
npx github:aiorank/ai-crawlers check https://example.com/blog/post   # rules for one page
npx github:aiorank/ai-crawlers check example.com --json              # machine-readable
```

Example output (aiorank.io, 23 Dec 2026, shortened):

```
AI crawler access for https://aiorank.io/

AI search & index
  allowed  OAI-SearchBot          OpenAI        Allow: / (User-agent: *)
  allowed  Claude-SearchBot       Anthropic     Allow: / (User-agent: *)
  allowed  PerplexityBot          Perplexity    Allow: /
  ...
Model training
  allowed  GPTBot                 OpenAI        Allow: /
  ...
llms.txt: found, 35 links
Page: HTTP 200
Sitemaps in robots.txt: 1
```

The checker makes three GET requests (robots.txt, llms.txt and the page) with the user agent `ai-crawlers-check/1.0`. It sends nothing anywhere else.

How the robots.txt rules are applied (RFC 9309):

1. A crawler obeys the group that names its token. Only if no group names it does it fall back to `User-agent: *`.
2. Inside that group the longest matching path wins. On a tie, `Allow` wins.
3. `*` matches anything and `$` marks the end of the path.
4. A missing robots.txt (404) means everything is allowed. A robots.txt that errors (5xx) or doesn't answer means crawlers should stay out until it does.

robots.txt is a request, not a lock. A firewall or CDN bot setting can still block a crawler your robots.txt allows, and the checker can't see that from outside. If AI assistants never cite pages you allow, check your CDN's bot settings too.

## Verify a crawler's IP

```bash
npx github:aiorank/ai-crawlers verify 132.196.86.1 --bot gptbot
```

It downloads the vendor's current IP list and answers `verified`, `failed` (most likely a fake crawler) or `unverifiable` (the vendor publishes no machine-readable list). It exits with code 2 on `failed`, so you can use it in scripts.

## robots.txt templates

```bash
npx github:aiorank/ai-crawlers robots search-not-training
```

| Template | Use it when |
|---|---|
| [`allow-all-ai`](robots/allow-all-ai.txt) | You want AI assistants to read, cite and learn from your site. |
| [`search-not-training`](robots/search-not-training.txt) | You want to be cited in AI answers but not used to train models. |
| [`block-all-ai`](robots/block-all-ai.txt) | You don't want AI tools to use your site at all. |

Paste the block into your robots.txt and keep your existing rules for Googlebot, Bingbot and `*`.

## Use it as a library

```bash
npm install github:aiorank/ai-crawlers
```

```js
import { identify, canFetch, verifyIp, fetchRanges, checkSite, CRAWLERS } from "ai-crawlers";

identify("Mozilla/5.0 ... (compatible; GPTBot/1.2; +https://openai.com/gptbot)"); // → { id: "gptbot", vendor: "OpenAI", ... }
canFetch(robotsTxt, "PerplexityBot", "/pricing");                                 // → { allowed: true, matchedRule: null, group: "*" }
verifyIp("gptbot", "132.196.86.1", await fetchRanges("openai_gptbot"));           // → "verified" | "failed" | "unverifiable"
```

No dependencies. ES modules.

## FAQ

**Which AI crawlers should I allow?**
If you want AI assistants to recommend you, allow the AI search and user-triggered crawlers. The training crawlers are your call: blocking them keeps your pages out of future model training but doesn't stop AI search from citing you.

**Does blocking GPTBot stop ChatGPT from citing my site?**
No. GPTBot is OpenAI's training crawler. ChatGPT search uses OAI-SearchBot, and ChatGPT-User fetches pages when a person asks about them. Block those two and ChatGPT can't read your pages to cite them.

**What is Google-Extended?**
A robots.txt token, not a crawler. Googlebot reads it to decide whether Google may use your pages for its Gemini models. It doesn't change how you appear in Google Search.

**How do I know if a "GPTBot" visit is real?**
Run `verify` with the IP from your logs. OpenAI, Anthropic, Perplexity, Google, Apple, Common Crawl, DuckDuckGo and Mistral publish their IP ranges. You.com prints its range on its docs page. Meta, Amazon, ByteDance and Ai2 don't publish a list, so their visits can't be verified this way.

**Does llms.txt help AI cite me?**
llms.txt is a proposed standard ([llmstxt.org](https://llmstxt.org)): a Markdown file listing your key pages for AI tools. No AI company has said it uses llms.txt for ranking. It's cheap to add and the checker validates its format.

**How often is the list updated?**
When a vendor adds, renames or retires a crawler, or moves its IP list. The check date is at the top of this page and in `data/ai-crawlers.json`. Spotted a change? Open an issue with a link to the vendor's page.

## Contributing

1. Edit [`src/crawlers.mjs`](src/crawlers.mjs). Every entry needs the vendor's own documentation, not a third-party list.
2. Run `npm run build` (regenerates the JSON, templates and the table above) and `npm test`.
3. Open a pull request with the vendor link.

## License

MIT. See [LICENSE](LICENSE).
