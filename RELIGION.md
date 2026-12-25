# Faith and organized religion

## Playing a campaign

Open Faith and expand Organize your faith above the research tree. The four sections are Tradition, Founding, Communities and World faiths. The existing Build > Clergy list still handles purchasing with Faith.

1. Research Spirituality (R1). At the start of your next order cycle a free Shaman arrives in your capital once. Pray for 8 Faith, or 14 near a natural wonder or on your consecrated ground. Pray at home to establish a local tradition. Consecrating a friendly tile adds 2 Faith each turn that the city controls it.
2. Research Pantheon (R2). Keep 15 unspent Faith and choose a lasting tradition. There are 20 existing pantheons. They continue to benefit the civilization after founding.
3. Reach Organized Religion (R3) and recruit a historical Great Prophet. Faith, religious districts, specialists, shrines, temples and festivals contribute points. Use Heritage for competition, passing and patronage. Recruitment is unavailable if the campaign's founding limit is reached or the civilization has already founded a religion or holds a prophet.
4. Choose a city, identity, symbol and four beliefs in Founding. The religion, Holy City, founding majority, faith record and optional founding manuscript are created together. Invalid choices preserve the prophet. The late U22 map unit remains an advanced spreader and cannot duplicate a founding.
5. Use Communities to adopt a faith represented in your population, choose policy, sponsor festivals or inspect pressure. State adoption changes future recruitment and political pressure. It does not change existing clergy or citizens. State changes have a ten-turn cooldown.
6. In World faiths, choose a religion to inspect on the faith map. City labels and territory use that selection. The badge on clergy reflects affiliation. The political rim still represents the owner.
7. For religious victory, found a religion, reach Religious Expansion (R7), meet every surviving major and hold more than half of each population, including your own, for the configured period. Check World for the aggregate and World faiths for each shortfall.

## Religious Districts

Expand Religious District in Cities or Build, or select your district hex. Services & yields shows the current income sources. Construction & requirements lists future designs and their first blocking requirement. Queue construction through Build. Assign priests in Cities > Specialists. Open the damage controls in Cities to order repairs. The Faith overlay continues to show territorial influence.

| Step | Requirement | Benefits |
|---|---|---|
| Religious District D5 | C5 and an eligible district site | +2 Faith and sacred surroundings |
| Shrine B2 | C5 and an operating district | Small, +2 Faith, one priest slot |
| Temple B3 | C10 and an operating Shrine | Medium, +4 Faith, +1 Culture, two total slots |
| Worship building | Operating Temple, majority religion, matching design and research | Large, three total slots and the worship belief |

Buildings share the district hex. Sacred Circle B1 remains an optional +1 Faith without organized religion. Monastery B4 requires the Temple and C22 and adds 3 Faith and 2 Science. Neither substitutes for a step. A Shaman still works before district construction.

| Tradition | Available designs | Secondary benefits |
|---|---|---|
| Christianity | Church B5 at C20 or Cathedral B10 at T40 | 5 Faith and 1 Happiness or 6 Faith and 4 Culture |
| Islam | Mosque B6 at C20 | 5 Faith and 1 Culture |
| Judaism | Synagogue B7 at C10 | 4 Faith and 2 Science |
| Buddhism | Pagoda B8 at C20 or Stupa B9 at C10 | 4 Faith and 1 Housing or 4 Faith and 2 Happiness |
| Any majority, including custom | Grand Sanctuary B11 at C25 | 10 Faith and 5 Tourism |

Only one hall serves the majority. Choose carefully because the design stays with the original religion. A different majority can commission another unused design up to three halls total. Conversion alone never grants a building. Reversing a conversion restores eligibility for existing services. Minority worship contributes 1 Faith under Tolerance. Heritage contributes 1 Culture and 1 Tourism when the original community has disappeared. These are city totals per category. The active hall applies the majority worship belief once for +2 of its selected yield. The city history records majority changes and the infrastructure effects using the current building inventory.

