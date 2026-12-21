# Reference research record — IDMAN.pro

Date: 2026-12-21. Method: direct fetch of the public landing page (`fetch_page` on https://idman.pro/).

## What was actually observed

- Page title: "IDMAN - Instant Fake Document & ID Generator | No Photoshop Needed".
- Hero heading: "ID MAN: Your Go-To Service for High-Quality ID Photos".
- Hero copy states the service creates professional photos of ID documents including
  passports, ID cards, driver's licenses, utility bills and bank statements, with
  high-resolution results, per-photo billing, a referral program, and support via Telegram.
- FAQ content covers signature creation, photo cropping, date formats, server errors,
  watermark removal (paid), EXIF/metadata removal, and billing per photo.
- No editor, template gallery, or authenticated workflow was publicly inspectable from
  the landing page fetch. No screenshots of a private editor were obtained.

## Scope decision (controlling)

The supplied blueprint (`docs/IDMAN_pro_Advanced_Product_Blueprint.html`) explicitly
redefines the product as a **legitimate organisation document-design studio** and
explicitly excludes counterfeit government identity documents, fabricated financial or
utility records, impersonation workflows, and identity-verification bypass. This build
follows the blueprint's responsible-use scope, **not** the reference site's fake-document
offering:

- Supported: organisation staff/member/student cards, event passes, visitor badges,
  certificates, membership cards, internal access cards, fictional props and clearly
  marked samples.
- Excluded: government IDs, passports, driver's licences, visas, proof-of-address /
  utility bills, bank statements, payslips, forged seals/security features/MRZ, and any
  claim that output passes verification.
- Card/badge templates carry a locked, non-removable "SAMPLE · NOT VALID" mark.

Benchmarks cited in the blueprint (StencilID, BatchCanvas, Canva Docs) were used only
as documented product-direction references in the blueprint; no pixel-level claims are
made about them or about IDMAN.pro's private editor.

## Architecture decision

- Vite + React + TypeScript SPA, hash routing (static-host friendly).
- All processing is client-side: projects/assets/brand kit persist in `localStorage`
  (device/browser only — explained in-app in Privacy). No server, no accounts, no
  secrets. This matches the blueprint's "local-only MVP must explain limitations" rule.
- Export renders the same object model to `<canvas>` (PNG) and embeds it in a
  correctly-sized PDF via jsPDF, so preview and export share one renderer.
- Bulk generation: Papaparse CSV import → field mapping → validation → per-row PNG
  renders bundled with JSZip.
