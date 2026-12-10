const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const file = f => fs.readFileSync(path.join(root, f),'utf8');
const pages = ['index','services','pricing','process','faq','about','articles','not-found'];
for (const prefix of ['', 'en/', 'zh-hans/']) {
  test(`${prefix || 'Traditional'} uses the public field guide on every page, loads page assets only as needed`, () => {
    for(const page of pages) {
      const html = file(prefix + page + '.html');
      assert.equal((html.match(/href="\/css\/fieldbook-v1.css"/g)||[]).length,1);
      assert.ok(html.indexOf('href="/css/brand-system-v1.css"') < html.indexOf('href="/css/fieldbook-v1.css"'));
      assert.equal(html.includes('href="/css/fieldbook-home-v1.css"'),page==='index');
      assert.equal(html.includes('src="/js/fee-estimator-v1.js"'),page==='pricing');
    }
  });
  test(`${prefix || 'Traditional'} has a single supplied cover image, clear terms and an accessible inspection scope`, () => {
    const html=file(prefix+'index.html');
    assert.match(html, /<h1\b[^>]*>[\s\S]*?<a\b[^>]*>[\s\S]*?<img\b[^>]*alt="[^"]+"[^>]*>[\s\S]*?<\/a>[\s\S]*?<\/h1>/);
    assert.match(html, /sizes="100vw"/);
    assert.doesNotMatch(html, /class="(?:hero-copy|hero-badge|hero-title-line|fb-plate)"/);
    assert.equal((html.match(/<img\b[^>]*src="[^"]*home-inspection-[^"]*"/g)||[]).length,1);
    assert.doesNotMatch(html,/apartment-(480|960)\.webp|fb-inspection-photo/);
    assert.match(html,/home-inspection-640\.webp 640w, \/assets\/fieldbook\/home-inspection-1280\.webp 1280w, \/assets\/fieldbook\/home-inspection-2048\.webp 2048w/);
    assert.equal((html.match(/class="fb-fact"/g)||[]).length,3);
    assert.match(html,/HK\$1,500/); assert.match(html,/id="inspection-scope"/);
    assert.match(html,/id="field-scope-title"/); assert.doesNotMatch(html,/class="hero-stats"|id="inspection-examples"/);
    assert.ok(html.includes('https://wa.me/85264127082'));
  });
  test(`${prefix || 'Traditional'} each chapter index jumps to a real section on the same page`, () => {
    for(const page of ['services','faq','about']) {
      const html=file(prefix+page+'.html');
      const nav=html.match(/<nav\b[^>]*class="fb-index"[^>]*>([\s\S]*?)<\/nav>/);
      assert.ok(nav); const ids=Array.from(nav[1].matchAll(/href="#([\w-]+)"/g),m=>m[1]);
      assert.equal(ids.length,page==='about'?3:4);for(const id of ids) assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
    }
  });
}
test('supplied inspection photo is a responsive, lightweight local WebP asset and never loaded by admin',()=>{
  for(const [width,max] of [[640,65000],[1280,150000],[2048,320000]]) {
    const b=fs.readFileSync(path.join(root,'assets/fieldbook',`home-inspection-${width}.webp`));
    assert.equal(b.toString('ascii',8,12),'WEBP');assert.ok(b.length<max);
  }
  assert.doesNotMatch(file('admin/index.html'),/fieldbook-v1|fee-estimator-v1/);
});
