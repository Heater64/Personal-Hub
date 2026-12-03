# Open When Envelope Animation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task with review checkpoints.

**Goal:** Replace the current instant/short envelope opening with a reusable, cancellable, themed envelope-opening experience that preserves Open When reading state, navigation, accessibility, and the existing category/card design.

**Architecture:** Keep `OpenWhenPage` as the owner of route state and reading persistence, while extracting the visual sequence into a small `openwhen-envelope-animation.js` controller. The controller receives the selected letter's visual theme and title, renders one temporary stage from the selected card's geometry, advances through explicit states, and calls `onComplete` only after the animation reaches the reading handoff. CSS handles transform/opacity/3D layers; JavaScript only coordinates state, timing, focus, cancellation, and fallback.

**Tech Stack:** Existing Vite SPA, vanilla JavaScript modules, SVG/CSS, Web Animations API with CSS fallback, existing `userStorage`, `visualThemeFor`, `db.trackVisit`, and current Open When tests/browser verification.

## Global Constraints

- Preserve the existing card content, categories, permissions, filters, column preference, bottom navigation, and category header.
- Do not add a dependency or change remote data, RLS, permissions, or migrations.
- First opening targets approximately 5.8 seconds; previously opened cards use a short 400–600 ms extraction transition.
- Reading state is persisted only after the handoff completes; cancellation before completion must not mark a letter as read.
- All animation paths must work with missing DOM references and fall back to the existing reader without throwing.
- Respect `prefers-reduced-motion`, keyboard focus, Android back navigation, repeated taps, and the existing “Omitir animación” action.
- Use design tokens and the existing category/card theme variables; no generic pink envelope or invented letter data.

---

### Task 1: Define the animation controller contract and tests

**Files:**
- Create: `tamp/src/utils/openwhen-envelope-animation.js`
- Test: `tests/openwhen-envelope-animation.test.js`
- Modify: `package.json` only if the new test file is not already included by the existing test command

**Interfaces:**
- Produces `createOpenWhenEnvelopeAnimation(options)`.
- `options`: `{ stage, theme, title, reducedMotion, duration, onComplete, onCancel, onError }`.
- Controller methods: `start()`, `skip()`, `cancel()`, `destroy()`.
- Controller state values: `idle`, `preparing`, `unsealing`, `opening`, `extracting`, `expanding`, `reading`, `cancelled`, `error`.

- [ ] **Step 1: Write failing unit tests** for the state sequence, reduced-motion shortcut, skip/cancel idempotence, and safe completion when the stage or `Element.animate` is absent.
- [ ] **Step 2: Run the focused test** with `node --test tests/openwhen-envelope-animation.test.js` and confirm it fails because the module does not exist.
- [ ] **Step 3: Implement the minimal controller** with one guarded timer/animation handle at a time, deterministic state transitions, and `try/catch` around DOM animation calls.
- [ ] **Step 4: Run the focused test** and confirm all controller contract tests pass.
- [ ] **Step 5: Review for race conditions**: calling `skip`, `cancel`, or `destroy` twice must clear timers and invoke callbacks at most once.

