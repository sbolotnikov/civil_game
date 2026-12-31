# Military leadership

## Roster audit before integration

The comparison uses the [Gathering Storm Civilopedia](https://www.civilopedia.net/en-US/gathering-storm/units/intro/) with expansion and standard update units. Count distinct standard types once. Exclude unique replacements, scenarios, religious orders, barbarian-only units, optional modes, disabled designs and individual named Great People. Military Great People count by role.

| Category | World Architect before | Gathering Storm |
|---|---:|---:|
| Land combat excluding reconnaissance |38|32|
| Reconnaissance |4|4|
| Naval combat |8|12|
| Air combat |3|5|
| Support |2|9|
| Military Great People |2|2|
| Total |57|64|

The land benchmark comprises seven melee, five anti-cavalry, five ranged, five siege, four light and five heavy cavalry and the late robot. Naval includes four melee, four ranged, three raider and one carrier designs. The support count includes the engineer, two siege aids, two air defenses, two medical or supply units and two spotting units. Here U60 is armed so it counts once in air combat. U7 Engineer and U62 Air Transport count as support. Ordinary workers, settlers and traders are civilian. The 90 designs in Unit.json include civilians and disabled content.

The early Tribal Guard and Warrior overlap. Late Precision Guard and Prism Guard also cover similar roles. Consider consolidating each pair only after approval. Keep legacy IDs and assets. Naval raiding, medical support and air defense have fewer dedicated types here. The existing mounted branches, repair crews and scouts already cover mobility, infrastructure and observation. No new combat types are warranted.

## Command in the field

1. Win battles against armed opponents to earn Leadership. Capturing civilians earns none. The first commission costs 24 Leadership and each subsequent commission costs 12 more. Check the available historical roster and era in Heritage > Great People.
2. Select a unit and use Military leadership to commission a General in the selected city, or recruit through Heritage. Great Generals cannot be built in a city queue.
3. Select the General. Gold hexes show command range. Teal rings identify eligible friendly land troops. Move onto an escort or into a city to avoid capture. A General cannot attack. Units on the same hex have separate orders. Select them from the tile inspector.
4. Select a soldier and check General support. For a ranged attack the shooter must be in range. The target can be farther away. Defense checks the defending unit's position. Moving either unit changes support immediately.
5. Check Great General in the attack and defense breakdown before committing. The preview and battle share the same modifiers. Terrain, fortification and walls still count. Ships, aircraft, civilians, faith units and ungarrisoned cities receive no General bonus.

## Promotions and overlap

Friendly land combatants within two hexes gain 10 percentage points of combat strength on attack and defense. A General earns 2 XP supporting an attack against troops or a defended settlement and 1 XP supporting a defender. No XP comes from peacefully occupying a city or seizing civilians. Choose one command specialization when a promotion is available.

| Specialization | Attack | Defense | Radius |
|---|---:|---:|---:|
| Standard | +10% | +10% | 2 |
| Offensive | +15% | +10% | 2 |
| Defensive | +10% | +15% | 2 |
| Logistics | +10% | +10% | 3 |

Only the strongest applicable commander contributes and earns XP for each side. Ties follow unit list order. Separate your Generals to cover more ground. Edit public/rules/formations.json to change radius, command, specialty and logistics.

## AI and existing campaigns

AI Generals compare reachable destinations, favor escorted front lines and avoid exposed positions near known enemies. They move independently and cannot guarantee that an escort will remain in place.

Importing a legacy save discards army, fleet and armada containers and group links. Each unit stays on its original hex with its own saved health, XP, training, promotions, stance and remaining movement. Friendly stacking allows every unit to stay even when all neighboring hexes are blocked. Formation morale, shared movement, reserves and group combat bonuses are retired. Admirals retain the naval XP muster.

## Tactical positioning

Select the attacking unit and click its target. The preview lists attack and defense modifiers, damage, counterdamage, weapon generations and the names and hex numbers of supporting batteries. Inspecting a unit in isolation shows its local estimates. The battle preview includes both sides of the engagement.

Read the Attack and Defense columns from top to bottom. The Base row compares printed attack with the defender's close combat strength. Walls add flat defense and injuries reduce attack. Each active modifier gets a row. A dash means the modifier does not apply to that side. Expand How strength is calculated to see inactive bonuses. The forecast identifies the biggest contribution to the strength difference. Check the projected HP as well. A stronger defender can still fall if it is already wounded, and ranged fire prevents a counterattack.

AI civilizations can move a reserve one step to create a flank or bring a battery into range. They compare forecast strength before and after the move and leave enough movement to act. Frontline units act before batteries so an assist can precede a direct shot. AI opponents may refit one veteran each turn, favoring larger improvements and experienced troops outside immediate enemy range. They keep 50 gold and protect material commitments for production and trade. Player upgrades remain manual.

| Action | Standard benefit | How to arrange it |
|---|---|---|
| Flank | +5% per other direction, up to +15% | Attack an exposed land defender in melee. Keep ready melee troops with movement left adjacent to the defender on different hexes. |
| Mounted flank | +8% per qualifying direction, included in the same +15% cap | Use cavalry as attacker or helper on an open approach. Avoid rivers, rough terrain, pikes and anti-armor counters. |
| Defensive support | +5% per adjacent melee position, up to +10% | Place infantry, pikes or other melee troops next to the defender or city. Fortified reserves can help. Resting troops cannot. |
| Supporting fire | +5% from a ranged unit or +10% from artillery, up to +15% total | Leave ready land archers, marksmen or artillery within their printed range of the target. The game selects supporting batteries automatically. |

Stacking troops on one hex counts as one direction. A city, keep, fortified defender or Guard promotion prevents a flank. Existing walls, terrain, General support and cavalry shock are calculated separately.

**Example.** Send a Warrior against an exposed Swordsman. A second Warrior on the far side contributes +5%. A Horseman on another clear approach adds +8%. A Siege Train and Archer with clear shots add another +15%. Two enemy Spearmen adjacent to the Swordsman contribute +10% defense.

Each battery can assist one damaging attack per turn. Previewing, capturing civilians and taking an undefended city peacefully do not spend the allowance. Fire support preserves movement and the normal direct attack. Fire directly first and the unit has no movement left to assist. The allowance survives saving and loading.

Mountains block support fire. Intervening woods or hills block a low firing position. Archers on hills can fire over them. Artillery can deploy on hills and pays extra movement on rough ground. These sight checks apply to supporting fire. Direct attacks retain their original range rules.

## Weapons and retired units

Weapon generation follows the equipment of the unit. Discovering a technology gives no combat bonus to existing soldiers. The game compares the higher printed melee or ranged strength of each unit in the same domain. A newer, equally strong or stronger weapon can receive up to +12% if the printed ratings leave less than a 15% advantage per generation. For example, Line Infantry already has 62 strength against 32 for Swordsmen and 44 for Pike Guards, so it gets no extra modifier in those matchups.

When a city unlocks a compatible upgrade, older models leave ordinary production and purchasing. Existing orders change to the latest compatible model with production retained. Missing materials pause construction. A temporary shortage cannot bring an older model back. Conversions to a different specialty, such as Sentinel Corps to Infantry, remain optional and do not retire the specialist.

Select a deployed veteran and use its upgrade button to pay gold and materials. The same unit retains its health, XP, training and promotions. Upgrade steps follow the unit's existing upgrade path.

Edit public/rules/tactical.json for bonus values, caps and generation lists. Each number is the numeric part of a unit ID. Lists run from oldest to newest. Upgrade links are in public/rules/Unit.json.
