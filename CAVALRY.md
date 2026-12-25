# Cavalry and mounted warfare

Open Build > Units and turn on Show future to inspect all paths. Open Upgrade path for a unit's successors. The map preview shows the actual attack and defense modifiers, estimated losses and available withdrawal. Click a reachable tile to see each step and the remaining movement budget.

## Branches

Chariot, Horseman and Horse Archer coexist. Retiring an early unit checks only its own branch. Closing an import route preserves the existing army and delivered stocks. An eligible replacement can retire an earlier design once its technology and materials are available.

T08 Animal Domestication enables I2 Pasture and leads to both T19 Horse Domestication and T16 Wheel. Wheel also needs T11. T19 reveals Horses. Hunting and Weaving are the existing Archer requirements, so this release uses that pair for mounted bows. No Wheel dependency was added to riders. T19 also unlocks B104 Stable in the T17 Military District. The Stable costs 95 production and grants 3 starting XP to newly trained horse units while operational. Refit and mechanized construction do not award Stable XP.

Each row lists base production, melee or defensive strength, ranged attack, range, movement and gold upkeep before modifiers. A material is one unit of stock under the ordinary recipes. Normal substitutions, advanced fabrication and fuel rules still apply. U88 consumes Oil upkeep like the existing motorized artillery.

### Heavy cavalry and shock

Chariot -> Heavy Cavalry -> Knight -> Mounted Guard -> Armored Unit -> Heavy Armor -> Titan Vanguard

| ID and design | Research | Materials | Cost | Strength | Shot | Range | MP | Upkeep |
|---|---|---|---:|---:|---:|---:|---:|---:|
| U83 Chariot | T19 Horse Domestication, T16 Wheel | Horses | 75 | 27 | - | 1 | 4 | 2 |
| U31 Heavy Cavalry | T19 Horse Domestication, T25 Iron Working | Horses, Iron | 140 | 39 | - | 1 | 4 | 3 |
| U34 Knight | C21 Chivalry, T36 Metal Casting, T19 Horse Domestication | Horses, Iron | 210 | 48 | - | 1 | 4 | 4 |
| U37 Mounted Guard | C21 Chivalry, T19 Horse Domestication, T52 Metallurgy | Horses | 280 | 62 | - | 1 | 4 | 5 |
| U41 Armored Unit | T70 Internal Combustion | Oil, Iron | 500 | 80 | - | 1 | 5 | 8 |
| U43 Heavy Armor | T94 Composite Materials | Oil, Aluminum | 650 | 92 | - | 1 | 4 | 10 |
| U47 Titan Vanguard | T116 Megastructures | Aluminum, Titanium, Lithium | 1600 | 130 | - | 1 | 5 | 22 |

### Light cavalry and reconnaissance

Horseman -> Outrider -> Cavalry Corps -> Mechanized Unit -> Recon Rover

| ID and design | Research | Materials | Cost | Strength | Shot | Range | MP | Upkeep |
|---|---|---|---:|---:|---:|---:|---:|---:|
| U29 Horseman | T19 Horse Domestication | Horses | 85 | 26 | - | 1 | 5 | 2 |
| U85 Outrider | T19 Horse Domestication, T33 Mechanics | Horses | 165 | 36 | - | 1 | 6 | 3 |
| U39 Cavalry Corps | T64 Steel, T19 Horse Domestication | Horses | 350 | 64 | - | 1 | 6 | 6 |
| U44 Mechanized Unit | T90 Robotics I | Aluminum, Silicon, Copper | 750 | 105 | - | 1 | 6 | 12 |
| U90 Recon Rover | T103 Advanced Robotics, T101 Global Positioning | Aluminum, Lithium | 1150 | 113 | - | 1 | 7 | 10 |

### Mounted ranged and mobile support

Horse Archer -> Mounted Bowman -> Dragoon -> Mobile Fire Support -> Drone Battery

| ID and design | Research | Materials | Cost | Strength | Shot | Range | MP | Upkeep |
|---|---|---|---:|---:|---:|---:|---:|---:|
| U84 Horse Archer | T19 Horse Domestication, T04 Hunting, T20 Weaving | Horses | 100 | 16 | 22 | 2 | 5 | 2 |
| U86 Mounted Bowman | T19 Horse Domestication, T04 Hunting, T20 Weaving, T36 Metal Casting | Horses | 225 | 31 | 45 | 2 | 5 | 4 |
| U87 Dragoon | T19 Horse Domestication, T52 Metallurgy | Horses, Niter | 320 | 45 | 58 | 2 | 5 | 5 |
| U88 Mobile Fire Support | T78 Modern Logistics, T70 Internal Combustion | Oil, Iron | 540 | 61 | 78 | 2 | 6 | 7 |
| U89 Drone Battery | T103 Advanced Robotics | Aluminum, Silicon | 1100 | 85 | 110 | 2 | 6 | 10 |

