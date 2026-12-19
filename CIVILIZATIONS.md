# Civilization setup and autonomous play

Use **New game** next to **Play** on the map. **Play** keeps quick start and resumes the current map. **Game → New game** offers the same configuration inside a campaign. Existing autosaves require confirmation before replacement. Pick an identity, edit the name, leader, color and flag, then choose two different strengths. The cards show the current ranks, example districts, advances and victory directions. Use Swap to reverse ranks. Randomize uses the map seed and the number of rolls.

Automatic opponents get a seeded shuffle of the eight strengths. Historical uses editable presets for Rome, Egypt, Mali and Korea. Switch to Manual to edit a preset's opponents individually. Balanced, Bold, Cautious and Cooperative change behavioral tendencies. Identity and religion do not set aggression. World shows the player's yields, the known civilizations, their active specializations, era and visible military counts. Private objectives and stockpiles stay out of that overview.

## Audit and changes

The old turn routine took the first eligible research item, often built the cheapest structure, used a fixed three-city target and recruited most military forces only at war. It could queue a settler without the standard availability check. Its resource routine directly paid for improvements before the player's contract technology. Existing movement, combat, faith orders, upgrades, resource extraction, scoring and turn resolution already performed useful work.

The replacement uses the same Nation, faction registry, discovery sets, ledger, development trees and rules book. It leaves final production, food, population, extraction, upkeep, research completion, turn reports and victory in the existing turn engine. A planner turn stamp prevents replay. Game outcomes use seeded or deterministic choices. Timings are measured outside the game state.

## Bonuses

Edit public/rules/strategy.json and rebuild. The primary rank starts at 15% and secondary at 5%. Each receives one extra percentage point at Classical, Renaissance, Modern and Information, reaching 19% and 9%. All 56 ordered pairs are legal. There is no combination multiplier.

| Strength | Effect |
| --- | --- |
| Commercial | Positive city gold generation |
| Religious | Faith generation |
| Scientific | Science generation |
| Cultural | Culture generation |
| Industrial | Building, district and wonder production efficiency |
| Militaristic | Military unit production efficiency |
| Expansionist | Settler production efficiency |
| Diplomatic | Influence generation |

Yield bonuses use the existing percentage modifier calculation and appear in the source breakdown. Production efficiency divides the final price by one plus the applicable fraction before rounding up. It applies wherever the existing game uses that price, including purchases. It grants no combat strength. Settlers still consume population. The same functions serve every controller.

## Decisions

* **Identity.** Each Nation stores a versioned profile. The matching faction owns the existing eight preference weights. A seeded variation biases primary and secondary choices. Twelve separate 0–100 traits cover aggression, risk, trust, flexibility, ambition, conservation, readiness, loyalty, planning, opportunity, competition and caution. A military focus alone cannot trigger a war.
* **Assessment.** Once per actor turn the planner gathers town reports, explored cells, visible hostiles, accessible improvements, army size, population and material needs. During reviews or shortages it uses the existing resource report for forecasts, production, domestic sites and extraction requirements. Reservations keep parallel projects from promising the same materials twice.
* **Strategy.** A weighted preference competes with urgency and a commitment bonus for the current objective. Reviews consider settlement count, defensive coverage, space research, tourism, faith, treasury and routes. An invasion, city loss, starvation, population loss, budget crisis, power deficit or shortage can force early review. Recovery clears the emergency. The normal victory evaluator decides winners.
* **Research and government.** Legal immediate advances receive utility from their modifiers, development goals, costs and future unlocks. A bounded fraction of downstream value propagates through prerequisites. Shortages can raise the value of extraction and processing advances. The planner reviews unlocked governments and policies, excludes superseded cards and uses existing slot limits.
* **Cities.** Each city gets a role and tile focus. Food and housing pressure, visible enemies, material needs, maintenance, construction time and specialization affect scores. The planner checks requirements, reserves a ranked legal district site, rechecks the queue, and cancels impossible projects. It considers existing wonders, the space district and expedition, civilian workers, military coverage and affordable expansion. Growth uses the existing food and housing calculation.
* **Units.** Persistent assignments track role, objective, target, creation turn, status and blocked attempts. Frontier and settlement scoring considers explored terrain, food, water, revealed resources, distance, proximity to cities and enemies. Workers use the same construction operation as the UI. Contracts use Engineering and the same payment checks. Gatherers use existing orders. Missionaries can preach, debate and renew. Military units use the existing battle preview, damage and retaliation estimates, pursuit, promotion, resting and fortification. Pursuit searches explored land with a bounded queue. Repeated failures clear a target and request a review. Holding ground, healing and waiting for work are distinct from blocked movement.
* **Diplomacy.** Only contacts are eligible. Opinion, trust, grievances, nearby cities, visible forces, cooperation and possible access to needed goods affect priority. Risk and grievances can lead to war. The AI can offer peace and routes, and other AI participants can accept or refuse them. Player offers appear in World → Diplomacy for explicit acceptance or rejection. Pair cooldowns, expiration and conflict windows limit repetition. Friendship and resource requests are intentions only. They do not invent treaty obligations or move inventory.

