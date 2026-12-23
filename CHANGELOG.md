# Changelog

Dated changes to the crawler list and the tool. The list's own check date is at the top of the README; the weekly source check moves it forward only when every vendor page and IP list still checks out.

## 1.0.0 (2026-12-23)

- First release: 26 AI crawlers and 2 robots.txt-only tokens, each from the vendor's own documentation.
- Added Google-Agent and Google-GeminiNotebook (Google's user-triggered fetchers; Google-GeminiNotebook replaces Google-NotebookLM, which Google supported until August 2026), YouBot (You.com) and AI2Bot (Ai2).
- Perplexity's IP lists moved from perplexity.com to perplexity.ai; the list uses the new addresses.
- Google's crawler docs moved to developers.google.com/crawling; links updated.
- `check`: robots.txt rules per crawler (RFC 9309), llms.txt format, page noindex / nosnippet / noai.
- `verify`: IP against the vendor's published ranges (You.com's range is printed on its docs page).
- `robots`: three robots.txt templates.
- Weekly source check (GitHub Actions) that opens an issue when a vendor page or IP list changes.
