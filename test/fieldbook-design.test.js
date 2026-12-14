const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const file = f => fs.readFileSync(path.join(root, f),'utf8');
const pages = ['index','services','pricing','process','faq','about','partnerships','articles','not-found'];
for (const prefix of ['', 'en/', 'zh-hans/']) {
  test(`${prefix || 'Traditional'} uses the public field guide on every page, loads page assets only as needed`, () => {
    for(const page of pages) {
      const html = file(prefix + page + '.html');
      const fieldbookCss = html.match(/href="\/css\/fieldbook-v1\.css(?:\?[^\"]*)?"/g) || [];
      assert.equal(fieldbookCss.length,1);
      if (page !== 'not-found') assert.match(html, /class="footer-contact-copy"/);
      assert.match(fieldbookCss[0], /fieldbook-v1\.css\?v=20261214-footer-spacing-price-bold/);
      assert.ok(html.indexOf('href="/css/brand-system-v1.css"') < html.indexOf(fieldbookCss[0]));
      assert.equal(html.includes('href="/css/fieldbook-home-v1.css"'),page==='index');
      assert.equal(html.includes('href="/css/fee-estimator-v1.css"'),page==='pricing'||page==='index');
      assert.equal(html.includes('src="/js/fee-estimator-v1.js?v=20261212-limited-offer"'),page==='pricing'||page==='index');
    }
  });
  test(`${prefix || 'Traditional'} has a single supplied cover image, clear terms and an accessible inspection scope`, () => {
    const html=file(prefix+'index.html');
    assert.match(html, /<h1\b[^>]*>[\s\S]*?<a\b[^>]*>[\s\S]*?<img\b[^>]*alt="[^"]+"[^>]*>[\s\S]*?<\/a>[\s\S]*?<\/h1>/);
    assert.match(html, /sizes="100vw"/);
    assert.doesNotMatch(html, /class="(?:hero-copy|hero-badge|hero-title-line|fb-plate)"/);
    assert.equal((html.match(/<img\b[^>]*src="[^"]*home-inspection-only-[^"]*"/g)||[]).length,1);
    assert.doesNotMatch(html,/apartment-(480|960)\.webp|fb-inspection-photo/);
    assert.doesNotMatch(html, /home-inspection-(?:640|1280|2048)\.webp/, 'no retired banner in src, srcset or zoom link');
    assert.match(html, /<section\b[^>]*class="[^"]*fb-banner\b[^"]*"[^>]*>\s*<h1\b[^>]*class="fb-banner-heading"/, 'banner heading is not constrained inside a container');
    assert.match(html,/home-inspection-only-640\.webp 640w, \/assets\/fieldbook\/home-inspection-only-1280\.webp 1280w, \/assets\/fieldbook\/home-inspection-only-2048\.webp 2048w/);
    assert.doesNotMatch(html,/class="fb-facts|class="fb-fact|class="fb-fee-link"/);
    assert.match(file('css/fieldbook-v1.css'),/\.pricing-original\s*\{[^}]*font-size:\s*16px/);
    assert.match(file('css/fieldbook-v1.css'),/\.pricing-card\s+\.pricing-badge--limited\s*\{[^}]*font-size:\s*13px/);
    assert.match(file('css/fieldbook-v1.css'),/\.pricing-card\s+\.pricing-amount\s+\.price\s*\{[^}]*font-weight:\s*700/);
    assert.match(file('css/fieldbook-v1.css'),/\.footer-contact-copy\s*\{[^}]*gap:\s*10px/);
    assert.match(html,/class="footer-contact-copy"/);
    assert.match(html,/HK\$1,500/); assert.match(html,/id="inspection-scope"/);
    assert.match(html,/id="field-scope-title"/); assert.doesNotMatch(html,/class="hero-stats"|id="inspection-examples"/);
    assert.ok(html.includes('https://wa.me/85291843154'));
  });
  test(`${prefix || 'Traditional'} service and FAQ indexes remain; About omits its chapter index`, () => {
    for(const page of ['services','faq']) {
      const html=file(prefix+page+'.html');
      const nav=html.match(/<nav\b[^>]*class="fb-index"[^>]*>([\s\S]*?)<\/nav>/);
      assert.ok(nav); const ids=Array.from(nav[1].matchAll(/href="#([\w-]+)"/g),m=>m[1]);
      assert.equal(ids.length,page==='faq' ? 3 : 4);
      if(page==='services') assert.deepEqual(ids,['new','secondhand','renovation','supervision']);
      for(const id of ids) assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
    }
    const about=file(prefix+'about.html');
    const banner=about.match(/<section\b[^>]*class="[^"]*page-banner[^"]*"[^>]*>([\s\S]*?)<\/section>/);
    assert.ok(banner); assert.doesNotMatch(banner[1],/class="[^"]*\bfb-index\b/);
    for(const id of ['company','coverage','contact']) assert.equal((about.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
    assert.doesNotMatch(about,/id="partnerships"/);
  });
}
test('supplied inspection photo is a responsive, lightweight local WebP asset and never loaded by admin',()=>{
  for(const [width,max] of [[640,65000],[1280,150000],[2048,320000]]) {
    const b=fs.readFileSync(path.join(root,'assets/fieldbook',`home-inspection-only-${width}.webp`));
    assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<max);
  }
  assert.doesNotMatch(file('admin/index.html'),/fieldbook-v1|fee-estimator-v1/);
});
test('inspection-only artwork retains the full-width, uncropped banner layout', () => {
  const css = file('css/fieldbook-home-v1.css');
  const heading = css.match(/\.hero\.fb-hero\.fb-banner\s*>\s*\.fb-banner-heading\s*\{([^}]*)\}/);
  assert.ok(heading, 'full-width banner heading rule is present');
  assert.match(heading[1], /width:\s*100%/);
  assert.match(heading[1], /max-width:\s*none/);
  assert.match(css, /\.fb-banner-heading img\s*\{[^}]*max-width:\s*none[^}]*height:\s*auto[^}]*aspect-ratio:\s*16\s*\/\s*9[^}]*object-fit:\s*contain/);
});

test('header wordmark is slightly larger at desktop and responsive breakpoints', () => {
  const css = file('css/fieldbook-v1.css');
  assert.match(css, /html \.header-inner \.logo-text \.zh\s*\{[^}]*font-size:\s*18px/);
  assert.match(css, /html \.header-inner \.logo-text \.en\s*\{[^}]*font-size:\s*10px/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{[\s\S]*?html \.header-inner \.logo-text \.zh\s*\{[^}]*font-size:\s*16px/);
  assert.match(css, /@media \(max-width: 768px\)\s*\{[\s\S]*?html \.header-inner \.logo-text \.en\s*\{[^}]*font-size:\s*8px/);
  assert.match(css, /@media \(max-width: 374px\)\s*\{[\s\S]*?html \.header-inner \.logo-text \.zh\s*\{[^}]*font-size:\s*14px/);
  assert.match(css, /@media \(max-width: 374px\)\s*\{[\s\S]*?html \.header-inner \.logo-text \.en\s*\{[^}]*font-size:\s*7px/);
});
