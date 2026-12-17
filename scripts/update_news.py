import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urljoin

FEEDS = {
    "finam": ["https://www.finam.ru/analysis/conews/rsspoint/"],
    "smartlab": [
        "https://smart-lab.ru/mobile/allnews/",
        "https://smart-lab.ru/mobile/news/",
        "https://smart-lab.ru/allnews/rss/",
        "https://smart-lab.ru/news/",
        "https://smart-lab.ru/allnews/",
        "https://smart-lab.ru/news/rss/",
    ],
}
OUT = Path("news-feed.json")

def local_name(tag):
    return tag.rsplit("}", 1)[-1].lower()

def child_text(node, names):
    names = {n.lower() for n in names}
    for child in list(node):
        if local_name(child.tag) in names:
            value = "".join(child.itertext()).strip()
            if value:
                return value
    return ""

def parse_date(value):
    value = (value or "").strip()
    if not value:
        return ""
    relative = re.search(r"(?i)(сегодня|вчера)\s*(?:в|,)?\s*(\d{1,2}:\d{2})", value)
    if relative or re.fullmatch(r"\d{1,2}:\d{2}", value):
        now = datetime.now(timezone(timedelta(hours=3)))
        token = relative.group(2) if relative else value
        hour, minute = map(int, token.split(":"))
        day = 1 if relative and relative.group(1).lower() == "вчера" else 0
        stamp = now.replace(hour=hour, minute=minute, second=0, microsecond=0) - timedelta(days=day)
        return stamp.astimezone(timezone.utc).isoformat()
    try:
        return parsedate_to_datetime(value).astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    for fmt in ("%d.%m.%Y %H:%M", "%d.%m.%Y", "%Y-%m-%d %H:%M:%S"):
        try:
            return datetime.strptime(value, fmt).replace(tzinfo=timezone.utc).isoformat()
        except Exception:
            pass
    return ""

def parse_xml(raw):
    root = ET.fromstring(raw)
    nodes = [n for n in root.iter() if local_name(n.tag) in ("item", "entry")]
    items = []
    for node in nodes:
        title = child_text(node, ["title"])
        if not title:
            continue
        description = child_text(node, ["description", "summary", "encoded", "content"])
        link = ""
        for child in list(node):
            if local_name(child.tag) == "link":
                link = child.attrib.get("href") or (child.text or "").strip()
                if link:
                    break
        if not link:
            link = child_text(node, ["guid", "id"])
        items.append({
            "title": title,
            "description": re.sub(r"\s+", " ", description)[:2500],
            "link": link,
            "pubDate": parse_date(child_text(node, ["pubdate", "published", "updated", "date"])),
        })
    if not items:
        raise RuntimeError("RSS/Atom: не найдено ни одной записи")
    return items[:200]

class SmartLabParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.items = []
        self.anchor = None
        self.current_date = ""
        self.pending_date = ""

    def attach_date(self, stamp):
        if not stamp:
            return
        if self.anchor and not self.anchor.get("pubDate"):
            self.anchor["pubDate"] = stamp
        elif self.items and not self.items[-1].get("pubDate"):
            self.items[-1]["pubDate"] = stamp
        else:
            self.pending_date = stamp
        self.current_date = stamp

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag.lower() == "time":
            stamp = parse_date(attrs.get("datetime") or attrs.get("title") or "")
            if stamp:
                self.attach_date(stamp)
        if tag.lower() == "a":
            href = attrs.get("href", "")
            if re.search(r"/(?:blog|news|post)/[^\"?#]+", href):
                self.anchor = {
                    "href": href, "title": "", "depth": 1,
                    "pubDate": self.current_date or self.pending_date
                }
                self.pending_date = ""
            elif self.anchor:
                self.anchor["depth"] += 1
        elif self.anchor:
            self.anchor["depth"] += 1

    def handle_endtag(self, tag):
        if self.anchor:
            if tag.lower() == "a" and self.anchor["depth"] == 1:
                title = re.sub(r"\s+", " ", self.anchor["title"]).strip()
                if len(title) > 12 and title.lower() not in ("книжные рецензии", "новости", "все новости", "новости акций", "читать далее"):
                    self.items.append({
                        "title": title,
                        "description": "",
                        "link": urljoin("https://smart-lab.ru", self.anchor["href"]),
                        "pubDate": self.anchor.get("pubDate", "")
                    })
                self.anchor = None
            else:
                self.anchor["depth"] = max(1, self.anchor["depth"] - 1)

    def handle_data(self, data):
        if self.anchor:
            self.anchor["title"] += " " + data
            return
        match = re.search(
            r"(?i)(сегодня|вчера)\s*(?:в|,)?\s*(\d{1,2}:\d{2})|"
            r"(\d{1,2}[. ]\d{1,2}[. ]\d{4}\s+\d{1,2}:\d{2})",
            data
        )
        if match:
            raw = (match.group(1) + " в " + match.group(2)) if match.group(1) else match.group(3)
            self.attach_date(parse_date(raw))

def parse_smartlab_html(raw):
    text = raw.decode("utf-8", errors="replace")
    parser = SmartLabParser()
    parser.feed(text)
    # The all-news page is chronologically ordered. Keep article links only;
    # date is left blank when the page does not expose a machine-readable timestamp.
    dedup = {}
    for item in parser.items:
        dedup[item["link"]] = item
    items = list(dedup.values())
    if not items:
        raise RuntimeError("HTML fallback: не найдены ссылки на публикации")
    return items[:200]

def fetch_one(url, key):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, text/html, */*",
        "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7",
        "Referer": "https://smart-lab.ru/",
    })
    with urllib.request.urlopen(request, timeout=20) as response:
        raw = response.read()
        content_type = response.headers.get("Content-Type", "").lower()
        final_url = response.geturl()
    if "html" in content_type or raw.lstrip().lower().startswith((b"<!doctype html", b"<html")):
        if key == "smartlab":
            return parse_smartlab_html(raw), final_url
        raise RuntimeError("Получена HTML-страница вместо RSS")
    return parse_xml(raw), final_url

def fetch_feed(key, urls, previous):
    errors = []
    for url in urls:
        try:
            items, final_url = fetch_one(url, key)
            print(key + ": loaded " + str(len(items)) + " via " + final_url)
            return {"ok": True, "items": items, "count": len(items), "endpoint": final_url, "stale": False, "error": ""}
        except Exception as exc:
            errors.append(url + " → " + str(exc))
    old = previous.get(key, {})
    old_items = old.get("items", [])
    error = " | ".join(errors)[-900:]
    print(key + ": ERROR " + error)
    return {"ok": bool(old_items), "items": old_items, "count": len(old_items), "stale": bool(old_items), "error": error, "endpoint": old.get("endpoint", "")}

def main():
    previous = {}
    if OUT.exists():
        try:
            previous = json.loads(OUT.read_text(encoding="utf-8")).get("sources", {})
        except Exception:
            pass
    sources = {key: fetch_feed(key, urls, previous) for key, urls in FEEDS.items()}
    OUT.write_text(json.dumps({"updatedAt": datetime.now(timezone.utc).isoformat(), "sources": sources}, ensure_ascii=False, indent=2), encoding="utf-8")

if __name__ == "__main__":
    main()