## Field decisions

| Profile | Open | Hills | Woods | Dense | Rough MP | Flank |
|---|---:|---:|---:|---:|---:|---:|
| chariot | 10% | -25% | -38% | -44% | 3 | 8% |
| heavy | 12% | -15% | -24% | -30% | 2.5 | 8% |
| light | 10% | -8% | -12% | -18% | 1.5 | 22% |
| mobile | 5% | -12% | -18% | -24% | 2 | 12% |

Flat desert uses open terrain. Dense covers marsh or rainforest where passable. Historical mounts cannot enter marsh or rainforest and armor cannot enter marsh. Normal peak and embarkation rules apply. Attacks take a single mounted terrain modifier from the worse endpoint. Defense uses the occupied tile plus ordinary cover. Field training offsets five percentage points on rough attacks once. Connected operational roads or river banks reduce travel cost using the cheapest applicable rate. Rivers retain the standard melee crossing penalty and do not impede shooting.

- Heavy units need at least 2 MP for +25% shock against exposed armed defenders. Shock and flanking require a ready attacker, open ground and an unprotected target outside cities. Fortified troops, guard training, relevant counters and melee river crossings deny these advantages. One adjacent friendly land combat unit on a different hex enables the flank. More supporters never stack it.
- Light units get +20% against active caravan targets. Defeating a caravan uses the existing loss and plunder transaction. A raid costs 2 MP. Remaining movement is for withdrawal only. War, ownership, escort, repair and loot rules still apply.
- Mobile ranged units use the regular ranged attack. They need 2 MP to shoot and retain at most 1 MP. Every withdrawal step must be affordable. Shooting does not move the unit into the target hex. Armor reduces mobile fire by 18%.
- All three branches take a 25% city attack penalty. Ordinary city-center walls remain separate. Spearmen, Pike Guards and Sentinel Corps receive the existing 40% counter against horse units. Sentinel Corps also counter armor at 30%. Infantry and siege units retain their existing roles.

## Implementation and extension points

The roster reuses U29, U34, U39, U41, U43, U44 and U47, restores dormant U31 and U37 and adds U83 through U90. Each upgrade checks the configured successor, treasury, research, materials and tile restrictions in the engine. The fee is twice the nonnegative adjusted cost difference. Experience, health, promotions, position and ownership survive. Movement is exhausted. Imported and domestic Horses use one ledger. Horses have no recurring consumption.

Older rosters receive missing definitions when prerequisites exist. Matching previous stock links migrate to the new branches. The old disabled defaults for Heavy Cavalry and Mounted Guard are reactivated when their names, costs and strengths match. A custom roster that intentionally disabled those exact stock designs should review them. Unit.struck defaults to false, survives reload and resets on replenishment. Branches and specializations derive from IDs and existing promotions.

AI considers nearby rough ground, visible pikes and caravans, available stock, army composition and upkeep. It ranks attacks using the same preview, prefers clear pursuit steps and seeks a safer affordable withdrawal. These are local choices. Multi-turn army coordination, generals, detailed supply lines and formation rules remain future work. The existing Field promotion provides terrain training. There is no separate terrain experience pool.

### Files

- public/rules/cavalry.json contains branch membership, terrain profiles, shock, flank, firing, withdrawal, raids, training and AI weights. Unit.json owns stats, research, costs and upgrade links. Building.json adds Stable and industry.json adds mobile fuel. Keep branch membership and upgrade links consistent when editing the rules.
- app/game/cavalry.ts, classes.ts, battle.ts and tactics.ts share mounted rules with the existing movement, combat and preview systems. engine.ts, rules.ts, save.ts, damage.ts, planner.ts and turn.ts cover training, refitting, migration, raids, planning and replenishment. Game.tsx and Codex.tsx show the calculations and paths.
- app/game/unitPack.json maps the new designs to public/game/Unit/Unit_pack. The supplied chariot.svg retains its viewBox and original paths with 100 by 100 display dimensions. Added horse_archer.svg, outrider.svg, mounted_bowman.svg, dragoon.svg, mobile_fire_support.svg, drone_battery.svg and recon_rover.svg. Stable uses public/game/Building/B104.svg. No unit art is missing.
- app/game/battle.test.ts, damage.test.ts, commerce.test.ts, caravans.test.ts and e2e/cavalry.spec.ts exercise the new rules. Existing reach, trade, city defense, road damage and campaign compatibility tests remain in use.

## Verification

Yarn lint passed TypeScript and formatting. Vitest passed 242 tests with one skipped. The webpack production build completed and generated an offline manifest containing 1,423 assets. Two production Playwright tests passed, covering the four mounted production cards, independent upgrade paths and browser decoding and display dimensions for all 90 unit icons. Long campaign balance and player-created custom rosters beyond the migration fixtures remain unverified.
