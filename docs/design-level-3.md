# Level 3: Monsoon

Planned on 31 December 2026. Setting: **Villa Solis** — a secluded modernist-colonial mansion and botanical conservatory buried in a tropical jungle. Target length: 30–35 minutes on Normal.

## Story & Continuity

Mission 2 (*Last Call*) ends with Seraphine telling Ivaan *"Pell has the cure. Take it to the hospital,"* and Wren answering *"Hospital first. Pell is waiting."*

- Reaching the city hospital, Ivaan and Wren find **Dr. Pell's ward already empty**, cleared out by a private Company extraction team two hours earlier.
- Pell's hidden beacon leads south to **Villa Solis**, an off-grid jungle estate owned by **Director Mateo Vance**, the Company's private financier and head of acquisition.
- **The lore reveal:** Halo is not purely synthetic. Its active compound is refined from a **nocturnal jungle orchid** that blooms only in total shade and dies in direct sun — explaining why anomalies are weakened by sunlight and UV.
- Pell was brought to Villa Solis to synthesize a stabilizer from the **live mother-culture** inside the mansion's glass conservatory. In the sub-lab, Pell reveals the Company never wanted a cure — they wanted a **remote kill-switch** that shuts down both the anomalies and every implant operative, including Ivaan.

### Cast

| Character | Role | What they want |
| --- | --- | --- |
| **Ivaan Hawke** | The player | Find Pell, secure the cure, and learn what the Company is hiding |
| **Wren** | Radio handler | Keep Ivaan alive; increasingly uneasy as Company orders stop adding up |
| **Dr. Pell** | Company scientist (in the sub-lab) | Finish the real cure and warn Ivaan what the Company actually asked him to build |
| **Director Mateo Vance** | Estate owner & Company rival (Final Boss) | Keep the mother-culture intact, bury the leaks, and retire Subject 41 (Ivaan) |
| **Subject 0 ("The Canopy")** | First jungle-grown apex anomaly (Mid-Boss) | Territory; hunts anything moving in the conservatory and treeline |

## The Reversal: Golden Dusk → Tropical Monsoon

Like Level 1 (*Penthouse → Blackout*) and Level 2 (*Club → Flooded Baths*), Villa Solis is played twice under opposite rules:

| Dimension | Act 1: Golden Dusk (Infiltration) | Act 2: Tropical Monsoon (Breach & Escape) |
| --- | --- | --- |
| **Light** | Warm low sun slashing through palm canopy; deep shade in the conservatory | Dark indigo storm sky; periodic **lightning flashes** light the entire estate |
| **Weather** | Still, humid, cicadas and distant waterfall | Torrential rain, whipping palms, **rolling thunder** |
| **Stealth rule** | Crouch in **tall jungle foliage** to cut guard sightlines to 45% | **Thunderclaps** mask loud gunfire; **lightning** exposes silhouettes |
| **Water** | Decorative infinity pool & dry stone courtyard | Courtyard and terraces **flood**; standing water conducts **Pulse** electricity |
| **Enemies** | Disciplined Estate Mercenaries patrolling fixed routes | **Three-way war**: surviving mercs vs. escaped jungle anomalies vs. Ivaan |
| **Verticality** | Quiet rooftop/balcony bypasses above patrols | Camouflaged Stalkers leaping across terracotta roofs and tree limbs |

## The Place

Villa Solis sits on a **76 × 116 m** jungle plateau with **4 elevation tiers** (`0 m` sunken cenote up to `+14 m` cliffside helipad). Forward progression runs along `-Z`, matching `kit.js`.

