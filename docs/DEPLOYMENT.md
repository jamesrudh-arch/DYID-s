# Deployment — GitHub Pages

**Public URL (once Pages is enabled):** https://jamesrudh-arch.github.io/DYID-s/
**Repository:** https://github.com/jamesrudh-arch/DYID-s
**Workflow:** `.github/workflows/deploy.yml` ("Deploy to GitHub Pages")
**Triggers:** push to `main` or `arena/**`, plus manual `workflow_dispatch`.

## How it works

The workflow installs dependencies, runs the unit tests, builds the app
(`npm run build` → `dist/`), and deploys `dist/` with the official
`actions/configure-pages` / `upload-pages-artifact` / `deploy-pages` actions.
Vite uses a relative base (`base: './'`) so the same build works under the
`/DYID-s/` project-site subpath and in local dev. Routing is hash-based, so no
server rewrites are needed.

## One-time setup (repository owner only)

GitHub Pages must be enabled once by the repository owner — the connected
integration token does not have permission to change this setting
(API returns `403 Resource not accessible by integration`):

1. Open https://github.com/jamesrudh-arch/DYID-s/settings/pages
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Re-run the workflow: **Actions → Deploy to GitHub Pages → Run workflow**
   (or push any commit to `main` / `arena/**`).

After that, every push redeploys automatically. No Vercel or other service is
involved. The app needs no backend: all processing is client-side and data is
stored in the visitor's browser (see in-app Privacy page).

## Deployment status log

- 2026-12-21 — Workflow run 50896241430 (branch `arena/08570488-dyid-s`,
  commit `d2bed37`): install ✓, tests ✓, build ✓, **Configure Pages ✗**
  (Pages not yet enabled on the repo). Deploy job skipped. Status: **BLOCKED**
  on the one-time owner step above.
