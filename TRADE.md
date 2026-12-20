# International trade and logistics

## Playing

Open Resources > International market > Market and new contract. Meet a partner and unlock trade (C9). Open a peaceful route, choose the endpoint cities and check capacity, travel time and fees. Choose Buy or Sell, a discovered good, quantity and gold per delivery. Optionally include another resource as barter. Set Deliveries above one for a recurring agreement and choose the interval. Zero gold with no barter proposes a gift.

The contract list shows proposals, counteroffers, current shipment IDs, arrival turns, next dispatches and a journal. Counter a price up to twice. Between shipments, request a price or interval revision, cancel, or copy terms to draft a fresh offer. Cancel an active deal early and the other party loses trust. The export reserve on each resource protects units from sales. It still allows domestic consumption during a crisis. The dashboard shows gold earned and spent, freight, tariffs, in-transit shipments, supplier concentration, commercial rankings and progress. Automatic purchases are optional, restricted to current shortages and capped per order.

Map > Layers > Trade routes highlights explored segments of your own routes. Gold represents land and rail, cyan sea and mixed routes, red disruption. Under Routes, dependencies and economic standing you can choose a domestic supply destination. One domestic corridor supplies one food and one production to its destination while connected. International routes follow diplomatic route permissions. The previous World quick exchange is for single-unit spot sales in Simplified and Standard games. Advanced games use the contract screen.

## Accounting

Previously the economy already operated worked deposits, storage, material substitution, industrial fuel, production commitments, resource reporting and a one-unit exchange. Bilateral route flags supplied a fixed capital yield. The new layer reuses the faction registry, diplomatic contacts, inventories, ledger, queue, movement rules and city sites. An agreement references stable owner slots. All contracts and shipments receive distinct transaction IDs.

The economy still uses the definitions in public/rules/commodities.json, industry.json and Supply.json. Improvements, discoveries, terrain and remaining reserves determine extraction. Storage uses the commodity capacity times the campaign multiplier. Finite deposits can deplete. Renewable deposits recover. Consumption is scaled for game speed and difficulty. Alternative materials cost two where specified and researched. Power plants and fuel-dependent units use actual fuel. Missing fuel can disable facilities or reduce movement after grace. Negative energy applies the production penalty. Processing needs an eligible plant, technology, power and inputs. Recyclable scrap recovers material with the existing efficiency rule.

Production and consumption run before scheduled international deliveries. Exportable quantity deducts the construction plan, strategic reserve and next unshipped commitments from stock. Reserves are targets, not separate inventories. Displayed reserved stock is capped at the amount on hand. Construction and domestic consumption take priority. Close the ledger only after commerce. Opening stock plus production, imports and recycling less consumption, exports and loss must reconcile with inventory.

Acceptance revalidates contact, route, discoveries, funds, capacity, storage and inventory before moving anything. Standard and Simplified settle on dispatch. Advanced removes both goods and payment at dispatch, keeps the shipment in transit and credits recipients at arrival. Only one shipment can be outstanding per contract. A completed shipment cannot pay out twice. A missed dispatch retries next turn, with default on the third failure. A supplier or payment default costs trust and creates grievances. Blocked arrivals retry, then return cargo and refund escrow. War, elimination and route closure stop outstanding commerce. Goods that can no longer be received on return because of lost cities or full storage are marked lost. Transactions and delivery histories persist in the game save. Old saves receive an empty trade ledger. The loader validates identifiers, parties, delivery counts and lane geometry.

## Markets and AI

The reference price starts at commodity value times scarcity. Per faction, planned consumption, sustained shortages, current use and era demand minus inventory contribute pressure, capped at five in either direction. The target multiplier is bounded between 0.55 and 2.5. Each turn closes 8%, 20% or 40% of the gap, according to volatility. Negotiated valuations apply era demand and a shortage premium. The existing quick-sale spread remains. Quotes are estimates. There is no unlimited public inventory.

The AI checks connected partners every 12, 6, 4 or 2 turns. It compares queued materials, shortages, recent use, strategic reserves, stock and partner surplus. Commercial powers and merchant communities target a larger buffer. Military powers retain extra strategic stock. AI buyers and sellers evaluate barter, freight, trust, shortage urgency and price. Offers can be accepted, rejected or countered. Mature minor factions use the same ledger and terms once their trade capability is available. A single historical supplier is flagged in the dashboard. Supplier concentration is informational. AI reacts to shortages and available partners rather than explicitly maximizing diversity.

## Freight and cooperation