A staffed operating Temple adds 1 Happiness. Existing mood and stability rules apply normally and occupation continues. Each working priest consumes a citizen and supplies 3 Faith and 0.6 Prophet points before modifiers. The existing Prophet ledger counts D5 once for 2 points and the Shrine and Temple once each in its capped base alongside Faith and festival progress. Active stages add 0.5, 1 or 1.5 local and outgoing pressure plus 0.25 per priest when there is a majority. Earning caravans connect each city pair once. Holy cities, operating worship sites, heritage and religious wonders can attract up to three pilgrim flows, each worth 1 Gold and 2 Tourism.

Recruit Priests and Missionaries from Shrines. Monks, Theologians, Apostles, Inquisitors and Religious Scholars need Temples. Reformers and the late Great Prophet map unit require active worship. Normal research and Faith costs still apply. Promotions require suitable infrastructure somewhere in the empire. A broken parent suspends dependent benefits, recruitment and jobs. Reopening restores capacity. Reassign workers if they returned to the general population.

## Design and migration

Previously R3 effectively made a civilization a religion. The automatic turn loop converted one citizen in every home city each turn and periodically hit nearby or trading cities. Every unit used its owner's number when preaching, and victory counted majorities of cities. The Shaman could not begin spreading before R3. Beliefs and labels were freely replaceable through Empire.

The existing city follower dictionary is retained. A religion's permanent ID is the immutable founding slot, independent of the city owner and state policy. A separate registry stores name, symbol, founder and follower choices, worship, enhancement, Holy City tile, prophet, date and reform date. Counts never need renumbering after conquest, elimination or government change. The global registry and city records are in Game.spirit. Each organized unit has an alignment. New clergy prefer the state religion, then city majority, then the founder's own religion. Shamans represent local traditions. Pre-existing saves lacking the registry migrate active R3 civilizations to legacy foundations, retain followers and align existing clergy to their old tradition. No prophet charge or manuscript is retroactively granted. New game settings are included in map identity only when authored.

Faith is still the same balance used for advances and clergy. The Great Person pool is the sole prophet supply. Existing heroes, debates, unit XP, promotions, movement, turn recap, route capacity, bilateral contacts, treaties, city-state requests, Great Works and victory resolution are reused. The map checks sacred tiles and Holy City markers. Holy City ownership follows the original city tile on conquest. A missing city loses its city benefits, while founding history survives. An eliminated founder cannot win. No rival means no religious win.

## Beliefs, institutions and clergy

Tradition names select compatible architectural designs. Symbols are cosmetic. The twelve presets, worship choices, enhancements, costs, pressure radius and conversion threshold are in public/rules/religions.json. Existing Pantheon, Founder and Belief rule files contain 20, eight and ten options respectively. Shared permits reuse. Mixed reserves founder choices. Exclusive also reserves other belief choices. Followers use their local majority's belief. The four worship options add Science, Culture, Gold or Food in aligned religious institutions. Enhancements change outward pressure, retention, Tourism or Faith. After R8, reform costs 120 Faith and has a 20-turn cooldown. It can change follower, worship and enhancement benefits while preserving identity and founding history.

| Unit | Primary order |
|---|---|
| Shaman | Pray or consecrate. Two charges |
| Priest | Guard for eight turns or debate with a home advantage |
| Missionary | Spread to two residents per charge |
| Monk | Restore nearby allies' Resolve |
| Theologian | Teach for Science and Culture or initiate stronger debates |
| Apostle | Lead a revival within four tiles of the host city |
| Reformer | Guard and convert one local citizen |
| Great Prophet map unit | Advanced mission and debate support |
| Inquisitor | Requires a working Temple. Guard for twelve turns without removing minority followers |
| Religious Scholar | Teach for 25 Science and 15 Culture. Create a manuscript once per city when heritage is enabled |

Orders cost movement and charges. Charges reaching zero retire the unit. Affiliations survive promotion, adoption, save and reload. Units aligned to the same religion cannot debate one another. Founding and scholar manuscripts enter Heritage storage and use religious or universal slots. Festivals cost 40 Faith for six turns. They add Happiness, Culture, Tourism and local pressure. Pilgrims are abstract flows over operational routes, not another movable unit.

## Pressure and victory

After diplomacy and commerce, the authoritative resolver snapshots majority communities and determines pressure before converting anyone. A saved turn stamp rejects repeated settlement. Cities track followers, local traditions and the unassigned remainder. Growth initially increases the remainder. Religious majority requires strictly more than half. A tied population has no majority.

