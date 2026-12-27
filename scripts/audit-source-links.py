"""Check public recipe attribution links against Wikimedia page IDs.

Run from any directory with Python 3. Network access is required for --live.
Only public catalog metadata is sent to Wikimedia. Rate limits are retried.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import time
import unicodedata
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
HOSTS = {"pl.wikibooks.org", "pl.wikisource.org"}


def normalized_url(value):
    parsed = urllib.parse.urlparse(value)
    return (parsed.scheme, parsed.hostname,
            unicodedata.normalize("NFC", urllib.parse.unquote(parsed.path)).replace(" ", "_"))


def source_rows():
    for path in sorted((ROOT / "data").glob("recipes-*.json")):
        yield from json.loads(path.read_text(encoding="utf-8"))


def query_pages(host, ids):
    params = urllib.parse.urlencode(dict(action="query", prop="info", inprop="url",
                                         pageids="|".join(ids), format="json", formatversion=2))
    request = urllib.request.Request("https://" + host + "/w/api.php?" + params,
                                    headers={"User-Agent": "ChiChakunamAttributionAudit/1.0 (public recipe link maintenance)"})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=40) as response:
                return json.load(response)["query"]["pages"]
        except (OSError, ValueError, KeyError):
            if attempt == 5:
                raise
            time.sleep(min(60, 3 * 2 ** attempt))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="Verify page IDs with Wikimedia")
    args = parser.parse_args()
    groups = collections.defaultdict(list)
    digest = hashlib.sha256()
    errors = []
    count = 0
    for recipe in source_rows():
        count += 1
        source = recipe.get("source", {})
        url = urllib.parse.urlparse(source.get("url", ""))
        history = urllib.parse.urlparse(source.get("history", ""))
        ids = urllib.parse.parse_qs(history.query).get("curid", [])
        if (url.scheme != "https" or history.scheme != "https" or url.hostname not in HOSTS
                or history.hostname != url.hostname or history.path != "/w/index.php"
                or len(ids) != 1 or not ids[0].isdigit()):
            errors.append(str(recipe.get("id")) + ": invalid source metadata")
            continue
        groups[url.hostname].append((recipe["id"], ids[0], source["url"]))
        digest.update((recipe["id"] + "|" + source["url"] + "|" + source["history"] + "\n").encode())
    if not count:
        errors.append("No catalog files found")
    if args.live:
        for host, rows in groups.items():
            ids = sorted({row[1] for row in rows})
            pages = {}
            for start in range(0, len(ids), 50):
                chunk = query_pages(host, ids[start:start + 50])
                pages.update({str(p.get("pageid")): p for p in chunk})
                time.sleep(2)
            for recipe_id, page_id, url in rows:
                page = pages.get(page_id, {})
                if not page.get("fullurl") or normalized_url(url) != normalized_url(page["fullurl"]):
                    errors.append(recipe_id + ": missing or mismatched page")
    print(json.dumps({"recipes": count, "live": args.live,
                      "source_metadata_sha256": digest.hexdigest(), "errors": errors}, indent=2))
    raise SystemExit(bool(errors))


if __name__ == "__main__":
    main()
