"""Homepage renderer tests using deliberately obvious, non-customer fixtures."""

from copy import deepcopy
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import importlib.util
import unittest

try:
    from .home_cases import EXPERIENCE_COPY, render_home_cases, render_home_experiences
except ImportError:
    from home_cases import EXPERIENCE_COPY, render_home_cases, render_home_experiences


LOCALES = ("zh-Hant", "en", "zh-Hans")
TITLES = {
    "zh-Hant": "客戶個案與評語",
    "en": "Client cases and testimonials",
    "zh-Hans": "客户个案与评语",
}


def fixture(kind="case", follow_up=True):
    fields = ("title", "finding") if kind == "case" else ("quote", "attribution")
    copies = {
        lang: {field: f"FIXTURE-ONLY-{kind}-{lang}-{field}" for field in fields}
        for lang in LOCALES
    }
    if kind == "case" and follow_up:
        for lang in LOCALES:
            copies[lang]["followUp"] = f"FIXTURE-ONLY-case-{lang}-followUp"
    return {"publishApproved": True, "kind": kind, "copy": copies}


class Tags(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.starts = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.starts.append((tag, dict(attrs)))


class HomeCasesTests(unittest.TestCase):
    def test_empty_selection_has_no_section_or_placeholder(self):
        for lang in LOCALES:
            with self.subTest(lang=lang):
                self.assertEqual(render_home_cases([], lang), "")

    def test_only_boolean_true_approves_and_unapproved_copy_is_not_validated(self):
        for flag in (None, False, "true", "True", "false", "", 0, 1, [], {}):
            entry = {"publishApproved": flag, "kind": "INVALID-FIXTURE", "copy": "PRIVATE-FIXTURE"}
            for lang in LOCALES:
                with self.subTest(flag=flag, lang=lang):
                    self.assertEqual(render_home_cases([entry], lang), "")
        for lang in LOCALES:
            self.assertEqual(render_home_cases([
                {"kind": "INVALID-FIXTURE", "copy": "PRIVATE-MISSING-APPROVAL"},
                None, "PRIVATE-NON-OBJECT-FIXTURE", 1, [],
            ], lang), "")
            self.assertIn("FIXTURE-ONLY", render_home_cases([fixture()], lang))

    def test_locales_section_heading_and_mixed_kinds(self):
        entries = [fixture(), fixture("testimonial"), fixture(follow_up=False)]
        for lang in LOCALES:
            with self.subTest(lang=lang):
                html = render_home_cases(entries, lang)
                tags = Tags(html).starts
                sections = [attrs for tag, attrs in tags if tag == "section"]
                self.assertEqual(len(sections), 1)
                self.assertEqual(sections[0]["id"], "client-cases")
                self.assertEqual(sections[0]["aria-labelledby"], "client-cases-title")
                headings = [attrs for tag, attrs in tags if tag == "h2"]
                self.assertEqual(headings, [{"id": "client-cases-title"}])
                self.assertIn(f'<h2 id="client-cases-title">{TITLES[lang]}</h2>', html)
                articles = [attrs for tag, attrs in tags if tag == "article"]
                self.assertEqual(len(articles), 3)
                for attrs, kind in zip(articles, ("case", "testimonial", "case")):
                    self.assertIn(f"home-case--{kind}", attrs["class"].split())
                self.assertEqual(sum(tag == "h3" for tag, _ in tags), 2)
                self.assertEqual(sum(tag == "blockquote" for tag, _ in tags), 1)
                self.assertEqual(html.count('class="home-case-follow-up"'), 1)
                self.assertLess(html.index(entries[0]["copy"][lang]["title"]),
                                html.index(entries[1]["copy"][lang]["quote"]))
                for entry in entries:
                    for value in entry["copy"][lang].values():
                        self.assertIn(value, html)
                    for other in LOCALES:
                        if other != lang:
                            for value in entry["copy"][other].values():
                                self.assertNotIn(value, html)

    def test_unapproved_content_and_private_metadata_never_leak(self):
        approved = fixture()
        approved["internalNotes"] = "PRIVATE-APPROVED-METADATA-FIXTURE"
        approved["copy"]["en"]["internalNotes"] = "PRIVATE-LOCALIZED-METADATA-FIXTURE"
        entries = [approved]
        for flag in (None, False, "true", 1):
            entry = fixture("testimonial")
            entry["publishApproved"] = flag
            for localized in entry["copy"].values():
                for field in localized:
                    localized[field] = "PRIVATE-UNAPPROVED-FIXTURE"
            entries.append(entry)
        missing = deepcopy(entries[-1])
        del missing["publishApproved"]
        entries.append(missing)
        for lang in LOCALES:
            html = render_home_cases(entries, lang)
            self.assertIn(approved["copy"][lang]["title"], html)
            self.assertNotIn("PRIVATE-", html)
            self.assertNotIn("home-case--testimonial", html)
            self.assertEqual(html.count("<article "), 1)

    def test_every_public_field_is_escaped_as_literal_text(self):
        payload = 'FIXTURE-ONLY <script>alert("NOT-REAL")</script> & "quoted" \'single\' <img src=x onerror=FIXTURE>'
        for kind in ("case", "testimonial"):
            entry = fixture(kind)
            for localized in entry["copy"].values():
                for field in localized:
                    localized[field] = payload + "-" + field
            for lang in LOCALES:
                with self.subTest(kind=kind, lang=lang):
                    html = render_home_cases([entry], lang)
                    for value in entry["copy"][lang].values():
                        self.assertIn(escape(value, quote=True), html)
                        self.assertNotIn(value, html)
                    self.assertFalse(any(tag in ("script", "img") for tag, _ in Tags(html).starts))

    def test_malformed_approved_records_raise(self):
        malformed = [
            {"publishApproved": True},
            {"publishApproved": True, "kind": "unknown", "copy": {}},
            {"publishApproved": True, "kind": "case"},
            {"publishApproved": True, "kind": "case", "copy": []},
            {"publishApproved": True, "kind": "testimonial", "copy": None},
        ]
        for entry in malformed:
            for lang in LOCALES:
                with self.subTest(entry=entry, lang=lang):
                    with self.assertRaises(ValueError):
                        render_home_cases([entry], lang)

    def test_all_approved_locales_are_validated_even_when_not_requested(self):
        for kind in ("case", "testimonial"):
            for bad_locale in LOCALES:
                for replacement in (None, [], "INVALID-LOCALE-FIXTURE", {}):
                    entry = fixture(kind)
                    entry["copy"][bad_locale] = replacement
                    for requested in LOCALES:
                        with self.subTest(kind=kind, bad_locale=bad_locale,
                                          replacement=replacement, requested=requested):
                            with self.assertRaises(ValueError):
                                render_home_cases([entry], requested)
                entry = fixture(kind)
                del entry["copy"][bad_locale]
                for requested in LOCALES:
                    with self.assertRaises(ValueError):
                        render_home_cases([entry], requested)

    def test_required_fields_and_optional_follow_up_are_validated_in_all_locales(self):
        for kind in ("case", "testimonial"):
            fields = ("title", "finding", "followUp") if kind == "case" else ("quote", "attribution")
            for bad_locale in LOCALES:
                for field in fields:
                    for invalid in (None, "", " \t\n", False, 1, [], {}, "FIXTURE\x00", "FIXTURE\x7f", "FIXTURE\ud800"):
                        entry = fixture(kind)
                        entry["copy"][bad_locale][field] = invalid
                        for requested in LOCALES:
                            with self.subTest(kind=kind, bad_locale=bad_locale,
                                              field=field, invalid=repr(invalid), requested=requested):
                                with self.assertRaises(ValueError):
                                    render_home_cases([entry], requested)
                    if field != "followUp":
                        entry = fixture(kind)
                        del entry["copy"][bad_locale][field]
                        for requested in LOCALES:
                            with self.assertRaises(ValueError):
                                render_home_cases([entry], requested)

    def test_invalid_approved_record_is_not_hidden_by_valid_or_unapproved_entries(self):
        invalid = fixture("testimonial")
        del invalid["copy"]["zh-Hans"]["attribution"]
        for lang in LOCALES:
            with self.assertRaises(ValueError):
                render_home_cases([fixture(), {"publishApproved": False}, invalid], lang)

    def test_unsupported_locale_and_non_array_input_raise_even_when_empty(self):
        for lang in (None, "", "zh", "zh-Hant-HK", "EN", "fr", [], 1):
            with self.subTest(lang=lang):
                with self.assertRaises(ValueError):
                    render_home_cases([], lang)
        for entries in (None, {}, (), "[]", False):
            for lang in LOCALES:
                with self.subTest(entries=entries, lang=lang):
                    with self.assertRaises(ValueError):
                        render_home_cases(entries, lang)


class HomeExperiencesTests(unittest.TestCase):
    def assert_shell_and_draft(self, html, lang):
        tags = Tags(html).starts
        sections = [attrs for tag, attrs in tags if tag == "section"]
        self.assertEqual(sections, [{"class": "section home-cases", "id": "client-cases",
                                     "aria-labelledby": "client-cases-title"}])
        self.assertEqual(sum(tag == "h2" for tag, _ in tags), 1)
        self.assertIn(f'<h2 id="client-cases-title">{EXPERIENCE_COPY[lang]["title"]}</h2>', html)
        links = [attrs for tag, attrs in tags if tag == "a"]
        self.assertEqual(len(links), 1)
        self.assertEqual(links[0]["class"], "home-experience-share")
        href = urlsplit(links[0]["href"])
        self.assertEqual((href.scheme, href.netloc, href.path),
                         ("https", "wa.me", "/85264127082"))
        self.assertEqual(parse_qs(href.query), {"text": [EXPERIENCE_COPY[lang]["prefill"]]})
        self.assertNotIn("target", links[0])
        self.assertIn(escape(EXPERIENCE_COPY[lang]["action"]), html)
        self.assertIn(escape(EXPERIENCE_COPY[lang]["invitation"]), html)
        self.assertFalse(any(tag in ("script", "img", "form") for tag, _ in tags))
        self.assertNotIn("onclick", html)
        self.assertNotIn("aria-hidden", html)
        self.assertNotIn("fade-in", html)

    def test_empty_invitation_is_visible_without_placeholder_records(self):
        for lang in LOCALES:
            html = render_home_experiences([], lang)
            self.assert_shell_and_draft(html, lang)
            self.assertEqual(render_home_cases([], lang), "")
            for forbidden in ("home-cases-grid", "<article", "<blockquote", "<h3", "FIXTURE",
                              "testimonial", "coming soon", "rating", "badge"):
                self.assertNotIn(forbidden, html)
            self.assertEqual(html.count("</div>"), 3)

    def test_unapproved_records_only_produce_the_same_invitation(self):
        for lang in LOCALES:
            entries = [{"publishApproved": flag, "kind": "INVALID", "copy": "PRIVATE"}
                       for flag in (None, False, "true", 1)]
            self.assertEqual(render_home_experiences(entries, lang), render_home_experiences([], lang))

    def test_approved_cards_and_invitation_share_one_section(self):
        entries = [fixture(), fixture("testimonial")]
        entries.append({"publishApproved": False, "copy": "PRIVATE-UNAPPROVED"})
        for lang in LOCALES:
            html = render_home_experiences(entries, lang)
            self.assert_shell_and_draft(html, lang)
            self.assertEqual(html.count("<article "), 2)
            self.assertEqual(html.count("<blockquote "), 1)
            self.assertEqual(html.count('class="card-grid home-cases-grid"'), 1)
            self.assertNotIn("PRIVATE", html)
            self.assertNotIn(TITLES[lang], html)
            self.assertLess(html.index("</article>"), html.index('class="home-experience-invitation"'))
            for entry in entries[:2]:
                for value in entry["copy"][lang].values():
                    self.assertIn(value, html)
                for other in LOCALES:
                    if other != lang:
                        for value in entry["copy"][other].values():
                            self.assertNotIn(value, html)

    def test_composition_preserves_record_validation_and_escaping(self):
        invalid = fixture()
        del invalid["copy"]["zh-Hans"]["finding"]
        for lang in LOCALES:
            with self.assertRaises(ValueError):
                render_home_experiences([invalid], lang)
            entry = fixture("testimonial")
            payload = '<script>PRIVATE & "quoted"</script>'
            for copy in entry["copy"].values():
                copy["quote"] = payload
            html = render_home_experiences([entry], lang)
            self.assertIn(escape(payload, quote=True), html)
            self.assertNotIn(payload, html)
        for lang in (None, "EN", "zh", [], 1):
            with self.assertRaises(ValueError):
                render_home_experiences([], lang)
        with self.assertRaises(ValueError):
            render_home_experiences({}, "en")

    def test_builder_strips_generated_slot_and_css_before_localization(self):
        spec = importlib.util.spec_from_file_location("build_locales", Path(__file__).with_name("build-locales.py"))
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        source = builder.source("index")
        self.assertEqual(source.count(builder.CASES_SLOT), 1)
        self.assertNotIn("home-experience-share", source)
        self.assertNotIn("home-cases-v1.css", source)
        self.assertNotIn("client-cases-title", source)
        # In-memory empty/approved/withdrawn builds; never write fixtures to data.
        for lang in LOCALES:
            base = builder.decorate(source, "index", lang)
            for entries in ([], [fixture(), fixture("testimonial")], []):
                html = builder.add_home_cases(base, entries, lang)
                self.assertEqual(html.count(builder.CASES_BEGIN), 1)
                self.assertEqual(html.count(builder.CASES_END), 1)
                self.assertEqual(html.count("home-cases-v1.css"), 1)
                self.assertEqual(html.count('id="client-cases-title"'), 1)
                self.assertEqual(html.count('class="home-experience-share"'), 1)
            with self.assertRaises(ValueError):
                builder.add_home_cases(base.replace(builder.CASES_SLOT, ""), [], lang)
            with self.assertRaises(ValueError):
                builder.add_home_cases(base + builder.CASES_SLOT, [], lang)


if __name__ == "__main__":
    unittest.main()
