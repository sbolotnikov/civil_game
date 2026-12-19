# Shared factions and diplomacy

Open **World → Diplomacy** in a campaign. Explore until you meet someone. Select their flag and switch between **Their view of you** and **Your view of them**. Formal status appears separately. The timeline shows the original effects and when they expire. An expired event can still explain the history of a relationship.

## Ownership and lifecycle

Previously, each Nation owned its cities, units, discoveries, treasury and resources. Array positions identified opponents. The World panel edited two independent lists of wars and routes, which could overwrite unrelated links. The map, save files, AI, market and battle resolver already rely on Nation and tile indices.

Game now owns one versioned diplomacy registry. A Nation references a stable factionId. A major faction has a slot pointing to its existing Nation. Independent factions can hold their own units, cities, explicit territory and stock without allocating a full civilization. Use holdings to resolve the owner. Keep the original Nation slots in place, including after elimination. Human and AI controllers use the same operations.

In app/game/factions.ts the schemas define FactionId, FactionInput, Faction, Kind, Capability, Scores, Relationship, DiplomaticEvent, Intention and Treaty. FutureEvent describes extension points. Use register, updateFaction, develop and deactivate in app/game/diplomacy.ts. Names, leaders, colors, flags, preferences and specialization can change independently of identity.

* A camp can hold territory, recruit, make contact, raid and request tribute. An encampment adds stock and war. A settlement adds cities, extraction, peace, trade and gifts. A city adds building, religion, culture and treaties. City-states add tourism, Great People and international organizations. Rebels, nomads and majors have their own profiles. Majors also support research. These capabilities express eligibility. Only implemented actions appear in the UI.
* Development proceeds one stage at a time with the same ID, assets, contacts, history and personality. Type and stage grants, discovery gates and per-faction restrictions determine capabilities.
* Active, developing and subjugated factions can participate. Integration requires an eligible successor. It transfers compatible holdings, posts stock changes to existing ledgers and records the parent. Independent land without a city has no equivalent in a Nation's city-derived borders. Integration refuses that transfer until ownership can be assigned explicitly. Elimination requires cities, units and land to be resolved first.
* Deactivation closes links, clears war and route projections and cancels outstanding intentions and treaties. Historical identities remain addressable. Combat handles the last city's units under the existing conquest rules.

## Contacts, state and memory

app/game/contacts.ts indexes units, cities and borders by tile and checks explored tiles. This follows the game's persistent exploration model. Sight of a ship, land unit, city or border can establish mutual contact. Existing war, trade, combat and explicit introductions also support contact. Unknown pairs have no record. Use contacts and diplomaticView for player or AI queries. Only trusted game logic and development diagnostics should inspect the full save.

Each sorted pair key has a single formal state, route flag, first and latest turns, contact method, two directional views, history and processed source IDs. Use firstContact, formal, setRoute and record. War closes the pair's route. Ceasefire ends fighting and peace restores eligibility for commerce. Existing war and route arrays are projections for legacy consumers. Other pairs are preserved.

Battle outcomes, civilian attacks, captures, border entries, settlement, expansion, markets, religious missions and debates use the outcomes of existing game actions. A peaceful border entry without open borders can create one incident per actor and pair per turn. Settlement tension requires a nearby observer with the relevant tile explored. Shared beliefs and cultural differences carry no automatic modifier.

Events store an ID, source, actor, target, turn, era, optional location, severity, context, visibility, effects, memory and expiry. Reuse a stable source on retries. The adjustment operation accepts a partial set of directional scores. Contact, war, peace, elimination and route events belong to their specific operations. Displayed history is participant-only. Coordinates require exploration. Major changes and threshold crossings use the existing turn report and chronicle.

### Tuning

Edit public/rules/diplomacy.json and rebuild. Translate the new labels in public/locales/en/diplomacy.json.

