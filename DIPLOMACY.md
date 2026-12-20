# International relations

## Where to play

Open World and scroll to Diplomacy. Select a known faction and expand Negotiate agreement. Choose an agreement, duration, immediate payment and recurring payment. Positive gold is sent by the proposer. Negative gold is requested from the other party. Review both sides of the preview before sending. The diplomatic inbox shows incoming and outgoing offers, deadlines and reasons for unavailable actions. Treaties and timeline shows obligations, cancellation windows and past offers. The international relations matrix compares known powers. The development inspector includes the registry and pending negotiations.

New game includes International relations settings. Activity controls contact cooldowns. Aggression and reliability affect strategic choices. Surprise attacks, defensive and military alliances, sanctions, protectorates, mediation, the assembly, voting, victory and urgent proposal confirmation are configurable. Peaceful integration retains its independent faction setting. Editor Settings includes Starting diplomacy. Choose faction slots, contact, starting trust, grievances and an initial war or treaty. Major slots come first, followed by independent placements. Campaign creation checks references and conflicting obligations. Multiple compatible rows can describe one pair. Initial bilateral trust and grievance values use diplomatic memory and decay.

## Implementation

The earlier faction registry already held directional views, first contacts, dated events, intentions, treaty schemas and war and route synchronization. AI outreach previously favored route and peace decisions. Friendship intentions could remain pending without an executable response. The new system extends the same registry, uses the same economic balances and checks access through the shared movement predicate.

* app/engine/politics.ts and app/game/factions.ts define terms, editor presets, campaign switches and saved assembly state. Existing saves default to an empty office. app/engine/model.ts, app/page.tsx and app/game/recovery.ts preserve map scenarios and account for them in map identity.
* app/game/accords.ts validates contact, capabilities, treasury, conflicts, minimum terms and third parties before transferring funds or changing political status. A signed agreement has one bilateral record. The payer and recipient reverse for negative amounts. Default ends the agreement and costs trust and reputation. Renewal is a new negotiation after expiry. Cancellations usually unlock after five turns. Ceasefires run to expiry or a negotiated settlement.
* app/game/foreign.ts processes obligations once per turn, assesses offers, schedules outreach and runs elections. Negotiators weigh trust, opinion, cooperation, grievances, reputation, specialization, personality, duration, military risk and discounted installments. Marginal deals can trigger up to two counteroffers for eligible clauses. AI cooldowns are 18, 10, 6 or 4 turns per pair. Rejecting an offer suppresses repeats of that type for 25 turns. The original route and peace channels remain available.
* app/game/diplomacy.ts, planner.ts, contacts.ts, battle.ts, communities.ts, engine.ts and turn.ts connect treaties to events, military movement, the economy, city-state independence and victory. app/game/Council.tsx, Embassy.tsx, Game.tsx, Profiles.tsx and game.css provide controls. Tests live in app/game/accords.test.ts, league.test.ts and e2e/game.spec.ts.

## Agreements

Friendship improves trust. Nonaggression makes a breach costly. Civilian passage opens borders for civilians, religious tolerance permits faith units and military access permits military movement. A military alliance also allows access and joint campaign requests. Defense and military allies respond to eligible attacks without recursive activation. Protectorates defend independent city-states and prevent outside integration. Envoys pay at least 25 gold and provide 18 influence. Existing liberation and negotiated integration retain the original identity and eligibility checks.

Economic cooperation adds three capital gold. Research, culture, tolerance, embassies, military alliances and protectorates provide two units of the corresponding science, culture, faith, influence or production yield. A sponsor links scholars through league agreements, adding up to three science per capital. Membership ends with the relevant agreement. Development grants transfer gold. Mutual embargoes close and block routes. Withdrawal, border warnings and frontier promises allow three turns for compliance. Demands and ultimatums request payment. Refusing an ultimatum generates a grievance.

Wars record the aggressor, objective, start and exhaustion. Surprise aggression costs ten reputation and treaty breaches cost 25. Fatigue grows with time, deficits and attacks and depresses happiness. Peace terms can include reparations. Ceasefires resume war on expiry. Mediation needs a willing third-party AI and consent from the other belligerent. Direct peace remains available for a same-turn declaration without combat.

Major powers with five advances and contact with all majors can convene the assembly. Mature city-states known to members can vote. The first election is after 12 turns, then every 16. A majority of all members elects the chair. A separate majority can fund a rotating science, culture or food initiative for 16 turns. Diplomatic victory requires three consecutive wins, at least three members, two qualifying active partners, reputation of ten and peace. The old influence-only shortcut is retired.

## Verification and balance

Diplomacy-results.json contains checkpoint snapshots from an intermediate AI tuning run. The 500- and 200-turn stress scenarios continued beyond victory. Timing measures full AI turns on the local machine.

| Seed | Turns | Offers | Accepted | Counters | Average ms |
|---|---:|---:|---:|---:|---:|
| council | 500 | 511 | 509 | 0 | 321.75 |
| disputes | 200 | 115 | 112 | 2 | 280.67 |
| treaties | 81 | 36 | 35 | 1 | 94.48 |
| islands | 50 | 3 | 3 | 0 | 27.38 |

These runs predate final league, initiative and alliance-priority changes. They show a strong bias toward cooperation. No wars occurred in this sample. War, ceasefire, breach and intervention were exercised separately in controlled tests. Recheck rivalries and repeat renewals across more seeds before increasing diplomatic activity. The league is sponsor-based, the assembly uses a fixed rotation and the relationship view is a matrix. Agreements use one main commitment plus money rather than arbitrary bundles. Border promises do not redraw the map. No new physical trade logistics, global market, Great Works, tourism, conversion or art system is included. Existing route, resource, culture and religious action systems remain in place.
