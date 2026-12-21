# DEPLOY
Local-dev only: no deployed site on record in tree.

To run locally:
1. Client: `npm install` + `npm run dev` in `client/` (Vite, expects `http://localhost:5173`).
2. Server: `npm install` + `npm start` in `server/` (Express chat proxy on `http://localhost:3001`; health at `/api/health`).
3. Tests: `npm test` in `server/` (`mocha test.js`; 2-endpoint 404 contract).

2026-12-21 status: static gates VERIFIED via escalated shell — `oxlint` 0 errors, `vite build` succeeds (607 modules), `server` mocha 7 passing; live-model caveat: default Llama vision ID 404s on OpenRouter (no provider), replacement is owner call. No deploy (local-dev only, servers down: `:3001` serves Omnifeed not succubus, `:5173` refused).
