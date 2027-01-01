"""Check the actual generated static output without network or dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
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
    home = pages["/"]
    still = home.find("img", **{"class": "showcase-still"})
    assert len(still) == 1 and still[0]["fetchpriority"] == "high", "Missing authentic opening still"
    assert "hidden" in home.find("div", **{"class": "showcase-controls"})[0], "Controls must progressively enhance"
    gallery = pages["/gallery/"]
    artwork = gallery.find("a", **{"class": "image-fullscreen-target"})
    with (Path(__file__).resolve().parents[1] / "data/gallery.toml").open("rb") as manifest:
        expected = tomllib.load(manifest)["items"]
    assert len(artwork) == len(expected), "Expected every original gallery artwork"
    assert len({a["data-gallery-title"] for a in artwork}) == len(artwork), "Artwork titles not unique"
    assert len({a["data-gallery-alt"] for a in artwork}) == len(artwork), "Artwork descriptions not unique"
    assert len({a["href"] for a in artwork}) == len(artwork), "Duplicate artwork destinations"
    assert gallery.find("dialog", id="image-fullscreen"), "Expected native modal"
    thumbs = [a for a in gallery.find("img") if a.get("srcset")]
    assert len(thumbs) == len(expected), "Missing responsive thumbnails"
    assert any(a.get("loading") == "eager" for a in thumbs), "No eagerly loaded gallery thumbnails"
    assert any(a.get("loading") == "lazy" for a in thumbs), "No deferred gallery thumbnails"

if __name__ == "__main__":
    check(Path(sys.argv[1] if len(sys.argv) > 1 else "public"))
    print("Generated portfolio checks passed")
