# City and district artwork

Open **Architecture** in a campaign. Select a structure or click an era sample, then try changing the size, construction, condition and landmark selection. **All subjects** expands the comparison sheet. These controls preview art locally. In the map editor, use **Settings > Architecture studio** to apply or clear a tile appearance. An override takes precedence over automatic evolution on that tile. It does not found a city, award buildings or change production. Clear it to follow the game again.

## From map state to artwork

The existing hex canvas already handles camera transforms, terrain, resources, roads, rivers, natural wonders, unit art and selection. The former city and district icons conveyed little about the underlying building list. Map.tsx now consumes a tile index of visible structures and remembered silhouettes. The new drawing pass uses the existing coordinate system and keeps the independent terrain, infrastructure, unit and wonder packs. It requires no 3D runtime or animation loop.

| Game input | Artwork |
| --- | --- |
| Owner's era index 0-2, 3-4, 5-6, 7-9 | Ancient, medieval, industrial, modern. Index 9 adds a future detail. |
| City population 1-4, 5-9, 10+ | Small, medium, large. Decline uses the same thresholds. |
| Active district plan | Foundation. Only the front of the queue gets construction art. |
| Completed district with 0-1, 2-3, 4+ matching buildings | Small, medium, large. District size is independent of city size. |
| Independent faction stage 0-4 | Five settlement silhouettes, faction pennant and specialization emblem. |
| City HP below 75 | Damage across its architecture. Recovery above the threshold clears damage. |
| B18, B19 or B20 | Walls at the center. |
| Holy city, religious district | Holy symbol at the center, shrine or majority symbol in the district. |

Edit period, density, development and support in **app/game/architecture.ts**. The resolver uses completed Building.district assignments. For districts lacking their own dedicated chains, support maps existing related infrastructure to the district. A single building can inform more than one site. Short chains may never reach the largest size under current rules. Construction progress uses accumulated work and the current production cost.

The first major city carries the capital marker. Faction colors use small banners. Capturing a city changes the banner and the owner's era. Surviving historic buildings retain their own designs. World wonders take first priority, then notable buildings and era. Protected heritage favors older architecture. The map shows a selection of landmarks to preserve readability. The simulation retains the full list.

Below zoom 29 or with simplified art, the renderer suppresses fine details. At normal zoom one landmark anchors left of center. Zoom 50 adds a second on the right. The overlay stack adds environmental accents, walls, future details, heritage, landmarks, construction and damage. Water-facing districts can mirror toward the coast. Layer controls in **Layers** let players tune the detail or switch back to legacy symbols.

**Fog and saves.** The player sees current domestic architecture. Sight updates foreign observations, and remembered views render dimmed outside sight. Older games start with an empty observation record and learn these views through exploration. Scenario appearances are optional. Maps without them retain the original recovery key. Only visual state is serialized, never canvas objects or decoded images.

## Replacing artwork

Use [the manifest](public/assets/architecture.json) to find the exact public path. Replace a file in place with a transparent self-contained 100 by 100 SVG with a matching viewBox. Keep the footprint centered and the baseline near the lower edge. Rebuild and refresh the offline cache after replacing artwork.

| Set under public/assets | Files | Production |
| --- | ---: | --- |
| cities | 12 | Four eras times three densities |
| districts | 252 | 21 district families times the same 12 variants |
| settlements | 5 | Faction stages |
| buildings | 103 | Building IDs with shared roof, tower, temple, industrial and civic forms |
| overlays | 9 | Foundation, ruin, crown, walls, snow, future, heritage, construction and damage |

All 381 files are editable procedural vector compositions. Building icons share architectural motifs, so some are visually similar. Existing wonders, specialization badges and legacy map icons are reused. No missing files or blank stand-ins were found by the pack checker. The current compact SVGs total 1,640,186 bytes uncompressed. The largest is 12,386 bytes. No lossy optimization was applied.

Run `node scripts/architecture.cjs` for an inventory and SVG sanity check. Run with `--generate` to fill missing files and rebuild the manifest. Preserve custom art in version control. The development gallery's **Asset inspection** checks browser decoding and can export problems as JSON, CSV or text.

If a variant fails, the renderer tries the same subject's small design, ancient small, the legacy symbol and finally the generic city. Optional overlays can drop out independently. The image cache loads on demand and attempts eviction past 180 entries. Pending loads may temporarily exceed that target. A weak cache reuses drawing instructions by view, detail level and layer settings.

## Implementation map

- app/engine/architecture.ts and model.ts define the visual schema and optional scenario data.
- app/game/engine.ts, contacts.ts, save.ts and recovery.ts initialize, observe, validate and restore views.
- app/game/architecture.ts, skyline.ts and Map.tsx resolve, compose and draw structures.
- app/game/Game.tsx, ArchitectureGallery.tsx, Layers.tsx, game.css, app/page.tsx and public/locales/en/layers.json integrate the gallery, map switches and editor.
- scripts/architecture.cjs and public/assets hold the generator, manifest and artwork.
- app/game/architecture.test.ts and e2e/architecture.spec.ts cover resolution, persistence, growth, rendering and scale.

## Limits and next art priorities

City health is the only live damage signal here. There is no independent per-building health or repair timer. Pillage and ruin designs are available for authored appearances. Terrain accents and coastal mirroring supply local variation. Dedicated regional libraries and animation remain optional. Prioritize distinctive silhouettes for shared building shapes first, then expand the smaller district building chains and add site-specific damage if gameplay begins tracking it.

## Verification and measurements

TypeScript, lint, production build and pack validation passed. The offline build lists 1,401 assets. Vitest passed 167 tests with one opt-in skip. The 230-turn simulation exceeded its timeout during the initial concurrent build and passed on both subsequent full runs under the original limit. The index test checks 100, 250, 500 and 1,000 cities with four districts each.

All five targeted Chrome tests passed. They check preview pixels and switching, all 270 comparison samples, decoding all 381 SVGs, map inspection, layer persistence and offline resume. Visual review references are the [comparison sheet](docs/architecture/matrix.png), [era gallery](docs/architecture/eras.png) and [opening map](docs/architecture/map.png). Pixel checks distinguish eras without requiring a platform-specific golden image.

| Cities | Districts | Direct SVG fps | Cached fps |
| ---: | ---: | ---: | ---: |
| 100 | 400 | 1.89 | 7.39 |
| 250 | 1,000 | 1.02 | 19.68 |
| 500 | 2,000 | 0.89 | 60.03 |
| 1,000 | 4,000 | 0.83 | 60.00 |

[Initial measurements](Architecture-before.json) and [cached measurements](Architecture-results.json) use a synthetic 1280 by 800 canvas over 32 frames per case with camera movement, scale changes and viewport culling. They measure the base art draw path only. They exclude terrain, UI, additional layers and AI. Both large cases drew 13,372 visible sprites in total. Cache warmup and varying host load affected timings, particularly the first cases. These measurements do not predict complete campaign frame rates. Loading and rasterizing all 381 images took 6.50 seconds in the final run. Their raw RGBA surfaces occupy about 23.8 MiB before browser overhead. Normal play requests artwork as needed.
