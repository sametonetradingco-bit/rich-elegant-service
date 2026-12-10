"""Render authorized homepage cases using Python's standard library only.

Data contract: a JSON array of objects. Only objects whose ``publishApproved``
value is exactly the boolean True are eligible. Each eligible object requires
``kind`` ("case" or "testimonial") and ``copy`` with all three locale keys:
zh-Hant, en, zh-Hans. Each locale requires title/finding for a case, or
quote/attribution for a testimonial. Case followUp is optional, but if supplied
must be nonempty text. All public fields are literal text, never HTML. Extra
metadata is ignored and is never rendered. No translation fallback is used.
Invalid approved copy raises ValueError even when it belongs to another locale.
An empty approved selection returns an empty string (no placeholder records).

Styling contract: existing section/container/section-header/card-grid/card
classes provide layout and responsive breakpoints. New classes are scoped below
.home-cases: .home-cases-grid, .home-case, .home-case--case,
.home-case--testimonial, .home-case-title, .home-case-finding,
.home-case-follow-up, .home-case-quote, and .home-case-attribution. The parent
may reset blockquote margins, use overflow-wrap:anywhere on cards, and use
white-space:pre-line on copy fields to preserve line breaks. No CSS or JS is
injected, and no animation class hides content before JavaScript runs.
"""

from collections.abc import Mapping
from html import escape
from urllib.parse import urlencode


LOCALES = ("zh-Hant", "en", "zh-Hans")
SECTION_TITLES = {
    "zh-Hant": "客戶個案與評語",
    "en": "Client cases and testimonials",
    "zh-Hans": "客户个案与评语",
}


def _text(copy, field, context):
    """Validate literal public text without interpreting HTML-like characters."""
    value = copy.get(field)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{context}.{field}: expected nonempty plain text")
    # Disallow invalid Unicode and non-text control characters; line breaks
    # and tabs remain valid literal copy and are not turned into HTML markup.
    if any((ord(char) < 32 and char not in "\t\n\r")
           or 127 <= ord(char) <= 159
           or 0xD800 <= ord(char) <= 0xDFFF for char in value):
        raise ValueError(f"{context}.{field}: invalid plain-text character")
    return value


def render_home_cases(entries, lang: str) -> str:
    """Return one escaped semantic section, or '' when nothing is approved.

    Raises ValueError for unsupported locales, a non-array input, or invalid
    required public data on any approved entry. Unapproved entries are omitted
    without inspecting their kind, translations, or other public fields.
    """
    if not isinstance(lang, str) or lang not in LOCALES:
        raise ValueError(f"Unsupported home-cases locale: {lang!r}")
    if not isinstance(entries, list):
        raise ValueError("home-cases: expected a JSON array")

    approved = []
    for index, entry in enumerate(entries):
        if not isinstance(entry, Mapping) or entry.get("publishApproved") is not True:
            continue
        context = f"home-cases[{index}]"
        kind = entry.get("kind")
        if kind not in ("case", "testimonial"):
            raise ValueError(f"{context}.kind: expected 'case' or 'testimonial'")
        copies = entry.get("copy")
        if not isinstance(copies, Mapping):
            raise ValueError(f"{context}.copy: expected all three locale objects")
        validated = {}
        for locale in LOCALES:
            localized = copies.get(locale)
            location = f"{context}.copy.{locale}"
            if not isinstance(localized, Mapping):
                raise ValueError(f"{location}: expected a locale object")
            fields = ("title", "finding") if kind == "case" else ("quote", "attribution")
            validated[locale] = {
                field: _text(localized, field, location) for field in fields
            }
            if kind == "case" and "followUp" in localized:
                validated[locale]["followUp"] = _text(localized, "followUp", location)
        approved.append((kind, validated[lang]))

    if not approved:
        return ""

    lines = [
        '<section class="section home-cases" id="client-cases" aria-labelledby="client-cases-title">',
        '  <div class="container">',
        '    <div class="section-header">',
        f'      <h2 id="client-cases-title">{escape(SECTION_TITLES[lang], quote=True)}</h2>',
        '    </div>',
        '    <div class="card-grid home-cases-grid">',
    ]
    for kind, copy in approved:
        text = {field: escape(value, quote=True) for field, value in copy.items()}
        lines.append(f'      <article class="card home-case home-case--{kind}">')
        if kind == "case":
            lines.extend([
                f'        <h3 class="home-case-title">{text["title"]}</h3>',
                f'        <p class="home-case-finding">{text["finding"]}</p>',
            ])
            if "followUp" in text:
                lines.append(f'        <p class="home-case-follow-up">{text["followUp"]}</p>')
        else:
            lines.extend([
                '        <blockquote class="home-case-quote">',
                f'          <p>{text["quote"]}</p>',
                '        </blockquote>',
                f'        <p class="home-case-attribution">{text["attribution"]}</p>',
            ])
        lines.append('      </article>')
    lines.extend(['    </div>', '  </div>', '</section>'])
    return "\n".join(lines) + "\n"


