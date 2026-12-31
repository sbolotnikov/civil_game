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