### Difficulty budgets

| Level | Review interval | Movement iteration limit | Planning depth |
| --- | ---: | ---: | ---: |
| Easy | 9 | 12 | 3 |
| Normal | 6 | 24 | 5 |
| Hard | 4 | 40 | 7 |
| Expert | 3 | 64 | 9 |

Depth also limits assignment lifetime. The movement limit bounds search work. Actual movement points still determine legal steps. The AI receives no extra resources, income, movement or map visibility.

## Migration, debugging and future work

Local and portable saves validate profile version 1, behavior, assignments, target bounds and difficulty. Missing difficulty defaults to Normal. Quick start and legacy player profiles use Diplomatic and Militaristic. Missing opponent ranks use the world seed and slot. Recognized existing faction specializations take precedence during migration. Existing faction personalities, stock, cities, relationships and legal queues are retained. Duplicate ranks are rejected. There is no second bonus ledger.

Development builds expose **World → AI inspector**. Expand an opponent to inspect its last review, priorities, personality, choices, rejection reasons, queue, assignments, ledger, relationships, intentions and inactivity. This view is excluded from production. The simulation harness is a Vitest file and is never imported by the client.

Minor factions can use the existing capability, personality, relationship and intention APIs. The full planner currently requires a Nation with cities. A future camp controller should reuse those APIs and implement a smaller assessment. Future diplomacy can consume pending intentions, and trade can use existing resource reports, deliveries and ledger transfers. Existing religious and cultural gameplay remains active. New international transfers, negotiations, treaty enforcement, Great People, Great Works and tourism systems are outside this phase.

## Reproducing the report

Run these commands from the repository root in PowerShell. The league writes AI-results.json. The ordinary test command skips this longer run unless AI_LEAGUE is present.

~~~powershell
$env:AI_LEAGUE = 'standard'
yarn.cmd test app/game/league.test.ts
Remove-Item Env:AI_LEAGUE
~~~

For custom scenarios, set AI_LEAGUE to a JSON array instead of standard. Each scenario accepts seed, width, height, turns, difficulty, count (2–4), abundance, age (0–8) and optional pairs of focus keys in civilization order. Age unlocks prior-era advances in the test fixture. No free stock or buildings are supplied. Checkpoints are at turns 25, 50, 100, 200, 500 and the last resolved turn. A victory stops the simulation.

The report counts new surviving units, new settlements, current buildings, districts and wonders, total extraction, shortage turns, blocked orders, idle city observations, contacts, proposals, wars, peace and progress in the existing goal order. Blocked orders count attempts, so the same unit may appear in several turns. A city observed with an empty queue and no work may have just finished construction.

## Measured results

The seven scenarios completed 606 full turns. The first four use the same two maps and matched starting positions for each group. A contains Scientific + Industrial, Commercial + Diplomatic, Religious + Cultural and Militaristic + Expansionist. B contains Industrial + Commercial, Cultural + Scientific, Expansionist + Diplomatic and Diplomatic + Religious. A winner's first word identifies its primary focus or default civilization name.

