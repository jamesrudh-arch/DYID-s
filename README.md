# Document Studio

A mobile-first, browser-based workspace for designing, personalising, managing and
exporting **legitimate organisation documents** — staff/member/student cards, event
passes, visitor & contractor badges, volunteer passes, and certificates.

Built from the product blueprint in `docs/IDMAN_pro_Advanced_Product_Blueprint.html`.
Reference research (including what was actually observed on idman.pro and the scope
decision) is recorded in `docs/RESEARCH.md`.

> **Responsible use:** This app does not create government IDs, passports, licences,
> financial or utility records, or anything that could be mistaken for an official
> document. Card/badge designs carry a locked “SAMPLE · NOT VALID” mark. See the
> in-app Privacy page.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

## Build & test

```bash
npm run build    # type-check + production build → dist/
npm test         # vitest unit tests
npm run lint     # tsc --noEmit
```

Deploy `dist/` to any static host (hash routing — no server config needed).

## Architecture

- **Vite + React + TypeScript SPA**, hash routing (`src/App.tsx`).
- **Local-only persistence:** projects, assets, brand kit, exports and settings live
  in `localStorage` (`src/store.tsx`). No server, accounts, or tracking. Workspace
  backup/restore via JSON (Settings).
- **Object model:** `Project → Page[] → DesignObject[]` (`src/types.ts`). One model
  drives the editor, previews and exports.
- **Editor** (`src/pages/Editor.tsx`): pointer-based drag/resize/rotate with snapping
  guides, multi-select, layers, alignment, undo/redo (50 states), keyboard shortcuts,
  pinch-zoom, mobile bottom tool drawer + property sheets.
- **Export** (`src/exporter.ts`): the same object model is rendered to `<canvas>`
  for PNG, and embedded at the exact physical size (mm) into PDF via jsPDF.
  QR codes via `qrcode`. Bulk generation renders per-row PNGs and bundles them
  with JSZip (`src/pages/Bulk.tsx`, CSV via Papaparse).
- **Templates** (`src/templates.ts`): 12 templates across 8 categories, each with
  stable IDs, dimensions, sides and editable objects. Template updates never
  overwrite existing projects (using a template always creates a new project).
- **Design system:** tokens from the blueprint — navy `#102A43`, blue `#2563EB`,
  teal `#237A80`, page `#F3F6F8` (`src/styles.css`).

## Project structure

```
src/
  types.ts        data model + units
  templates.ts    template definitions
  lib.ts          CSV, validation, file helpers
  exporter.ts     canvas renderer, PNG/PDF export
  store.tsx       persistence + app state
  components/ui.tsx  shared UI (buttons, modal, toasts, icons)
  pages/          Landing, Library, Dashboard, Wizard, Editor, Assets,
                  BrandKit, Bulk, Exports, Help, Settings, Privacy
  lib.test.ts     unit tests
docs/             blueprint, research record, test report
fixtures/         sample CSV for bulk creation
```

## Sample bulk CSV

`fixtures/sample-staff-cards.csv` — import it in **Bulk create** with the
“Organisation staff card” template (fields `name`, `role`, `staffId`, `validUntil`
auto-map by header name). It intentionally includes a missing value and a duplicate
so you can see validation reporting.

## Deployment

Deployed via GitHub Pages (`.github/workflows/deploy.yml`). See
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the one-time Pages setup step
and status log. Public URL: https://jamesrudh-arch.github.io/DYID-s/
