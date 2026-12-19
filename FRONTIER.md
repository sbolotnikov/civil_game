# Independent factions

## Playing and editing

Start a new campaign and expand the independent faction settings. Quick play uses the defaults. After contact, select the settlement on the map or open **World → Independent factions**. Filter for requests, partners or hostiles. A card shows the relationship from the community's perspective, observed defenders and deposits, development, the applicable capital benefit, available actions and history. A defense pledge can bring you into a war. Review the confirmation before accepting one.

In the world editor, use **Select (V) → Independent faction → Place camp** on open, food-producing land. Set the stage, name, population, archetype, specialization and banner. Maritime communities need adjacent sea. Keep sites at least four hexes apart, use distinct names and set the campaign limits high enough for all placements. The Starts lock protects placement. Remove community, undo, save and export use the normal editor operations. Changing a placement changes the map identity. Continue an existing campaign from its own save.

The defaults are balanced density and evolution, normal aggression, standard development and independence, up to 12 active communities and five mature states. Density can be disabled, sparse, balanced or abundant. Disabling density skips manual placements too. Evolution can be disabled, slow, balanced or rapid. Aggression ranges from peaceful to extreme. Development adjusts progress by 0.75, 1 or 1.25. Independence sets the base integration threshold to 88 for strong, 65 for standard or 48 for willing. Late spawning, relocation, hiring, integration and liberation have separate switches.

## Architecture and compatibility

The generator previously supplied settlement start markers. The diplomacy registry already understood camp through city-state identities, contacts, status changes and independent holdings. Markers alone had no autonomous production or development cycle.

Each playable community now has one permanent registry ID and one nation slot after the major powers. The registry owns political identity, contacts, directional views and status. The nation owns units, stock, research, treasury and a single home city. Versioned minor metadata holds origin, current home, traits, progress, orders, deadlines, requests and a dated journal. The existing city and diplomatic histories record population, combat and bilateral events. Changing stage changes the existing faction. A retired slot remains available for historical references. Major victory checks exclude these slots.

Old campaigns default to disabled generation. Existing active registry communities with one identifiable habitable home can bind to a slot once, retaining ID, assets and contacts. Ambiguous sites stay in the registry with a warning. No attempt is made to infer old ownership from unclaimed map markers. The loader checks ownership, locations, timers and references. There are at most 28 lifetime nation slots including retired factions and majors. The active and mature limits govern generation and promotion. Restoration can return a previously occupied site.

## Economy and development

Automatic capacity is rounded from non-water, non-peak land less 24 tiles per major, divided by 420, 230 or 135. The active limit still applies. The seeded placement pass prioritizes manual sites, then settlement markers. Automatic sites need food, no snow, resource, wonder, improvement, road or occupant, seven hexes from major cities and five from other communities. Every 38 turns at most one replacement can appear outside explored major territory. Later eras can start with encampments or settlements. Nomadic camps can move to a suitable nearby site before building permanent infrastructure.

| Current form | Progress to advance | Population | Treasury | Guard limit | Radius |
|---|---:|---:|---:|---:|---:|
| Barbarian camp | 10 | 2 | 12 | 2 | 0 |
| Developed encampment | 16 | 3 | 25 | 2 | 1 |
| Independent settlement | 22 | 4 | 40 | 3 | 1 |
| Independent city | 32 | 5 | 60 | 4 | 2 |
| City-state | — | — | — | 5 | 2 |

Encampments need a structure, settlements need a district and cities need two structures and an available mature slot. Progress per turn uses evolution pace × archetype rate × development setting × infrastructure factor ÷ game speed scale. Each route adds 12% and each structure adds 4%, capped at 25% together. Conflict, negative treasury, unrest, serious damage or shortages reduce progress by 0.4. Attacks remove two more points. Regression affects progress, without erasing an established political identity.

