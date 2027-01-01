"""Check the actual generated static output without network or dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote, urljoin
import re
import sys
import tomllib

class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.tags = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attributes):
        self.tags.append((tag, dict(attributes)))

    def find(self, tag, **attrs):
        return [a for t, a in self.tags if t == tag and all(a.get(k) == v for k, v in attrs.items())]

def check(root):
    pages = {route: Page(root / filename) for route, filename in {
        "/": "index.html", "/projects/": "projects/index.html", "/gallery/": "gallery/index.html"
    }.items()}
    for route, page in pages.items():
        assert len(page.find("h1")) == 1, f"{route}: expected a single H1"
        assert page.find("main", id="main-content"), f"{route}: missing skip target"
        assert page.find("a", href="#main-content"), f"{route}: missing skip link"
        for tag, a in page.tags:
            links = [a.get("href"), a.get("src")]
            links += [entry.strip().split()[0] for entry in a.get("srcset", "").split(",") if entry.strip()]
            for value in filter(None, links):
                url = urlsplit(value)
                if url.scheme or url.netloc or not url.path.startswith("/"):
                    continue
                path = root / unquote(url.path).lstrip("/")
                assert path.is_file() or (path / "index.html").is_file(), f"{route}: missing {value}"
        canonical = page.find("link", rel="canonical")[0]["href"]
        host = urlsplit(canonical).netloc
        assert host, f"{route}: canonical is not absolute"
        if host != "mattpeake.com":
            assert page.find("meta", name="robots", content="noindex"), f"{route}: preview is indexable"
        else:
            assert not page.find("meta", name="robots", content="noindex"), f"{route}: production is noindexed"
        share = page.find("meta", property="og:image")[0]["content"]
        assert urlsplit(share).netloc == host and (root / urlsplit(share).path.lstrip("/")).is_file()
        assert page.find("meta", property="og:image:width", content="1200")
        assert page.find("meta", property="og:image:height", content="630")
    home = pages["/"]
    still = home.find("img", **{"class": "showcase-still"})
    assert len(still) == 1 and still[0]["fetchpriority"] == "high", "Missing authentic opening still"
    assert still[0]["draggable"] == "false", "Decorative showcase still must not be draggable"
    assert still[0]["width"] == "3840" and still[0]["height"] == "2160"
    assert "3840w" in still[0]["srcset"] and "960w" in still[0]["srcset"]
    assert "177.78vh" in still[0]["sizes"], "Cover crop must choose a sufficiently large source"
    portrait = home.find("source", media="(orientation: portrait)")
    assert len(portrait) == 1 and "1440w" in portrait[0]["srcset"] and "480w" in portrait[0]["srcset"]
    assert "56.25vh" in portrait[0]["sizes"]
    assert "hidden" in home.find("div", **{"class": "showcase-controls"})[0], "Controls must progressively enhance"
    native = home.find("div", id="stage6")[0]["data-showcase-base"]
    assert re.fullmatch(r"/native/[a-f0-9]{16}/showcase/", native), "Missing content-addressed native path"
    native_path = root / native.lstrip("/")
    for engine in ("boids", "tiles", "flow"):
        frame = Page(native_path / (engine + ".html"))
        assert frame.find("meta", name="robots", content="noindex")
        for tag, attributes in frame.tags:
            for attr in ("src", "href"):
                if attr in attributes:
                    assert (native_path / attributes[attr]).is_file(), f"Missing native dependency: {attributes[attr]}"
    for script in native_path.glob("*-player.js"):
        for dependency in re.findall(r'from "\./([^"]+)"', script.read_text()):
            assert (native_path / dependency).is_file(), f"Missing module {dependency}"
    gallery = pages["/gallery/"]
    artwork = gallery.find("a", **{"class": "image-fullscreen-target"})
    with (Path(__file__).resolve().parents[1] / "data/gallery.toml").open("rb") as manifest:
        expected = tomllib.load(manifest)["items"]
    assert len(artwork) == len(expected), "Expected every original gallery artwork"
    assert len({a["data-gallery-title"] for a in artwork}) == len(artwork), "Artwork titles not unique"
    assert len({a["data-gallery-alt"] for a in artwork}) == len(artwork), "Artwork descriptions not unique"
    assert len({a["href"] for a in artwork}) == len(artwork), "Duplicate artwork destinations"
    ids = [a["data-gallery-id"] for a in artwork]
    assert len(set(ids)) == len(ids) and ids == [Path(item["image"]).stem for item in expected]
    for artwork_id in ids:
        assert gallery.find("div", id=artwork_id), f"Missing artwork fragment {artwork_id}"
    for link in home.find("a", **{"class": "home-image"}):
        assert urlsplit(link["href"]).fragment in ids, f"Artwork link does not identify its work: {link['href']}"
    error = Page(root / "404.html")
    assert error.find("meta", name="robots", content="noindex")
    assert error.find("a", href="/projects/") and error.find("a", href="/gallery/")
    assert gallery.find("dialog", id="image-fullscreen"), "Expected native modal"
    thumbs = [a for a in gallery.find("img") if a.get("srcset")]
    assert len(thumbs) == len(expected), "Missing responsive thumbnails"
    assert any(a.get("loading") == "eager" for a in thumbs), "No eagerly loaded gallery thumbnails"
    assert any(a.get("loading") == "lazy" for a in thumbs), "No deferred gallery thumbnails"

if __name__ == "__main__":
    check(Path(sys.argv[1] if len(sys.argv) > 1 else "public"))
    print("Generated portfolio checks passed")