The shared hex pathfinder uses an A* priority queue and per-edge costs. Land, hills, riverbanks and crossings, road and railway speeds, sea crossings and transfers affect cost. Mountains and enemy land obstruct routes. Maritime access requires seafaring, a harbor or maritime specialization on one side. Advanced logistics requires transit rights for neutral third-party land. Hostile forces on a corridor and enemy ships on or next to water segments can interrupt freight. Routes refresh periodically or when endpoints or access change. Assigning endpoints forces a new search. In-flight orders prevent manual reassignment.

Capacity starts at four, with bonuses for sea freight, rail segments, traders, caravans, commercial and harbor infrastructure and specialization. Freight is rounded up from route effort divided by twelve, discounted by facilities. Simplified waives it. Advanced arrival time is effort divided by ten plus the infrastructure bonus, rounded up to at least one turn. Buyer pays freight. Import duty is withheld from seller proceeds and credited to the importing faction. A trade agreement waives it. An embargo closes the route. Existing religious pressure can follow connected lanes. Shared diplomatic access exposes route mode and capacity for future integrations.

Optional economic victory requires eight deliveries, positive export earnings above freight, adequate connections to up to two partners and peace for ten consecutive turns, plus the existing gold target and more than 60% of active major treasuries. Rankings count export gold.

## Setup and implementation

New game has Resources and consumption plus Trade and logistics. Choose deposit abundance, depletion, difficulty, recycling, logistics, volatility and AI activity. Switch international trade, recurring contracts, disruption, naval blockades, tariffs, reserves and economic victory independently. Sanctions are in International relations. Editor Settings > Starting stockpiles defines starting goods and reserve targets using the diplomacy slots. Invalid slots and amounts above storage are rejected. Existing map tools still edit deposits and terrain.

* app/engine/commerce.ts, model.ts and hex.ts define schemas, scenario data and shared pathfinding.
* app/game/commerce.ts and freight.ts implement negotiations, dispatch, settlement, market updates, AI, lanes and validation. market.ts, economy.ts, engine.ts, turn.ts, contacts.ts, diplomacy.ts, communities.ts, save.ts and recovery.ts connect the existing systems.
* Exchange.tsx, Game.tsx, Resources.tsx, Strategy.tsx, Profiles.tsx, Layers.tsx, Map.tsx, game.css, app/page.tsx and public/locales/en/layers.json supply the interface.
* commerce.test.ts, league.test.ts and e2e/game.spec.ts cover rules, simulations and browser play.

The implementation has one corridor per pair, one domestic corridor per faction and one primary good plus optional barter per contract. Prices use pooled pressure and local demand, without a separate exchange per region. Merchants contribute capacity rather than physically escorting each shipment. The assembly and embargo rules remain in diplomacy. Great Merchant recruitment, unique Great Work custody, tourism scoring and new religious conversion systems are future work. No synthetic copies of those assets are offered.

## Simulation record

[Trade-results.json](Trade-results.json) contains exact scenario settings, checkpoints and measurements. To replay, supply the scenario array as AI_LEAGUE and run yarn test app/game/league.test.ts. The stocked scenarios seed paired partners with complementary iron and coal holdings, technology and cash. Ports uses an era start and natural resource generation. Endless cases continue past victory for stress testing.

| Seed | Map | Turns | Logistics | Delivered | Recurring deals | Defaults | Mean / peak ms |
|---|---|---:|---|---:|---:|---:|---:|
| silk | 40 x 30 | 500 | Advanced | 121 | 32 | 5 | 160 / 1400 |
| amber | 50 x 36 | 200 | Standard | 27 | 1 | 0 | 584 / 2173 |
| ports | 80 x 50 | 100 | Standard | 53 | 5 | 0 | 121 / 363 |
| fleet | 140 x 90 | 50 | Simplified | 17 | 0 | 0 | 102 / 389 |

These are full AI turn measurements on the final build under concurrent test load. Silk recorded 10 delayed contract turns and persistent unmet demand. Ports recorded four minor export agreements. The long run merits further tuning of energy reserves, delivery intervals and late-game demand. The 50-turn large map is an early-game measurement only.

Production build and lint passed. All 145 regular tests passed, including 16 targeted commerce tests. The opt-in simulation suite passed separately. Seven Chrome checks passed, including market purchases, stock reservations, scheduled exports, portable saves and offline play. The island market fixture now includes Sailing. A separate test verifies inaccessible routes before Sailing, then verifies shipment after discovery. Further stress cases include naval blockades, adverse barter, supply shocks, default, route loss during transit, shipment replay, embargoes and duty exemptions.
