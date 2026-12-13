# World Architect implementation checklist

Checked entries describe implemented functionality. Unchecked entries identify remaining scope from the brief.

## Phase 1 — Foundation
- [x] Strict TypeScript, App Router, Tailwind, Zustand, independent seedable engine and worker.
- [x] Axial, cube and odd-row coordinates, picking, rings, lines, radius, connected components, flood fill, A* and horizontal wrapping.
- [x] Pointy hex camera, minimap, keyboard navigation, pinch, mouse wheel and full-map fit.
- [ ] Animated camera easing and complete repeated-world selection overlays at extreme zoom.

## Phase 2 — Geography
- [x] Quick size, climate, terrain, resource abundance and distribution selectors and a numeric wonder target. Resource-free worlds skip all start bonuses.
- [x] 21 template choices, 10 size presets, custom dimensions, collapsible numeric controls and one local preset slot.
- [x] Periodic simplex noise, plate velocities and uplift, land components, shelves, lakes, temperature, wind, moisture and vegetation.
- [x] Priority flood on shared corners, downstream paths, tributary discharge, river edges and basin identifiers for river owners.
- [ ] Full drainage catchment labels, physically calibrated erosion, deltas and complete biome and feature generation. Several templates reuse terrain masks and parameter adjustments. Symmetry applies to elevation generation.

## Phase 3 — Editor
- [x] 20 tools, drag interpolation, radius, falloff, strength, noise, smoothing, erosion, climate adjustment, terrain restrictions and lock-aware tile patches.
- [x] Multi-selection, rectangles, lasso, island and condition matching, copy, cut, stamp, preview, rotate and mirror.
- [x] 150 grouped history entries, regeneration layer and region preview, manual edges, route to water or target, name, discharge, waterfall, navigability and sandbox reversal.
- [ ] Configurable history byte budget, separate locks for all water and vegetation sublayers, brush favorites, complete edge transforms on pasted regions and transactional integrity across every inspector and clipboard operation.

## Phase 4 — Content
- [x] Resource and wonder catalogs, custom definitions, footprint drawing, rotation, mirror, multi-cell placement, movement and deletion through wonder tools.
- [x] Scored starts, preferences, balance options and independent settlements. Validation links and undoable removal of incompatible resources.
- [x] Original procedural artwork for 87 resources and 64 natural wonders. Cached sprites appear on the map, in the palette, inspector, encyclopedia, placement previews and illustrated PNG exports. A Playwright test verifies distinct rendered thumbnails and selection in both palettes.
- [ ] Full catalog economics, manual wonder shortlists, manufactured trade goods, stronger competitive balance guarantees and complete validation/repair coverage. Sandbox and direct inspector edits can produce inconsistent maps.

## Phase 5 — Rendering
- [x] Local graphics editor for terrain, swatches, relief, biomes, features, edges, starts, overlays, frames, resources, wonders, interface branding and toolbar icons. Browser-local raster overrides with reset, PNG download and stroke history.
- [x] PixiJS WebGL sprites with canvas fallback, cached terrain chunks, visible-area culling, procedural art, terrain detail levels, grid, minimap and 25 selectable views.
- [x] Linked statistics bars, climate summaries, river lengths, starting scores, layers and label controls.
- [ ] Dedicated political ownership data, full scoring heatmaps, numeric legends per view, complete overlay set and bundling artwork with world files. Political and continental views currently both use landmasses. Some views use proxies such as local fertility.

## Phase 6 — Storage and performance
- [x] IndexedDB local saves, automatic recovery of most recent save, manual snapshots, restore as copy, save as, rename, thumbnails and delete confirmation.
- [x] JSON and gzip round trip, settings, heightmap and catalog imports. PNG, SVG, CSV, elevation and seed exports.
- [x] Production manifest, generated service worker cache, disconnected reload and offline generation.
- [ ] Comprehensive migration suite across future schemas, complete cross-layer reconciliation after selective generation, persistent graphics preferences and extensive memory profiling.

## Phase 7 — Verification
- [x] Vitest suite, Playwright editing at three viewport sizes, generator preview, undo, catalog creation, build, offline and benchmark scripts. README includes launch and exchange instructions.
- [ ] Physical touch device, multiple browser engines, screen reader and full button matrix testing. Missing full context menus, resizable panels, colorblind palettes, UI scaling and long-press controls.

### Measurements

Windows, headless Chrome, 1366 × 820 viewport, production server, software WebGL permitted. Each pan sample dispatches 60 keyboard steps across animation frames at initial zoom and verifies that the camera rectangle moved. Times include generation, UI loading, thumbnail and the debounced save. These are single-run observations, not guaranteed frame rates.

| World | Generate through local save | Keyboard pan |
| --- | ---: | ---: |
| 160 × 100 | 1.927 s | 33.7 FPS |
| 320 × 200 | 4.665 s | 32.4 FPS |

Reproduce with scripts/benchmark.cjs. In a separate Vitest run generation alone took 524 ms and 1,560 ms respectively. Concurrent workloads affected timings. The production build emitted webpack cache snapshot warnings but completed static generation and postbuild.