The shared economy operates once per turn. Food and housing determine growth, starvation can cost citizens and production pays for units and buildings. The AI uses normal research prerequisites, resource discovery, worker improvements, district placement, construction and stock checks. Camps start with a basic guard when enabled. Encampments begin research and simple construction. Settlements can train workers and place districts. Cities can research religion. Unit and infrastructure choices are limited by stage and researched era. Recruitment costs an additional 20 gold with a six-turn cooldown. The existing maintenance system applies.

| Archetype | Base aggression | Rate | Preferred specialization |
|---|---:|---:|---|
| Warrior | 85 | 1.05 | Military |
| Merchant | 18 | 1.12 | Commercial |
| Nomad | 58 | 0.65 | Scientific |
| Maritime | 72 | 0.90 | Maritime |
| Spiritual | 12 | 1.05 | Religious |
| Agricultural | 10 | 1.25 | Agricultural |
| Refugee | 33 | 0.88 | Cultural or industrial |

Temper varies by seed. Maritime groups can recruit naval forces. A guard holds home while others patrol, pursue visible threats, evaluate combat damage, rest or retreat. Aggressive groups can declare war against known nearby vulnerable powers. A raider adjacent to an observed ungarrisoned enemy city can take up to 18 existing gold, consuming movement and starting a nine-turn cooldown. A garrison or current tribute prevents the raid.

## Cooperation and conquest

| Specialization | Ability | Full yield per turn |
|---|---|---|
| Military | Academy of Warriors | 1 production |
| Commercial | Merchant Gateway | 3 gold |
| Scientific | Ancient Library | 2 science |
| Cultural | Cultural Crossroads | 2 culture |
| Religious | Sacred Springs | 2 faith |
| Maritime | Harbor of Nations | 3 gold |
| Industrial | Master Craftsmen | 2 production |
| Agricultural | Fertile Valley | 2 food |

The city-state receives its ability. At peace, partners receive half in their capital and preferred partners receive the full yield. Several powers can qualify. Hostility follows war or opinion below −20. Otherwise the score is influence + 0.2 × trust + 0.3 × cooperation − 0.4 × grievances. Friendly, partner and preferred partner start at 15, 32 and 55. Below 15 is neutral.

* A gift costs 30 gold and grants 8 influence. Aid transfers 55 gold, adds four progress and grants 12 influence. Both share a 12-turn cooldown.
* Tribute transfers 40 gold to a pre-city faction for 12 turns of safety and grants 3 influence. A permanent hire transfers a surplus land soldier to the capital for 90 gold, grants 12 influence and starts a 16-turn cooldown.
* Protection lasts 24 turns and grants 12 influence. Known aggressors can trigger entry into war. A city can request 50 gold, 12 stored food or protection for an 18-turn window. Only the first fulfillment earns 22 influence. Positive actions also add half the influence gain to opinion and trust and one third to cooperation.
* Capture clears primitive camps. Permanent settlements become occupied cities under normal conquest rules. A holder with another city can restore a conquered community at its home for 35 influence. Peaceful integration transfers holdings and treasury. It needs preferred status, trust of at least 65, grievances below 12, peace, a stable city-state for at least 12 turns, two receiving cities, and influence meeting the configured threshold plus 0.35 × (independence − 50). Strongly independent states also need losses, financial need or the willing setting.

Major AI considers known partners every fourth turn, staggered by slot. It weighs specialization against strategic focus, trust, loyalty, war, relative strength and cash reserves. It can pursue an existing trade connection, answer a request, hire, pay tribute, protect, fund development or accept integration. The minor planner runs before shared economic processing. Protection, development, late spawns and diplomatic maintenance follow. The development-only inspector exposes holdings, decisions, contacts and constraints.

## Files and extension points

