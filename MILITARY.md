# Military leadership and formations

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

## Playing with formations

The final comparison remains 57 against 64. U91 is the map representation of the Great General role. It is the only new unit definition. The game now has 91 definitions across all domains including disabled content. Historical named Generals and Admirals retain their Great People training activations. Activating one also grants 5 morale to matching organized forces. Neither gold nor Great Person patronage buys an army commander.

1. Inspect Military leadership in the unit panel. The first commission costs 24 points. Each subsequent threshold rises by 12. Choose the city before commissioning. The commander uses ordinary movement and civilian vulnerability, cannot attack and cannot occupy a city alone.
2. Select a General and use Create army with a nearby combatant. Add another on the same or an adjacent legal tile. Adjacent troops pay their normal entry cost. A General takes no combat slot. National Identity (C30) increases land capacity from two to three. Select a member to lead an attack. The first combat member represents the group on the map. The badge shows count and command, with a warning for poor morale or supply.
3. Replace a commander with a nearby independent General or remove an individual. Detached units spend their movement. Disband leaves every survivor in the nation and spends the group's movement. Upgrades require leaving the formation. Troops without a commander are disorganized until a replacement arrives. Switching leaders never resets morale, XP or health.
4. Select two ships after Shipbuilding (T27) to form a fleet. Modern Logistics (T78) permits a third ship in an armada. Ships do not require a separate Admiral token. A ship loss that leaves only one vessel dissolves the fleet.
5. Use the existing XP ladder to spend one promotion on a terrain specialty. Hills, desert, arctic, woodland, coastal and urban training grant 10 percentage points in applicable combat. No training permits impassable movement. A General chooses Offensive, Defensive or Logistics. Offensive and Defensive add 5 points to the corresponding command bonus. Defensive also reduces morale losses from major hits. Logistics extends range by two. Defensive and Logistics improve supplied healing by 3 HP.

## Combat

Only a real kill of an armed unit worth at least 55% of the winner's base strength earns leadership. Compare the higher of melee and ranged strength. Multiply the ratio, capped at 1.5, by eight, round and add up to four enemy ranks. Counterattack kills qualify. A combat capture earns 12. Peaceful occupation, civilian losses, ordinary damage and routine scouting give no leadership.

A group moves at the slowest allowance and pays the greatest member step cost. It uses ordinary pathfinding, access, river, road, rail and embarkation checks. A group attack spends all movement, including for mounted shooters. Independent mounted shooters keep their existing withdrawal. Pillage pays once and spends the group turn. The selected attacker and strongest eligible defender take the exchange. Only those primary units take direct damage. Surviving supporters retain their own health, promotions, maintenance and resource costs. Walls apply at the city center only.

Each additional combat member contributes 4 percentage points. Two or more distinct roles grant 6 combined-arms points once. Command adds 4. Positive formation and specialization effects together cap at 25. Formation penalties still apply. Commanders receive 2 XP on qualifying attacks and 1 on defense. Victories raise morale by 9, casualties cost 16 and large hits reduce morale by 6 or 3 under Defensive Command. General loss caps morale at 19. The four morale bands start at 0, 20, 40 and 70 and apply -15%, -7%, 0% and +6%.

## Supply and AI

Land supply starts at friendly cities and operational Military Districts. Naval supply starts at operational Harbor sites. One bounded multi-source search per needed domain finds the cheapest routes for all formations of a nation. Each search uses quarter-point buckets, a positive rail cost floor, existing operational road costs, rough terrain costs, hostile blockers and agreement access. Alternate routes remain usable. Search results are shared for the current calculation and discarded, avoiding stale cross-turn paths. The interface refreshes connections after actions, never during render. Reserve spending, morale and healing happen once at turn replenishment.

Base range is four movement points with four turns of reserve. Connected forces refill reserves and gain 5 morale plus 4 when resting. Disconnected forces get half healing and -4% combat while reserves remain. At zero they lose 8 morale per turn, lose one movement point, stop healing and take -12% combat. Low morale never deletes a unit. Engineers and workers stay independent and use their normal repair orders. There is no separate supply cargo or manual delivery queue.

AI uses the same admission, capacity, combat and movement functions. It commissions near troops, favors complementary nearby recruits, restores missing commanders and assembles fleets. It specializes according to terrain and leadership priorities and heads toward a supply source when nearly depleted. Normal AI infrastructure repair and recovery continue. Local decisions do not plan multi-turn rendezvous or coordinate entire fronts.

## Files, migration and limits

- public/rules/formations.json stores thresholds, capacities, unlocks, support, specializations, morale and supply tuning. Unit.json, app/game/unitPack.json and public/game/Unit/Unit_pack/great_general.svg register the commander.
- app/game/formations.ts holds the organization rules and supply search. engine.ts, rules.ts, progression.ts, tactics.ts, battle.ts, damage.ts, turn.ts and heritage.ts integrate them. Game.tsx, Map.tsx, Ladder.tsx, FormationPanel.tsx and formation.module.css provide controls and indicators.
- save.ts adds empty army tables, group zero and empty specialization for older saves. Leadership and commission counters default to zero in the points ledger. Group IDs are scoped to each nation. The unit array remains the only owner of constituent records. Invalid rosters, mixed domains and split locations are rejected. No existing troops are grouped at load time.
- app/game/formations.test.ts, battle.test.ts and e2e/formations.spec.ts cover engine and browser behavior. GAME.md links this guide.

There is no dedicated attached support slot because existing work crews retain independent actions and consume charges. They can accompany troops on the same tile. No extra terrain units, stance tree, army inventory or separate tactical simulation was added. The roster comparison counts functions rather than named individuals. Custom rules and full-length campaign balance require further playtesting.

## Validation

The final single-worker Vitest run passed 249 tests with one skipped. The 230-turn simulation also passed separately under its original 120-second limit after an earlier concurrent run timed out. TypeScript, formatting and the webpack production build passed. The offline manifest contains 1,425 assets. The production Playwright test restored a campaign, commissioned a General, organized two combat units and checked the downloaded save for three linked members. The preview server was stopped after testing.
