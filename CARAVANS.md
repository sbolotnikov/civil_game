# Traders, caravans and trade routes

## First journey

1. Train a Trader (U5, C9, 65 production) or a Caravan (U6, C23, 100 production). Both are civilians with 3 movement. Unit prices and movement live in [Unit.json](public/rules/Unit.json).
2. Bring it to a friendly city. Select **Establish Trade Route** or open **Trade**. Pick the unit at the desired origin, a route type and a city. For foreign destinations, explore the city and arrange commercial access in World or Resources. Independent settlements must have developed trade capability.
3. Compare **Fastest** and **Avoid danger**. Check expected income, distance, movement effort, travel time and cargo. Confirm to reserve one slot. A safe route can still encounter an unseen enemy.
4. Use **View on map** to locate the Trader and enable the Trade routes layer. Bright lines have direction arrows. Green means domestic, amber international, cyan maritime and red interrupted or damaged. Dim lines show regular freight. Rings identify active carriers and established posts.
5. Suspend to hold position and the slot. Resume to retry. Turn off repeat to finish after a round trip. Recall to travel home before changing destination. Canceling at home uses the remaining movement. Manual automation leaves a free Trader idle. Other priorities select an eligible route when idle. Change priority without interrupting the current contract.

![Trade management](docs/trade.png)

## Moving goods

**Resources** handles offers, pricing, reserves, barter, tariffs and terms. Choose a physical carrier under Delivery before an offer is evaluated. Alternatively assign a compatible pending or recurring deal in Trade between shipments. Commercial goods need no resource deal. Regular freight remains available for existing contracts, quick purchases and barter.

The same contract, stock, payment and shipment records back both modes. The U5 limit is 3 units, U6 carries 5. The owner can import or export. The carrier loads at the seller, so an importer travels out empty and brings goods home. Dispatch checks the negotiated interval, discovery, stock net of reservations, storage, funds and freight capacity. It removes goods and payment exactly once. Only arrival settles a physical shipment. Full storage delays unloading. An interruption pauses further income. Closure returns goods subject to storage and refunds payment. Interception loses loaded goods, refunds the buyer and pays 12 gold once to the attacker.

Stored luxury goods contribute to [city happiness](WORKFORCE.md) after delivery. Each city counts a type once. The original national inventory does not distinguish a replenished domestic copy from an imported one. Trade does not transfer deposits or territory.

## Rules and balance

[Caravan settings](public/rules/caravans.json) control slots, transport, rewards and automation. Rebuild after editing. Existing speed rules scale unit construction. Travel uses movement per world turn. Contract interval and shipment count are negotiated in Resources.

- One base slot. D3, D8, B43 and B45 contribute one each. B86 and W6 contribute two each. Commercial specialization contributes one, G8 contributes two. Buildings in disabled districts lose their contribution. Excess routes pause in assignment order and resume after recovery. Diplomatic partner limits and freight tonnage remain separate. Idle units grant no slots.
- Land effort uses the unit movement system, including hills, forests, river banks and intact road links. Range starts at 18 effort, plus 10 for U6. T24, T38, T48 and T78 add 4, 6, 10 and 14. Two visits establish a post. Up to three accessible posts each add 4 range and 4% efficiency. Four eligible passes create an A1 trail on friendly land after its prerequisite. Existing roads never upgrade or repair through travel.
- T27 and working D8 harbors at both cities allow maritime routing. T48 permits ocean tiles. Water costs 0.72 movement. Mixed paths can include intermediate landfalls. Known blockades and closed territory constrain routing. Commercial rights do not grant military passage. Friendly military stacks protect civilians through normal combat targeting. No formation or dedicated escort command is required.
- Efficiency is 1 plus weighted fractions of road, rail and sea steps (0.20, 0.40 and 0.18) plus posts, capped at 1.65. Multiply by 1 plus combined population times 0.015 (maximum 0.25), effort times 0.01 (maximum 0.20), commercial specialization (0.12) and B50 (0.15). Cap the product at 1.8.
- Origin gold is rounded base times this product, plus one for a working origin Market or destination Commercial District, capped at 8. Domestic base is 1. Foreign base is 2 plus one for commercial or applicable maritime independents. The foreign partner earns 1. Domestic destinations receive 1 food and 1 production, each increased by one for a young or occupied destination or corresponding origin district. Agricultural and industrial independents grant food or production, other schools can grant culture, science or faith.
- Outbound arrivals add 3 gold and foreign visits grant 1 influence plus a diplomatic interaction. The recurring yield is separate from the contract payment. Existing diplomatic trade income remains separate in city accounts. Passive domestic freight no longer supplies food or production.

## Engineering notes

- The commerce schema in app/engine/commerce.ts stores each journey once. City tile indices identify endpoints. The route serial also identifies the assigned unit through its caravan field. Older saves default to empty journeys, posts and road progress, zero carrier IDs and Manual priority. Existing unit positions, deals, stock and roads are preserved. Save validation rejects duplicate carriers and inconsistent shipment references.
- New app/game/transport.ts builds an access, visibility and threat snapshot for a planning pass. The shared hex search uses operational route links. Paths are cached within that pass and cleared on trail construction. Turn simulation refreshes the snapshot. The panel memoizes the selected preview instead of calculating every city pair on render. Automated selection still searches candidate destinations and may cost more on very large empires.
- New app/game/tradeJourneys.ts handles assignment, travel, loading, arrival, interruption and capital recovery. app/game/freight.ts, commerce.ts, diplomacy.ts, engine.ts, battle.ts, turn.ts and save.ts integrate existing systems. Planner priorities in planner.ts and damage.ts favor Traders, commercial facilities, threatened cargo and damaged connections. AI uses the same slots, contracts and movement. The existing market AI values missing luxuries and industrial inputs. Suitable outbound AI carriers can pick up accepted imports.
- New app/game/TradePanel.tsx and public/locales/en/caravans.json provide the main controls. Game.tsx, Exchange.tsx, Cities.tsx, Map.tsx and game.css connect orders, offers, city summaries and rendering.
- app/game/caravans.test.ts covers migration, eligibility, movement, trade, repair, capacity, cargo conservation, AI, independent cities, interception, save continuity and a 120 by 80 map. e2e/caravans.spec.ts exercises the production interface and exported saves.

## Decisions to review

The city tile is the stable endpoint, so a replacement city at the same location under the same owner can inherit a post. Capacity is reserved while suspended. Basic trade uses an abstract commercial cargo. A physical carrier handles one non-barter deal at a time. A recalled shipment is resolved on return unless diplomatic closure ends it earlier. An isolated unit waits when no legal return path exists. Preview times are estimates and can change with movement, damage and access. Movement and yield calculations refresh during turn processing. Military supply, army formations and independent per-city warehouses are outside this system.
