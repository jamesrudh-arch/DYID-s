# Test report — Document Studio v1.0

Date: 2026-12-21. Environment: Linux sandbox, Node v22.22.3, npm 10.9.8.
No browser, iOS device, or Android device is available in this sandbox
(checked: no chromium/firefox/playwright), so browser/device-dependent checks
are marked UNVERIFIED rather than claimed.

## Automated evidence

| Check | Command | Result |
|---|---|---|
| Type-check + production build | `npm run build` (`tsc -b && vite build`) | **PASS** — built in ~4s, `dist/` emitted (chunk-size warning only) |
| Unit tests | `npm test` (vitest) | **PASS** — 14/14 tests in `src/lib.test.ts` |
| Dev server smoke test | `curl http://localhost:5173/` and `/src/main.tsx` | **PASS** — HTTP 200, app shell served; preview host allowed (`allowedHosts: true`) |

Unit tests cover: CSV parsing (headers, trimming, quoted commas), row validation
(missing values, unmapped fields, duplicate detection), field extraction and
placeholder substitution (incl. non-mutation), SVG sanitisation, clamping, and
template integrity (every template builds in-bounds objects; every card/badge
template carries a locked “NOT VALID” compliance mark; IDs unique).

## Acceptance criteria (blueprint §12)

| Area | Status | Evidence / notes |
|---|---|---|
| Visual quality at all widths | UNVERIFIED | Responsive CSS implemented (320–1440px breakpoints, mobile bottom nav, editor sheets); no browser in sandbox to screenshot. Live preview provided for manual check. |
| Navigation — every CTA routes | PASS (code) / UNVERIFIED (click-through) | All routes are hash routes in `src/App.tsx`; no dead buttons in code review. Click-through not possible without a browser. |
| Templates — search/preview/select/edit | PASS (code+tests) / UNVERIFIED (click-through) | Search/filter/favourite/preview/use implemented in `Library.tsx`; template integrity unit-tested. |
| Editor — add/select/move/resize/reorder/delete | PASS (code) / UNVERIFIED (interaction) | Pointer drag/resize/rotate, snapping, layers, align, duplicate, delete implemented in `Editor.tsx`; not interaction-tested (no browser). |
| Undo/redo | PASS (code) / UNVERIFIED (interaction) | 50-state history for add/delete/drag gestures + Ctrl+Z/Y. |
| Save/load — survive refresh | PASS (code) / UNVERIFIED (browser) | Autosave to localStorage with saving/saved/error badge (`store.tsx`). Refresh test needs a browser. |
| Export PNG/PDF open & match preview | UNVERIFIED | Renderer shared between preview/export (`exporter.ts`); jsPDF embeds at exact mm size. No canvas/browser in sandbox to generate and open files. **Next action:** open the live preview, export one PNG + one PDF, open both and compare. |
| Batch — valid rows generate, invalid explained | PASS (code+tests) / UNVERIFIED (end-to-end) | Validation unit-tested; `fixtures/sample-staff-cards.csv` includes a missing value + duplicate. ZIP generation via JSZip implemented. End-to-end run needs a browser. |
| Mobile core workflow (iOS Safari / Android Chrome) | UNVERIFIED | No devices in sandbox. Mobile layouts, 44px targets, touch pointer events, pinch-zoom and safe-area padding implemented. **Next action:** test on a real phone via the live preview URL. |
| Accessibility (keyboard, labels, focus, contrast) | PASS (code) / UNVERIFIED (audit) | Semantic landmarks, aria-labels, focus-visible styles, keyboard shortcuts, labelled controls. No automated audit run (no browser). |
| Security/privacy | PASS (code) | Upload validation (type/size/dimensions), SVG sanitisation (unit-tested), local-only storage, no secrets, no network calls. |
| Build quality | PASS | Clean `npm install` + `npm run build` + `npm test` all pass in this sandbox. |

## Manual QA checklist for the reviewer (5 minutes)

1. Open the live preview → Home → Templates → search “badge” → preview → **Use template**.
2. In the editor: drag the name text, resize a corner, add a Shape, Ctrl+Z, Ctrl+Y.
3. Refresh the page — the project should still be there (“Saved” badge).
4. Export → PNG → open the file; Export → PDF → open the file; compare with preview.
5. Bulk create → Organisation staff card → import `fixtures/sample-staff-cards.csv` →
   check the validation issues → preview → generate → open the ZIP.
6. Resize to 375px (or open on a phone) → create/edit/save/export from the bottom bar.
7. Assets → upload a PNG; try a `.txt` file (should be rejected with an error).

## Known limitations

- Multi-select resize/rotate applies to the primary selected element; move applies to all selected.
- Inspector numeric edits are autosaved but do not add undo history entries (drag/add/delete do).
- Export history keeps the latest 60 entries, device-local only.
- No cloud sync or accounts (by design — local-only MVP, explained in-app).
