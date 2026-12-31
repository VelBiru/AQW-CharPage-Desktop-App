"""Local, read-only proxy for the public AQW CharPage and its Ruffle viewer."""

from __future__ import annotations

import json
import argparse
import os
import time
from collections import OrderedDict
from concurrent.futures import Future
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from html import unescape
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urljoin


ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8765
AQW = "https://account.aq.com"
USER_AGENT = "Mozilla/5.0 (compatible; AQWCharPageViewer/1.0)"
ITEM_PREVIEW_CACHE = OrderedDict()
ITEM_PREVIEW_CACHE_TIMES = {}
ITEM_PREVIEW_LOCK = threading.Lock()
ITEM_PREVIEW_INFLIGHT = {}
ITEM_PREVIEW_LIMIT = threading.BoundedSemaphore(4)
ITEM_PREVIEW_CACHE_LIMIT = 2048
ITEM_PREVIEW_CACHE_TTL = 30 * 24 * 60 * 60
ITEM_PREVIEW_CACHE_FILE = Path(os.environ.get("LOCALAPPDATA", str(Path.home() / "AppData" / "Local"))) / "AQWCharPageViewer" / "item-preview-cache.json"
ITEM_PREVIEW_SAVE_TIMER = None
ITEM_PREVIEW_SAVE_LOCK = threading.Lock()
VIEWER_PREFERENCES_FILE = Path(os.environ.get("LOCALAPPDATA", str(Path.home() / "AppData" / "Local"))) / "AQWCharPageViewer" / "viewer-preferences.json"
VIEWER_PREFERENCES_LOCK = threading.Lock()
THEME_OPTIONS = {"aqw-violet", "midnight-blue", "forest-dusk", "crimson-night", "warm-ivory", "arctic-white", "rose-paper", "mint-paper"}
VIEWER_PREFERENCES = {"characterHistory": [], "characterQueue": [], "renderer": "", "theme": "aqw-violet"}
ITEM_IMAGE_CACHE = OrderedDict()
ITEM_IMAGE_LOCK = threading.Lock()
ITEM_IMAGE_CACHE_BYTES = 0
ITEM_IMAGE_CACHE_LIMIT = 32 * 1024 * 1024
ITEM_IMAGE_ENTRY_LIMIT = 4 * 1024 * 1024


def _load_item_preview_cache():
    try:
        with ITEM_PREVIEW_CACHE_FILE.open("r", encoding="utf-8") as cache_file:
            saved_entries = json.load(cache_file)
    except (OSError, ValueError, TypeError):
        return
    if not isinstance(saved_entries, dict):
        return
    now = time.time()
    for key, entry in saved_entries.items():
        if not isinstance(key, str) or not isinstance(entry, dict):
            continue
        saved_at, payload = entry.get("savedAt"), entry.get("payload")
        if not isinstance(saved_at, (int, float)) or not isinstance(payload, dict):
            continue
        if now - saved_at > ITEM_PREVIEW_CACHE_TTL or saved_at > now + 300:
            continue
        ITEM_PREVIEW_CACHE[key] = payload
        ITEM_PREVIEW_CACHE_TIMES[key] = float(saved_at)
    while len(ITEM_PREVIEW_CACHE) > ITEM_PREVIEW_CACHE_LIMIT:
        old_key, _payload = ITEM_PREVIEW_CACHE.popitem(last=False)
        ITEM_PREVIEW_CACHE_TIMES.pop(old_key, None)


def _write_item_preview_cache():
    global ITEM_PREVIEW_SAVE_TIMER
    temporary = ITEM_PREVIEW_CACHE_FILE.with_suffix(".tmp")
    try:
        with ITEM_PREVIEW_SAVE_LOCK:
            with ITEM_PREVIEW_LOCK:
                ITEM_PREVIEW_SAVE_TIMER = None
                now = time.time()
                entries = {
                    key: {"savedAt": ITEM_PREVIEW_CACHE_TIMES.get(key, now), "payload": payload}
                    for key, payload in ITEM_PREVIEW_CACHE.items()
                    if now - ITEM_PREVIEW_CACHE_TIMES.get(key, now) <= ITEM_PREVIEW_CACHE_TTL
                }
            if not entries:
                ITEM_PREVIEW_CACHE_FILE.unlink(missing_ok=True)
                return
            ITEM_PREVIEW_CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
            with temporary.open("w", encoding="utf-8") as cache_file:
                json.dump(entries, cache_file, ensure_ascii=False, separators=(",", ":"))
            os.replace(temporary, ITEM_PREVIEW_CACHE_FILE)
    except OSError:
        try:
            temporary.unlink(missing_ok=True)
        except OSError:
            pass


