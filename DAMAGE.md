# Damage and recovery

Open **Cities > Recovery** to see city health, unrest, stability, happiness and occupation. Check the tile number when two structures share a hex. Choose **Use production** to put one repair ahead of construction. Leftover production returns to the queue. **Emergency repair** pays gold for the selected target immediately. Enemy military occupation blocks site repairs. Automatic city healing continues separately.

![City recovery controls](docs/recovery.png)

Select a military unit on an enemy improvement, route or district during war. Review the payout and lost benefits, then choose **Pillage** on one row. A farm and a road on the same tile are separate targets. Naval units raid water sites. Air, civilian and religious units cannot raid. City centers are siege targets. Walls, the palace and wonders are protected.

Move a crew to a damaged friendly hex and choose **Repair**. Basic crews handle the center, ordinary improvements and early roads. Engineers also handle buildings, districts, advanced improvements and rail. Road and improvement prerequisites still apply. Each action advances only the selected repair. Progress survives a save.

## Rules and balance

Edit [damage.json](public/rules/damage.json) and rebuild. Text lives in [the English locale](public/locales/en/damage.json).

- Cities regain 8 HP divided by the game speed multiplier, rounded to at least 1. A hit pauses healing that turn. Occupation counts down from 5 independently of unrest. A fresh hit on a wounded center or health below 40 produces fire. Below 75 there is smoke. Crossing below 50 damages one eligible building to 55 integrity.
- Pillaging needs 0.01 movement and spends the remainder. I1, I2, I11 and I16 heal up to 25 HP, capped at 100. I3 takes up to 2 discovered strategic goods within capacity, falling back to gold. I22, D4 and D20 give science, D5 faith and D6 culture. Buildings can give a matching research, faith or culture reward. Other payouts use gold.
- Base payouts are 12 for improvements, 14 for buildings, 20 for districts, 2 for roads and 5 for rail. Add 7% per era, 12% per attached building for districts and 2% of construction cost. Round and cap at 50.
- Full repair work starts at 40 for centers, 12 for improvements, 5 for roads, 16 for rail, 22 for districts and 14 for buildings. Add 12% of construction cost, adjust for district development and game speed, and cap at 60% of scaled construction cost where priced. Charge only the missing integrity fraction, rounding up. Emergency gold costs 1.6 per work point. Crews cost 0.25 gold per point, rounded up per action. Basic crews contribute 8 work and engineers 18. T61 adds 25%. A5 through A9 and I14 through I25 require engineers for field work.
- AI city priorities are critical center 120, food 100, strategic goods 85, transport 70, industry and commerce 55, other 30. Raiders preserve cities at 35 HP or less, value healing below 75 HP and avoid exposed economic raids below 55 HP. Minimum score is 10. Crews act opportunistically on their current hex. There is no dedicated long-distance repair planner.

## Integration and saves

The existing city HP remains authoritative. Old saves retain health, unrest, ownership and construction. Missing hit turn, occupation and repair order default to -1, zero and empty. Missing game damage defaults to an empty record. Each tile and rule ID pair stores only non-operational integrity and condition. Full repairs clear the entry. Ownership follows existing territory and city records. Capture clears the production repair selection. The occupation countdown is informational. Wall strength and garrison calculations remain center-only.

Damaged assets suspend benefits until fully repaired. A disabled district suspends its attached buildings and specialist output. The panel lists base effects. Net income depends on worked tiles and other modifiers. A broken route leaves underlying terrain traversable. Future supply and caravan searches should consume roadAt and online from condition.ts. Existing freight can use alternate links. No new caravan or supply simulation is included.

## File guide

- New game modules in app/game are condition.ts, damage.ts and RecoveryPanel.tsx. New assets are public/game/broken.svg and smoke.svg. Rules and translations are linked above.
- Combat, state, turns, AI and persistence use battle.ts, engine.ts, turn.ts, frontierTurn.ts and save.ts.
- Economy, travel and city effects use economy.ts, freight.ts, routes.ts, heritage.ts, spirit.ts, progression.ts and cityReport.ts.
- Presentation uses Cities.tsx, StaffMap.tsx, Game.tsx, TileInfo.tsx, Layers.tsx, Map.tsx, architecture.ts, skyline.ts, game.css and app/engine/architecture.ts.
- Regression coverage lives in app/game/damage.test.ts and e2e/damage.spec.ts. The browser test imports a wartime save, raids one of two targets, pays for a farm, queues road repairs and checks the exported save.
