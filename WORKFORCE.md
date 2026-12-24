# Citizens and city efficiency

Open **Cities > Specialists**, choose a city, then select a district or tile. The same panel is available under **City and yields**. Green outlines mark worked tiles, cyan diamonds mark locks and an exclamation mark identifies a disabled improvement. The center always contributes without using a worker. A district hex may also have a terrain worker. These use different citizens.

![City management and previews](docs/workforce.png)

## Choosing how to manage a city

- **Auto tiles** preserves player-selected professions. The remaining citizens work eligible tiles. This is the default for new cities and older saves.
- **Manual** starts with the current tiles. Select a tile and release its worker to keep someone unassigned. Unassigned citizens still consume food and retain the standard population contributions.
- **Automatic** reviews unlocked positions each turn. Choose a priority and a target food surplus from 0 to 10. **Optimize now** runs the review immediately. A target is a preference. It cannot create food when available land, buildings or locks prevent reaching it.
- **Lock one** protects an individual job. Lock a tile to reserve a worker. When population falls, unlocked positions give way first, favoring the matching focus. If locks exceed population, specialist locks take precedence over tile locks and the turn log flags the conflict. **Reset unlocked** clears unlocked jobs and returns to automatic tile selection.
- Read **Projected change** before pressing plus, minus or a tile button. These buttons commit immediately. Projections include the displaced worker, changes in production efficiency, final construction, other affected yields and growth. No preview collects stock, gold or Great Person points. An automatic city may revise an unlocked choice on the next turn.

Priorities include Balanced, Growth, Production, Gold, Science, Culture, Faith, Happiness, Stability, Recovery and Military production. Food remains available for older city focuses. A priority is reversible and does not confer a free bonus.

## Jobs, capacity and progression

[Workforce rules](public/rules/workforce.json) map existing district and building IDs to professions. Most professions unlock through construction prerequisites. Medical work additionally requires T29. Districts contribute one position and each working matching building adds one. Advanced providers add one or two extra positions from the extra table. Each site is limited to eight. Attached buildings contribute to their district pool once. Standalone buildings have their own rows. The center retains up to two legacy apprentices, each adding 3 to a basic economic focus, falling back to Science. Automation selects professional positions and tiles.

| Profession | Direct yield | Example providers | Additional base points per turn |
| --- | --- | --- | --- |
| Farmer | 3 Food | Agricultural District, Granary | |
| Artisan | 3 Production | Industrial District, Workshop | 0.35 Engineer |
| Merchant | 3 Gold | Commercial District, Market | 0.35 Merchant |
| Scientist | 3 Science | Research District, Library | 0.35 Scientist |
| Artist | 3 Culture | Cultural District, Monument | 0.35 Artist |
| Entertainer | 4 Happiness | Entertainment District, Arena | |
| Priest | 3 Faith | Religious District, Shrine | 0.6 Prophet |
| Administrator | 5 Stability | Administrative District, City Hall | 0.25 Diplomat |
| Medic | 4 Health | Medical District, Hospital | |

Merchants retain the established three-gold rate. Administrators use the city's wider stability scale. The existing Great People system applies its normal personality, policy and religion rules to point generation. The former clergy calculation has been replaced by the profession table. Passive building output remains independent. Staffing does not change district visuals, spawn map units or grant route slots.

## How a turn is calculated

1. Update commerce and validate jobs against territory, population and available facilities. Evaluate automatic assignments. Existing territory tie-breaking gives a contested tile to only one city.
2. The resource ledger extracts from worked sites and processes supplies. Build each city account from operational assets, terrain, jobs, trade, policies, religion and heritage. Each account is applied once. Offline positions stop contributing. Invalid jobs release workers during reconciliation. Repairs restore capacity. Manual users must refill released jobs.
3. Compute gross food after ordinary modifiers. Subtract [balance.json](public/rules/balance.json) consumption of 2 per resident. A shortage costs 2 happiness. Each resident above housing costs 1 happiness and 0.5 health. Pollution costs one health per 50. Negative health costs up to 5 happiness.
4. Happiness uses the original signed scale and base of 3. Amenity demand is the smaller of 12 and floor((population - 1) / 3). Existing buildings, faith, festivals, tension, war exhaustion and policies remain active. Happiness adds twice its value to stability, bounded to plus or minus 24. Unrest independently reduces stability. Structural HP remains independent.
5. Read the first matching happiness threshold from the balance table. Its production and growth entries are percentages.