def _schedule_item_preview_cache_save():
    global ITEM_PREVIEW_SAVE_TIMER
    with ITEM_PREVIEW_LOCK:
        if ITEM_PREVIEW_SAVE_TIMER is not None:
            ITEM_PREVIEW_SAVE_TIMER.cancel()
        ITEM_PREVIEW_SAVE_TIMER = threading.Timer(1.0, _write_item_preview_cache)
        ITEM_PREVIEW_SAVE_TIMER.daemon = True
        ITEM_PREVIEW_SAVE_TIMER.start()


_load_item_preview_cache()


def _clean_character_names(value, limit):
    if not isinstance(value, list):
        return []
    names, seen = [], set()
    for entry in value:
        if not isinstance(entry, str):
            continue
        name = entry.strip()[:25]
        normalized = name.casefold()
        if not name or normalized in seen:
            continue
        seen.add(normalized)
        names.append(name)
        if len(names) >= limit:
            break
    return names


def _load_viewer_preferences():
    try:
        with VIEWER_PREFERENCES_FILE.open("r", encoding="utf-8") as preferences_file:
            saved = json.load(preferences_file)
    except (OSError, ValueError, TypeError):
        return
    if not isinstance(saved, dict):
        return
    VIEWER_PREFERENCES["characterHistory"] = _clean_character_names(saved.get("characterHistory"), 20)
    VIEWER_PREFERENCES["characterQueue"] = _clean_character_names(saved.get("characterQueue"), 100)
    renderer = saved.get("renderer", "")
    if renderer in ("", "webgpu", "wgpu-webgl", "webgl", "canvas"):
        VIEWER_PREFERENCES["renderer"] = renderer
    theme = saved.get("theme", "aqw-violet")
    if theme in THEME_OPTIONS:
        VIEWER_PREFERENCES["theme"] = theme


def _save_viewer_preferences(saved):
    if not isinstance(saved, dict):
        return False
    renderer = saved.get("renderer", "")
    if renderer not in ("", "webgpu", "wgpu-webgl", "webgl", "canvas"):
        renderer = ""
    theme = saved.get("theme", "aqw-violet")
    if theme not in THEME_OPTIONS:
        theme = "aqw-violet"
    preferences = {
        "characterHistory": _clean_character_names(saved.get("characterHistory"), 20),
        "characterQueue": _clean_character_names(saved.get("characterQueue"), 100),
        "renderer": renderer,
        "theme": theme,
    }
    temporary = VIEWER_PREFERENCES_FILE.with_suffix(".tmp")
    try:
        with VIEWER_PREFERENCES_LOCK:
            VIEWER_PREFERENCES_FILE.parent.mkdir(parents=True, exist_ok=True)
            with temporary.open("w", encoding="utf-8") as preferences_file:
                json.dump(preferences, preferences_file, ensure_ascii=False, separators=(",", ":"))
            os.replace(temporary, VIEWER_PREFERENCES_FILE)
            VIEWER_PREFERENCES.update(preferences)
        return True
    except OSError:
        try:
            temporary.unlink(missing_ok=True)
        except OSError:
            pass
        return False


_load_viewer_preferences()


def allowed_image_url(url: str) -> bool:
    parts = urllib.parse.urlsplit(url)
    if parts.scheme not in ("http", "https"):
        return False
    if parts.hostname in ("aqwwiki.wdfiles.com", "i.imgur.com"):
        return True
    return parts.hostname == "game.aq.com" and parts.path.startswith("/game/gamefiles/badges/")


