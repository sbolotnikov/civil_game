# Empires player guide

Run `npm.cmd run dev` from the project root. Open http://localhost:3000, create or load a world and click **Play**. **Game → Download game** now includes the world, campaign and rules in one file. Use **Game → Load game** from any playable map.

## Recovering older campaigns

Use the browser profile and port where you played. Under **Game → Recover local games**, select a campaign by turn and capital. This list appears when another campaign is stored. You can also open an old game JSON. The loader checks the current map, saved worlds, snapshots and generator settings. If needed, choose the original exported World JSON or JSON.gz file.

If the seed, dimensions and wrapping match but the map fingerprint differs, the loader offers recovery on a similar map. Terrain and resources may differ. Review the prompt before accepting. **Restore previous game** swaps back to the previous campaign on the current map. Download a fresh copy once recovery succeeds.

## Install and play offline

1. Run `npm.cmd run build`, then `npm.cmd run local`. Open [Empires](http://localhost:3100) in Chrome or Edge. This production server listens only on this computer.
2. Click the World Architect logo or open **Play → Game**. Wait for **Ready offline** before closing the server. Choose **Install Empires** or use the browser installation menu. Installation is optional for offline use.
3. Reopen the installed app or the same URL in the same browser profile. Export your worlds and saves before clearing site data or changing profiles. Development on port 3000 has separate storage. Transfer a campaign using Download game and Load game.
4. For updates, rebuild and restart the local server. Reopen the app online so the new worker can install, then reopen once more. For phones, deploy to HTTPS. Set `NEXT_PUBLIC_SITE_URL` to the public origin before building so social cards use the correct image URL.

**Share app** shares a public link on a deployed site or a preview image on localhost. **Share full map** exports the complete world, including unexplored terrain. If native file sharing is unavailable, a PNG downloads instead. Neither action shares a campaign file.

## First turn

- Choose production, then queue a Monument or Settler. Select a project in the queue to remove it. Gold buys eligible projects immediately.
- Pick a unit in the sidebar. Its orders appear above the city controls. Use the roster to select different units sharing a tile. Click aqua tiles to move. Forests and hills cost extra movement. End the turn to refresh movement.
- Select a Gatherer and move to a resource. Gather before spending the last move or wait until the next turn. Workers and Builders need an unlocked improvement and a tile in the selected city's borders. Engineers build roads. Faith units need Organized Religion.
- A Settler can found a city on land at least three tiles from all cities. Founding uses up the Settler.
- Open Science, Culture or Faith. Choose a node and queue its prerequisites. Points accumulate independently. City and yields shows the selected city's income. The top bar totals all cities.

## Battles

Open **World**, choose a rival and declare war. Return to Map and select Tribal Guard or another military unit. Advance toward rival takes one step toward an enemy. You can also move manually. Red tiles are in attack range. Select one for a forecast, then confirm or cancel. Confirmation uses remaining movement. Adjacent defenders can retaliate. At longer range there is no return damage. Forests and hills help the defender. Experience helps attackers. A military garrison must fall before a city can be attacked. Only adjacent land units can take a city. Enemy forces move when you end the turn. World contains the chronicle and peace action.

## Rules and localization

Balance edits the current campaign. Pick a category and item, edit its cost, era, prerequisites or modifiers, then Apply. Expand JSON for all fields. Save named rulesets locally or export the complete JSON. CSV exports the filtered category. Reset starts a new campaign. In a research tree use Link to toggle a prerequisite, and Move nodes to change layout.

Standard definitions are in public/rules. Rebuild after editing them. Campaigns keep their own copies. The combat coefficients in combat.json are shared. Modifier keys include key, op (+, % or *), value, condition, exclude, until, exclusive, scope and cap. Example conditions include capital, trade, near:Lake, I1 and Grassland. Prerequisites use IDs. Districts and resource checks use original names.

English game text is under public/locales/en. Copy that folder for another language, translate the values, and point the three imports in app/game/text.ts to that folder. Keep keys, IDs and placeholders like {damage} unchanged. orders.json holds action instructions and battle messages, ui.json holds interface labels, and notes.json holds stock descriptions and breakthroughs by definition ID. Edit stock descriptions there. Existing campaign descriptions can be edited under Balance. Names used by rules, custom content and existing log entries are not automatically localized. There is no language switcher yet.

## Art

Replace individual square SVGs in public/game/Unit, Tech, Civic, Building, Wonder and the other category folders by ID. U23.svg is the Tribal Guard. Resources use public/resources/<name>.svg and natural wonders use public/wonders/<name>.svg. Keep filenames and case unchanged. Graphics overrides in the editor take precedence over stock map art. Resource and natural wonder SVGs embed raster artwork.

The scripts export-art.cjs, game-art.cjs and badges.cjs overwrite stock artwork. Do not run them after personalizing those files. Badges use Lucide symbols under public/game/lucide-license.txt.

## Implementation checklist

- [x] Map integration, independent campaigns, validation and turn simulation.
- [x] Research trees, city economy, production, government, beliefs and eight victory checks.
- [x] Unit orders, highlighted moves, battle previews, city capture and computer opponents.
- [x] Editable definitions, translation dictionaries and individual SVG badges.
- [ ] Advanced diplomatic negotiations, detailed specialty abilities, full turn replay, multiplayer and advanced balance diagnostics remain incomplete. Some support units currently only explore. The simulation runs synchronously.

Run npm.cmd run lint, npm.cmd test and npm.cmd run e2e with the development server available for browser tests.