# Invitation copy is site-owned, not a customer record or consent to publication.
EXPERIENCE_COPY = {
    "zh-Hant": {
        "title": "客戶驗樓分享",
        "invitation": "搵雅博驗過樓？歡迎分享你嘅新樓收樓、二手樓驗樓或裝修驗收經驗。我哋只會喺得到你同意後，先喺網站刊登。",
        "action": "用 WhatsApp 分享驗樓經驗",
        "prefill": "你好，我想分享搵雅博驗樓嘅經驗。",
    },
    "en": {
        "title": "Client inspection experiences",
        "invitation": "Had an inspection with Rich Elegant? Share your experience of a new flat handover, resale home or renovation inspection. We will only publish it on our website with your permission.",
        "action": "Share your inspection experience on WhatsApp",
        "prefill": "Hello, I would like to share my inspection experience with Rich Elegant.",
    },
    "zh-Hans": {
        "title": "客户验房分享",
        "invitation": "找雅博验过房？欢迎分享您的新房交付、二手房验房或装修验收经历。我们只会在征得您同意后，才在网站上刊登。",
        "action": "通过 WhatsApp 分享验房经历",
        "prefill": "您好，我想分享找雅博验房的经历。",
    },
}
BUSINESS_WHATSAPP = "https://wa.me/85264127082"


def render_home_experiences(entries, lang: str) -> str:
    """Compose one labelled section with the invitation and any approved cards.

    render_home_cases retains its strict validation and empty-string contract.
    The empty state contains no grid, article, quote, or placeholder record.
    WhatsApp only opens a localized unsent draft; display permission is separate.
    """
    records = render_home_cases(entries, lang)
    copy = EXPERIENCE_COPY[lang]
    title = escape(copy["title"], quote=True)
    href = escape(BUSINESS_WHATSAPP + "?" + urlencode({"text": copy["prefill"]}), quote=True)
    invitation = "\n".join([
        '    <div class="home-experience-invitation">',
        f'      <p>{escape(copy["invitation"], quote=True)}</p>',
        f'      <a class="home-experience-share" href="{href}">{escape(copy["action"], quote=True)}</a>',
        '    </div>',
    ]) + "\n"
    if records:
        # Compose the renderer's known section shell, not a second nested section.
        records = records.replace(escape(SECTION_TITLES[lang], quote=True), title, 1)
        return records.removesuffix('  </div>\n</section>\n') + invitation + '  </div>\n</section>\n'
    return "\n".join([
        '<section class="section home-cases" id="client-cases" aria-labelledby="client-cases-title">',
        '  <div class="container">',
        '    <div class="section-header">',
        f'      <h2 id="client-cases-title">{title}</h2>',
        '    </div>',
    ]) + "\n" + invitation + '  </div>\n</section>\n'
