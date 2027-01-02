# Empires player guide

Run `yarn dev` from the project root. Open http://localhost:3000, create or load a world and click **Play**. **Game → Download game** now includes the world, campaign and rules in one file. Use **Game → Load game** from any playable map.

See [Cavalry and mounted warfare](CAVALRY.md) for the three upgrade paths, costs, terrain modifiers and withdrawal rules.

See [Military leadership](MILITARY.md) for earning Generals, positioning escorts and choosing promotions.

## Recovering older campaigns

Use the browser profile and port where you played. Under **Game → Recover local games**, select a campaign by turn and capital. This list appears when another campaign is stored. You can also open an old game JSON. The loader checks the current map, saved worlds, snapshots and generator settings. If needed, choose the original exported World JSON or JSON.gz file.

If the seed, dimensions and wrapping match but the map fingerprint differs, the loader offers recovery on a similar map. Terrain and resources may differ. Review the prompt before accepting. **Restore previous game** swaps back to the previous campaign on the current map. Download a fresh copy once recovery succeeds.

## Planning research and trade

Resources appear on already explored tiles when you learn the required advance. The editor keeps the full world. Build, Empire and Culture hide future choices by default. Turn on **Show future** to plan ahead. Units already in the field remain available for upgrades. An older model drops out of production when the city can build a successor. Military orders switch to the latest unlocked compatible successor and retain invested production. Shortages pause production. Existing units keep their stats and can upgrade voluntarily. Replacement policies take the same slot automatically. The replacement rules live in `public/rules/progression.json`.

## Citizens and charges

Settlers cost one citizen on completion or purchase. A city needs at least two citizens. If the city shrinks during training, the queue pauses until it grows again.

## Instant purchases and sales

Open **Build** and choose the city. The balance bar shows Gold and Faith. Each card shows the full price and any missing requirements. Buying a building removes its queue entry while preserving banked Production. Buying a unit creates an additional unit immediately. Queued unit orders remain in place.

- **Currency (T24)** unlocks Gold purchases for ordinary units and buildings. The default price is 4 Gold per Production after current modifiers. Keep a deployment tile open and have the required materials in stock. Districts and Wonders use the placement and production system. Great Engineers retain their special actions.
- **Organized Religion (C10)** unlocks Faith purchases at 1 Faith per Production. Shamans remain available with early beliefs (R1). Clergy still need their religious advances, an aligned religion and the required working institutions. Great People use recruitment.
- With an organized religion, equip both **State Religion** and **Professional Army** to buy land troops with Faith. **Sacred Music** or **Festival Tradition** permits Faith purchases of Amphitheaters, Theaters, Opera Houses, Concert Halls and Festival Grounds.
- Open **Buildings ? Sell buildings** to see individual refunds. Confirm one sale per city each turn for 25% of the current Gold equivalent, rounded down and capped at 25% of the original purchase equivalent. Move stored works and remove dependencies first. The palace, walls and core municipal infrastructure are protected. Sales immediately remove the associated bonuses and employment slots.

Tune the Gold multiplier in public/rules/balance.json and the Faith price, exceptions, refund, protected buildings and AI reserve in public/rules/purchases.json.

**Disband** removes an ordinary unit, clears its orders and stops its upkeep without a refund. End active trade routes first. Great People are protected. Stacked units remain in place. **Join** converts it to one citizen in its nearest friendly city within two tiles, provided the unit has movement left and the city has spare housing. Both actions require confirmation.

Workers, builders, archaeologists and religious units retire on their final charge. Renew clergy before spending the last charge. Engineers have unlimited road orders.

## Unlock requirements

Search Science or Culture for an unlock, then select its advance to check additional requirements. A Knight needs Chivalry, Metal Casting, Horse Domestication, one Horse and one Iron. A Steamship needs Steam Power, Iron Working, a coastal city, one Coal and one Iron.

