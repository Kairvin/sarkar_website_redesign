# Sarkar interactive product page

React / Next.js / Three.js. The GLB assets in `public/models` are exported from the Blender source in the parent project's `assets/blender` folder.

`npm run dev` starts the local preview. `npm run build` produces the production build. `npx tsc --noEmit` checks types.

Fragrance selection changes the model, atmosphere, copy, notes and price. The bag persists locally and checkout opens the official Sarkar store. Product metadata was verified on 7 September 2026; keep public variant IDs and prices up to date in `app/store-data.json` and `app/products.ts`.

The optional WebMCP selection tool is feature detected. Its runtime contract has not been tested in a supported browser context. No browser visual QA was run.
