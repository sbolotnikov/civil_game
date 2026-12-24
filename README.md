# World Architect

**[Empires player guide, settings and translation notes](GAME.md)**. Choose Play on an open map.

Local, seed-driven strategy map editor. The opening map is generated from settings on first use. Later visits open the most recently saved world in this browser profile.

## Run

Use Node.js 22.13 or newer and Yarn Classic 1.22.11. In Windows PowerShell use yarn.cmd if execution policy blocks yarn.ps1.

```sh
yarn install --frozen-lockfile
yarn dev
```

Open http://localhost:3000. For installation and offline use, run the production build and visit it once online. Use the browser's install command on HTTPS or localhost. The postbuild step creates public/offline.js with the current build's worker, application and renderer assets. Wait for service worker activation before disconnecting.

```sh
yarn build
yarn start
```

No account, remote generation service or paid API is required. Each origin has its own IndexedDB library. Deleting browser site data removes that library. Export important work as JSON.

## Quick world setup

Choose **New world** on desktop or in the world menu on smaller screens. The template selector includes 21 map types. Big, Bigger and Biggest select 160 × 100, 240 × 150 and 320 × 200. The size dropdown also offers smaller maps and custom dimensions. Regenerate keeps the existing dimensions to preserve tile IDs.

Climate presets adjust rainfall, humidity, lakes and rivers. Terrain presets change the mountain and hill thresholds, geological activity and plains coverage. Advanced sliders can override each choice. **None** turns off resource generation, including start bonuses. When resources are enabled, Balanced reduces regional specialization and attempts to place essential resources near starts. Uneven biases distribution by tectonic region. The wonder count is a target subject to compatibility and spacing. Zero disables wonder placement. Regeneration respects selection and layer locks.

## Resource habitats

Realistic editing, generation and validation use the resource catalog. Cotton grows on open grassland or plains at 16–38 °C and 30–85% moisture. Truffles require Woods on grassland or plains at 6–26 °C and 35–90% moisture. These game balance values model habitat suitability. Both resources exclude snow, glaciers and sea ice. Minerals can still occur on snowy ground and reindeer can inhabit cold terrain.

Green brush previews indicate eligible tiles. Incompatible placements and locked cells appear red. Changing an existing habitat clears incompatible unlocked resources in the same undo step. Sandbox allows deliberate exceptions with a warning. For older saved worlds, open Validate and choose Clear incompatible unlocked resources to repair conflicts. Locked resources are preserved.

## Graphics library

Open **Graphics** in the toolbar or **Edit graphics** in the world menu. Choose an asset group and name. Paint directly, erase to transparency, tint, fill, mirror or replace the image with PNG, JPEG, WebP or SVG. The PNG button exports the current drawing. Save artwork applies the result to every local world. Reset restores the original. The drawing canvas has its own 30-step undo history.

Edits are raster overrides saved in a separate IndexedDB database on this browser and origin. Map PNGs reflect the active artwork. World JSON contains simulation data and catalog rules, not image overrides. Download individual PNGs to transfer artwork to another browser. Terrain art is clipped to hexes. Swatches control the separate palette illustrations. Relief, biome and feature overlays without a built-in illustration start transparent. A saved graphic replaces the procedural variations of that asset. The interface logo affects the editor header only.

## Editing

- The mountain logo opens Home. The world name opens file actions, validation, application settings and the encyclopedia.
- Use the plus button to build a world. Set seed and dimensions, choose a template and expand the settings groups. Regenerate opens a layer picker. If a selection exists the changes are scoped to it. Inspect the preview and apply or dismiss it.
- Select a swatch and drag on the map. The brush uses axial hex distance. For a single cell set radius to 0. Shift-click adds to the selection. The ellipsis expands the tool rail.
- Select a tile for the inspector. Region offers matching terrain, island, radius, lasso, rectangle, watershed, environmental and resource selection. Save stamp stores one reusable local selection. With a copied selection, choose Region to rotate or mirror it and click to place.
- River edits the nearest edge. To sea routes from a corner to water. To target takes two clicks. Reverse requires sandbox mode. Rivers use the tile on one canonical side as owner.
- In Encyclopedia choose an entry or create one. Edit compatibility, abundance weight, yields and footprint. A wonder's name identifies the group. Placing an existing wonder moves it. Erasing a member removes its group.
- Resource coins and hexagonal wonder scenes are visible by default. The brush palettes show the artwork and preview the selected item under the cursor. Custom names use procedural fallback artwork.
- Layers switches views and overlays. Click the minimap to center. Click a statistics bar to highlight its cells. Validation results focus affected tiles.
- Manual save creates a snapshot. Automatic save is debounced. Restoring a snapshot creates a new editable world. Keep a separate JSON backup before major edits.

## Shortcuts

