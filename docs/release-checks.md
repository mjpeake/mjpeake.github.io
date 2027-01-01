# Portfolio release checks

Run `node --test tests/showcase*.test.mjs`, `hugo --gc --minify`, and
`python3 tests/check-site.py public`. The read-only verify workflow runs on PRs,
while deploy jobs are restricted to main even if manually dispatched.

The canonical public domain is https://mattpeake.com/. Other base URLs receive
noindex; native renderer HTML also receives noindex. Verify domain redirects,
HTTPS, actual 404 status, cache and canonical/sitemap on the production host
after an authorized release. No production access or indexability is inferred
from a private preview.

Social preview: `assets/images/social/halo-right-share.jpg` is a 1200×630
soft-black padded, uncut rendition of the approved [Halo Right banner](https://github.com/mjpeake/style-guides/blob/main/brand/Profiles/headers/Soft-Dark/ridgeline-soft-dark-header.png)
(source Git blob `f2dfd926a384f0f16e814fd4d81b53b160f8de00`). No original design
or logo geometry was changed.

Before release, exercise keyboard navigation, gallery viewer, light/dark theme,
resize/orientation, reduced motion, hidden/reopened tabs, pause, slow network,
repeated native animation transitions and absolute/fragment links. Record actual
browser/viewport and tests, distinguish readiness from LCP, measure long tasks
and memory before optimizing, and never equate lab results to field Web Vitals.
