# Contributing

Thanks for helping keep the list right. Corrections and new crawlers are the most useful things you can send.

## The one rule for the list

A crawler goes on the list only when **its own company documents it**: a page on the company's site that names the user agent token and says what the crawler does. Tokens seen only in server logs, on other lists or in blog posts can't be added, because anyone can send any user agent. If the company also publishes an IP list, link that too.

## Suggest a change without code

Open an issue: [add a crawler](https://github.com/aiorank/ai-crawlers/issues/new?template=new-crawler.yml) or [report something wrong](https://github.com/aiorank/ai-crawlers/issues/new?template=wrong-info.yml). Include the company's page.

## Send a pull request

1. Edit `src/crawlers.mjs` (the crawler list, IP list addresses and `CHECKED` date) or the code in `src/`.
2. Run `npm run build`. It regenerates `data/ai-crawlers.json`, `robots/*.txt` and the table in `README.md`: don't edit those by hand.
3. Run `npm test`. It needs Node.js 18 or later and no other installs.
4. Optional: `node scripts/verify-sources.mjs` re-checks every company page and IP list (the same check runs every Monday).

Keep the code free of dependencies.

## Questions

Open an issue. This project is maintained by [AIORank](https://www.aiorank.io/?utm_source=github&utm_medium=referral&utm_campaign=ai-crawlers).
