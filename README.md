# Matthew Peake — personal website

Static Hugo site for mattpeake.com. The existing GitHub Actions workflow builds and publishes the main branch; no Node dependency is needed to build the site.

## Development

Use Hugo **0.141.0** (the version pinned in CI):

```sh
hugo server
hugo --gc --minify
node --test tests/showcase*.test.mjs
python3 tests/check-site.py public
```

- `content/`: page and project content.
- `data/`: shared social links and homepage selections.
- `layouts/partials/home/`: homepage sections; the existing Projects and Gallery layout remain separate.
- `assets/css/`: shared brand styles and homepage-specific layout.
- `assets/js/showcase.js`: one homepage playback controller; each original animation runs via its own small adapter under `static/showcase/`.
- `docs/showcase.md`: native renderer provenance, configuration and maintenance notes.
- `docs/gallery-artwork.md`: source provenance for the new Boids artwork.

Keep native renderer updates isolated and preserve each project’s source and licence. Test the homepage, Projects and Gallery routes before publishing.
