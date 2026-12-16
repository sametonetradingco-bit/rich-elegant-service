#!/usr/bin/env python3
"""Build the checked-in translations from the Traditional Chinese public templates.
Development tool only: pip install beautifulsoup4. No network or translator at runtime.
Run `python3 tools/build-locales.py --keys` after changing the Chinese source copy.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit
from bs4 import BeautifulSoup, Comment

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://website-virid-eta-qxoixeg218.vercel.app'
PAGES = ('index', 'services', 'pricing', 'process', 'faq', 'about', 'partnerships', 'articles', 'not-found', 'new-flat-inspection', 'resale-property-inspection', 'renovation-inspection')
SERVICE_TYPES = {
    'new-flat-inspection': {'zh-Hant': '新樓收樓驗樓', 'zh-Hans': '新房交付验楼', 'en': 'New flat handover inspection'},
    'resale-property-inspection': {'zh-Hant': '二手樓驗樓', 'zh-Hans': '二手房验房', 'en': 'Resale property inspection'},
    'renovation-inspection': {'zh-Hant': '裝修完工驗收', 'zh-Hans': '装修完工验收', 'en': 'Renovation completion inspection'},
}
LANGS = {'zh-Hant': ('', '繁體中文', '選擇語言'), 'en': ('/en', 'English', 'Choose language'), 'zh-Hans': ('/zh-hans', '简体中文', '选择语言')}
HAN = re.compile(r'[\u3400-\u9fff]')
ATTRS = ('aria-label', 'alt', 'title', 'placeholder', 'content')
CSS = '/css/languages.css?v=unified-v1'
BRAND_STYLE = '    <link rel="stylesheet" href="/css/brand-system-v1.css" />\n'

def url(stem, lang):
    return LANGS[lang][0] + ('/' if stem == 'index' else '/' + stem + '.html')

def plain(s):
    return ' '.join(s.split())

def source(stem):
    raw = (ROOT / (stem + '.html')).read_text()
    return re.sub(r'<!-- LANG-(?:HEAD|SWITCH):BEGIN -->[\s\S]*?<!-- LANG-(?:HEAD|SWITCH):END -->\n?', '', raw)

def slots(soup):
    for node in soup.find_all(True):
        for name in ATTRS:
            value = node.get(name)
            if value and HAN.search(value):
                yield node, name, value
    for node in soup.find_all(string=True):
        if node.parent.name not in ('style','script') and not isinstance(node,Comment) and HAN.search(node):
            yield node, None, str(node)

def linkset(stem):
    if stem == 'not-found': return ''
    return ''.join('    <link rel="alternate" hreflang="{}" href="{}" />\n'.format(code, ORIGIN + url(stem, code if code != 'x-default' else 'zh-Hant')) for code in (*LANGS, 'x-default'))

def switch(stem, lang):
    dest = 'index' if stem == 'not-found' else stem
    links = ''.join(f'<a lang="{code}" hreflang="{code}" href="{url(dest,code)}"'+(' aria-current="true"' if code == lang else '')+f'>{label}</a>' for code,(_,label,_) in LANGS.items())
    _, label, action = LANGS[lang]
    globe = '<svg class="language-globe" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>'
    caret = '<svg class="language-caret" aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m2 4 4 4 4-4"/></svg>'
    return (f'<details class="language-picker"><summary aria-label="{action}: {label}">{globe}'
            f'<span class="language-current">{label}</span>{caret}</summary>'
            f'<nav class="language-switch" aria-label="{action}">{links}</nav></details>')

def decorate(raw, stem, lang):
    # Marked fragments allow builds to update the existing root pages without reformatting them.
    design = '<link rel="stylesheet" href="/css/fieldbook-v1.css?v=20261214-footer-spacing-price-bold" />\n'
    if stem == 'index':
        design += '<link rel="stylesheet" href="/css/fieldbook-home-v1.css" />\n'
        design += '<link rel="stylesheet" href="/css/inspection-comparison-v1.css?v=20261214-thumbs-up-right" />\n'
    if stem in ('index', 'articles'):
        design += '<link rel="stylesheet" href="/css/inspection-cases-v1.css?v=20261214-case-surface" />\n'
    if stem in ('index', 'pricing'):
        design += '<link rel="stylesheet" href="/css/fee-estimator-v1.css" />\n<script defer src="/js/fee-estimator-v1.js?v=20261212-limited-offer"></script>\n'
    head = ('<!-- LANG-HEAD:BEGIN -->\n' + linkset(stem) + f'    <link rel="stylesheet" href="{CSS}" />\n'
            + BRAND_STYLE + design + '    <script defer src="/js/language-picker-v1.js"></script>\n<!-- LANG-HEAD:END -->\n')
    raw = raw.replace('</head>', head + '</head>',1)
    widget = switch(stem, lang)
    if stem == 'not-found': widget = '<header class="language-utility">' + widget + '</header>'
    nav = '<!-- LANG-SWITCH:BEGIN -->' + widget + '<!-- LANG-SWITCH:END -->\n'
    if stem != 'not-found':
        pattern=r'<button\b(?=[^>]*class="menu-toggle")[^>]*>[\s\S]*?</button\s*>'
        raw,n=re.subn(pattern,lambda m:m.group() + nav,raw,count=1); assert n==1
    else:
        raw=raw.replace('<main>',nav+'<main>',1)
    return raw

def localize(raw, stem, lang, lex):
    s=BeautifulSoup(raw,'html.parser'); s.html['lang']=lang
    if lang == 'en' and stem == 'index':
        # These headings are page-specific: other pages reuse some of the same Chinese text.
        copy = json.loads((ROOT / 'locales/en-home-headings.json').read_text())
        for heading in s.select('main h2'):
            heading.string = copy['h2'][plain(heading.get_text(strip=True))]
    for node,attr,value in list(slots(s)):
        key=plain(value)
        if key not in lex or not lex[key].strip(): raise ValueError(f'{lang}: missing translation for {key!r}')
        trans=re.sub(r'(?<!HK)\$(?=\d)', 'HK$', lex[key])
        if attr: node[attr]=trans
        else: node.replace_with(re.match(r'^\s*',value)[0]+trans+re.search(r'\s*$',value)[0])
    for a in s.select('a[href]'):
        h=a['href']
        if h.startswith('https://wa.me/85291843154?text='):
            message = parse_qs(urlsplit(h).query)['text'][0]
            if message in lex: a['href'] = 'https://wa.me/85291843154?text=' + quote(lex[message], safe='')
        elif h in ('/','index.html'): a['href']=url('index',lang)
        elif h.startswith('/#'): a['href']=url('index',lang)+h[1:]
        elif h.lstrip('/').startswith('admin/'): a['href']='/admin/'
        elif h.split('#')[0].removesuffix('.html') in PAGES and '.html' in h:
            a['href']=LANGS[lang][0]+'/'+h.lstrip('/')
    for node in s.select('[src],link[href]'):
        attr='src' if node.has_attr('src') else 'href'
        if node[attr].startswith(('css/','js/','assets/')): node[attr]='/'+node[attr]
    for link in s.select('link[as=font]'): link.decompose()
    canon=s.select_one('link[rel=canonical]')
    if canon: canon['href']=ORIGIN+url(stem,lang)
    for n in s.select('meta[property="og:url"]'): n['content']=ORIGIN+url(stem,lang)
    for n in s.select('meta[property="og:locale"]'): n['content']={'en':'en_HK','zh-Hans':'zh_CN'}[lang]
    if lang=='en':
        if s.select_one('.logo-text .zh'): s.select_one('.logo-text .zh').string='Rich Elegant'
        for n in s.find_all(string=True):
            if not isinstance(n,Comment) and n.parent.name not in ('script','style') and str(n).strip()=='。': n.replace_with('.')
        for n in s.select('main p strong'):
            if n.next_sibling and isinstance(n.next_sibling,str) and re.match(r'^[a-zA-Z]', n.next_sibling): n.insert_after(' ')
    for currency in s.select('.currency'): currency.string='HK$' if lang=='en' else '港币'
    for n in s.select('main strong'):
        if n.string and re.match(r'^\$[0-9]',n.string): n.string='HK'+str(n.string)
    # Keep the same real-world company and the same WebSite across language editions.
    for tag in s.select('script[type="application/ld+json"]'):
        data=json.loads(tag.string); org,site=data['@graph'][:2]; site['inLanguage']=['zh-Hant','zh-Hans','en']
        if lang=='en':
            org['name']='Rich Elegant Service Co.';org['alternateName']='雅博工程公司';org['areaServed']['name']='Hong Kong';site['name']='Rich Elegant Service Co.';site['alternateName']='雅博工程公司'
        service=next((node for node in data['@graph'] if node.get('@type')=='Service'),None)
        webpage={'@type':'WebPage','@id':ORIGIN+url(stem,lang)+'#webpage','url':ORIGIN+url(stem,lang),'name':s.title.get_text(strip=True),'inLanguage':lang,'isPartOf':{'@id':site['@id']}}
        if service:
            service['@id']=ORIGIN+url(stem,lang)+'#service';service['url']=ORIGIN+url(stem,lang);service['name']=s.select_one('h1').get_text(' ',strip=True);service['description']=s.select_one('meta[name=description]')['content'];service['serviceType']=SERVICE_TYPES[stem][lang];webpage['mainEntity']={'@id':service['@id']}
        data['@graph'].append(webpage);tag.string=json.dumps(data,ensure_ascii=False,separators=(',',':'))
    return decorate(str(s),stem,lang).rstrip()+'\n'

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--keys',action='store_true'); args=parser.parse_args()
    if args.keys:
        keys=dict.fromkeys(plain(value) for stem in PAGES for _,_,value in slots(BeautifulSoup(source(stem),'html.parser')))
        print(json.dumps(list(keys),ensure_ascii=False,indent=2));return
    lex={lang:json.loads((ROOT/'locales'/f'{lang.lower()}.json').read_text()) for lang in ('en','zh-Hans')}
    outputs={}
    for stem in PAGES:
        raw=source(stem); raw=raw.replace('js/main.js?v=20261209-seo','js/main.js?v=20261209-i18n1').replace('js/articles.js?v=20261209-i18n1','js/articles.js?v=20261214-estate-albums')
        outputs[ROOT/(stem+'.html')]=decorate(raw,stem,'zh-Hant')
        for lang,dictionary in lex.items(): outputs[ROOT/lang.lower()/(stem+'.html')]=localize(raw,stem,lang,dictionary)
    for path,html in outputs.items():path.parent.mkdir(exist_ok=True);path.write_text(html)
    print(f'{len(outputs)} templates built; public copy is in the initial HTML.')

if __name__=='__main__': main()
