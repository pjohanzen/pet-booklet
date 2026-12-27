# Paper-Doll Custom Mascot Layer Packs

Drop aligned, transparent PNG layer packs into each archetype folder below, then set `"installed": true` for that archetype in `manifest.json`.

## Archetypes

- `cat/` — Domestic cats (`solid`, `tabby`, `tuxedo`, `tortie`, `calico`, `siamese`)
- `dog-pointy/` — Shiba, Corgi, Husky, Aspin (`solid`, `bicolor`, `spotted`, `tan-points`, `patched`)
- `dog-floppy/` — Lab, Golden, Beagle, Dachshund (`solid`, `bicolor`, `spotted`, `tan-points`, `patched`)
- `dog-fluffy/` — Shih Tzu, Poodle, Pomeranian, Bichon (`solid`, `bicolor`, `spotted`, `tan-points`, `patched`)

## Pose Folders & Canvas Specs

Every archetype contains 4 pose folders (`sleeping`, `sitting`, `alert`, `happy`). All PNGs within a pose folder **must share identical canvas dimensions** and be **bottom-center aligned** so paws/belly sit flush on the card border:

| Pose | Canvas (px) | Display Height | Perch Offset |
| --- | --- | --- | --- |
| `sleeping` | `240 × 144` | `72px` | `6px` |
| `sitting` | `240 × 184` | `92px` | `6px` |
| `alert` | `240 × 184` | `92px` | `8px` |
| `happy` | `240 × 188` | `94px` | `6px` |

## Required & Optional Layer Files per Pose

1. `base-mask.png` — Solid opaque white (`#FFFFFF`) silhouette on transparent background (tinted at runtime with `primaryColor`).
2. `lineart.png` — Crisp `#1A1918` ink outlines, whiskers, inner ears, nose, and paw details on transparent background (rendered un-tinted on top).
3. `blaze-mask.png` *(optional)* — White forehead blaze mask on transparent background (tinted with `secondaryColor` when `hasForeheadBlaze` is enabled).
4. `eyes-open-mask.png` & `eyes-blink-mask.png` *(required on `sitting` and `alert`)* — White iris/eye shape masks on transparent background (tinted with `eyeColor`).
5. `pattern-*.png` — White pattern masks on transparent background:
   - Single-layer patterns: `pattern-tabby.png`, `pattern-tuxedo.png`, `pattern-tortie.png`, `pattern-siamese.png`, `pattern-bicolor.png`, `pattern-spotted.png`, `pattern-tan-points.png` (tinted with `secondaryColor`).
   - Two-layer tricolor patterns: `pattern-calico-a.png` + `pattern-calico-b.png` and `pattern-patched-a.png` + `pattern-patched-b.png` (tinted with `secondaryColor` and `tertiaryColor`).
