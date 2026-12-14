# CLUTCHGRID

ESPORTS TOURNAMENT COMMAND

React and TypeScript command center with Live SQL and Standalone Demo modes, 12-table operations, 27 analytical queries, and a 17-slide defense presentation.

From this directory, run `npm install` and `npm run dev`. Run `npm run build` for the production build. See the [project README](../README.md) for API and SQL Server configuration.

The original brand artwork lives in `public/assets/logo.png`. To regenerate the transparent lockup, isolated CG monogram, 64/32/16-pixel favicons, and 180-pixel Apple touch icon, run `python scripts/prepare_brand.py` with Pillow installed. The script preserves the supplied transparency, feathers near-black edges, and crops the emblem above the wordmark. It leaves the original image intact.

The shared `src/components/BrandLogo.tsx` renders the lockup or isolated emblem. Logo styles include screen blending and cyan/magenta hover glow. The compact sidebar uses the CG emblem; the expanded sidebar and opening presentation slide use the full logo.

The 17-slide academic defense at `/presentation` includes custom SVG Chen ERD and relational schema engines. Drag to pan, use the wheel or +/? to zoom, and choose FIT VIEW to reset. Zoom is relative to fit (50?180%). Select an entity/table to inspect its rules, columns, and connected relationships. The ERD can hide attribute ovals. Arrow keys pan a focused diagram; elsewhere ArrowLeft/ArrowRight or Space navigate slides. Escape closes the index drawer, exits fullscreen, or returns to the dashboard. The drawer supports direct access to slides 01?17.

Presentation schema types and SQL examples are extracted from `public/assets/Project_Final_v3.sql`. After updating that source, run `python scripts/extract_defense_sql.py` to refresh `src/components/diagrams/defenseSql.json`. The metadata reflects the final ALTER TABLE definitions. The DQL showcase executes existing read-only queries 24, 14, 9, and 26 through the current Live SQL / Standalone Demo adapter. Editable student IDs are persisted separately in browser storage.
