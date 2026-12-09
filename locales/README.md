# Public website languages

Traditional Chinese is the source of the existing public HTML pages at `/`. The English (`/en/`) and Simplified Chinese (`/zh-hans/`) pages are built in advance and checked in. They work without JavaScript, automatic redirection, third-party translation, or per-request translation costs. Staff administration is separate and remains in its original language.

1. Change the original public templates in the repository root. Do not edit the marked `LANG-HEAD` or `LANG-SWITCH` fragments by hand.
2. Run `python3 tools/build-locales.py --keys` and update `locales/en.json` and `locales/zh-hans.json` for new or revised source strings. Keep the purchase terms, Hong Kong dollars and saleable square feet consistent in all languages.
3. Install `beautifulsoup4` in the development environment, then run `python3 tools/build-locales.py`. This refreshes the three editions, same-page language links, canonical URLs, localized metadata and reciprocal hreflang. There is no extra production build step or Python dependency on the server.
4. Run `npm ci && npm test`; commit the source changes, dictionaries and generated HTML together. Check all three production editions after deployment. Keep publication on the existing production domain.

Staff-authored news is separate from public page translation. The article list is localized, and published items link to the original article until editorial translations are available. Empty lists stay out of the sitemap and request no indexing. Unknown/draft items return 404.