| Map | AI | Turns | Winner / path | Cities | People | Districts | Wonders | Proposals | Mean ms per turn |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| atlas A | Normal | 122 | religion / Cultural | 27 | 269 | 121 | 7 | 30 | 166.16 |
| atlas B | Normal | 103 | industry / Economic | 21 | 176 | 85 | 4 | 25 | 90.11 |
| delta A | Normal | 100 | Turn limit | 25 | 211 | 100 | 5 | 26 | 87.45 |
| delta B | Normal | 99 | industry / Cultural | 24 | 206 | 99 | 9 | 28 | 95 |
| coast | Hard | 50 | Turn limit | 14 | 79 | 24 | 2 | 0 | 45.44 |
| iron | Expert | 82 | Ochre / Cultural | 21 | 159 | 68 | 6 | 19 | 126.49 |
| dawn | Easy | 50 | Turn limit | 5 | 31 | 14 | 1 | 0 | 3.67 |

The last three scenarios use the automatic profiles. Coast is 160 by 100 tiles and Iron starts with the previous era's advances and reduced resource abundance. Dawn uses two civilizations. Other maps are 50 by 36. The Expert run had a 500-turn budget and ended at turn 82. Neither 200 nor 500 turns of uninterrupted play is demonstrated by these victories.

### Interpretation

- The military and expansion pairing reached eight cities in both A scenarios. The commercial and diplomatic pairing finished Atlas with 11,270 gold but lost to the religious and cultural pairing's cultural victory. In group B, Industrial and Commercial won on both seeds through different paths. Test more starting positions and swapped ranks before changing the 15/5 split. Watch how much infrastructure discounts accelerate every other path.
- All four matched games established all six contacts. Delta B produced one war and one peace. No eliminations occurred. Two isolated scenarios ended at 50 turns without contact. Warfare and remote exploration need broader testing before treating these rates as balanced.
- None of these scenarios generated an unmet resource need. A separate fixture forces a shortage of discovered iron and checks that a request leaves both inventories unchanged. Test higher consumption and resource-dependent armies next.
- The timing is whole-turn wall time including economy, discovery and victory. The machine was also building the application during part of this run. The large-map mean was 45.44 ms. The slowest mean was 166.16 ms and the highest individual turn took 736.2 ms. Aim for a mean below 200 ms for four empires here, and profile turns above 500 ms. Avoid interpreting a shorter early-game sample as evidence that larger boards are faster.
- No civilization ended with a consecutive empire-wide idle streak. There were still blocked orders, especially on Iron (269 observations). Local movement ranks legal neighbors toward a target and can be trapped by coastlines or congestion. Military pursuit has a bounded search. Consider caching routes and assigning escorts before increasing maximum city counts. Growth currently caps AI settlement ambition at eight cities. Difficulty changes search budgets and timing, with no hidden income bonus.
- The sample is a regression check. It cannot isolate geography, starting positions or the marginal value of each secondary. More repeated, rotated trials are appropriate before asserting balance.

### Changed files

Under app/game, profile.ts and planner.ts implement identity and decisions. Profiles.tsx supplies setup, overview and inspection. engine.ts, turn.ts, battle.ts, economy.ts, diplomacy.ts and save.ts connect authoritative operations and persistence. Colors.ts, Game.tsx, Map.tsx, Strategy.tsx, Embassy.tsx, FaithOrders.tsx, TileInfo.tsx and game.css handle controls, colors and visibility. app/page.tsx adds direct setup. Rules are in public/rules/strategy.json. Specialization descriptions are in public/locales/en/strategyProfiles.json. Tests are in app/game/planner.test.ts, app/game/league.test.ts and e2e/game.spec.ts. AI-results.json contains the measured checkpoints.

### Verification

- yarn test passed all 104 ordinary tests. The separately enabled league test passed all seven scenarios. New coverage includes all ordered focus pairs, identity validation, controller parity, seeded variation, milestones, save migration, strategy continuity and overrides, visibility, authorized work, materials, AI war and peace, player consent and deterministic development.
- yarn lint passed the project's TypeScript and Prettier checks. yarn build completed the production build and offline manifest with 994 assets.
- The production game and offline Playwright suites passed 25 of 25 tests. The setup case checked manual opponents, disabled duplicate ranks, player identity, privacy and downloaded settings. A separate 390 by 844 browser check confirmed the setup panel fits without horizontal overflow.
