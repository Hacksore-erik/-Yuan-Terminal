import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path

FEEDS = {
    "finam": "https://www.finam.ru/analysis/conews/rsspoint/",
    "smartlab": "https://smart-lab.ru/allnews/rss/",
}
OUT = Path("news-feed.json")

def local_name(tag):
    return tag.rsplit("}", 1)[-1].lower()

def child_text(node, names):
    names = {n.lower() for n in names}
    for child in list(node):
        if local_name(child.tag) in names:
            text = "".join(child.itertext()).strip()
            if text:
                return text
    return ""

def parse_date(value):
    value = (value or "").strip()
    if not value:
        return ""
    try:
        return parsedate_to_datetime(value).astimezone(timezone.utc).isoformat()
    except Exception:
        pass
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc).isoformat()
    except Exception:
        return value

def fetch_feed(key, url):
    request = urllib.request.Request(url, headers={
        "User-Agent": "Mozilla/5.0 (compatible; YuanTerminalNews/1.0)",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
        "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.7",
    })
    with urllib.request.urlopen(request, timeout=20) as response:
        raw = response.read()
        if response.status != 200:
            raise RuntimeError("HTTP " + str(response.status))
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
        pub_date = child_text(node, ["pubdate", "published", "updated", "date"])
        items.append({
            "title": title,
            "description": re.sub(r"\s+", " ", description)[:2500],
            "link": link,
            "pubDate": parse_date(pub_date),
        })
    if not items:
        raise RuntimeError("RSS/Atom returned no readable items")
    return {"ok": True, "items": items[:150], "count": len(items)}

def main():
    previous = {}
    if OUT.exists():
        try:
            previous = json.loads(OUT.read_text(encoding="utf-8")).get("sources", {})
        except Exception:
            pass
    sources = {}
    for key, url in FEEDS.items():
        try:
            sources[key] = fetch_feed(key, url)
            print(key + ": loaded " + str(sources[key]["count"]))
        except Exception as exc:
            old = previous.get(key, {})
            sources[key] = {
                "ok": bool(old.get("items")),
                "items": old.get("items", []),
                "count": len(old.get("items", [])),
                "error": str(exc)[:400],
                "stale": bool(old.get("items")),
            }
            print(key + ": ERROR " + str(exc))
    payload = {"updatedAt": datetime.now(timezone.utc).isoformat(), "sources": sources}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

if __name__ == "__main__":
    main()
