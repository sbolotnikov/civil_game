# Heritage in Empire World Architect

## Playing

Open Heritage beside Cities. Pick a cultural policy and recruit in Great People. Choose a host city in Hall of Fame and spend a charge. In Gallery, select a matching venue for each stored work or use Arrange all collections in Museums. Open Fieldwork to locate sites and park candidates, then enable Heritage on the map. Tourism shows visitor income, resistance, contacts and the remaining victory requirement. Culture remains the civic tree.

## Integration and migration

Previously turn.ts credited (Culture + Science) / 10 to a common renown balance. Empire spent 100 per generic Hero. AI picked the first unowned generic bonus. Once those choices ran out there was no ongoing use for points, historical competition, charges or inventory. The old Museum mentioned three artifact slots but only applied a flat modifier. Digging granted Culture and a park cashed out a one-time Tourism bonus. The victory check compared lifetime Tourism to a single target.

Old Hero IDs still apply through engine.income. Old renown pays the gap after category points. No assumption is made about which named people a generic hero might represent. Old lifetime Tourism remains in score and campaign statistics. Directional reach starts at zero because previous saves did not record destinations. Loading an old save seeds sites and empty registries. The portable map identity changes only for authored heritage settings.

app/engine/heritage.ts holds schemas. app/game/heritage.ts is the shared human and AI rules module. engine.ts handles initialization, city income and protected placement. turn.ts resets snapshots, collects sources once per city and resolves reach after trade and diplomacy before existing victory checks. A saved processed-turn stamp prevents another cultural settlement on reload. goals.ts supplies World and victory. orders.ts uses existing unit charges, planner.ts uses existing movement and construction. save.ts checks recruitment, ownership, slots and sites. Game.tsx reconciles loans and captured displays after actions. Profiles.tsx and app/page.tsx expose settings, HeritagePanel.tsx and game.css provide management, Map.tsx and Layers.tsx provide markers. English layer, order and goal labels are in public/locales/en. Some new panel text remains inline English.

## Recruitment

Edit public/rules/heritage.json. The roster has 33 historical people and 11 optional fictional future characters. Each historical entry includes a biographical note and source URL. Game eras approximate eligibility. Categories describe gameplay roles, including rulers associated with commerce. Religious traditions and research archives are representative game objects. Attribution of early epics is traditional.

Each city adds 0.1 points plus the nonnegative source capped at 6 and 2 points for the matching institution. Primary and secondary specializations multiply by 1.5 and 1.25 respectively. Patronage grants the player another 10%. The first remaining candidate by era is shared worldwide unless individually passed. Cost rounds up (60 + 35 per earlier recruit in that category + 8 per candidate era) times speed and competition (0.75, 1 or 1.25). Limited omits the third historical entry per role. Extended opens candidates after Ancient one era early. Future includes fictional entries. Passing keeps points and skips that person permanently. After halfway, gold or faith covers a shortfall at four per point. Automated competitors resolve by points then stable slot. Human manual recruitment is immediate during orders. Losing rivals retain progress. Spent people stay in the hall.

| Category | Source and bonus institution | Activation |
|---|---|---|
| General | Military victories and captures | Nearby land troops gain attack and defense |
| Admiral | Ships x 0.5, harbor | +20 sea XP |
| Scientist | Science / 9, research district | 120 science and archive |
| Engineer | Production / 16, industrial district | 100 stored city production |
| Merchant | Gold / 13, commercial district | 200 gold |
| Prophet | Faith / 9, religious district | 100 faith and relic. No founding changes |
| Writer | Culture / 10, cultural district | Two literary works |
| Artist | Culture / 12, gallery | Two paintings or prints |
| Musician | Culture / 14, opera house | Two musical works |
| Explorer | 0.25, nature reserve | Survey seven rings and uncover a site when possible |
| Diplomat | Influence / 5, diplomatic district | 20 influence and trust with peaceful contacts |

## Collections and fieldwork

Creator and remaining charge identify a work. Each archaeological tile can produce a single artifact. The registry records owner, origin, era, creation turn, loan, display and provenance. Storage has no yield. The Palace, Cultural District, wonders and National Theater take any type. Gallery, Museum, religious buildings, libraries, performance venues, research institutions and nature reserves have typed slots. See slots and yields in the rules file. A full multi-slot collection earns +4 Culture and +6 Tourism once for international, retrospective, period, archaeological sequence or national themes. Automatic curation prefers specialized venues and groups authors. B62, B63 and B69 serve art, archaeology and national collections.

Direct swaps need international trade and a working route or culture treaty. The recipient automatically evaluates base tourism and displayed value on ordinary routes. Cultural treaties permit unequal swaps. Restitution returns a work to its origin. A ten-turn loan requires a culture treaty and space. Hosts get +4 Tourism on displayed loans. War, embargo, expiry or treaty loss ends the loan. Trust events use the diplomacy ledger. No physical resource is duplicated. Captured displays enter the new owner's storage. Loaned works stay with their original owner.