| Zone | Height (`y`) | Approx. Footprint | Key Features & Combat Spaces |
| --- | ---: | --- | --- |
| **1. Ravine & Perimeter** | `0 m → 4 m` | `76 × 28 m` | Drop-off clearing, shallow jungle creek, stone footbridge, mossy wall with vine gap, wooden sniper watchtower. **3 entry routes:** creek culvert, broken east wall, or watchtower wall-run. |
| **2. Terraced Gardens & Pool** | `4 m` | `64 × 26 m` | Two stepped limestone terraces, rectangular infinity pool (floods in Act 2), dense fern beds (stealth cover), stone gazebo, explosive generator drums, locked service hatch to the sub-lab. |
| **3. Mansion Ground Floor** | `5 m` | `48 × 28 m` | Grand colonnade foyer with double sweeping stair, wood-paneled library (breakable glass cases), long dining hall (low table cover), trophy gallery (flanking loops), kitchen/pantry (supplies). |
| **4. Mansion Upper Wing & Roofs** | `10 m` | `48 × 28 m` | Wrap-around colonial balconies, master suite, Vance's war room (intel + DMR pickup), terracotta-tiled eaves and pergola walkways built for wall-running and sliding. |
| **5. Glass Conservatory** | `5 m → 13 m` | `30 × 32 m` | Iron-and-glass botanical hall joined to the mansion's west wing. Rows of luminescent Halo orchids, iron upper catwalks (`y = 9.5 m`), breakable roof skylight panes, specimen containment pods. **Boss 1 Arena.** |
| **6. Cenote Sub-Lab** | `0 m` | `26 × 22 m` | Natural limestone cavern beneath the conservatory with a glowing underground pool, Pell's modular field lab, cure centrifuge, and the **Implant Station**. |
| **7. Cliffside Helipad** | `14 m` | `34 × 34 m` | Exposed concrete-and-stone landing pad cantilevered over the jungle canopy, reached via a storm-swept stone viaduct from the Upper Wing. Low concrete barriers, destructible floodlight towers, puddles. **Boss 2 Arena.** |

## What Happens

| Step | Phase ID | Player Goal | What Changes | Checkpoint |
| --- | --- | --- | --- | :---: |
| **1. The Approach** | `ravine` | Cross the jungle perimeter and breach the estate wall | Teaches foliage stealth (crouch in ferns) and introduces the Canopy Sniper watchtower. Three quiet ways in. | **1** (entering gardens) |
| **2. The Estate** | `grounds` | Reach the Glass Conservatory through the gardens or mansion | Open sandbox infiltration. Optional: raid Vance's War Room on the upper wing for the **Suppressed DMR** and estate manifest. | **2** (entering mansion / conservatory) |
| **3. The Conservatory** | `greenhouse` | Descend to the Cenote Sub-Lab beneath the orchid beds | Dim, humid interior; UV grow-lamps hum overhead. Movement in the rafters foreshadows Subject 0. | — |
| **4. Pell & The Station** | `lab` | Speak with Dr. Pell, use the **Implant Station**, collect the Cure Case | Pell reveals the kill-switch truth. Player picks **1 of 3 Perks** and calibrates **Pulse & Echo**. Vance triggers Monsoon Lockdown on intercom. | **3** (after station & breach) |
| **5. Subject 0 (Mid-Boss)** | `canopy` | Defeat **The Canopy** inside the breached Conservatory | Storm hits; skylights shatter; rain pours in. Subject 0 hunts from the rafters with active camouflage, exposed by lightning flashes, broken skylights, and UV flares. | **4** (boss start + phases 2/3) |
| **6. Storm Escape** | `monsoon` | Fight back through the flooded Mansion & Gardens to the Upper Viaduct | Flooded courtyard conducts **Pulse**; thunder masks shots; surviving mercs battle escaped Stalkers and Thralls. Optional: rescue Pell's trapped assistant in the Library for full health + 1 injector. | **5** (entering flooded mansion) / **6** (reaching viaduct) |
| **7. The Helipad (Final Boss)** | `helipad` | Defeat **Director Mateo Vance** on the storm-lashed cliffside pad | Three-phase tactical duel against a peer-level Company hunter with Echo decoys, shock traps, and a circling extraction VTOL spotlight. | **7** (boss start + each phase) |
| **8. Extraction** | `extract` | Secure the Cure Case and board evac / hijack Vance's VTOL | Rain breaks into pale storm-dawn light. Wren asks if Pell's cure is intact; Ivaan looks at the kill-switch vial and pauses before answering. | **8** (mission complete) |

## New Rules

