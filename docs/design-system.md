# grahamoneill.com design system

Every page and tool uses the tokens and patterns below. They live in one stylesheet, `artifacts/personal-portfolio/src/index.css`, under `:root`. Pages use the token names, never raw values.

## Color

USWDS system tokens, mapped to roles.

| Token | Value | Role |
| --- | --- | --- |
| `--bg` | `#f0f0ec` | Page background |
| `--surface` | `#ffffff` | Cards and panels |
| `--surface-2` | `#e6e6e2` | Notices, figures, selected rows |
| `--text` | `#2e2e2a` | Body text |
| `--muted` | `#5d5d52` | Notes, captions, list markers |
| `--rule` | `#cac9c0` | Borders and dividers |
| `--accent` | `#914734` | Buttons, eyebrows, card tops |
| `--accent-strong` | `#7e3019` | Button hover |
| `--on-accent` | `#fffdf8` | Text on accent buttons |
| `--link` | `#633a32` | Links |
| `--focus` | `#005ea2` | Focus outlines on light areas |
| `--signal` | `#f3966d` | Focus outlines on the dark tool bar |
| `--green`, `--ochre`, `--ink-2` | | Second accents: case cards, notices, result panels |
| `--green-tint` | `#b7d4b4` | Chart fills |

## Type

Source Serif 4 for headings, Source Sans 3 for everything else.

| Token | Size | Use |
| --- | --- | --- |
| `--text-xs` | 0.85rem | Counts, grid headers, small labels |
| `--text-sm` | 0.95rem | Notes, captions, sources, hints |
| `--text-md` | 1rem | Navigation, meta lines |
| `--text-base` | 1.125rem | Body text on every screen size |
| `--text-lg` | 1.3rem | Small headings, card titles, key figures |

Headings `h1` to `h3` and the lede keep their own `clamp()` sizes.

## Line length

- `--measure` (68ch): body text.
- `--measure-narrow` (62ch): text under a page heading and in tool steps.

## Shape

- `--radius` (9px) on every card, notice and figure.
- `--card-pad` (1.4rem) inside every card.

## Patterns

- **Card**: white surface, 1px `--rule` border, 4px accent on top. Tools cards, the status pickers and the form checker's "What do you need?" cards share one rule. Set `--card-accent` to change the top color.
- **Notice**: `ToolNotice` (`.screen-notice`), gray surface with a 4px ochre left border, body size. Every tool page uses it for its scope and source line.
- **Lists**: The base reset removes default list markers, so lists inside `main` get disc or decimal markers back. Lists used for layout set `list-style: none`.
- **Tools page**: each card has a plain heading, one paragraph, one button and, when needed, one small note. The button is the card's one action.
- **Offline form checker**: one file with its own styles, using the same type families and radius, with Georgia and the system sans as fallbacks when the fonts are not installed.
- **On this page**: `PageWithIndex` in `src/components/on-this-page.tsx`, after the USWDS in-page navigation and the GOV.UK contents list. A long page lists its sections by their headings: above the content on a phone, beside it and in view from 64rem up, with the section the reader is on marked. Work, Tools, Publications, Resume and every note use it. A section that should count as one block for the marker carries `data-page-section`.
- **Links**: a link in text (a paragraph, list item, table cell, definition or caption) is underlined by one rule in `index.css`. Menus, buttons, lists of links in a `nav` and entry titles keep their own styles.
- **Statements and guides**: `ReadingPage` in `src/components/reading-page.tsx`. The accessibility statement, the privacy statement and the rules API guide use it: the head, the day the page was last updated, the section list and one readable column. Its code wraps. When a change to the site makes a statement wrong, such as new browser storage or a fixed accessibility problem, change the statement in the same pull request.
- **Back to top**: `BackToTop` in the layout, after the GOV.UK back-to-top link. It shows once a reader has scrolled a full screen, rides the bottom of the screen and returns to the page heading. Short pages never show it.

- **USWDS components on tool pages**: `src/styles/uswds-tools.scss` compiles a chosen set of USWDS 3 component partials (button, form fields, radio and checkbox tiles, alert, step indicator, link) nested under `.uswds-tool`, with the site's token colors and Source Sans 3. A page opts in by importing that file and putting `uswds-tool` on its root. No global USWDS styles are loaded, so pages without the class do not change. All eight browser tool pages use it (Benefits Letters and Plain Language Tools, Benefits by Immigration Status, Medical Exemption Form Checker, Tax Help and Benefits in One Visit, Pay Raise and Benefit Change Calculator, SNAP and Medicaid Denial and Hearing Deadlines, Inside the Wall: Cross-Enrollment Pathway and Privacy Planner, and 2027 Medicaid Rule Timeline Checker); tabs, details, answer marks, the status table, the pay-level toggle buttons and the printed model form's radios and checkboxes stay custom because USWDS has no matching component or the sheet must print compactly.