### Task 2: Build the reusable envelope stage and cinematic layers

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js` around `envelopeSvg`, `letterScreen`, and `revealLetter`
- Modify: `tamp/src/utils/openwhen-envelope-animation.js`
- Modify: `tamp/src/styles/openwhen.css` around the existing envelope/gate/theme rules
- Test: `tests/web-accessibility.test.js` and `tests/openwhen-envelope-animation.test.js`

**Interfaces:**
- The stage markup must expose `.ow-envelope-stage`, `.ow-envelope-stage__ambient`, `.ow-envelope-stage__particles`, `.ow-envelope-stage__paper`, `.ow-envelope-stage__back`, `.ow-envelope-stage__flap-front`, `.ow-envelope-stage__flap-inner`, `.ow-envelope-stage__fold-front`, `.ow-envelope-stage__seal`, and `.ow-envelope-stage__skip`.
- The stage receives `ow-open-gate--${visualTheme}` so existing theme variables drive envelope, seal, paper, ambient glow, and particles.

- [ ] **Step 1: Add failing contract assertions** for the five phase classes, the skip control, theme class propagation, and reduced-motion rules.
- [ ] **Step 2: Implement the stage markup** using the existing SVG geometry and real letter title as an accessible heading; preserve the current “Abrir carta” and “Omitir animación” actions.
- [ ] **Step 3: Add CSS layers** for perspective, seal tension/fragments, flap interior, paper occlusion, texture via token-safe gradients, ambient lighting, and reduced-motion fallback. Animate only `transform`, `opacity`, and `filter` where needed.
- [ ] **Step 4: Run focused tests and build**; fix any selector or syntax regressions.
- [ ] **Step 5: Check mobile/desktop geometry** at 360, 390, 768, and 1280 CSS px without altering card layout rules.

### Task 3: Integrate the machine with Open When reading state

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js` around `openLetter`, `revealLetter`, `letterScreen`, `render`, `onPopState`, and click/keydown handlers
- Modify: `tamp/src/styles/openwhen.css`
- Test: `tests/web-accessibility.test.js`, `tests/prepush.test.js`, and `tests/openwhen-envelope-animation.test.js`

**Interfaces:**
- `openLetter(id)` keeps the existing route/history behavior and stores the selected card geometry before replacing the category view.
- `revealLetter(skipAnimation = false)` delegates to the controller and calls the existing persistence block only from `onComplete` or an explicit skip action.
- A repeated card click while the controller is active is ignored; the three-dot admin menu remains isolated.

- [ ] **Step 1: Add failing integration assertions** for delayed persistence, active-animation locking, skip behavior, and previous-reader short mode.
- [ ] **Step 2: Add a private animation lifecycle variable** to `OpenWhenPage`, with cleanup in route transitions and page teardown paths.
- [ ] **Step 3: Start the full sequence for unread letters** and a 400–600 ms extraction-only sequence for previously opened letters.
- [ ] **Step 4: Move the existing `finish` persistence block** behind the controller's completion callback; keep `db.trackVisit` and `markCategorySeen` unchanged.
- [ ] **Step 5: Ensure back/cancel restores** the category view, `categoryScrollTop`, `categoryFilter`, `categoryLayout`, and focus without marking the letter read.
- [ ] **Step 6: Run focused tests and inspect the accessibility tree** to confirm the stage has a clear name and only the intended controls are focusable.

### Task 4: Verify runtime behavior and performance

**Files:**
- Modify: `docs/profesionalizacion/decisiones.md`
- Modify: `docs/profesionalizacion/progreso.md`
- Modify: `docs/profesionalizacion/pruebas.md`

- [ ] **Step 1: Run `npm test`, `npm run build`, and directed ESLint.** Record failures separately from pre-existing warnings.
- [ ] **Step 2: Run the authenticated browser flow** for an unread card and a read card at 390 and 1280 CSS px; capture screenshots before, during, and after the handoff.
- [ ] **Step 3: Verify** repeated taps, skip, Escape/back, reduced motion, filter/layout restoration, card theme variants, and no console errors.
- [ ] **Step 4: Inspect animation performance** for layout shifts and long tasks; report limits if a physical Android device is unavailable.
- [ ] **Step 5: Document the state as implemented, verified, partial, or blocked** without claiming physical Android verification unless a connected device exists.

## Self-review checklist

- The five requested phases map to explicit controller states and CSS layers.
- First-open and previously-opened paths are distinct.
- The content is prepared before animation but reading persistence waits for completion.
- Missing DOM/animation APIs have a safe reader fallback.
- No task changes the category header, cards, permissions, navigation, or letter data.
- Visual verification includes both reduced motion and responsive widths.
