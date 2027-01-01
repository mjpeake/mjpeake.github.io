# Colourful Boids gallery artwork

The four owner-approved, native-aligned captures replace the previous Boids images without changing the Gallery layout or asset paths. The originals remain in Git history. All Waving Tiles and Flow Fields gallery images are unchanged.

Captured from [Colourful Boids](https://github.com/mjpeake/colourfulboids/tree/c81eec81dcfd387a221cba73b4c54773f3c7f400), using original flock dynamics and draw(), with the offline Canvas-compatible p5 adapter. Only camera cropping and source palette selection vary.

| Gallery image | Capture | Seed | Native frame | Trails aligned | Velocities aligned |
|---|---|---:|---:|---:|---:|
| colourfulboids-1.webp | gold-lattice | 2031 | 3850 | 100% | 100% |
| colourfulboids-2.webp | oil-converge | 6423 | 3982 | 100% | 100% |
| colourfulboids-3.webp | venom-current | 9498 | 2706 | 100% | 100% |
| colourfulboids-4.webp | mono-flight | 6702 | 1584 | 100% | 100% |

Gallery order and descriptions are curated in `data/gallery.toml`; artwork IDs
are filename stems. The lightbox follows the same column-wise DOM order, and
the homepage links directly to each artwork fragment. Without JavaScript, the
fragment identifies its thumbnail and the thumbnail opens the original image.