Work a resource tile after discovering its resource technology to collect a copy each turn. In **World**, open a trade route after Trade Customs (C9). Buy and sell buttons transfer one copy between actual stockpiles. The buyer must have enough gold. War ends the route. Supplies are spent on completion, purchase or upgrade. A queued unit waits if another city uses the last copy.

## Paths to victory

Check **World** for progress at any time. The game checks victories at the end of a turn.

- **Military** — Hold every original capital. Look for the Palace. Rivals may still own other cities.
- **Science** — Build a Spaceport, produce a Colony Ship there and research Interstellar Civilization. Keep the ship and a Spaceport.
- **Cultural** — Accumulate tourism above the strongest rival's cultural resistance and reach the configured minimum. Population, wonders, civics and tourism contribute to resistance.
- **Religious** — Discover Organized Religion on the Faith tree (R3). Your followers must outnumber all other residents combined in more than half the cities of each surviving civilization, including your own.

For balance edits, use the JSON files in `public/rules`. The `requires` list controls unlocks, `resource` and `secondary` set material costs, `classes.json` sets combat bonuses and `market.json` sets trade prices. Retired units keep their original IDs so existing armies can still use them.

## Install and play offline

1. Run `yarn build`, then `yarn local`. Open [Empires](http://localhost:3100) in Chrome or Edge. This production server listens only on this computer.
2. Click the World Architect logo or open **Play → Game**. Wait for **Ready offline** before closing the server. Choose **Install Empires** or use the browser installation menu. Installation is optional for offline use.
3. Reopen the installed app or the same URL in the same browser profile. Export your worlds and saves before clearing site data or changing profiles. Development on port 3000 has separate storage. Transfer a campaign using Download game and Load game.
4. For updates, rebuild and restart the local server. Reopen the app online so the new worker can install, then reopen once more. For phones, deploy to HTTPS. Set `NEXT_PUBLIC_SITE_URL` to the public origin before building so social cards use the correct image URL.

**Share app** shares a public link on a deployed site or a preview image on localhost. **Share full map** exports the complete world, including unexplored terrain. If native file sharing is unavailable, a PNG downloads instead. Neither action shares a campaign file.

## First turn

- Choose production, then queue a Monument or Settler. Select a project in the queue to remove it. Gold buys eligible projects immediately.
- Pick a unit in the sidebar. Its orders appear above the city controls. Use the roster to select different units sharing a tile. Click aqua tiles to move. Forests and hills cost extra movement. End the turn to refresh movement.
- Select a Gatherer and move to a resource. Gather before spending the last move or wait until the next turn. Workers and Builders can claim distant resources with the matching improvement. Connect them to workable city land by trail or road. Engineers build roads without spending charges. See the [borders and outposts manual](public/outposts.html). Faith units need Organized Religion.
- A Settler can found a city on land at least three tiles from all cities. Founding uses up the Settler.
- Open Science, Culture or Faith. Choose a node and queue its prerequisites. Points accumulate independently. City and yields shows the selected city's income. The top bar totals all cities.

## Battles

Open **World**, choose a rival and declare war. Return to Map and select Tribal Guard or another military unit. Advance toward rival takes one step toward an enemy. You can also move manually. Red tiles are in attack range. Select one for a forecast, then confirm or cancel. Confirmation uses remaining movement. Adjacent defenders can retaliate. At longer range there is no return damage. Forests and hills help the defender. Experience helps attackers. A military garrison must fall before a city can be attacked. Only adjacent land units can take a city. Enemy forces move when you end the turn. World contains the chronicle and peace action.

## Rules and localization

Balance edits the current campaign. Pick a category and item, edit its cost, era, prerequisites or modifiers, then Apply. Expand JSON for all fields. Save named rulesets locally or export the complete JSON. CSV exports the filtered category. Reset starts a new campaign. In a research tree use Link to toggle a prerequisite, and Move nodes to change layout.

Standard definitions are in public/rules. Rebuild after editing them. Campaigns keep their own copies. The combat coefficients in combat.json are shared. Modifier keys include key, op (+, % or *), value, condition, exclude, until, exclusive, scope and cap. Example conditions include capital, trade, near:Lake, I1 and Grassland. Prerequisites use IDs. Districts and resource checks use original names.

English game text is under public/locales/en. Copy that folder for another language, translate the values, and point the three imports in app/game/text.ts to that folder. Keep keys, IDs and placeholders like {damage} unchanged. orders.json holds action instructions and battle messages, ui.json holds interface labels, and notes.json holds stock descriptions and breakthroughs by definition ID. Edit stock descriptions there. Existing campaign descriptions can be edited under Balance. Names used by rules, custom content and existing log entries are not automatically localized. There is no language switcher yet.

## Art

Replace unit art directly in `public/game/Unit/Unit_pack`. Use 100 by 100 SVG files with lowercase names and underscores, such as `tribal_guard.svg`. Fishing Vessel uses `fishing_boat.svg`. Run `yarn units` to fill missing files from the original ID artwork. This also runs before dev and build and leaves existing files untouched. Rebuild for offline updates. Other categories use IDs in their public/game folders. Resources use public/resources/<name>.svg and natural wonders use public/wonders/<name>.svg. Keep filenames and case unchanged. Graphics overrides in the editor take precedence over stock map art. Resource and natural wonder SVGs embed raster artwork.

The scripts export-art.cjs, game-art.cjs and badges.cjs overwrite stock artwork. Do not run them after personalizing those files. Badges use Lucide symbols under public/game/lucide-license.txt.

## Implementation checklist

- [x] Map integration, independent campaigns, validation and turn simulation.
- [x] Research trees, city economy, production, government, beliefs and eight victory checks.
- [x] Unit orders, highlighted moves, battle previews, city capture and computer opponents.
- [x] Editable definitions, translation dictionaries and individual SVG badges.
- [ ] Advanced diplomatic negotiations, detailed specialty abilities, full turn replay, multiplayer and advanced balance diagnostics remain incomplete. Some support units currently only explore. The simulation runs synchronously.

Run yarn lint, yarn test and yarn e2e with the development server available for browser tests.

## Cities and occupation

Open District slots on the Map sidebar. Each expansion at 40 and 250 culture adds a slot alongside one for every three residents, rounded up. Choose site opens the map. The top three sites are numbered. Choose any highlighted hex, then confirm. Queue entries show tile numbers. Cancel the entry to release the site. The city checks ownership and terrain again before completion. Remaining production stays in the city if a site becomes invalid.

After Engineering, inspect an unimproved tile within any city's working radius. Public works charges 30 gold plus the improvement cost. Each project still needs its own research. Assign a citizen to work the tile for its yields.

At war, remove the defending military units first. An adjacent land unit can occupy immediately for 75 unrest or defeat the citizen defense for 40 unrest. Unrest reduces stability point for point and production by half that percentage rounded up. Each turn removes 5 unrest, or 10 with a military unit in the center. Fund relief spends 40 gold to remove up to 25 unrest immediately.

Edit public/rules/cities.json for costs, recovery, technology and resource compatibility. Edit public/locales/en/city.json for city interface text. Rebuild to apply changes.

## Military orders and ranks

Select a military unit. Fortify spends remaining movement and adds 30% defense for land troops on land until they move, attack or rest. Rest spends remaining movement and heals up to 25 HP at the next turn, including normal recovery. Fortified units have a gold rook badge. Resting units have a green plus.

The map shows costs for adjacent moves. Blue labels mark travel along a connected riverbank at 0.5 movement or the faster available road cost. Crossing the river uses the usual movement cost. Adjacent land attacks across a river lose 20% attack strength.

The battle panel lists modifiers before confirmation. Hills and woodland each add 25% defense, marsh subtracts 15%, and open terrain adds nothing. Attacking from hills toward lower terrain grants 10% attack. Walls add 5, 10 or 15 base defense strength per completed tier to both the city and its military garrison. An unguarded city still allows immediate occupation with higher unrest.

Military units gain 5 XP for damaging military opponents or cities and 3 XP for surviving a defense. Recruit, Trained, Veteran, Elite and Legend start at 0, 10, 25, 50 and 85 XP. Each promotion adds a permanent 10% bonus to field attacks, city attacks or defense. You may invest repeatedly in one specialty. City attacks include fighting the garrison. Old saves retain XP and receive any earned choices. Edit public/rules/combat.json and public/locales/en/orders.json to tune the rules and labels.

## Inspecting a hex

Click a visible hex to see its landmarks, resources, units, roads, improvements, structures, rivers and yields. Natural wonders appear on their own hexes. Constructed world wonders appear at their city center. Select a friendly unit card to give orders. Click an aqua hex to inspect the destination, then use Move here. Inspect target tile opens a hostile stack from a battle preview.

Field and city attack values include current HP, experience and applicable promotions. Defense here includes local terrain, a fortified stance, guard promotions and city walls. Strength breakdown shows the contributing values. The battle preview adds target-specific modifiers such as river crossings and height differences. Strength and damage are separate values.

## Unit movement

The unit panel shows remaining moves / maximum moves. The number on an aqua tile is the cost to get there. Click the destination to preview the route, then select **Move here**. Right-click or Shift-click a reachable tile to move directly.

Clear land and sea cost one point. Woods and hills cost two for most ground units. Recon units and the Explorer pay one. A unit with movement remaining can always take a final legal step, even if the terrain would cost more. Connected roads and river banks can reduce costs further. Attacking, working or taking a stance spends the rest of the turn.

Edit movement in `public/rules/Unit.json`. Original vehicle icons live in `public/game/Unit`. Running `node scripts/vehicles.cjs` regenerates the armor, sea and air SVGs and overwrites custom replacements for those units.

## Military classes

In Build, open Units and search for a class or unit. Expand Upgrade path to see later eras. The Settler uses public/game/Unit/Unit_pack/settler.svg. Unit roles and era progression are in public/rules/Unit.json. Edit class modifiers and exclusions in public/rules/classes.json, with English notes in public/locales/en/classes.json.

Ranged attacks ignore rivers and stay on the firing tile, even when adjacent. They cannot occupy cities. A keep is a city center with walls or a military district. The ranged class gains 25% there and another 20% against regular melee troops outside a keep who have not fortified. Class effects appear in the battle preview. Field and city attacks in the inspector show current position bonuses before target-specific effects.

Horse units favor open terrain. Recon moves quickly in woodland. Coastal fleets cannot enter ocean tiles. Artillery specializes in city battles. New classes continue through the future era, and old campaigns retain unit XP and promotions.

## Faith map and project suggestions

Open Faith map beside Inspect tiles or from the Faith tab. The report counts your followers in explored cities, including foreign ones. Teal marks a strict majority, gold a minority or tie, and slate no followers. Each territory reflects its city's population. Select a city in the report to center the map. Expand the religion row in the inspector for all faiths and unaffiliated residents.

Review in Build filters the suggested project for one visit. Clear search, select any category, or reopen Build to browse the full list.

## Layers and capture rewards

Use Layers in the top right of the map to choose overlays. The Faith map shortcut and Religion spread switch stay synchronized. Production, Food and Gold show potential yields from terrain, improvements and resources available with your technology. City-wide modifiers and the assignment of citizens affect actual income. Hiding an overlay only changes the display. Preferences persist on the device. Reset layers restores the default view.

A civilization's first capture of a city, by occupation or siege, transfers 20% of the former owner's positive gold balance rounded down. The victor learns the lowest-cost unknown technology held by the former owner for which all prerequisites are met. If none qualifies, the victor receives 10 Science per resident. The preview, result and city history show the rewards. The capture section of public/rules/cities.json controls the treasury share and science amount.

## Cities

Use Cities to compare all your cities. Select a header to sort, or filter by idle queues or problems. Overview shows population and housing, happiness, current production and turns remaining. Economy compares trade, upkeep and yields. Growth & faith includes growth estimates, unrest, faith and stability. Expand Details or Issues for the full queue, religion breakdown, district capacity and trade partners.

Select a city's name to locate it, the current project to manage its queue, or a yield to review its sources. Totals always cover the entire empire. Production and estimated turns include the half-speed penalty below 30 stability. Net gold already includes maintenance and any trade income. The capital receives international route income and pays empire-wide unit upkeep.

## Faith units and debates

Choose Faith > Faith units or Build > Faith units. The same Faith reserve pays for research, recruitment and advancement. With Organized Religion, move next to a city to spread your religion, or challenge a rival faith unit on a violet hex. No war declaration is needed. Debates affect Resolve independently of military HP. A unit reaching zero retreats to its capital with 50 Resolve. A sole winner gains one follower in the nearest eligible city within three tiles if available.

The advancement path runs from Shaman to Priest, then Missionary, Monk or Theologian, followed by Apostle and finally Reformer or Great Prophet. Each advance requires the listed research and XP and costs the Faith price difference. Study at home for 1 XP, spread for 3, initiate a debate for 4 or defend for 2. Renew near a friendly city to restore charges and Resolve. Rule data lives in public/rules/faithUnits.json and public/rules/Unit.json. Text is in public/locales/en/faithUnits.json.

## Movement orders

Select a unit and click an explored destination. Inspect the route and estimated arrival turn, then choose Set destination for a long trip. Right-click or Shift-click for a shortcut. Gold rings mark overnight stops and mint marks the destination. With no movement left, departure waits until next turn.

Orders survive saves. Each turn the unit looks for a safe route around blocked passes, damaged links and closed or hostile borders. It never attacks automatically. If travel pauses, clear the obstruction and choose Resume march, pick another destination or cancel the order. Arrival leaves unused moves available.

Hills, forests, jungle and marshes slow heavy units. Land units need Sailing to embark. Engineers and Automated Builders can climb a mountain for 3 movement points even before Railroads. Other ground units need an operational tunnel to enter. Units already on a damaged segment can leave.

City units can share a friendly center. Keep an exit open for land units and a legal launch tile for ships. Blocked unit orders keep their invested production until deployment is possible.

## Mountain infrastructure

Select the Inca preset in civilization setup for the Andean ability. Changing the leader or empire name preserves this ability. Other presets can build tunnels and resorts.

| Project | Unlock | How to build | Result |
| --- | --- | --- | --- |
| Terrace Farm | Advanced Agriculture (T30) | Use an Inca worker or Engineer next to a hill or a mountain bordering lowland in a city's working radius. Avoid snow, ice and desert. | Assign a citizen for +2 Food and +1 per neighboring mountain, up to +3 extra. |
| Mountain Tunnel | Railroads (T61) | Survey a route through the ridge to a second exit. Move an Engineer or Automated Builder onto each peak and select Build Mountain Tunnel once movement is available. | A railway crossing for land units, supply and trade. Each mountain hex needs its own segment. |
| Ski Resort | Flight (T71) | Use a worker or Engineer beside an empty city mountain. Leave at least one hex between resorts. | +5 Tourism and +1 Happiness without assigning a citizen. |

Each segment completes in one action for 50 gold and one Iron at standard prices. It uses all remaining movement. Automated Builders also spend one charge. Keep the pass clear of other improvements, resources, wonders, parks and foreign claims. For a damaged tunnel, move onto its hex and choose Repair Mountain Tunnel for 25 gold.

Rules live in public/rules/Improvement.json (base yields and unlocks), mountains.json (ability and adjacency), and Road.json (rail cost and speed). Replace the transparent 100 by 100 artwork in public/game/Improvement using terrace_farm.svg, ski_resort.svg or mountain_tunnel.svg.

## Capital maps and cultural diplomacy

In **World**, select a civilization in Diplomacy after meeting it. At peace you can **Reveal Capital** to share your location, **Request capital** for theirs, or **Exchange capitals** to propose both. The other side can decline. Trust, diplomatic agreements, grievances and the leader's caution influence the answer. AI leaders may also invite you after first contact. Respond at the top of Diplomacy within six turns.

An accepted map charts the city and its six neighboring hexes. Resource unlocks still apply. There is no continuing surveillance. Use **Locate** to center the map on an explored capital. If a capital moves, the old site stays explored. A proposal covering that site expires and you can request a fresh map.

Open **Trade Great Works** in the same panel or choose a partner in Culture. Check works on your side to offer them, the other side to request them, or both for a swap. Set Gold to zero for a gift, a request or a straight swap. Positive amounts are collected and negative amounts are paid. Review any counteroffer and select **Use counteroffer** before confirming.

Each received work needs a compatible slot at an operating venue. Swaps can reuse slots that both sides vacate. Works on loan must return first. Offers reserve no funds or exhibits. The game checks availability again on acceptance and records the exchange in each work's history. War cancels outstanding proposals and an embargo blocks museum trading.

Price alone cannot buy every collection. A civilization may protect a sacred national work, rare historical artifact or themed collection. Try a different work or offer a comparable piece. A cultural agreement can support exhibitions even when permanent transfer is unattractive.

## Global exploration

**Circumnavigation** is available on horizontally wrapping worlds. Select a ship to see the number of different map columns it has visited. Sail east or west until that same ship returns to a water hex anywhere on its route after going all the way around the world. A detour or a pause is fine. Simply crossing the map seam, sailing back and forth, or reaching the original longitude at a different latitude does not close the loop. Embarked land units do not qualify. The ship's route survives saving. On older saves, tracking begins with the next naval step.

The first civilization to complete the voyage earns 150 Gold and 60 Culture. Later civilizations receive 40 Gold and 15 Culture once each. No combat modifiers are awarded.

**First spaceflight** occurs when a civilization finishes a Cargo Spacecraft (Orbital Industry), Orbital Explorer or Colony Ship, including a successful instant purchase. Research alone does not launch a craft. The first launch earns 300 Gold and 250 Science and immediately shares a terrain chart with every civilization. Legacy saves begin tracking successful launches when play resumes.

The chart shows land, water and relief. Select a dimmed tile to inspect its terrain and biome. Field exploration is still required for resources, natural wonders, contacts and automatic travel. Resource technology requirements and local military sight remain in force.

Find achievements in **World ? World exploration** and announcements in the Chronicle. Unmet nations remain anonymous until contact. Reward amounts and qualifying spacecraft are configured in public/rules/exploration.json.

## World Wonders

Open **Build / Wonders** or the Codex and expand a Wonder to see requirements, local and empire benefits, Tourism and Great Work slots. Select a completed Wonder on the map for its current contribution. The report compares the same cities this turn with and without the Wonder, including its collection. Tourism is the city's yield. Visitors include connectivity and era modifiers. Conditional effects can contribute zero until their conditions are met.

Machu Picchu requires Crop Rotation and an empty, resource-free mountain without a volcano inside city range. It adds 3 local Production and standard Wonder Tourism. In every city, each adjacent mountain adds 1 Gold to a Commercial District, 1 Production to an Industrial District or 1 Culture to a Cultural District. A mountain shared by two districts benefits each once. Damaged districts lose the bonus until repaired. The effect follows the current owner.

The Panama Canal grants caravan range through Logistics and does not open a naval passage. The Trans-Siberian Railway requires an earning domestic caravan at its city. Its Gold bonus applies once even if multiple routes qualify.

## Reading and navigating the map

Open **Minimap** to browse the world. Click, tap or drag to pan without selecting a new hex or changing zoom. The white outline is the viewport. It splits at the world seam on wrapping maps. The gold pin marks your selection. Use **Hide** to fold the map away. Small screens start with it folded.

- **Terrain** shows surveyed ground and any orbital chart. City dots use faction colors and can include previously observed cities.
- **Political** adds your borders and foreign territory currently in sight.
- **Resources** marks surveyed deposits unlocked by your research. Select a resource in the Finder to narrow the highlights.
- **Exploration** shows current sight in gold and surveyed terrain in teal. Orbital charts alone do not count as local exploration.

Select a hex to read its ownership, city, terrain, yields and restrictions. **Contested** means equally distant rival cities have overlapping claims. The displayed owner still controls the hex. Entry costs use the last step of a selected path when available. Base entry excludes the approach road and river. Outside current sight, the inspector distinguishes last observations from live reports.

## Research and continuing after victory

Science, Culture and Faith use a shared research tree. Drag to pan, or zoom at the pointer with the wheel or a two-finger pinch. **Fit tree** shows the full layout. **Reset zoom** restores 100%. **Current research** centers the first queued advance for this track. **Next available** cycles through unlocked choices outside the queue. On small screens swipe the toolbar sideways. Search by advance, ID or visible unlock. Culture hides future choices until you search, choose an era or enable **Show future**.

Green cards are completed, cyan cards are available, gold marks the current advance and dashed connections indicate outstanding prerequisites. Selecting a card shows its adjusted cost, estimated research time and unlock requirements. **Queue with prerequisites** adds any missing steps first.

Game speed affects costs. It no longer sets a deadline. The first victory records a permanent snapshot of all major civilizations and their score rankings. Military victory requires all original capitals, even if a rival still has other cities. Choose **Continue Playing** to keep issuing orders in the same world. You can reopen **Victory recap** from the bottom bar. The original result remains final and never triggers a second pause. If you have lost every city, the existing elimination rules still apply.

## Map animation

Open **Map layers** and choose **Graphics**. Your browser remembers this setting across campaigns. Auto starts on Medium for touch devices or machines reporting four or fewer logical processors, and High elsewhere. It steps down after two slow one-second samples and recovers one level after six fast samples.

- **Ultra** allows 150 effects at close range. Use it to inspect the original animated improvements.
- **High** allows 82 effects. The ten highest-priority visible improvements can play their full SVG animations. Other improvements use a glint.
- **Medium** allows 42 simplified effects. **Low** reserves up to 12 for selection, movement, combat and construction.
- **Battery Saver** keeps the game board static. System reduced motion takes precedence over all presets.

Zoom out below 74 pixels per hex for simplified effects with 60% of the budget. Below 52 pixels the board is static. Motion pauses during navigation and while the board is hidden. Orders and battles resolve even when effects are off.

In development, enable **Animation diagnostics** in the same menu to inspect frame timing, visible hexes, active and culled effects and cache statistics. Timing is sampled only while monitoring is active.

To tune budgets, thresholds or resource effects, edit **public/rules/animation.json** and rebuild. The optional **sheets** dictionary accepts resource names mapped to objects with a local **url**, horizontal frame count **frames** and loop duration **ms**. Use transparent 100 x 100 frames over the static icon. Keep the ownership accent #5D8584 in unit artwork.

For the extended benchmark, set MOTION_BENCH=1 and URL_BASE to the running production site and run **yarn playwright test e2e/motion.spec.ts --workers=1**. Each sample measures browser frame callbacks for about 1.1 seconds after the camera settles. Compare runs on the same device.

## Replacing improvement artwork

Replace the matching file in `public/game/Improvement/`, such as `farm.svg`, `fishing_boats.svg` or `mountain_tunnel.svg`. Keep the filename and a transparent 100 by 100 SVG canvas. Refresh the development page or rebuild the offline app. The optional `scripts/improvements.cjs` generator overwrites custom artwork, so keep a backup before running it.

## Construction crews and Airstrips

Select a crew on a suitable tile to review work, costs and requirements. The default progression is Worker (T02), Builder (C7), Engineer (Civil Engineering, T34), then Automated Builder (Advanced Robotics, T103). Upgrade an existing crew voluntarily with gold and any required materials. The unit keeps its position and experience and receives the new type's charge allowance. When a successor is unlocked, new production uses the newer unit. Existing crews remain available.

| Crew | Efficiency | Maximum movement spent per ordinary build | Charges per build | Base repair power |
| --- | --- | --- | --- | --- |
| Worker or Builder | 100% | 3 | 1 | 8 |
| Engineer | 150% | 2 | Unlimited | 12 |
| Automated Builder | 200% | 1.5 | 1 | 16 |

An ordinary build completes immediately if the crew has movement left. If the crew has less than the listed cost, it spends the remainder. Repairs consume movement and gold as shown in the repair panel. Mountain Tunnels use their own one-action rule and end movement.

All four crews can develop a discovered resource. Use Mining for metal deposits, coal, niter, silicon, lithium and rare earths. Use Irrigation for Rubber plantations and Petroleum for Oil Wells. Offshore Oil needs a water tile, embarkation access, Oil discovery and an Offshore Platform unlocked by Industrial Chemistry. Other resources retain their individual discovery requirements.

A completed improvement yields resources when worked or connected as an outpost. On neutral land the Claim outpost action combines claiming and construction. Link it by road for ongoing supply. Open borders alone do not grant extraction rights. A gatherer can still collect once from a fresh unclaimed deposit.

Engineers and Automated Builders handle railway and higher road tiers, tunnels, solar panels, wind turbines and Airstrips. After Flight, spend 60 gold on an empty, flat, dry city tile without forest or resources. Landing automatically restores endurance without restoring spent movement or attacks. Damaged strips must be repaired first.

Edit **public/rules/construction.json** for crew efficiency, charges, upgrade links, specialist projects and aircraft. Improvement and Road rules retain costs and technology requirements. Resource definitions determine discovery and compatible improvements. Replace the runway artwork in **public/game/Improvement/airstrip.svg**.

## Aviation and airlift

Research **Flight (T71)**. Build an Airport district on flat land or send an Engineer or Automated Builder to construct an Airstrip. Production and purchases require space at an operational base in that city's territory. A city center alone provides no aircraft slots.

| Facility | Aircraft | Outgoing airlifts per turn | Airlift range |
| --- | --- | --- | --- |
| Airstrip | 2 | 0 | None |
| Airport with Flight | 4 | 1 | 18 hexes |
| Airport with Aviation Engineering (T79) | 5 | 1 | 36 hexes |
| Airport with Global Positioning (T101) | 5 with T79 | 2 | Worldwide |

Aircraft keep their slot while flying. Select an aircraft to see its mission, assigned base, range and remaining endurance. Air Squadrons and legacy Exploration Aircraft fly 8 hexes per turn. Modern Air Wings and Air Transports fly 12. Balloons and spacecraft retain independent rules. Flights can cross mountains and water. Borders, interception zones and occupied tiles can block a route.

**Return to Base** lists reachable runways, including surveyed allied bases. Choose a highlighted destination to rebase. Landing anywhere with an available slot restores two turns of endurance. It never restores movement. Ending one turn airborne leaves one turn to land. On the final turn, save enough movement for the trip home. The game tries to land automatically with remaining movement. If no legal landing is possible at the deadline the aircraft is lost and the event is logged. Base damage or capture triggers an attempt to divert. Legacy aircraft without a base wait in reserve until a slot opens.

**Recon** reveals geography within half the aircraft's range. Air Transport has this long-range survey role. Combat wings can attack a hostile target in weapon range, intercept flights in a two-hex zone or support one friendly ground attack per turn for +10%. Interception raises defense against air attacks by 40%. Station missions spend remaining movement.

**Airlift Unit** appears for an eligible unit on a friendly Airport or its city center. Select another highlighted Airport and confirm. The unit spends its movement and the departure Airport spends one operation. Up to four non-aircraft units may occupy the receiving tile. Infantry, reconnaissance, civilian crews and light foot units can fly immediately. Mounted, armor and artillery units require Global Positioning. No Air Transport is needed. Airstrips cannot airlift.

Edit **public/rules/aviation.json** to tune movement range, capacity, technology gates and eligible classes.