- **Jungle Foliage Stealth:** Tall fern beds and overgrown hedges (`softs` volumes) rustle when walked through. Crouching inside foliage cuts guard detection distance to **45%**. Firing a loud weapon or sprinting breaks stealth.
- **Monsoon Thunder & Lightning (Act 2):** Every **9–12 s**, a lightning flash illuminates the exterior for `0.6 s`, followed `1.2 s` later by a `2.5 s` thunderclap. Lightning strips active camouflage and staggers anomalies in the open for `1.2 s`. Thunder masks loud gunfire within `35 m`.
- **Conductive Water & Pulse:** Flooded courtyard puddles (`y = 4.08 m`) and helipad puddles (`y = 14.05 m`) conduct **Pulse** across connected water up to a **10 m radius**, dealing `45` shock damage, shattering shields, and stunning enemies for `3.2 s`. Shooting downed junction boxes near puddles creates `5 s` hazard zones.
- **Breakable Conservatory Glass:** Uses `kit.js`'s `pane` system. Shooting skylight frames drops shards (minor stagger) and lets storm lightning / daylight beams hit the floor below.
- **Three-Way Combat Ecosystem:** In Act 2, Estate Mercenaries and Jungle Anomalies fight each other as well as Ivaan. Casting **Echo** between them provokes infighting.

## Enemies

### Estate Mercenaries

| Enemy | HP (Normal) | Speed | Weapon / Ability | Counterplay |
| --- | --: | --: | --- | --- |
| **Patrolman** | 75 | 3.7 m/s | Carbine (3-round bursts, 8 dmg) | Cover-and-flank troop; shouts to nearby squadmates. |
| **Machete / Heavy** | 125 | 4.6 m/s | Heavy Shotgun + machete rush | Shrugs off light melee; dodge-roll or **Pulse** to break poise. |
| **Canopy Sniper** | 65 | 3.2 m/s | Laser-sighted Rifle (34 dmg) | Perches on watchtower, balconies, and roof eaves. Green laser sweeps before locking; dodge or counter-snipe. |
| **Tech Trooper** | 100 | 3.5 m/s | SMG + frontal energy shield + shock-mine | Shield blocks front bullets; **Pulse** shorts it instantly (especially in water), or slide behind. |

### Jungle Anomalies

| Enemy | HP (Normal) | Speed | Behavior / Ability | Counterplay |
| --- | --: | --: | --- | --- |
| **Feral Thrall** | 85 | 5.2 m/s | Fast pack hunter; rises again unless killed by headshot, blade, or UV | Reuses Level 2's rise rule; headshots or blade finishers put them down permanently. |
| **Canopy Stalker** | 115 | 5.8 m/s | **Active camouflage** in shade/rain; leaps onto roofs and balconies before pouncing | Revealed by lightning flashes, UV flares, **Pulse**, or proximity (`< 4.5 m`). |
| **Spore Spitter** | 95 | 3.4 m/s | Lobs crimson nectar pods that burst into toxic fog (blocks sight, buffs anomalies) | Shoot dorsal sac or mid-air pod to detonate onto nearby enemies. |

## Bosses

### Mid-Boss: Subject 0 — "The Canopy" (Glass Conservatory)
- **Health:** `3,600 HP` (Normal) / `4,400 HP` (Challenging).
- **Arena:** Two-level Glass Conservatory (`30 × 32 m`), iron catwalks (`y = 9.5 m`), 6 breakable skylight panels, orchid planters, and 2 manual UV Floodlight switches.
- **Phase 1 (100% → 65%):** Cloaks on the iron catwalks and drops for clawed lunges (0.55 s glint tell). Shoot skylights or fire UV Flares to force decloak.
- **Phase 2 (65% → 30%):** Shatters specimen pods (spawning 2 Feral Thralls), sprays spore fog, chains two pounces. Bait into UV Floodlights with **Echo** for a `3.5 s` stun → melee execution (`700 dmg`).
- **Phase 3 (30% → 0%):** Drops cloak permanently, sprints at `7.8 m/s` on all fours and smashes through planter cover. Use perimeter wall-runs and **Overclock** to finish.