* `public/rules/frontier.json` holds stage requirements, traits, yields, art paths, colors, costs and timings. `public/rules/diplomacy.json` controls capabilities. Replace the four independent SVGs in `public/game/Minor/`, the shared city graphic or the mapped district emblems. The map resolver uses stage, specialization, population, era, infrastructure and damage.
* `app/engine/frontier.ts` and `model.ts` define settings, placements and metadata. `app/components.tsx` and `editor.ts` handle editing.
* In `app/game/`, see `communities.ts`, `cooperation.ts` and `frontierTurn.ts` for lifecycle, benefits and decisions. Shared changes are in `engine.ts`, `turn.ts`, `battle.ts`, `diplomacy.ts`, `planner.ts`, `profile.ts`, `goals.ts`, `save.ts` and `recovery.ts`.
* UI changes are in `Game.tsx`, `Profiles.tsx`, `Frontier.tsx`, `Map.tsx`, `TileInfo.tsx`, `Strategy.tsx` and `game.css`. Tests are in `frontier.test.ts`, `league.test.ts` and the game and editor Playwright suites.
* Faith and culture use existing research, pressure and yield paths. Registry capabilities and specialization provide hooks for future Great People, tourism and cultural works. Existing trade eligibility, routes and resource stocks remain the integration points for international commerce. This phase adds no global market, new trade-route simulation, multilateral negotiation, Great Works system or new victory conditions.

## Validation and tuning

The production webpack build packaged 999 offline assets. Type checking, lint and 115 regular tests passed. The opt-in league test passed separately. Chrome passed 29 campaign, editor and offline tests plus the additional independent-city editor test. Coverage includes identity across reloads, illegal placement, recruitment, food and gold conservation, raids, request competition, integration, conquest, liberation and the gift cooldown.

[Simulation results](Frontier-results.json) include the exact inputs, dated histories, abilities, production, population, stock and relationship metrics at turns 25, 50, 100, 200 and 500 where reached. To reproduce in PowerShell, set the AI_LEAGUE environment variable to a JSON array of the scenario objects and run `yarn test app/game/league.test.ts`. The two extended scenarios clear the winner after each simulated turn. Normal gameplay still ends on victory.

| Seed | Map | Turns | Spawned | Active stages 1-5 | Integrated | Recruits | Requests met | Mean / peak ms |
|---|---|---:|---:|---|---:|---:|---:|---|
| valley | 50 x 36 | 200 | 7 | 0 / 0 / 0 / 0 / 3 | 4 | 40 | 24 | 739 / 5370 |
| highlands | 50 x 36 | 500 | 3 | 0 / 0 / 0 / 0 / 2 | 1 | 14 | 44 | 342 / 2575 |
| coast | 160 x 100 | 50 | 14 | 0 / 0 / 5 / 9 / 0 | 0 | 29 | 0 | 67 / 270 |
| tide | 50 x 36 | 100 | 5 | 5 / 0 / 0 / 0 / 0 | 0 | 5 | 0 | 47 / 168 |
| peace | 50 x 36 | 100 | 2 | 0 / 0 / 0 / 0 / 2 | 0 | 8 | 3 | 92 / 375 |

These timings measure full AI turns under concurrent test load. They include major AI and economy processing. The long-run spikes warrant profiling in isolation before raising limits. The coast scenario held the configured 14-community cap. Valley saw 12 hires. Tide, with evolution off, saw one successful raid and two tribute payments. Mean time to statehood among those that reached it was 56 turns in valley, 47 in highlands and 84 in peace. No autonomous conquest or restoration occurred in this sample. Both were exercised in focused tests.

For a longer independent era use strong independence and slow evolution. Four of seven valley communities integrated by turn 200. Recheck integration and defensive pledges over more seeds before changing the default. Raids were rare, so compare patrol ranges and garrison coverage before increasing raid damage. Early forms currently receive local gathering, shelter and exchange bonuses. These support isolated starts and can make even poor sites viable. Hires are permanent, some abilities share a yield, and late spawns use the existing limited research pool. The editor defines starting conditions rather than editing an ongoing campaign.
