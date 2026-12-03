# Open When Card Redesign Implementation Plan

> **For agentic workers:** Execute this plan task-by-task in the current workspace, preserving the existing Open When data and navigation contracts.

**Goal:** Make Open When feel like a collection of distinct emotional letters through themed envelopes, readable/open states, a full-card interaction, and a delicate opening transition.

**Architecture:** Keep `OpenWhen.js` as the owner of rendering and interaction, add a pure visual-theme resolver under `src/utils/`, and express the artwork through the existing inline SVG plus CSS variables/classes. Preserve `isNew(letter)`, the existing `seen` persistence, history state, admin menu, album/video/audio controls, and the shared reader route.

**Tech Stack:** Vanilla JavaScript, Vite, inline SVG, CSS custom properties, Node test runner, Playwright-backed browser verification.

## Global Constraints

- Do not change letter text, data, permissions, routes, or remote services.
- Do not add a personalization editor or modify sections outside Open When.
- Use existing Umbra tokens, responsive breakpoints, visible focus, and reduced-motion behavior.
- Keep nested media/admin controls independent from card opening.
- Verify mobile and desktop browser viewports; viewport testing is not a physical Android test.

---

### Task 1: Add deterministic visual themes

**Files:**
- Create: `tamp/src/utils/openwhen-visuals.js`
- Modify: `tamp/src/pages/OpenWhen.js`
- Test: `tests/openwhen-visuals.test.js`

- [ ] Add `visualThemeFor(letter)` with title-first matching for moon/night, clouds/low mood, sun/happiness, hearts/care, and nature/motivation, followed by category fallbacks and `default`.
- [ ] Test representative titles and an unknown letter before wiring the renderer.
- [ ] Import the resolver in `OpenWhen.js` and add a theme class to each card without changing its stored object.

### Task 2: Render themed closed/open envelopes

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js`
- Modify: `tamp/src/styles/openwhen.css`
- Test: `tests/web-accessibility.test.js`

- [ ] Extend `envelopeSvg(kind, theme)` with theme class hooks and small, coherent motif groups.
- [ ] Make closed envelopes hide paper and keep an intact seal; make open envelopes lift the flap, reveal paper, and soften/remove the seal.
- [ ] Remove the green read check from card markup; preserve the existing unread badge and accessible card state.
- [ ] Add token-based theme variables for lavender/moon, blue/cloud, warm/sun, rose/heart, deep-night, green/nature, and default.

### Task 3: Make cards compact and fully activatable

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js`
- Modify: `tamp/src/styles/openwhen.css`
- Test: `tests/web-accessibility.test.js`

- [ ] Remove the orange `ow-card__go` CTA from card markup.
- [ ] Make the whole card surface open the existing letter route while keeping admin, album, video, and audio controls from bubbling into the card action.
- [ ] Add keyboard activation for the card surface and preserve the existing admin menu behavior.
- [ ] Reduce illustration height and rebalance title/note spacing at mobile and desktop widths.

### Task 4: Refine opening transition and reduced-motion behavior

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js`
- Modify: `tamp/src/styles/openwhen.css`
- Test: `tests/openwhen-visuals.test.js`

- [ ] Pass the selected theme and unread/read state to the envelope gate.
- [ ] Keep the existing 700 ms first-open sequence, add a shorter path for previously read letters, and keep `skipAnimation` behavior.
- [ ] Ensure reduced motion skips staged animation while still revealing the reader.

### Task 5: Verify and document

**Files:**
- Modify: `docs/profesionalizacion/pruebas.md`
- Modify: `docs/profesionalizacion/progreso.md`
- Modify: `docs/profesionalizacion/decisiones.md`

- [ ] Run the targeted tests, full `npm test`, `npm run build`, and `npm run lint`.
- [ ] Check the Open When category in browser at 390/473 and desktop at 1024 CSS px, including console and horizontal overflow.
- [ ] Record implemented versus verified scope and explicitly note that no physical Android device was used.
