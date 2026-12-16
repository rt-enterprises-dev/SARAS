# Official Institution Logos

Place authorized, verified official institution logos in this directory using the institution's slug as the filename:

- `public/logos/<institution-slug>.svg` (preferred for crisp rendering at every DPI)
- `public/logos/<institution-slug>.png` (transparent background, at least 256×256 px)
- `public/logos/<institution-slug>.webp`
- `public/logos/<institution-slug>.jpg`

SARAS automatically discovers matching files in `public/logos/` (and admin uploads in `public/uploads/logos/`) and renders them inside a consistent, padded square frame with `object-contain`. If no authorized logo is on file, SARAS displays an original SVG academic crest emblem tailored to the institution type (college shield, university seal, school book-crest, early childhood emblem, or consultancy badge).

**Licensing note:** Only add logos that the institution has authorized SARAS to display.