1. Start with opinion 0, trust 45, respect 10 and zero fear, grievances, influence, familiarity and cooperation.
2. Multiply each configured change by severity, difficulty and a personality factor of 1 plus half the relevant preference. Store that result with the event. The recipient usually reacts. Trade and peace affect both sides. Repeated route opening, trade, peace or ceasefire in the same turn earns the corresponding benefit once per pair.
3. Sum active effects using the remaining fraction of their lifetime. Trust uses its square root. Round and clamp scores to 0–100, with opinion also allowing negatives down to −100. The weighted deviations from baseline determine the attitude band. Formal war stays in effect even when anger fades.
4. tickDiplomacy runs at most once per authoritative turn. Standard durations are 16, 90 and 220 turns, scaled by game speed. Short records are pruned after another 120 scaled turns. Long and permanent history survives numerical expiry. Duplicate prevention retains source IDs. Closed pairs preserve their final views.

Watch early crossings on crowded maps, trust from sustained trade and recovery after conquest. Tune proximity, event deltas, thresholds and durations against actual play before increasing hostility. No new randomness or network service is required.

## Extension contracts

* AI should call diplomaticView for known contacts, threats, reliability, possible allies, offers of protection, visible resources and actions. Personality covers commerce, religion, science, culture, industry, military, expansion and diplomacy. propose checks contact, actor capabilities, status, timing and identity. Intentions include priority, motivation, terms and expiry. They do not automatically execute.
* Validate multilateral records with the treaty schema and validTreaty. Preserve membership, proposer, minimum term, obligations, effects, renewal, cancellation, violations and history. agreements returns currently active commitments. There is no new negotiation UI.
* economicDisclosure exposes the owner's resource report and limits route partners to discovered goods and export indicators. DiplomaticOffer reuses Delivery terms. Existing market quotes and reservations still authorize trades. Future transfers should go through the economy and ledger, then record the outcome once.
* sharedAccess exposes peace, borders, tolerance, cultural exchange, tourism and organizational eligibility, influence, trust, cooperation and grievances. Future religion, tourism, Great Works and diplomatic victory logic should use these inputs and the same events. No new victory formula, autonomous minor evolution, treaty enforcement engine or international delivery system was introduced.

## Persistence and diagnostics

Local and portable saves use readGame. Missing diplomacy initializes version 1, with stable nation IDs derived from existing slots. Existing wars and routes imply contact. A one-sided legacy link is reconciled reciprocally. War takes precedence over a conflicting route. The registry records warnings and the World panel signals them. Old saves cannot reconstruct the original date of a meeting. Migration uses the load turn for inferred contacts. Previously explored tiles can establish contact. Unknown rivals remain unlisted. Preserve original saves when warnings appear.

Validation checks faction bindings, asset locations, duplicate owners and IDs, relationship references, event sources, intentions and treaty membership. Incompatible data can fail loading. The development-only Diplomacy inspector exposes rules, capabilities, factions, pairs, scores, history, warnings and diagnostics. Production builds omit the inspector. Offline save files contain simulation state and are not a security boundary.

## Files and verification

* New game modules under app/game are factions.ts, diplomacy.ts, contacts.ts, Embassy.tsx and diplomacy.test.ts.
* Integration changes cover engine.ts, turn.ts, battle.ts, faith.ts, market.ts and save.ts. Game.tsx, Strategy.tsx, Spread.tsx, goals.ts and game.css handle discovery, presentation and interaction. The two public JSON files supply balance and labels. Browser coverage lives in e2e/game.spec.ts.
* The deterministic simulation uses a 160 × 100 world, 128 additional independent factions, 150 diplomacy turns, repeated incidents and two replays. It checks identical output, sparse records, repeated ticking and consistency. It exercises diplomacy in isolation from full AI turns. It is a regression scenario without a frame-time guarantee.
* Direct pair lookup uses a canonical key. Discovery indexes occupied locations. Only established pairs are ticked. History and processed IDs grow over long campaigns. Profile history scans and save size on dense late-game worlds before adding larger populations. A per-faction contact index and an index of unexpired events are the next optimizations if needed.

### Verification results

- yarn test passed all 93 tests across eight files, including both deterministic replays.
- yarn lint passed TypeScript, unused-local checks and formatting. yarn build passed and generated an offline manifest with 992 assets.
- The production Playwright run of game.spec.ts and offline.spec.ts initially passed 22 of 24. The Gatherer assertion still expected an old tooltip. The local Infantry.svg filename differed in case from the tracked infantry.svg path. Updated the assertion and corrected the on-disk casing. The six-case rerun passed both failures, capture, diplomacy and commerce, discovery filtering and offline resumption. All 24 cases passed across the runs.
