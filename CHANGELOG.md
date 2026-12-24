# Changelog

Dated changes to the crawler list and the tool. The list's own check date is at the top of the README; the weekly source check moves it forward only when every vendor page and IP list still checks out.

## 1.0.2 (2026-12-24)

- On npm as `@aiorank/ai-crawlers`: `npx @aiorank/ai-crawlers check example.com`. `npx github:aiorank/ai-crawlers` still works.
- The GitHub Action is now called "AI crawler robots.txt check". Workflows don't change: `uses: aiorank/ai-crawlers@v1`.

## 1.0.1 (2026-12-23)

- Amazon publishes IP lists for Amazonbot, Amzn-SearchBot and Amzn-User (on developer.amazon.com/amazonbot). `verify`, `logs` and `firewall` now check those three crawlers too; 16 IP lists in all.

## 1.0.0 (2026-12-23)

- First release: 26 AI crawlers and 2 robots.txt-only tokens, each from the vendor's own documentation.
- Added Google-Agent and Google-GeminiNotebook (Google's user-triggered fetchers; Google-GeminiNotebook replaces Google-NotebookLM, which Google supported until August 2026), YouBot (You.com) and AI2Bot (Ai2).
- Perplexity's IP lists moved from perplexity.com to perplexity.ai; the list uses the new addresses.
- Google's crawler docs moved to developers.google.com/crawling; links updated.
- `check`: robots.txt rules per crawler (RFC 9309), llms.txt format, page noindex / nosnippet / noai.
- `verify`: IP against the vendor's published ranges (You.com's range is printed on its docs page).
- `check` also reads Content Signals (`search` / `ai-input` / `ai-train`) and Google's planned `__usage_ai-training` group; `--fail-on search|any|none|<ids>` exits with code 3 for CI.
- GitHub Action (`uses: aiorank/ai-crawlers@v1`): fails a build when robots.txt blocks AI search crawlers, with a summary table.
- `logs`: AI crawler visits in nginx/Apache/JSON access logs (and .gz): real vs fake by IP, most-read pages, error rates, visits from AI answers.
- `firewall nginx|apache|cloudflare`: rules that refuse fake AI crawlers and let real ones in, tested on real nginx and Apache in CI.
- `robots`: three robots.txt templates, each with its matching Content-Signal line.
- Weekly source check (GitHub Actions) that opens an issue when a vendor page or IP list changes.
- Issue forms for new crawlers and corrections, CONTRIBUTING.md, CITATION.cff.
