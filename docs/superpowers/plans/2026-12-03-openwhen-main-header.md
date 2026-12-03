# Open When Main Header Redesign Implementation Plan

> **For agentic workers:** Execute this plan task-by-task in the current workspace, preserving the existing Open When data and navigation contracts.

**Goal:** Replace only the Open When landing header with a compact native composition that keeps real counters, permissions, and the existing category/borrador sections intact.

**Architecture:** Keep `OpenWhen.js` as the owner of the landing markup and existing navigation handlers. Replace the landing hero/action with a semantic header containing the existing back control, an admin-only plus action, a themed envelope illustration, and a real-count stats row. Add scoped CSS in `openwhen.css`; do not touch category rendering, letter opening, or draft rendering.

**Tech Stack:** Vanilla JavaScript, Vite, inline SVG, CSS custom properties, Node test runner, browser viewport verification.

## Global Constraints

- Modify exclusively the Open When landing header and its styles.
- Preserve existing permission checks for creating letters.
- Keep real counts derived from `availableLetters()`, `newOf`/`isNew`, and seen state.
- Do not modify category cards, category icons/text/dimensions/layout, drafts, reader, opening animation, or global navigation.
- Use Umbra tokens and support dark/light themes and reduced motion.
- Keep the illustration lightweight and decorative rather than introducing image assets or dependencies.

---

### Task 1: Lock the landing-header contract

**Files:**
- Modify: `tests/web-accessibility.test.js`
- Modify: `tamp/src/pages/OpenWhen.js`

- [ ] Add failing assertions for the new `ow-landing-head`, admin-only `data-new-letter` plus control, three stat labels, removal of `data-explore`, and removal of the old welcome copy.
- [ ] Replace only `landingHTML()` header/hero markup; keep `owCategories`, category mapping, and drafts interpolation unchanged.
- [ ] Run the focused tests and confirm the new contract passes without changing category behavior.

### Task 2: Implement the compact visual composition

**Files:**
- Modify: `tamp/src/styles/openwhen.css`

- [ ] Add token-based layout for the top bar, two-part hero, envelope illustration, stats row, and separator.
- [ ] Reuse `envelopeSvg('hero', 'default')` with a partial paper state and heart seal styling; add subtle ambient motion only outside reduced-motion mode.
- [ ] Add mobile-first and desktop rules that keep the header compact and prevent horizontal overflow in both themes.
- [ ] Remove or override only landing hero/banner styles; leave category and card rules untouched.

### Task 3: Verify counters, permissions, and regressions

**Files:**
- Modify: `docs/profesionalizacion/pruebas.md`
- Modify: `docs/profesionalizacion/progreso.md`
- Modify: `docs/profesionalizacion/decisiones.md`

- [ ] Run focused tests, full `npm test`, `npm run build`, and `npm run lint`.
- [ ] Verify the authenticated landing view at 390 CSS px and a desktop viewport without activating creation or changing letters; check no overflow and confirm category/borrador nodes remain.
- [ ] Record exact evidence and the limitation that browser viewport checks are not a physical Android test.
