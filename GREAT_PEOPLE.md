# Great People and cultural heritage

## Playing a campaign

Open Heritage > Great People. Recruit as soon as the requirement is met, or let the turn resolve. Find a recruit in Hall of Fame > Locate. A gold star marks the unit. Choose a destination in the unit panel, then use the action on arrival. A move order spends only this turn's movement. Gold outlines show eligible tiles. For Generals they indicate nearby troops that can join. For Prophets, select Found religion to open the existing Founding screen. Leaving the screen keeps the unit.

The Hall of Fame is the global roster. Each active entry has a matching unit with the same historical ID and remaining charges. Empty charges mean the entry is historical. Loss closes the entry and frees any outstanding founding reservation. A historical name cannot be recruited twice. Military formations and named commanders share the existing army rules.

## Rules and balancing

Edit public/rules/heritage.json for names, biographies, works, categories, unit mappings, sites, slots, yields, collection rewards and costs. Keep historical IDs and the ordering of an individual's works stable for saves. Names of special works in types match their titles. Other visual art defaults to painting. Existing Explorer and Diplomat records remain for old campaigns and scenarios only.

Each ordinary category offers its earliest remaining individual within the configured pool. Required points are rounded up from (60 + 35 per previous global recruit in category + 8 per era of the candidate) times speed and competition. Era gates still apply. Production, research, trade income, culture, institutions and staffing feed their corresponding pools. Harbor development and naval victories feed Admirals. Old renown and obsolete point balances remain recorded. They cannot buy a recruit. All living major civilizations compete at turn resolution after research spending. Highest balance wins for each contested individual. Equal balances use ascending (nation index + turn) modulo nation count. A losing balance carries over. Manual recruitment spends the same amount. Scenario displays explicitly initialize works before play.

| Unit | Requirement or destination | Contribution |
| --- | --- | --- |
| General U91 | Existing Leadership threshold from victories and captures | Join compatible troops through Military leadership. Remains in command with existing promotions, morale, supply and army size limits. |
| Admiral U92 | Harbor, Shipyard or Seaport with naval units available | One muster gives eligible ships 20 XP up to 100 and active fleets 5 morale up to 100. Fleet and Armada sizes stay unchanged. |
| Scientist U93 | Research District, University, Research Laboratory or CERN | 120 research toward normal technology costs. The discovery is logged without creating a second yield source. |
| Engineer U94 | City Center, Industrial District, Workshop or Factory with valid construction | Up to 100 production capped at the current building, district or wonder cost. Normal completion rules apply. |
| Merchant U95 | Commercial or Financial District, Market or Bank | 200 treasury gold. |
| Prophet U96 | Religious District, Shrine, Temple or eligible religious wonder | Found one religion with existing identity, belief, pantheon and R3 rules. The religious heritage option adds a unique founding manuscript. |
| Writer U97 | Literature or universal slot | Create the next named literary work. |
| Artist U98 | Visual art, compatible sacred or universal slot | Create the next painting, sculpture or religious work. |
| Musician U99 | Music, compatible sacred or universal slot | Compose the next general or sacred work. |

Prophets cost 100 Faith at Standard speed, scaled by the game's speed cost multiplier. No separate points are required. Players may choose any remaining Prophet in the pool. Automatic awards take the earliest remaining name for each eligible civilization while space lasts. The scenario religion limit overrides the default of 65% of major civilizations rounded up, capped at three. Each founded religion and each outstanding founder occupies one place. Founding spends no additional Faith. Old U22 missionaries retain their existing actions but cannot be produced or promoted into. The new civilian founder reuses their art. Other roles reuse the historical badge artwork or existing General icon with a separate gold map star. No required icons are missing.

## Collections

| Compatible works | Venues and capacities |
| --- | --- |
| Any | Palace 1, Cultural District 1, National Theater 4 |
| Literature | Library 2, Amphitheater 2, Theater 2, Great Library 3 |
| Literature and historical research archives | University 2, Research Laboratory 3 |
| Visual art | Art Gallery 3, Parthenon 2 |
| Artifacts | Museum 3, Nature Reserve 1 |
| Music including sacred | Opera House 2, Concert Hall 3, Sydney Opera House 3 |
| Music and literature | Bolshoi Theatre 3 |
| Relics | Temple 1, Stonehenge 1 |
| Relics, sacred music and religious art | Cathedral 3, Grand Sanctuary 1, Hagia Sophia, Borobudur, Notre-Dame, St. Peter's Basilica and Saint Basil's Cathedral 2 each |

Base Culture / Tourism / Faith per displayed work is 4/3/0 for literature, 3/5/0 for art, 3/6/0 for music, 2/2/1 for sacred music or religious art, 1/3/3 for relics, 3/4/0 for artifacts and 2/2/0 for legacy research. Full collections of at least two works with matching creator, period or origin, all distinct origins, or artifacts of distinct eras receive one bonus of 4 Culture and 6 Tourism. Guest exhibitions add 4 Tourism per loan. City income passes through the existing visitor, influence and cultural victory calculations. Damage or closure suspends displayed income. Repair restores it. Capture transfers housed domestic works in place, preserving creator, original nation and date. Unplaced inventory is safe and earns nothing. Gallery transfers between compatible owned venues are immediate. Existing trade agreements govern sales, returns and loans.

AI uses the same recruitment, movement, activation and collection checks. The planner weights missing venues alongside existing strategic priorities and repairs. Travel requires a discovered, traversable route. Units wait for access, capacity, prerequisites or suitable projects. The roster is finite. Choose any uncreated title that fits the venue. Mozart offers sacred and secular music. Rodin offers sculpture. Use Teach with a Religious Scholar near an owned city for a unique relic, or a local manuscript when the world collection runs out. Each city contributes once. Admirals perform a one-time naval muster, while Generals remain attached.

## Exploration

Rewards are editable in public/rules/exploration.json. The first major civilization to enter Ancient Ruins earns 30 Gold and 15 Science. A Buried Settlement grants 20 Gold and 25 Culture. Both remain available to Archaeologists. First sight of a natural wonder grants 20 Culture and 10 Science across its entire footprint. The first civilization to contact a city-state gains an envoy worth 18 influence through diplomacy. If a settlement develops into a city-state, its earliest major contact receives the bonus. Claims persist in heritage.discoveries. Older saves mark already seen wonders, occupied or excavated sites and previously met city-states as explored without paying again.

## Compatibility and changed files

Old saves restore missing roster definitions, preserve existing armies and recreate only unfinished named recruits at their owner's first city. Completed history never replays. Old works incompatible with specialized wonder slots move to unplaced storage. Loading again checks the saved unit references. Legacy queued U22 orders are cleared.

- app/engine/heritage.ts and app/game/{heritage,engine,rules,save,progression}.ts hold the ledger, units, migration and eligibility.
- app/game/{faith,spirit,formations,planner,turn}.ts connect religion, leadership and AI.
- app/game/{Game,HeritagePanel,Map,TileInfo,ReligionPanel,FormationPanel}.tsx implement controls and inspection.
- public/rules/{heritage,Unit,faithUnits}.json, public/game/Unit/U92.svg through U99.svg, their Unit_pack entries and app/game/unitPack.json provide rules and artwork.
- app/game/{battle,heritage,spirit}.test.ts and e2e/game.spec.ts cover the roster, simulation and browser workflows.