class WikiImageParser(HTMLParser):
    """Collect item artwork from the same wiki sections used by hover previews."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.direct_images = []
        self.tab_images = {"wiki-tab-0-0": [], "wiki-tab-0-1": []}
        self.collapsible_images = []
        self.page_links = []
        self.page_text = []
        self.category = ""
        self._reading_breadcrumb_link = False
        self._breadcrumb_parts = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        inside_page = any(element_id == "page-content" for _, element_id, _ in self.stack)
        if tag.lower() == "a" and inside_page:
            href = attributes.get("href", "").strip()
            if href:
                self.page_links.append(href)
        if tag.lower() == "a" and any(element_id == "breadcrumbs" for _, element_id, _ in self.stack):
            self._reading_breadcrumb_link = True
            self._breadcrumb_parts = []
        if tag.lower() == "img":
            source = (
                attributes.get("src")
                or attributes.get("data-src")
                or attributes.get("data-original")
                or attributes.get("data-image")
                or ""
            )
            if not source and attributes.get("srcset"):
                source = attributes["srcset"].split(",", 1)[0].strip().split(" ", 1)[0]
            ids = {element_id for _, element_id, _ in self.stack if element_id}
            classes = {class_name for _, _, class_names in self.stack for class_name in class_names}
            if self.stack and self.stack[-1][1] == "page-content":
                self.direct_images.append(source)
            for tab_id in self.tab_images:
                if tab_id in ids:
                    self.tab_images[tab_id].append(source)
            if "collapsible-block" in classes or "collapsible-block-content" in classes:
                self.collapsible_images.append(source)

        element_id = attributes.get("id", "")
        class_names = set(attributes.get("class", "").split())
        if tag.lower() not in {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag.lower(), element_id, class_names))

    def handle_endtag(self, tag):
        tag = tag.lower()
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break

    def handle_data(self, data):
        if any(element_id == "page-content" for _, element_id, _ in self.stack):
            self.page_text.append(data)
        if self._reading_breadcrumb_link:
            self._breadcrumb_parts.append(data)


class CharacterSummaryParser(HTMLParser):
    """Read the title and featured badges rendered in the public CharPage HTML."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.title = ""
        self._reading_title = False
        self._title_parts = []
        self.pinned_badges = []

    def _in_profile_card(self):
        return any(
            tag == "div" and {"card", "m-2", "m-lg-3"}.issubset(classes)
            for tag, _element_id, classes, _attrs in self.stack
        )

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = set(attributes.get("class", "").split())
        if tag.lower() == "h4" and self._in_profile_card() and any(
            "card-header" in ancestor_classes for _tag, _id, ancestor_classes, _attrs in self.stack
        ) and not self.title:
            self._reading_title = True
            self._title_parts = []
        if tag.lower() == "img" and self._in_profile_card():
            for ancestor_tag, _element_id, ancestor_classes, ancestor_attrs in reversed(self.stack):
                if ancestor_tag == "a" and {"m-1", "mx-md-2"}.issubset(ancestor_classes):
                    src = attributes.get("src") or attributes.get("data-src") or attributes.get("data-original") or ""
                    if src:
                        self.pinned_badges.append({
                            "name": attributes.get("alt", "").strip(),
                            "image": src.strip(),
                            "description": ancestor_attrs.get("data-bs-content", "").strip(),
                        })
                    break
        if tag.lower() not in {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}:
            self.stack.append((tag.lower(), attributes.get("id", ""), classes, attributes))

    def handle_data(self, data):
        if self._reading_title:
            self._title_parts.append(data)

    def handle_endtag(self, tag):
        tag = tag.lower()
        if tag == "h4" and self._reading_title:
            self.title = " ".join("".join(self._title_parts).split())
            self._reading_title = False
            self._title_parts = []
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break


class ViewerHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, _format, *args):
        # Log endpoint and status for startup diagnostics without logging names.
        if urllib.parse.urlsplit(self.path).path.startswith("/api/"):
            print(f"API request {self.command} {urllib.parse.urlsplit(self.path).path}", flush=True)
            return
        else:
            super().log_message(_format, *args)

    def end_headers(self):
        # Permit the local read-only proxy to serve the HTML viewer when it is
        # opened directly from disk (file:// pages use the opaque "null" origin).
        if self.headers.get("Origin") == "null":
            self.send_header("Access-Control-Allow-Origin", "null")
            self.send_header("Vary", "Origin")
        super().end_headers()

    def _json(self, status: int, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _fetch(self, url: str) -> bytes:
        request = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/json,*/*"},
        )
        with urllib.request.urlopen(request, timeout=25) as response:
            return response.read()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/cache/clear":
            global ITEM_IMAGE_CACHE_BYTES, ITEM_PREVIEW_SAVE_TIMER
            with ITEM_PREVIEW_SAVE_LOCK:
                with ITEM_PREVIEW_LOCK:
                    if ITEM_PREVIEW_SAVE_TIMER is not None:
                        ITEM_PREVIEW_SAVE_TIMER.cancel()
                        ITEM_PREVIEW_SAVE_TIMER = None
                    ITEM_PREVIEW_CACHE.clear()
                    ITEM_PREVIEW_CACHE_TIMES.clear()
                try:
                    ITEM_PREVIEW_CACHE_FILE.unlink(missing_ok=True)
                except OSError:
                    return self._json(500, {"error": "Could not remove the item preview cache file."})
            with ITEM_IMAGE_LOCK:
                ITEM_IMAGE_CACHE.clear()
                ITEM_IMAGE_CACHE_BYTES = 0
            return self._json(200, {"cleared": True})
        if path == "/api/preferences":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if length < 0 or length > 16_384:
                    return self._json(413, {"error": "Preferences payload is too large."})
                preferences = json.loads(self.rfile.read(length).decode("utf-8"))
            except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
                return self._json(400, {"error": "Invalid preferences payload."})
            if not _save_viewer_preferences(preferences):
                return self._json(500, {"error": "Could not save viewer preferences."})
            return self._json(200, VIEWER_PREFERENCES)
        if path != "/shutdown":
            return self._json(404, {"error": "Not found."})
        self.send_response(202)
        self.send_header("Content-Length", "0")
        self.end_headers()
        threading.Thread(target=self.server.shutdown, daemon=True).start()

    def _wiki_artwork(self, page_url: str, item_type: str, visited=None, depth=0):
        """Find artwork and rarity, following Wikidot disambiguation pages."""
        visited = visited or set()
        page_url = urllib.parse.urljoin("https://aqwwiki.wikidot.com/", page_url)
        parts = urllib.parse.urlsplit(page_url)
        if parts.scheme != "https" or parts.hostname != "aqwwiki.wikidot.com" or page_url in visited or depth > 4:
            return [], "", ""
        visited.add(page_url)

        page = self._fetch(page_url).decode("utf-8", errors="replace")
        parser = WikiImageParser()
        parser.feed(page)
        if parser.category in {"World", "Events", "Factions", "Game Menu", "Quests", "Shops", "Hair Shops", "Merge Shops", "Enhancements"}:
            return [], "", ""
        page_text = " ".join(" ".join(parser.page_text).split())
        rarity_match = re.search(
            r"\bRarity\s*:\s*(.+?)(?=\s+(?:Base Level|Base Damage|Location|Price|Sellback|Description|Weapon Damage|Starting Weapon)\s*:|$)",
            page_text,
            re.IGNORECASE,
        )
        rarity = rarity_match.group(1).strip() if rarity_match else ""
        if rarity.lower().endswith(" rarity"):
            rarity = rarity[:-7].strip()
        location_match = re.search(
            r"\bLocations?\s*:\s*(.+?)(?=\s+(?:Price|Sellback|Rarity|Base Level|Base Damage|Description|Weapon Damage|Starting Weapon)\s*:|$)",
            page_text,
            re.IGNORECASE,
        )
        location = " ".join(location_match.group(1).split())[:500] if location_match else ""
        kind = item_type.lower()
        artworks = []
        if "class" in kind or "armor" in kind:
            has_female = re.search(r"\bFemale\b", page_text, re.IGNORECASE) is not None
            if has_female:
                for gender, tab_id in (("Male", "wiki-tab-0-0"), ("Female", "wiki-tab-0-1")):
                    if parser.tab_images[tab_id]:
                        artworks.append({"gender": gender, "url": parser.tab_images[tab_id][0]})
            candidates = [images[0] for images in parser.tab_images.values() if images]
            if not candidates:
                candidates = parser.direct_images[-2:] or parser.collapsible_images[:2]
        else:
            candidates = parser.direct_images[-1:] or parser.tab_images["wiki-tab-0-0"][:1] or parser.collapsible_images[:1]

        image_urls = {artwork["url"] for artwork in artworks}
        for candidate_index, candidate in enumerate(candidates):
            absolute = urljoin(page_url, unescape(candidate.strip()))
            image_parts = urllib.parse.urlsplit(absolute)
            path = image_parts.path.lower()
            if not allowed_image_url(absolute):
                continue
            if not path.endswith((".png", ".jpg", ".jpeg", ".gif", ".webp")):
                continue
            if any(term in path for term in ("image-tags/", "classes-skills/", "acsmall", "aclarge", "rare-small", "raresmall")):
                continue
            if absolute not in image_urls:
                image_urls.add(absolute)
                gender = ""
                if ("class" in kind or "armor" in kind) and has_female:
                    gender = "Female" if candidate_index == 1 else "Male"
                artworks.append({"gender": gender, "url": absolute})
        if artworks:
            return artworks[:2], rarity, location

        # Generic inventory names can land on a Wikidot disambiguation page.
        # Try its page links, bounded by depth and a visited set to prevent loops.
        if re.search(r"\busually\s+refers\s+to\b", " ".join(parser.page_text), re.IGNORECASE):
            for href in parser.page_links:
                target = urljoin(page_url, href)
                target_parts = urllib.parse.urlsplit(target)
                if target_parts.scheme == "https" and target_parts.hostname == "aqwwiki.wikidot.com":
                    result = self._wiki_artwork(target, item_type, visited, depth + 1)
                    if result[0] or result[2]:
                        return result
        return [], rarity, location

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)

        if parsed.path == "/health":
            return self._json(200, {"status": "ok"})

        if parsed.path == "/api/preferences":
            with VIEWER_PREFERENCES_LOCK:
                return self._json(200, dict(VIEWER_PREFERENCES))

        if parsed.path == "/api/item-image":
            image_url = query.get("url", [""])[0]
            image_parts = urllib.parse.urlsplit(image_url)
            if not allowed_image_url(image_url):
                return self._json(400, {"error": "Unsupported artwork source."})
            with ITEM_IMAGE_LOCK:
                cached_image = ITEM_IMAGE_CACHE.get(image_url)
                if cached_image is not None:
                    ITEM_IMAGE_CACHE.move_to_end(image_url)
            if cached_image is not None:
                content_type, raw = cached_image
            else:
                try:
                    request = urllib.request.Request(image_url, headers={"User-Agent": USER_AGENT, "Accept": "image/*"})
                    with urllib.request.urlopen(request, timeout=20) as response:
                        final_url = response.geturl()
                        content_type = response.headers.get_content_type()
                        raw = response.read(8 * 1024 * 1024 + 1)
                    if not allowed_image_url(final_url) or not content_type.startswith("image/") or len(raw) > 8 * 1024 * 1024:
                        return self._json(502, {"error": "The artwork source returned an unsupported image."})
                    if len(raw) <= ITEM_IMAGE_ENTRY_LIMIT:
                        global ITEM_IMAGE_CACHE_BYTES
                        with ITEM_IMAGE_LOCK:
                            old = ITEM_IMAGE_CACHE.pop(image_url, None)
                            if old is not None:
                                ITEM_IMAGE_CACHE_BYTES -= len(old[1])
                            while ITEM_IMAGE_CACHE and ITEM_IMAGE_CACHE_BYTES + len(raw) > ITEM_IMAGE_CACHE_LIMIT:
                                _old_key, old = ITEM_IMAGE_CACHE.popitem(last=False)
                                ITEM_IMAGE_CACHE_BYTES -= len(old[1])
                            ITEM_IMAGE_CACHE[image_url] = (content_type, raw)
                            ITEM_IMAGE_CACHE_BYTES += len(raw)
                except (urllib.error.URLError, TimeoutError, OSError) as exc:
                    return self._json(502, {"error": f"Could not load artwork: {exc}"})
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.end_headers()
            self.wfile.write(raw)
            return

        if parsed.path == "/api/item-preview":
            name = query.get("name", [""])[0].strip()
            item_type = query.get("type", [""])[0].strip().lower()
            if not name or len(name) > 120:
                return self._json(400, {"error": "Enter a valid item name."})
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
            wiki_url = f"https://aqwwiki.wikidot.com/{urllib.parse.quote(slug, safe='-')}"
            cache_key = f"{slug}:{item_type}"
            with ITEM_PREVIEW_LOCK:
                cached = ITEM_PREVIEW_CACHE.get(cache_key)
                if cached is not None and time.time() - ITEM_PREVIEW_CACHE_TIMES.get(cache_key, 0) > ITEM_PREVIEW_CACHE_TTL:
                    ITEM_PREVIEW_CACHE.pop(cache_key, None)
                    ITEM_PREVIEW_CACHE_TIMES.pop(cache_key, None)
                    cached = None
                if cached is not None:
                    ITEM_PREVIEW_CACHE.move_to_end(cache_key)
                future = ITEM_PREVIEW_INFLIGHT.get(cache_key)
                owner = cached is None and future is None
                if owner:
                    future = Future()
                    ITEM_PREVIEW_INFLIGHT[cache_key] = future
            if cached is not None:
                return self._json(200, cached)
            if not owner:
                try:
                    return self._json(200, future.result(timeout=90))
                except Exception as exc:
                    return self._json(502, {"error": f"Could not load the item preview: {exc}"})
            try:
                with ITEM_PREVIEW_LIMIT:
                    artworks, rarity, location = self._wiki_artwork(wiki_url, item_type)
                    image_urls = [artwork["url"] for artwork in artworks]
                    payload = {"name": name, "type": item_type, "wiki": wiki_url, "artworks": artworks, "images": image_urls, "image": image_urls[0] if image_urls else None, "rarity": rarity, "location": location}
                with ITEM_PREVIEW_LOCK:
                    ITEM_PREVIEW_CACHE[cache_key] = payload
                    ITEM_PREVIEW_CACHE_TIMES[cache_key] = time.time()
                    ITEM_PREVIEW_CACHE.move_to_end(cache_key)
                    while len(ITEM_PREVIEW_CACHE) > ITEM_PREVIEW_CACHE_LIMIT:
                        old_key, _old_payload = ITEM_PREVIEW_CACHE.popitem(last=False)
                        ITEM_PREVIEW_CACHE_TIMES.pop(old_key, None)
                    ITEM_PREVIEW_INFLIGHT.pop(cache_key, None)
                _schedule_item_preview_cache_save()
                future.set_result(payload)
                return self._json(200, payload)
            except Exception as exc:
                with ITEM_PREVIEW_LOCK:
                    ITEM_PREVIEW_INFLIGHT.pop(cache_key, None)
                future.set_exception(exc)
                return self._json(502, {"error": f"Could not load the item preview: {exc}"})

        if parsed.path == "/api/character":
            name = query.get("name", [""])[0].strip()
            if not name or len(name) > 25:
                return self._json(400, {"error": "Enter a character name (up to 25 characters)."})
            try:
                encoded_name = urllib.parse.quote(name, safe="")
                raw = self._fetch(f"{AQW}/CharPage?id={encoded_name}")
                page = raw.decode("utf-8", errors="replace")
                flash_match = re.search(
                    r'<param\s+name=["\']FlashVars["\']\s+value=["\']([^"\']*)',
                    page,
                    re.IGNORECASE,
                )
                movie_match = re.search(
                    r'<param\s+name=["\']movie["\']\s+value=["\']([^"\']+character[AB]\.swf[^"\']*)',
                    page,
                    re.IGNORECASE,
                )
                ccid_match = re.search(r"\bvar\s+ccid\s*=\s*(\d+)\s*;", page)
                if not flash_match or not ccid_match:
                    return self._json(404, {"error": f"Character '{name}' was not found on AQW CharPage."})
                flashvars = unescape(flash_match.group(1))
                parameters = {
                    key: values[-1]
                    for key, values in urllib.parse.parse_qs(
                        flashvars.lstrip("&"), keep_blank_values=True
                    ).items()
                }
                actual_name = parameters.get("strName", name)
                summary = CharacterSummaryParser()
                summary.feed(page)
                return self._json(200, {
                    "name": actual_name,
                    "ccid": ccid_match.group(1),
                    "flashvars": flashvars,
                    "renderer": unescape(movie_match.group(1)) if movie_match else "https://game.aq.com/game/gamefiles/etc/chardetail/characterB.swf?v=2",
                    "parameters": parameters,
                    "title": summary.title,
                    "pinnedBadges": summary.pinned_badges[:6],
                })
            except (urllib.error.URLError, TimeoutError, OSError) as exc:
                return self._json(502, {"error": f"AQW CharPage could not be reached: {exc}"})
            except Exception as exc:
                print(f"Character response parsing failed: {type(exc).__name__}: {exc}", flush=True)
                return self._json(500, {"error": "AQW CharPage returned data the viewer could not parse."})

        if parsed.path in ("/api/inventory", "/api/badges"):
            ccid = query.get("ccid", [""])[0]
            if not re.fullmatch(r"\d{1,12}", ccid):
                return self._json(400, {"error": "Invalid public character ID."})
            endpoint = "Inventory" if parsed.path.endswith("inventory") else "Badges"
            try:
                raw = self._fetch(f"{AQW}/CharPage/{endpoint}?ccid={ccid}")
                data = json.loads(raw.decode("utf-8"))
                if not isinstance(data, list):
                    return self._json(404, {"error": "AQW did not return this character's data."})
                return self._json(200, data)
            except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError) as exc:
                return self._json(502, {"error": f"Could not load {endpoint.lower()}: {exc}"})

        if parsed.path == "/":
            self.path = "/pages/CharacterPage_Ruffle.html"
        elif parsed.path in {f"/assets/item-icons/{icon.name}" for icon in (ROOT / "assets" / "item-icons").glob("*.png")}:
            pass
        elif parsed.path not in (
            "/pages/CharacterPage_Ruffle.html",
            "/CharacterPage.swf",
            "/CharPage_BadgeTitle.swf",
            "/assets/Header.png",
            "/styles/CharacterPage.css",
            "/scripts/core.js",
            "/scripts/preferences.js",
            "/scripts/character.js",
            "/scripts/grouped-list.js",
            "/scripts/inventory.js",
            "/scripts/achievements.js",
            "/scripts/previews.js",
            "/scripts/app.js",
            "/scripts/ruffle-config.js",
        ):
            return self._json(404, {"error": "Not found."})
        return super().do_GET()


def main():
    parser = argparse.ArgumentParser(description="Serve the local AQW CharPage viewer.")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--open", action="store_true", help="Open the viewer in the default browser.")
    args = parser.parse_args()
    url = f"http://{HOST}:{args.port}/"
    server = ThreadingHTTPServer((HOST, args.port), ViewerHandler)
    server.daemon_threads = True
    server.block_on_close = False
    print("AQW CharPage viewer is running locally.")
    print(f"Open {url} in your browser. Press Ctrl+C to stop the viewer.")
    if args.open:
        threading.Timer(0.8, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nViewer stopped.")
    finally:
        server.server_close()
        if ITEM_PREVIEW_SAVE_TIMER is not None:
            ITEM_PREVIEW_SAVE_TIMER.cancel()
        _write_item_preview_cache()


if __name__ == "__main__":
    main()
