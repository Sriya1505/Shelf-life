# ShelfLife design system — "the fridge door"

| File | What it holds |
| --- | --- |
| `tokens.css` | Palette, type families, modular scale, spacing, radius, motion tokens |
| `typography.css` | Element styles and the **freshness type** utility |
| `base.css` | Reset, form controls, buttons, focus ring, reduced-motion handling |
| `app.css` | Page-level layout (app shell, auth split, panels, report, recipes) |

Component-specific styles live next to the component as CSS modules (`Shelf.module.css`, `ItemTile.module.css`, `RadarRuler.module.css`).

## Palette

| Token | Hex | Job |
| --- | --- | --- |
| `--frost` | `#EAF2F2` | Page background |
| `--enamel` | `#FBFCFA` | Surfaces (jars, panels, inputs) |
| `--brine` | `#16323A` | Text, shelf edges, focus ring |
| `--chard` | `#2E7D52` | Fresh |
| `--amber` | `#E29A1E` | Use soon (fills only; text uses `--amber-ink`) |
| `--tomato` | `#C8372D` | Expired |
| `--tape` | `#EBD98F` | Masking tape: claim labels, invite code |

Amber on Enamel is only ~2.2:1, so amber is never used for text. `--amber-ink`, `--chard-ink`, `--tomato-ink` are darker variants that pass WCAG AA for text.

**Colour is never the only signal.** Every status is shown as icon + words ("⏳ 2 days left") in addition to colour and the freshness type.

## Type

- **Anybody** (variable `wdth` 50–150, `wght` 100–900): headings, numerals, item names.
- **Newsreader** (variable, optical sizing on): body, forms, tables. Line-height 1.6, measure ≤ 68ch.
- Scale: ratio 1.25 from 17px, `--step--2` … `--step-5`.

### Freshness type

```html
<span class="freshness" style="--days-left: 2">Milk</span>
```

`--days-left` is clamped to 0–8 and mapped with `calc()`:

| Days left | font-stretch | weight |
| --- | --- | --- |
| 8+ | 140% | 300 |
| 5 | ≈114% | ≈488 |
| 2 | ≈88% | ≈675 |
| 0 | 70% | 800 |
| < 0 | `.freshness--expired`: 100%, strike-through, Tomato ink |

The value comes from the API's `daysLeft` (computed on the server in the household's time zone), not from `Date.now()` in the browser. See the README for why.

## Radius

- `--radius-none`: shelves, tape, labels.
- `--radius-sm` (3px): inputs and buttons.
- `--radius-jar`: rounded shoulders on top, flat base on the shelf.

## Motion

Only one decorative animation: the tape press when you claim an item (`--dur-press` 220ms). With `prefers-reduced-motion: reduce` it's switched off and the label just appears.

A live demo of the scale and freshness type is at `/styleguide`.
