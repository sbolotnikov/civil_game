# Resource distribution and starting positions

Choose a distribution in the map generator. The three buttons set density, regional bias, clustering and essential resource assistance together. Adjusting a slider or density afterwards creates a custom mix. None disables every deposit. Existing worlds retain their stored tiles. To change an existing map, explicitly regenerate the Resources layer. Keep Starts unchanged to balance around the existing markers. Locked resources and locked empty cells survive regeneration. Small selected areas can only receive changes inside the selection.

| Preset | Density | Regional bias | Clustering | Target travel cost for missing Timber, Iron and Horses |
| --- | ---: | ---: | ---: | ---: |
| Balanced (default) | 38 | 35 | 25 | 6 |
| Abundant | 80 | 20 | 30 | 4 |
| Regional | 38 | 85 | 65 | 8 |

The generator ranks land by fertility, production, fresh water, coast, expansion, resource density, wonders and preferred geography. The strongest 64 candidates and the leading site per 6 by 6 neighborhood get a weighted land search. Spacing increases with map area per civilization. Random starts opt out of ranking. Campaigns prioritize numbered civilization markers unless a particular starting tile is requested.

The land search uses the editor's pre-road movement model. Flat ground costs 1, hills and forests add 1 each. Mountains and water block travel. Food and construction are sought within 5 movement points, Timber, Iron and Horses within 10. Stone, Clay and Marble qualify for construction. Existing deposits count. The generator only adds missing groups on eligible sites. This measures expansion potential before borders, rival claims or technology checks. Starts can share deposits. Hostile climates, tiny islands, disabled resources or restrictive custom rules can leave gaps.

For Oil, Coal, Aluminum, Uranium, Lithium, Silicon and Rare Earth Elements the generator seeks three separated land deposits connected to any marked civilization, favoring different plates. The minimum separation is 22% of the shorter map dimension rounded down, at least four hexes. It keeps other deposits, including offshore Oil. No civilization gets a personal late-game guarantee.

## Resource Finder

Open Resource Finder in the campaign map sidebar. Type part of a name and choose a result to center the nearest known deposit and outline every known match in gold. The selected hex has a white outline. Use the arrows to cycle, or collapse the finder to clear highlighting. Distance is the approximate hex distance to the closest friendly city, not a route estimate. The count describes discovered sites, not remaining stock. Only explored tiles and unlocked Supply entries qualify.

## Reproducible survey

Run in PowerShell with the project dependencies installed.

```powershell
$env:WORLD_SURVEY="1"
yarn test app/engine/survey.test.ts --silent=false --reporter=verbose
```

Seeds basalt and delta, default Continents settings, eight civilizations and five settlement markers. Each mode used both seeds at 32x20, 44x28, 60x38, 74x46, 84x54, 96x60, 106x66, 160x100, 240x150 and 320x200. The survey counts all eight marked starts per map, including those a smaller campaign might leave unused.

| Measure over 20 maps per preset | Balanced | Abundant | Regional |
| --- | ---: | ---: | ---: |
| Starts with all five groups | 160/160 | 160/160 | 160/160 |
| Mean movement cost to closest member of each group | 4.62 | 4.47 | 5.20 |
| Total resource tiles | 21,562 | 42,692 | 21,026 |
| Late deposits | 5,091 | 9,460 | 6,027 |
| Offshore late deposits | 1,638 | 3,045 | 2,298 |
| Late land deposits outside all starting land networks | 278 | 441 | 355 |
| Map/resource pairs with two separated reachable deposits | 140/140 | 140/140 | 140/140 |
| Mean plates with reachable deposits per late resource per map | 7.34 | 8.91 | 6.39 |
| Mean distinct late resources within 5 movement points per start | 1.04 | 1.66 | 1.19 |

All generated deposits passed habitat validation. A disconnected land deposit may become accessible through sailing or tunnels. The survey measures potential access, not exclusive ownership or game outcomes. It verifies at least two separated deposits per resource, while the generator targets three. Tuning is in public/rules/distribution.json. Supply.json and commodities.json retain discovery and resource definitions.
