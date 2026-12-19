# Old Guys Cabinetry — frontend

React 19 + Vite + Tailwind single-page app. Deployed on **Vercel**; the API lives in the separate backend repository
(`cabinet-backend`, on Railway).

- Auth: Supabase Auth in the browser; every tRPC request sends the user's access token as `Authorization: Bearer`
- API: tRPC calls go straight to `VITE_API_BASE_URL` (CORS); images/files, `robots.txt`, `sitemap.xml` and store/3D page heads are
  proxied to the backend by `vercel.json`
- Affiliate stores: `<slug>.cabinetdealz.com` is redirected to `/store/<slug>` by Vercel

## Develop

```bash
pnpm install --frozen-lockfile
cp .env.example .env          # fill in
pnpm exec vite                # dev server (needs the backend running, or VITE_API_BASE_URL pointing at one)
pnpm exec vite build          # production build -> dist/public (what Vercel runs)
pnpm exec vitest run          # tests
```

See `DEPLOY.md` for the Vercel/Railway/DNS setup and the smoke-test checklist.

## Notes

- This repository contains only the frontend plus the `shared/` modules it imports. It has no server code.
- `package.json` is shared with the backend and still lists server dependencies and scripts; only the Vite scripts apply here.
- `pnpm check` (TypeScript) needs the backend's `server/routers` for the `AppRouter` type, so run it in the full project, not here.
- About 50 tests currently fail (existing, unrelated to the split); the rest pass.
- Never put server secrets in a `VITE_` variable: they are bundled into public JavaScript.
- Auto-Design is the measured kitchen build, available to every visitor in a kitchen Designer — public site or storefront, signed in or not. A refrigerator already in the layout turns it off and grays the control out. Wall widths (`Wall N: 144"`) appear only in the Auto-Design setup view. A sink placed during that build gets one deck-mounted faucet; the picker reads `pelican.byCategory` (`Sinks & Faucets` / `Faucets`) and `surfaces.recommended` (`role: "faucet"`). It is also on the floating canvas rail, which is the only control left when canvas-only (fullscreen) mode hides the toolbars.
- Auto-Design opens two more pop-ups beside the sink-base options, and both auto-place: **Choose a sink** (`AutoDesignSinkDialog`, reading `pelican.byCategory` `Sinks & Faucets` / `Sinks` plus `surfaces.recommended` `role: "sink"`) and **Choose a tall cabinet** (`AutoDesignTallDialog`, the line's tall oven/pantry boxes). A sink pick seats the real Pelican basin in the sink base — a farmhouse sink swaps in its matching `FSB` base — and a tall pick is auto-placed in a free span that clears the wall ends, the refrigerator end panels, and the ceiling. Roll-out trays, valances, and trim are add-on accessories, not boxes, and never appear in either pop-up. `docs/pelican-box-coverage.md` records which catalog boxes the auto builder and the 3D Designer offer (`npx tsx scripts/pelican-box-coverage.ts` regenerates it from fixtures).
