import json
import re
import urllib.request
import urllib.error
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

FEEDS = {
    "finam": ["https://www.finam.ru/analysis/conews/rsspoint/"],
    "smartlab": [
        "https://smart-lab.ru/allnews/rss/",
        "https://smart-lab.ru/allnews/rss",
        "https://www.smart-lab.ru/allnews/rss/",
        "http://smart-lab.ru/allnews/rss/",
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
    try:
        dt = parsedate_to_datetime(value)
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return dt.astimezone(timezone.utc).isoformat()
    except Exception:
        return value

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

def fetch_one(url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7",
        "Referer": "https://smart-lab.ru/",
    })
    with urllib.request.urlopen(request, timeout=18) as response:
        raw = response.read()
        if response.status != 200:
            raise RuntimeError("HTTP " + str(response.status))
    return parse_xml(raw)

def fetch_feed(key, urls, previous):
    errors = []
    for url in urls:
        try:
            items = fetch_one(url)
            print(key + ": loaded " + str(len(items)) + " via " + url)
            return {"ok": True, "items": items, "count": len(items), "endpoint": url, "stale": False, "error": ""}
        except Exception as exc:
            errors.append(url + " → " + str(exc))
    old = previous.get(key, {})
    old_items = old.get("items", [])
    error = " | ".join(errors)[-900:]
    print(key + ": ERROR " + error)
    return {
        "ok": bool(old_items),
        "items": old_items,
        "count": len(old_items),
        "stale": bool(old_items),
        "error": error,
        "endpoint": old.get("endpoint", ""),
    }

def main():
    previous = {}
    if OUT.exists():
        try:
            previous = json.loads(OUT.read_text(encoding="utf-8")).get("sources", {})
        except Exception:
            pass
    sources = {key: fetch_feed(key, urls, previous) for key, urls in FEEDS.items()}
    OUT.write_text(json.dumps({
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "sources": sources,
    }, ensure_ascii=False, indent=2), encoding="utf-8")

if __name__ == "__main__":
    main()