### Final Boss: Director Mateo Vance (Cliffside Helipad)
- **Health:** `4,200 HP` + `250` recharging tactical shield (Normal) / `5,200 HP` (Challenging).
- **Concept:** Does **not** take Halo. A cold Company veteran wearing a prototype combat harness that mirrors Ivaan's implant skills.
- **Arena:** Rain-slicked Cliffside Helipad (`34 × 34 m`) with 4 concrete blast shields, 3 conductive puddles, 2 destructible floodlight towers, and Vance's hovering VTOL.
- **Phase 1 (100% → 65%):** Burst-carbine fire, cover dashes, and **Echo decoys** to flank Ivaan. **Pulse** in puddles strips his shield and deletes decoys; real Vance casts a shadow in lightning.
- **Phase 2 (65% → 30%):** Calls VTOL close; sweeping red searchlight triggers a minigun strafe after `1.2 s` lock (`0.8 s` on Challenging), while Vance tosses proximity shock-mines. Shoot the VTOL spotlight lens with **Overclock + DMR** to blind it for `12 s` and stagger Vance.
- **Phase 3 (30% → 0%):** Emits an **implant jammer pulse** every `14 s` (drains charge within `8 m`) and switches to dual-shotgun + dash-blade rush. Bait dashes into electrified puddles for the final execution.

## Weapons, Skills & Perks

### New Gun: Suppressed Marksman Rifle (DMR)
Found optionally in Vance's War Room (Act 1) and dropped by a Canopy Sniper near the Conservatory (guaranteed before Act 2).

| Gun | Damage | Fire Rate | Mag | Reload | Spare | Special |
| --- | --: | --: | --: | --: | --: | --- |
| **DMR** | `78` | `0.48 s` | `8` | `1.8 s` | `40` | `2.8×` headshot multiplier; quiet (`10 m` alert radius); pierces light foliage & glass |

### First Campaign Implant Station (Cenote Sub-Lab)
Activates `game/js/perks.js` in the campaign:
- Ensures **Pulse** (`3`) and **Echo** (`4`) are active with a safe test prompt before the breach.
- Player chooses **1 of 3 perks**: **Free runner**, **Cold read**, or **Scar tissue** (the remaining three — *Quick hands*, *Debt collector*, *Overdrive* — carry forward to Mission 4).

## Difficulty Tuning (Normal vs. Challenging)

| Rule | Normal | Challenging |
| --- | --: | --: |
| Thunder gunshot-mask window | `2.8 s` | `2.0 s` |
| Canopy Stalker decloak distance | `4.5 m` | `2.8 m` |
| Lightning stagger duration | `1.5 s` | `0.9 s` |
| Water Pulse radius | `10 m` | `8 m` |
| Subject 0 / Vance HP | `3,600` / `4,200` | `4,400` / `5,200` |
| VTOL searchlight lock time | `1.2 s` | `0.8 s` |

## Different Ways to Play It

| If the player | Then |
| --- | --- |
| Spares guards in Act 1 | More mercenaries survive into the Monsoon, fighting escaped Stalkers and drawing attention away from Ivaan. |
| Clears everyone in Act 1 | Quiet infiltration, but every escaped anomaly hunts Ivaan exclusively in Act 2. |
| Raids Vance's War Room | Unlocks the **DMR** early and finds the Company acquisition manifest (extra Wren dialogue). |
| Rescues Pell's assistant in Act 2 | Full health, +1 injector, and +10 bonus rating points on Challenging. |

## Implementation Blueprint

| New Module | Mirrors | Responsibility |
| --- | --- | --- |
| `game/js/estate.js` | `vesper.js` / `tower.js` | Geometry & layout of all 7 zones via `makeKit`. Exports `WORLD`, `FOLIAGE`, `PUDDLES`, `SKYLIGHTS`, `HELIPAD`. |
| `game/js/dressjungle.js` | `dressclub.js` / `dressbaths.js` | Palms, fern clusters (`softs` stealth volumes), colonial columns, orchid beds, mansion furniture, helipad props. |
| `game/js/monsoon.js` | `lastcall.js` / `mission.js` | Mission state machine (`ravine` → `extract`), checkpoints 1–8, dialogue queue, three-way faction hostility, Implant Station hook. |
| `game/js/storm.js` | `clublights.js` / `fire.js` | Rain curtain, lightning timer, thunder audio-mask flag (`M.thunder`), puddle conductivity for `Pulse`. |
| `game/js/mercs.js` | `gang.js` | Estate mercenary AI (Patrolman, Heavy, Canopy Sniper, Tech Trooper) + faction targeting against anomalies. |
| `game/js/canopy.js` | `seraph.js` / `lindqvist.js` | Subject 0 mid-boss state machine (cloak opacity, rafter leaps, skylight/UV stun). |
| `game/js/vance.js` | `saint.js` | Director Vance final boss AI (Echo clones, shield recharge, VTOL searchlight, jammer pulse). |
