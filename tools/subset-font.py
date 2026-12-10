"""Run manually when site copy changes: python tools/subset-font.py /path/to/upstream.ttf.
Requires Python fonttools[woff], beautifulsoup4. See assets/fonts/README.md.
"""
import hashlib
import re
import sys
from pathlib import Path
from bs4 import BeautifulSoup
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
chars = set(chr(i) for i in range(32, 127))
for path in [*root.glob('*.html'), root/'admin/index.html', *root.glob('js/*.js'), root/'data/articles.json']:
    text = path.read_text(encoding='utf-8')
    if path.suffix == '.html':
        doc = BeautifulSoup(text, 'html.parser')
        fragments = [doc.get_text(' ', strip=True)]
        for tag in doc.find_all(True):
            for attr in ('alt', 'title', 'placeholder', 'aria-label'):
                if tag.get(attr):
                    fragments.append(tag[attr])
        fragments.extend(tag.get_text() for tag in doc.select('script:not([src])'))
        text = ' '.join(fragments)
    chars.update(re.findall(r'[^\x00-\x7f]', text))
# Preserve all glyphs previously served, including characters in archived posts.
for previous in (root/'assets/fonts').glob('noto-tc-*.woff2'):
    with TTFont(previous) as earlier:
        chars.update(chr(cp) for cp in earlier.getBestCmap())
font = TTFont(sys.argv[1], recalcTimestamp=False)
coverage = set(font.getBestCmap()) & {ord(c) for c in chars}
options = subset.Options()
options.name_IDs = ['*']
options.name_languages = ['*']
options.layout_features = ['*']
options.notdef_glyph = True
options.notdef_outline = True
sub = subset.Subsetter(options=options)
sub.populate(unicodes=coverage)
sub.subset(font)
font.flavor = 'woff2'
folder = root/'assets/fonts'
folder.mkdir(exist_ok=True)
from io import BytesIO
buf = BytesIO()
font.save(buf)
data = buf.getvalue()
name = 'noto-tc-' + hashlib.sha256(data).hexdigest()[:12] + '.woff2'
(folder/name).write_bytes(data)
assert set(TTFont(folder/name).getBestCmap()) >= coverage
print(f'{name}: {len(data)} bytes; {len(coverage)} codepoints. Update the CSS url and its version when the filename changes.')
