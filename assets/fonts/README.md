# Website Traditional Chinese font

The local WOFF2 is a variable (100–900) subset of the Google Fonts Noto Sans TC family, derived from `ofl/notosanstc/NotoSansTC[wght].ttf` at https://github.com/google/fonts/tree/1179807583d55291a13604e30b6affd988d08bb4/ofl/notosanstc . The upstream TTF has SHA-256 `864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f`.

The font remains licensed under SIL Open Font License 1.1; see `OFL.txt` beside it. The site uses an application-local CSS family alias. The bundled font is limited to text in the current public pages, staff interface and bundled UI copy. Emoji and future article characters absent from the subset use the OS fallback fonts. Dynamic customer content is not sent to a font service.

When updating the subset, run `python tools/subset-font.py /path/to/upstream.ttf` from the repository with fontTools, brotli and BeautifulSoup 4 installed. Update the @font-face source in `css/style.css` and the preload URL and stylesheet version in the eight HTML files. New font bytes always get a new content hash in the filename. Keep old assets as long as previously published pages may refer to them. Front-end builds do not require Python or remote font downloads.