| Keys | Action |
|---|---|
| Ctrl N / O / S / Shift S | New / open / snapshot / save as |
| Ctrl Z / Ctrl Shift Z | Undo / redo |
| Ctrl C / X / V / D | Copy / cut / preview paste / duplicate |
| Ctrl K | Search commands |
| V / B / E / I / R / F | Select / terrain / erase / sample / river / fill |
| G / M | Grid / minimap |
| [ / ] | Decrease / increase brush radius |
| Space + drag, secondary drag, arrows | Pan |
| Wheel, pinch | Zoom around pointer or touch |
| Delete / Esc | Clear selected cells / dismiss or cancel |

## Architecture

The Next.js App Router page orchestrates React UI, Zustand editing state, file operations and a cancellable Web Worker. The public engine entry is app/engine/index.ts. Its data and algorithms run independently of React, PixiJS, Dexie and Next.js. Use generateWorld with a copy of defaults, then serializeWorld and deserializeWorld to exchange maps. Call regenerateLayer or regenerateRegion with two compatible worlds to obtain tile replacements. Future game systems can key cities, units and ownership by world identifier and tile ID.

- hex.ts converts between odd-row offset, axial, cube and pointy pixel geometry. Horizontal wrapping uses the closest periodic copy. The pathfinder uses hex distance as an A* heuristic. Supply costs of at least one and Infinity for blocked cells.
- generate.ts hashes the seed into a reproducible random stream. Cylindrical 3D simplex sampling gives periodic noise. Warped Voronoi plate boundaries and relative velocities contribute uplift to a multi-scale elevation field. A quantile determines sea level. Connected components distinguish land and small lake basins. Latitude and altitude govern temperature. Zonal vapor transport and uplift affect rain, vegetation and terrain. This is a heuristic model.
- drain.ts builds an integer corner graph. A priority flood from water assigns one downstream parent per reachable vertex. Wet elevated sources trace those parents and accumulate shared-edge flow.
- catalog.ts supplies rule records, overrides, rotations and footprint checks. Placement and start scoring use local environment and distance constraints. analysis.ts computes map statistics and river graph diagnostics.
- editor.ts retains before/after tile references for up to 150 grouped strokes. camera.ts culls off-screen chunks, caches procedural canvas textures by scale and redraws affected chunks. PixiJS composites visible sprites through WebGL with a canvas fallback. art.ts draws the terrain and export images.
- storage.ts owns Dexie tables and file exports. The production service worker uses a build-scoped cache. The development server does not register it.

## Exchange format

World JSON schema 1 contains generatorVersion, name, seed, width, height, wrapX, generation settings, custom catalog overrides and tiles. The IndexedDB envelope separately records local ID, creation and modification timestamps and a thumbnail. The exchange file omits those local fields. Tiles are row-major with id = r × width + q + floor(r / 2). Each contains axial q/r, terrain, relief, normalized elevation, temperature, rainfall, moisture, biome, plate, landmass, features, resource, wonder, start, locks, notes, name, watershed and edges. Derived yields, passability, fertility, freshwater and movement costs are computed by the engine.

Edges use directions 0, 1, 2 (east, southeast, southwest). The other three are read from the adjacent tile with edgeAt. Flow zero represents a cliff. Positive flow is a river with a reverse flag relative to clockwise corner order. Empty object names are empty strings. Wonder tiles share a unique name. The importer fills missing v1 defaults and rejects unsupported versions.

Import accepts JSON, gzip JSON, exported settings and grayscale PNG with one pixel per cell (8–400 wide, 8–250 high). Mid-gray approximates sea level. Catalog JSON has its own importer in Encyclopedia. PNG exports use the active overlays. SVG is simplified. CSV is for analysis. The complete round-trip formats are JSON and gzip JSON.

## Verify

```sh
yarn test
yarn e2e
```

Playwright expects locally installed Chrome and a running server on localhost port 3000. For the offline and performance probes start a production server on port 3100 using yarn local, then run node scripts/check-offline.cjs and node scripts/benchmark.cjs. URL_BASE overrides the probe origin. Benchmarks depend on CPU, GPU backend and concurrent load. See IMPLEMENTATION.md for remaining work.


## Wonder artwork and sharing

Replace the matching SVG in `public/game/Wonder/wonder_pack/` for natural or constructed wonders. Use lowercase names with underscores, for example `mount_everest.svg` or `great_pyramid.svg`. The filename list is in `app/game/wonderPack.json`. A square 100 × 100 SVG works best. Existing in-game artwork overrides take priority.

Run `yarn wonders` to fill missing files from the original artwork. Development and production builds run this automatically. Rebuild for installed offline copies.

Share app uses `public/share.png` (1200 × 630). Set `NEXT_PUBLIC_SITE_URL` to the public HTTPS origin before building so social crawlers can retrieve the preview. Share full map exports the current map as a PNG.

## Trade routes

See [Traders, caravans and trade routes](CARAVANS.md) for controls, cargo, rules, save compatibility and implementation notes.

## City management

See [Citizens and city efficiency](WORKFORCE.md) for workforce controls, balance formulas and migration details.