Archaeologists use U9 orders on discovered unexhausted sites. Foreign digs require both open borders and a cultural agreement. Advanced adds sites in settled territories every 15 turns. Naturalists U11 retire to protect an unimproved forest or wonder in owned territory. Parks grant +3 Culture and +8 Tourism and block subsequent improvement. Preservation costs 80 gold for permanent +2 Culture and +3 Tourism. Festivals cost 80 for eight turns of empire-wide +3 Culture and +6 Tourism per city.

## Tourism and victory

City Tourism includes existing building modifiers, displays, themes, cultural districts, projects, parks, owned natural wonders (+5) and world wonders (4 plus eras of age). Multiply by 0.5 + 0.12 per era and access. Simplified access is 1. Standard starts at 0.7 and Advanced at 0.45. A local road and each qualifying transport or media facility add 0.25 up to 1.6. Peaceful known partners receive that output plus 25% for a working route, 25% for open borders, 50% for cultural exchange and 15% for tourism capability. War and embargo stop new reach. Visitor receipts equal 5% of bilateral flow capped at 20 gold per partner per turn.

Resistance equals the configured tourism threshold times speed plus 55% of cumulative domestic Culture plus four per resident. Influence is cumulative directional reach divided by current resistance. Every surviving major rival must be known and at 100% or more. Reach Renaissance and own a qualifying cultural, transport, reserve or media hub. Hold all conditions for five consecutive standard turns, scaled by speed and adjustable in setup. Losing eligibility resets the streak. No rival means no cultural win. Original capitals and space still take precedence.

AI spends points, considers gold patronage, activates and arranges collections, builds institutions, dispatches field units and attempts exchanges of surplus works. Existing foreign policy negotiates culture treaties. A rival at 70% triggers education and stronger infrastructure priorities. Cultural minors generate extra culture and participate in tourism without counting as victory targets.

## Authoring and assets

Settings > Heritage scenario accepts JSON with a working example. Players follow start slots. Set rules, exclude, sites, parks and players. Each player accepts points keyed by role, people by ID, buildings by ID, display keyed by work ID, culture, tourism and influence keyed by destination slot. Creative recruits start with works generated. Use the separate diplomacy editor for starting agreements. Check capital placement on launch. Development builds include a registry inspector.

The public/Heritage folder contains original editable 100 by 100 SVG symbols for General, Admiral, Scientist, Engineer, Merchant, Prophet, Writer, Artist, Musician, Explorer, Diplomat, Artifact, Museum and Park. All were drawn for this project with no third-party art, recordings or fonts. Existing unit pack art supplies archaeologist and naturalist. The offline build automatically includes public SVG and JSON files. Missing individual portraits, work reproductions, building variants and recordings use category emblems or text. No external asset requests are required.

## Boundaries

This is a representative catalog, short of the suggested 232-person content target. Abilities use the hall and city targets, with permanent training rather than movable command auras. Exchanges are direct bilateral transactions using trade and treaty checks, without multi-round art bargaining. Museum types reuse existing buildings. Cultural city-state requests, bespoke exhibitions with itineraries, art movements, elaborate site histories and a dedicated visual scenario painter remain future work. The inspector exposes raw records. Founding, theological mechanics and dynamic skylines remain separate.

## Validation and balancing

Yarn lint (including TypeScript), production build and 152 tests passed. The optional league was run separately twice. Four production browser tests passed covering heritage recruitment through display, layer persistence, world goals and markets, and offline install/share/resume. The build indexed 1,014 offline assets.

Heritage-results.json is the final league report with checkpoints at 25, 50, 100, 200 and 500 where applicable. Culture-results.json is the earlier baseline before fieldwork optimization, with different map sizes for Mosaic and Kiln. Games continue beyond wins. Times are mean wall-clock milliseconds per full AI turn under concurrent local load.

| Seed | Turns | Recruits | Works displayed / created | Museums | Themes | Digs | Parks | ms/turn |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Lute | 500 | 33 | 40/40 | 39 | 12 | 16 | 13 | 191.61 |
| Mosaic | 200 | 33 | 90/92 | 42 | 23 | 68 | 24 | 334.87 |
| Kiln | 100 | 20 | 26/26 | 9 | 3 | 10 | 8 | 66.22 |

Lute reached cultural eligibility for the required duration on turn 77, signed 23 cultural agreements and hosted three loans. Kiln completed a swap. The latter two runs recorded no cultural agreements. The first two campaigns exhausted the historical roster and retained three unused charges each. Lute used only 40 of 360 available slots. Prioritize fewer empty museums and wider late-era recruitment before adding more capacity. Review early festival scaling and late domestic resistance across more seeds before raising the victory threshold.
