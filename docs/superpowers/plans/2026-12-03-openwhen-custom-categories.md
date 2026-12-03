# Open When Custom Categories Implementation Plan

> **For agentic workers:** Execute this plan task-by-task in the current workspace, preserving existing Open When letters, permissions, and category routes.

**Goal:** Let an admin create a new Open When category from the existing letter editor and make it visible to both users without a remote schema migration.

**Architecture:** Extend the existing shared `openwhen_letters` content payload from `{ letters }` to `{ letters, categories }` while keeping old readers/writers compatible. Normalize custom category definitions in a pure utility, merge them with the built-in catalog in `openwhen.data.js`, and keep `OpenWhen.js` responsible for the editor interaction and dynamic category rendering.

**Tech Stack:** Vanilla JavaScript, Vite, existing Supabase content service, inline form markup, Node test runner.

## Global Constraints

- Only admins can create categories, using the existing `userStore.isAdmin` permission gate.
- A category requires a user-provided name; emoji and description are optional and have neutral UI defaults only.
- Preserve existing category ids, letter objects, seen state, routes, reader, opening animation, and draft behavior.
- Keep `saveOpenWhenLetters` backward compatible and preserve custom categories when old code writes letters.
- Do not apply a remote migration or introduce a new table.
- Use existing Umbra tokens and accessible 44 px controls.

---

### Task 1: Add a compatible shared category catalog

**Files:**
- Create: `tamp/src/utils/openwhen-custom-categories.js`
- Modify: `tamp/src/services/db.service.js`
- Modify: `tamp/src/data/openwhen.data.js`
- Test: `tests/openwhen-custom-categories.test.js`

- [ ] Add pure id/normalization/merge helpers with deterministic collision handling.
- [ ] Add `getOpenWhenCatalog()` and `saveOpenWhenCatalog()` while keeping old letter methods compatible with `{ letters }` mirrors and preserving categories on letter-only saves.
- [ ] Add `loadAllOpenWhenCatalog()` that merges built-in and custom categories and letters.
- [ ] Write red/green tests for old payloads, normalized custom categories, and unique ids.

### Task 2: Add the admin editor flow

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js`
- Modify: `tamp/src/styles/openwhen.css`
- Test: `tests/web-accessibility.test.js`

- [ ] Replace the plain category select row with a compact category control and an admin-only `Nueva categoría` action inside the existing editor.
- [ ] Add name, emoji, and optional description fields in a collapsible inline panel; stage the new category until the letter is saved.
- [ ] Save the staged category and letter together through the shared catalog API; canceling the sheet must not persist it.
- [ ] Keep existing category selection and editor validation unchanged.

### Task 3: Render and verify custom categories

**Files:**
- Modify: `tamp/src/pages/OpenWhen.js`
- Modify: `docs/profesionalizacion/pruebas.md`
- Modify: `docs/profesionalizacion/progreso.md`
- Modify: `docs/profesionalizacion/decisiones.md`

- [ ] Re-render the landing and category views from the merged catalog after a save, without changing card or reader behavior.
- [ ] Run targeted tests, full `npm test`, `npm run build`, and `npm run lint`.
- [ ] Verify the editor contract statically and document that shared persistence is covered by service tests; runtime creation remains unperformed to avoid writing real user content.