| Minimum happiness | Condition | Production | Growth |
| --- | --- | --- | --- |
| 10 | Thriving | +20% | +20% |
| 5 | Happy | +10% | +10% |
| 1 | Content | 0% | +5% |
| 0 | Neutral | 0% | 0% |
| -4 | Unhappy | -10% | 0% |
| -9 | Very unhappy | -25% | 0% |
| Lower | Miserable | -40% | -25% |

6. Construction equals operational production times the combined efficiency, bounded to 20?125%. Efficiency multiplies morale, the remaining fraction after rounding half the unrest up to whole percentage points, and 0.5 below 30 stability or 1 otherwise. The existing constructionRate function applies the stability component once. Use account.economy.production for build estimates. Repairs consume construction before the queue.
7. Positive food surplus earns growth progress. Multiply the morale growth factor by 1 plus 5% per health point (health factor bounded to 50?115%), then clamp the result to 20?125%. Multiply by 65% when less than two housing spaces remain, or zero at capacity. Deficits reduce reserves in full. The existing starvation, growth thresholds, settler costs and unrest recovery remain in effect. Population changes trigger reassignment. Great Person points accrue in the existing turn award step.

## Trade and amenities

Distinct worked luxuries contribute one happiness per type. Stored luxury types can serve the capital and two other cities. Happiness focus, population and tile ID determine priority after the capital. The existing caravan setting limits additional stock benefits to four types per city. Local and stored copies of one type cannot stack. Imported goods become available on delivery. Interrupted routes lose their active economic contribution, while actual stocks remain usable until exhausted. The source list identifies qualifying goods. The national ledger merges domestic and imported copies, so the import label indicates previous deliveries of a type rather than provenance of a specific item.

## Implementation and review

- New app/game/citizens.ts handles previews, locks on tiles, priority scoring and automatic assignment. app/game/staff.ts handles positions and population limits. app/game/engine.ts calculates the account. turn.ts, planner.ts, progression.ts, battle.ts, heritage.ts and cityReport.ts connect simulation, AI, capture, points and forecasts.
- app/game/save.ts supplies default management, pins, job locks and food targets. It preserves population, accumulated work and food, construction, ownership, health, resistance and trade. Invalid positions are reconciled against available facilities. Legacy center jobs beyond two return to the workforce. Capture clears the previous owner's work plan.
- app/game/StaffMap.tsx and Game.tsx use the existing city panels. New CityEconomy.tsx, game.css, public/locales/en/staff.json and public/locales/en/workforce.json provide controls, previews and breakdowns. The existing Cities and Recovery screens remain available.
- Configurable weights favor the chosen yield and penalize shortages. AI uses the existing civilization profile, military objectives and city conditions. Housing, poor health, low morale and low stability influence construction. Existing recovery logic repairs damaged assets. Assignment evaluates marginal changes with the income function, with up to five improvements per review and a minimum score gain of 0.15. It is a bounded local search. It does not guarantee a global optimum or reserve future food imports.
- City accounts and selected previews are memoized against the current game, world and rules. Simulations use transient city copies. No derived income is saved. Repeated previews do not run the resource or Great People ledgers.
- New app/game/workforce.test.ts covers conservation, capacity, professions, damage, trade, happiness, health, religion, starvation, AI, save continuity and a 16-city planning exercise. e2e/staff.spec.ts exercises the mini-map, previews, locks, mobile fit and export. Existing staff, combat, commerce and economy tests remain part of the suite.

## Verification

The complete Vitest run passed 227 tests with one skipped, including 23 workforce checks. Yarn lint passed the TypeScript and formatting checks. The production build generated the offline PWA manifest with 1,412 assets. Four Playwright workflows passed against the production build covering specialist assignment and locks at desktop and mobile widths, city reporting, damage and recovery, and the legacy Trader workflow.