The Holy City contributes 10 local pressure. Supporting institutions, the state, worship, festivals and existing majorities add local weight. An outgoing majority's power depends on holy status, districts, clergy infrastructure, wonders, specialization, R7 and R10. Nearby pressure falls with distance up to six tiles. Earning caravan connections add 0.65 times the base power regardless of range. Peace, contact and tolerance or open borders affect cross-border flow. Tolerance multiplies by 1.6 and otherwise open borders by 1.2. War stops transmission. Unauthorized direct missions create grievances through the shared diplomacy ledger. Religious city-states can seek Faith aid and host local religious institutions.

Only the strongest pressure accumulates toward passive conversion. Deduct 60% of the runner-up and 45% of retention when challenging the majority. Other progress decays. Slow, Standard and Fast apply 0.6, 1 and 1.6. Base threshold is 18 times game speed. Simplified uses 60% of this and skips retention. At most one person passively converts per city per turn. Advanced models tension under orthodoxy. Guards, local traditions, secular education, religious districts, resistance cards and Living tradition strengthen retention. Tolerance rewards coexistence, Orthodoxy favors state pressure and Secular policy favors education.

The normal victory period is five standard turns scaled by game speed. All conditions must hold continuously. Recalculate surviving rivals and population every turn. The victory uses the existing goal order alongside Military, Science, Cultural and other goals.

## Settings, authoring and assets

The setup form offers complexity, identity pool, maximum religions, spread speed, belief exclusivity, stability, victory, pantheons, reform, pilgrimages, heritage, promotions, automation and state adoption. A limit of zero derives a cap from world size. Scenario mode reserves founding for authored entries. The historical catalog supplies four non-fictional prophet candidates with an optional future candidate. Recruitment availability also depends on the Heritage pool and era rules.

Map Settings > Religious scenario contains a JSON example. Capital rows are in player order starting at zero. Set Faith, pantheon, doctrine, state, starting followers, local tradition, carried pressure, institutions and affiliated units. Sacred ground maps tile numbers to starting slots. Scenario founders use the capital. Use existing diplomacy and trade controls for international access. The development inspector exposes registry, settlement metrics and pressure records.

New files include app/engine/religion.ts, app/game/spirit.ts, app/game/ReligionPanel.tsx, app/game/spirit.test.ts and public/rules/religions.json. Integration touches engine, faith, heritage, planner, turn, city-state, save, recovery, goal, map, setup, order and league modules. The two original 100 by 100 SVGs live in public/game/Unit/Unit_pack/inquisitor.svg and religious_scholar.svg with U81 and U82 defaults. Existing clergy artwork and the Heritage Prophet emblem remain in use. Symbol rendering uses installed fonts. No copyrighted portraits or downloaded art were added. The new roster reference for Laozi records traditional attribution and uncertainty, with the Stanford Encyclopedia of Philosophy source in public/rules/heritage.json.


## Test and simulation results

The standard suite passed 161 tests. The opt-in AI league ran separately. The long campaign test retains 230 turns and its original assertions, with a 120-second timeout following two 51-second runs on this machine. TypeScript, lint and the production build passed. The offline manifest contained 1,019 assets.

Religion-results.json records deterministic starts and checkpoints at 25, 50, 100, 200 and 500 where applicable. Campaigns continue after victory. Time is the measured average per complete turn under concurrent local load, not isolated religion processing.

| Campaign | Map, majors, turns | Pantheons / faiths | Founding turns | Passive conversions | Missions | Pilgrimage flows | Tolerance accords | ms/turn |
|---|---|---|---|---:|---:|---:|---:|---:|
| Cedar | 40x30, 2, 500 | 2 / 2 | 27, 58 | 875 | 416 | 917 | 23 | 194.79 |
| Olive | 45x32, 4, 200 | 4 / 3 | 10, 20, 23 | 134 | 55 | 476 | 0 | 432.50 |
| Spring | 62x42, 3, 100 | 3 / 1 | 12 | 23 | 15 | 79 | 0 | 187.83 |

