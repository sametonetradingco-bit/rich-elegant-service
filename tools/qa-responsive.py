"""Read-only responsive checks. Usage: python3 tools/qa-responsive.py ORIGIN OUTPUT.json
Requires Python Playwright, WebKit, and Chromium. No contact or form is sent.
"""
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


def run(origin, result):
    with sync_playwright() as pw:
        for mobile, engine in [(False, pw.chromium), (True, pw.webkit)]:
            browser = engine.launch(**({} if mobile else {'executable_path': os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), 'args': ['--no-sandbox']}))
            for prefix in ('/', '/en/', '/zh-hans/'):
                page = browser.new_page(viewport={'width': 390 if mobile else 1440, 'height': 844 if mobile else 900}, is_mobile=mobile, has_touch=mobile, reduced_motion='reduce')
                page.set_default_timeout(9000)
                row = {'engine': engine.name, 'locale_path': prefix, 'page_errors': []}
                result.append(row)
                page.on('pageerror', lambda error: row['page_errors'].append(str(error)))
                def go(path):
                    response = page.goto(origin + prefix + path, wait_until='load', timeout=25000)
                    assert response.status in ((404,) if path == 'not-found.html' else (200, 304)), (path, response.status)
                    page.evaluate('document.fonts.ready')
                def is_active(s):
                    return page.locator(s).evaluate('e => e === document.activeElement')
                go('')
                if mobile:
                    fact = page.locator('.fb-fact:last-child strong')
                    row['deadline_lines'] = fact.evaluate('e=>Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight))')
                    assert row['deadline_lines'] == 1, row
                    row['footer_target_min_px'] = page.locator('.site-footer .footer-col a').evaluate_all('es=>Math.min(...es.map(e=>e.getBoundingClientRect().height))')
                    assert row['footer_target_min_px'] >= 44, row
                    toggle = page.locator('.menu-toggle')
                    toggle.focus(); page.keyboard.press('Enter'); page.keyboard.press('Tab')
                    assert is_active('.main-nav a:first-child')
                    page.keyboard.press('Shift+Tab'); assert is_active('.menu-toggle') and toggle.get_attribute('aria-expanded') == 'false'
                    page.keyboard.press('Enter'); page.keyboard.press('Tab'); page.keyboard.press('Escape'); assert is_active('.menu-toggle')
                    page.keyboard.press('Enter'); page.keyboard.press('Tab')
                    for _ in range(page.locator('.main-nav a').count()): page.keyboard.press('Tab')
                    assert is_active('.language-picker > summary') and toggle.get_attribute('aria-expanded') == 'false'
                    row['keyboard_menu'] = 'entry / reverse / Escape / exit passed'
                for path, anchor in [('services.html', '#new'), ('pricing.html', '#payment'), ('about.html', '#company')]:
                    go(path + anchor)
                    gap = page.locator(anchor).evaluate("e=>{e.scrollIntoView({block:'start',behavior:'instant'});return e.getBoundingClientRect().top-document.querySelector('.site-header').getBoundingClientRect().bottom}")
                    row.setdefault('anchor_clearance_px', {})[anchor] = round(gap, 2)
                    assert 14 <= gap <= 35, (path, gap)
                go('pricing.html'); page.select_option('#fee-service', 'new'); area = page.locator('#fee-area'); area.fill('500')
                area.press('Enter'); assert page.locator('.fee-estimator__amount').inner_text() == 'HK$1,750'
                geom = "e=>{const r=e.getBoundingClientRect(),h=document.querySelector('header').getBoundingClientRect();return [r.top,r.bottom,h.bottom,innerHeight]}"
                for key, valid in [('success', True), ('error', False)]:
                    if not valid: area.fill('')
                    btn = page.locator('#fee-calculate'); btn.evaluate("e=>e.scrollIntoView({block:'end',behavior:'instant'})"); btn.click()
                    status = page.locator('#fee-status'); assert status.inner_text().strip()
                    r = status.evaluate(geom); assert r[0] >= r[2]-1 and r[1] <= r[3]+1, r
                    row.setdefault('calculator', {})[key] = [round(v, 2) for v in r]
                go('faq.html'); page.set_viewport_size({'width':1440, 'height':900}); page.locator('#report-turnaround .faq-question').click()
                heights = []
                for width in (390, 320, 844):
                    page.set_viewport_size({'width':width,'height':844 if width < 844 else 390})
                    a = page.locator('#report-turnaround .faq-answer'); r=a.evaluate('e=>[e.clientHeight,e.scrollHeight,e.hidden,getComputedStyle(e).maxHeight]')
                    assert r[0] > 0 and r[0] >= r[1]-1 and not r[2], (width,r)
                    heights.append([width, *r[:2]])
                row['faq_height_vs_content_px'] = heights
                go('not-found.html'); page.locator('main a').click(); assert urlsplit(page.url).path == prefix
                assert not row['page_errors'], row
                row['passed'] = True; page.close()
            browser.close()


if __name__ == '__main__':
    origin, output = sys.argv[1:]; cases=[]
    try:
        run(origin.rstrip('/'), cases)
    finally:
        Path(output).write_text(json.dumps(cases, ensure_ascii=False, indent=2)+'\n')
    print('Passed', len(cases), 'browser/locale sets')