The AI chooses pantheons using terrain and profile, acquires prophets through the common competition, chooses beliefs, founds at developed cities, purchases clergy and uses nearby communities and visible unmet targets. It can adopt a local majority, sponsor festivals, strengthen defenses and seek tolerance through the existing diplomatic strategy. Cedar produced three heritage works including a scholar manuscript. Olive used 56 defensive responses. No simulation reached a religious win. Dedicated tests verified the winning path, stability reset, disabled victory and elimination. For balancing, test more connected starts, improve long-distance mission targeting and compare religious defenses before reducing the majority threshold.

## Scope and limitations

Religious identity has one permanent founding slot per civilization. The editor uses JSON and capital presets, not a visual per-city painter. It reuses the existing bilateral tolerance treaty and trade routes rather than providing separate negotiated pilgrimage contracts. Each worship building retains its original affiliation. Religious minorities remain represented but households and individual pilgrims are not simulated. Local traditions are a count rather than named independent faiths. Disabled mode suppresses organized gameplay and victory while retaining the underlying Faith technology track and resource for compatibility. The development inspector exposes raw state. Some new interface strings remain inline English. The two new specialist icons are original vector defaults. Historical identities use text symbols rather than bespoke art. City skyline and era-dependent district art were left untouched.

## Worship integration report

The existing building catalog already assigns B1 through B11 to D5. No duplicate city-center definitions or new religions were needed. City.built remains the physical inventory. City.sanctuaries stores original faith, construction turn and era. Current status is derived from that inventory, operational dependencies, damage, service funding and city demographics. A damaged hall stays Large. Changes of owner, religion and era preserve its ID.

Old saves infer a compatible affiliation from the old shrine record, majority or matching registry identity, in that order. Unknown affiliation is recorded as -1. Legacy dates use turn zero and the building's catalog era. Original city history is retained. Repeated IDs are collapsed for religious structures. Center buildings without a district stay dormant until a legal site is built. Moving them carries damage and the repair key over without a second purchase. No occupied hex is replaced. Worker reconciliation releases excess assignments. Old clergy missing an affiliation inherit the state or original owner slot.

The existing four-era art registry contains all twelve religion district bases in public/assets/districts/religion and the B1 through B11 landmark components in public/assets/buildings. The era bands are 0-2, 3-4, 5-6 and 7 onward. The regular map renderer preserves the ownership accent, fog snapshots, landmark toggle and damage overlays. Missing landmark entries leave the generic district visible. No additional SVG is required. Separate designs for traditions using the shared Grand Sanctuary would need new catalog IDs and artwork. Each design ID is unique per city, so another custom religion cannot commission a second B11 there.

Religious AI gives extra weight to the progression, checks normal eligibility, searches beyond the capital for clergy, falls back to cheaper recruits and prioritizes district repairs. Automatic staffing evaluates priest jobs against real city income and competing needs. Long-run balance of the late Grand Sanctuary and three-hall cap remains a playtesting question.

### Files and tuning

- public/rules/worship.json configures identities, shared designs, historical capacity, recruitment stages, slots, influence, trade weight, pilgrimage cap, service, heritage and belief yields. Base costs and research remain in the existing district, building and unit catalogs. Priest yields remain in workforce.json.
- app/game/worship.ts, engine.ts, save.ts and spirit.ts implement eligibility, persistence, pressure and income. faith.ts, staff.ts, citizens.ts and heritage.ts connect promotions, assignments and Prophet points. planner.ts, damage.ts and turn.ts implement AI choices, repair priorities and reports.
- app/game/architecture.ts, WorshipPanel.tsx, worship.module.css, Cities.tsx, Game.tsx and TileInfo.tsx connect the renderer and player controls.
- app/game/spirit.test.ts, battle.test.ts, workforce.test.ts, caravans.test.ts and e2e/worship.spec.ts cover progression, art fallback, conversion, access, staffing, damage, AI, pilgrimage, recovery and reloads.

Verification for this change included 233 passing Vitest tests and one skipped test, TypeScript and formatting checks, the production build and offline manifest, and production Playwright checks for the district panel and specialist management.

## Production browser checks

Six targeted Playwright scenarios passed across the production run and two focused reruns. They covered faith map conversion, ten clergy cards and a peaceful debate, World goals and markets, Heritage recruitment and display, custom religion founding and demographics, and offline installation, sharing and resume. The map fixture now starts with an established Holy City carrying pressure toward conversion. The roster assertion includes both specialists.
