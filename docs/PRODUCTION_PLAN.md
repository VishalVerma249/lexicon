# LEXICON — Production Plan & Engineering Governance

**Document Owner:** Management & Production Lead (Producer / QA Director)  
**Repository:** `c:\Users\user\OneDrive\Desktop\game`  
**Title:** *LEXICON* — Browser 3D Fantasy Typing Action-RPG  
**Stack:** React / TypeScript · Three.js (WebGL2) · Rapier3D (`@dimforge/rapier3d-compat`) · Procedural Web Audio · EffectComposer Post-Processing  
**Baseline Codebase Snapshot:** `src/game/GameEngine.ts` (3,660 lines), `src/game/worldMap.ts` (1,635 lines), `src/game/commands.ts` (1,082 lines), `src/game/physics.ts` (433 lines), `src/game/story.ts` (394 lines), `src/game/types.ts` (301 lines).

> **Executive Scope:** Expand *LEXICON* from its existing 3-arena / 2-bridge combat corridor (`z = +22` to `z = -179`) into a cohesive ~340m seamless open-world Action-RPG adding **Oakhaven Village**, **King's Road**, expanded **Courtyard / Grove / Citadel** arenas, **6 interactive NPCs**, **quest & shop/forge progression**, **branching dialogue**, **detailed telegraphed attacks**, and **enhanced multi-phase boss encounters** — all at a locked 60 FPS WebGL2 budget on desktop hardware with zero console errors.

---

## 1. Studio Roster & Strict File Ownership Matrix

To prevent merge conflicts and maintain clean architectural boundaries during parallel studio execution, **every file has exactly one owner**. Cross-discipline changes go through contract headers (`src/game/types.ts`, `src/game/data/*`) and are merged by the Lead Integrator.

| # | Role | Primary Mandate | Exclusive Owned Files / Directories | Read-Only / Boundary Rules |
| :- | :--- | :--- | :--- | :--- |
| 1 | **Management & Production Lead** (Producer / QA Director) | Schedule, scope locks, spatial/data contracts, perf budgets, risk mitigation, final QA sign-off | `docs/PRODUCTION_PLAN.md`, `docs/QA_SIGNOFF.md` (optional post-QA) | Never edits `src/*`; never runs destructive build ops |
| 2 | **Game Designer** | Core loop balance, economy/gold/forge buffs, WPM scaling, progression curves, upgrade pool, UX HUD specs | `src/game/commands.ts` (balance tuning, new utility verbs e.g. `talk`, `shop`, `forge`, `quest`), `src/game/storage.ts`, `src/game/biomes.ts`, `docs/GAME_DESIGN.md` | Must preserve all existing command IDs & `parseCommand()` fuzzy semantics |
| 3 | **Story Writer** | World lore, character bibles, dialogue scripts for 6 NPCs, Act I–III narrative beats, branching ending text | `src/game/story.ts`, `docs/STORY_BIBLE.md` | Must keep `HERO_ORIGINS` (`bladescribe`, `ironmonk`, `runecaster`, `gunslinger`) & `WORLD_MAP_NODES` IDs backward-compatible |
| 4 | **Narrative Designer** | Branching dialogue graph engine, speaker choices, alignment/reputation flags, story UI overlays & choice typing | `src/components/StoryOverlay.tsx`, `src/components/WorldMapModal.tsx`, `src/components/CharacterSelectModal.tsx`, `src/game/dialogue.ts` *(new)* | Consumes `StoryLine` & NPC IDs from shared contracts; emits choice callbacks to Engine |
| 5 | **World Designer** | 3D terrain, Oakhaven Village, King's Road, Mirror River, biome props, sky dome, shaders, textures, ambient life | `src/game/worldMap.ts`, `src/game/shaders.ts`, `src/game/textures.ts` | Must expose `WORLD_ZONES`, `ARENA_CENTERS`, `getZoneAtZ()`, and `BuiltOpenWorld` contract |
| 6 | **Quest Designer** | Quest definitions, objectives, kill/talk/collect trackers, reward payouts, merchant/forge buff catalog & UI widgets | `src/game/quests.ts` *(new)*, `src/game/npcs.ts` *(new)*, `src/components/HUD.tsx` (quest/gold/buff slots), `src/components/Minimap.tsx` | Consumes exact Zone IDs and NPC IDs defined in Section 2 |
| 7 | **Combat Designer** | Attack choreography, VFX readability, enemy & boss AI animations, telegraphs, elemental combos, physics feel, audio cues | `src/game/enemyMesh.ts`, `src/game/heroMesh.ts`, `src/game/vfx.ts`, `src/game/audio.ts`, `src/game/combatConfig.ts` *(new)* | Must honor `EnemyKind`, `Discipline`, `ElementType`, and `WpmTier` enums in `types.ts` |
| 8 | **Level Designer + Lead Integrator** | Physics colliders, arena/village gate layouts, NPC spawn anchors, enemy wave pacing, `GameEngine.ts` orchestration, React shell & final build verification | `src/game/physics.ts`, `src/game/GameEngine.ts`, `src/game/types.ts`, `src/App.tsx`, `src/index.css`, `src/main.tsx`, `src/components/ActionDock.tsx`, `src/components/CodexModal.tsx`, `src/components/EndScreen.tsx`, `src/components/LevelUpModal.tsx`, `src/components/SettingsModal.tsx`, `src/components/TitleOverlay.tsx` | Sole integrator permitted to wire cross-module imports in `GameEngine.ts` & `types.ts` |

### Integration Protocol
1. **Contract-First Locking:** Any new interface added to `src/game/types.ts` (e.g., `NpcSnapshot`, `QuestState`, `DialogueChoice`, `ShopItem`) is proposed by the feature owner and committed by the **Lead Integrator** before parallel UI/Engine wiring.
2. **Additive Compatibility:** Existing `GameSnapshot` fields remain intact; new open-world fields (`worldHeroX`, `worldHeroZ`, `openZoneName`, `worldEnemyPositions`, `nextWaypointZ`, `nextWaypointLabel`, plus upcoming `npcs`, `activeQuest`, `gold`, `buffs`) are optional or cleanly defaulted.
3. **Single-Writer Rule on `GameEngine.ts`:** Specialist roles deliver pure data modules and self-contained helper factories (`npcs.ts`, `quests.ts`, `dialogue.ts`, `combatConfig.ts`); only the **Lead Integrator** patches `GameEngine.ts`.

---

## 2. Shared Spatial & Data Contracts

All systems (`worldMap.ts`, `physics.ts`, `quests.ts`, `npcs.ts`, `Minimap.tsx`, `GameEngine.ts`) **must** bind to this single coordinate system (right-handed Y-up, meters, central progression running South → North along `-Z`).

### 2.1 Master Zone Table (~340m Total World Span)

Navigable playable spine runs from `z = +106` (southern rim of Oakhaven Village) to `z = -180` (northern rim of Ashen Citadel) = **286m continuous playable ground**; adding outer sky vistas, cliff skirts, river banks, and northern throne backdrop brings rendered world bounds to **~340m** (`z ≈ +135` to `z ≈ -205`).

| Zone ID | Display Name | Biome | Z Bounds / Center | Radius / Half-Width | Role | Baseline → Target Delta |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `oakhaven` | **Oakhaven Village** | `valdoria` | Center `z = +82` (`+106`..`+58`) | `r = 24` | Safe social hub, tavern/houses, forge, apothecary, quest board, spawn origin | **New** (extends south of Courtyard) |
| `road1` | **King's Road** | `valdoria` | `z = +58`..`+22` (center `+40`, len `36m`) | Width `11m`–`14m` | Scenic tutorial road, destructible carts/barrels, scouting lore signposts | **New** (connects Village ↔ Courtyard) |
| `courtyard` | **Shattered Courtyard** | `valdoria` | Center `z = 0` (`+26`..`-26`) | `r = 26` | Act I primary combat arena & **Varnok** boss gate | Expanded from `r = 22` → **`r = 26`** |
| `bridge1` | **Mirror River Bridge** | `valdoria` | `z = -21`..`-57` (center `-39`, len `36m`) | Width `10.4m` | Planar-reflected water crossing over caustic river; ambush point | Existing span formalized |
| `grove` | **Whispering Grove** | `grove` | Center `z = -78` (`-54`..`-102`) | `r = 24` | Act II forest arena, ancient canopy, **Sylvara** encounter | Expanded from `r = 22` → **`r = 24`** |
| `bridge2` | **Ashen Causeway** | `citadel` | `z = -99`..`-135` (center `-117`, len `36m`) | Width `10.4m` | Boiling magma causeway with heat-haze post FX (`heatLevel: 0.42`) | Existing span formalized |
| `citadel` | **Ashen Citadel** | `citadel` | Center `z = -156` (`-132`..`-180`) | `r = 24` | Act III throne arena, obsidian pillars, **Malakor** final boss | Expanded from `r = 23` → **`r = 24`** |

> **Spatial Gate Alignment Rule:** Zone boundary walls must leave `±5.6m` clear openings at every transition seam:
> - `oakhaven` north gate (`z = +58`) ↔ `road1` south entrance
> - `road1` north exit (`z = +22`) ↔ `courtyard` south gate (`openSouth = true`!)
> - `courtyard` north gate (`z = -21`..`-26`) ↔ `bridge1` south entrance
> - `bridge1` north exit (`z = -57`) ↔ `grove` south gate
> - `grove` north gate (`z = -99`) ↔ `bridge2` south entrance
> - `bridge2` north exit (`z = -135`) ↔ `citadel` south gate

**Physics Slab Update Required (Level Designer):** Current `physics.ts` slab covers `z = -78 ± 110` (`z = +32` to `z = -188`). Extending to include `oakhaven` (`z = +106`) requires expanding the ground slab to **center `z = -37`, half-depth `155` (`z = +118` to `z = -192`)** and updating `getZoneAtZ()` in `worldMap.ts` for all 7 zone IDs.

### 2.2 Canonical NPC ID Contract

All dialogue graphs, quest triggers, minimap pins, interact proximity rings, and `talk <npc>` commands must use these exact lowercase IDs:

| NPC ID | Name & Role | Home Zone | Primary Function | Interaction / Economy Hooks |
| :--- | :--- | :--- | :--- | :--- |
| `seris` | **Elder Seris** — Keeper of the Archive | `oakhaven` | Main quest giver, lore chronicler, branching Act finale | Starts MQ line; tracks seal progression; delivers branching ending choices |
| `torin` | **Torin** — Village Blacksmith | `oakhaven` | Forge & weapon upgrades | Gold → **Sword / Martial / Gun power buffs** & armor reinforcement |
| `mira` | **Mira** — Alchemist & Apothecary | `oakhaven` | Potion & tonic merchant | Gold → **Elixir refills, Max HP/Mana tonics, temporal charms** |
| `garret` | **Captain Garret** — Road Watchman | `road1` | Combat mentor & side-quest giver | Teaches `parry`/`dodge`/`jump`→`slam`; issues King's Road clearing contract |
| `elowen` | **Elowen** — Grove Warden | `grove` | Forest guide, Act II ally & faction branch | Offers **Mercy / Purge / Bind** Spirit choice affecting Sylvara encounter |
| `vance` | **Vance** — Relic Scholar (Exiled Scribe) | `citadel` | Late-game lore, boss counter-intel & ending catalyst | Decodes Malakor's shifting stance aura; unlocks secret **Lexicon** dialogue path |

### 2.3 Core Shared Enums & Command Baseline (Read-Only Reference)

Grounded directly in `src/game/types.ts`, `src/game/commands.ts`, and `src/game/story.ts`:
- **Disciplines:** `'move' | 'sword' | 'martial' | 'magic' | 'gun' | 'utility'` (55+ base commands including synonyms and forgiving Levenshtein fuzzy parsing).
- **Biomes:** `'valdoria' | 'grove' | 'citadel'`.
- **Hero Origins:** `'bladescribe'` (Kael), `'ironmonk'` (Sora), `'runecaster'` (Lyra), `'gunslinger'` (Vane).
- **Enemy Kinds:** `'stalker' | 'golem' | 'wisp' | 'acolyte' | 'boss_warden' | 'boss_weaver' | 'boss_sovereign'`.
- **WPM Tiers:** `'standard' | 'swift' | 'mastered' | 'legendary'` (`computeWpm()` rewards speed + zero backspaces).
- **Existing World Map Nodes:** `act1_courtyard`, `act1_gate`, `act1_warden`, `act2_path`, `act2_glade`, `act2_weaver`, `act3_bridge`, `act3_hall`, `act3_throne`.
- **Reserved New Interaction Verbs (Game Designer + Lead Integrator):** `talk` (nearest NPC or `talk <id>`), `shop` / `buy`, `forge` / `upgrade`, `quest` / `journal`, `choose <1|2|3>` (or numeric/keyword branching option).

---

## 3. Milestone Roadmap & Sprint Acceptance Criteria

| Milestone | Scope Focus | Key Deliverables | Hard Acceptance Criteria (Exit Gate) |
| :--- | :--- | :--- | :--- |
| **M1: Vertical Hub & Corridor** | Village (`oakhaven`), Road (`road1`), Expanded Arenas (`courtyard`, `grove`, `citadel`) | Updated `WORLD_ZONES` (7 zones), seamless expanded Rapier ground slab & arena gates, Oakhaven cottages/forge/well/props, King's Road transition, updated `getZoneAtZ()` & minimap projection | Player walks continuously from `oakhaven` (`z=+82`) to `citadel` (`z=-156`) with zero fall-throughs, zero invisible wall blocks at gates, and accurate zone label/pin updates across all 7 zones |
| **M2: Living World & NPCs** | All 6 NPCs (`seris`, `torin`, `mira`, `garret`, `elowen`, `vance`) | 3D stylized NPC rigs with idle breathing/nameplates/interact beacons, proximity detection, `talk` command parsing, camera framing during conversation | Player can approach and trigger `talk` (or click prompt) on all 6 NPCs; each displays distinct model/tint, role nameplate, and non-blocking dialogue UI; walking away closes cleanly |
| **M3: Quests, Economy & Buffs** | Quest Log, Gold/XP Drops, Shop & Forge | `quests.ts` (main arc + side quests), `torin` forge buffs, `mira` potion/tonic shop, persistent buff icons on HUD, quest waypoint beacon sync | Completing quests increments objectives live, awards Gold/XP, updates waypoint beacons, and triggers shop/forge purchases that measurably modify `PlayerStats` (damage, HP, potions, ammo) |
| **M4: Branching Narrative** | Dialogue Trees & Consequences | `dialogue.ts` branching nodes with choices/flags, Act I–III story beats, faction/stance choices with `elowen` & `vance`, multi-ending victory epilogue in `EndScreen.tsx` | Every major choice updates persistent story flags, alters subsequent NPC lines (and at least one gameplay boon/modifier), and reaches distinct ending copy without soft-locking typing focus |
| **M5: Forest, City & Visual Polish** | Environmental Storytelling & Shaders | Dense canopy & moss ruins in `grove`, banner/lantern warmth in `oakhaven`, obsidian architecture & lava drama in `citadel`, god rays & dust motes tuned for extended sightlines | Distinct color/fog/sky grading across Village → Courtyard → Grove → Citadel; clear sightline from `oakhaven` down `road1`; `Reflector` & heat-haze render cleanly with zero shader compile warnings |
| **M6: Detailed Attacks & Bosses** | Combat Feel, Telegraphs & 3 Boss Overhauls | Enhanced sword arcs, martial chi bursts, spell projectiles, gun tracers/muzzle flashes; multi-phase attack patterns & readable ground/aura telegraphs for **Varnok**, **Sylvara**, and **Malakor** | Each boss executes 2+ distinct telegraphed attacks with fair parry/dodge windows; Malakor's 4-discipline aura rotation is readable at a glance; hitstop/flash/audio fire cleanly with zero missed colliders |
| **M7: Integration & Release QA** | Full Playthrough, Perf Audit & Sign-Off | All Section 4 budgets verified, full Section 5 QA checklist green, clean `tsc --noEmit` & production build (run by Lead Integrator) | 0 console errors, 0 WebGL warnings, 0 soft-locks across full Village → Malakor victory path and retry/new-game loop |

---

## 4. Performance Budget & Risk Register

**Target Hardware Baseline:** Mid-range laptop/desktop GPU (WebGL2, 1920×1080, High quality preset).  
**Scale Challenge:** Extending the continuous world from ~200m to **~340m rendered bounds** (286m navigable) adds Village architecture, 6 animated NPCs, extra props, and longer draw distances.

### 4.1 Frame-Time Budget (16.67ms = 60 FPS Ceiling)

| Subsystem | High Budget | Low/Med Target | Current Codebase Baseline | Optimization Mandate |
| :--- | :---: | :---: | :--- | :--- |
| **Rapier3D Physics Step** | ≤ 1.8 ms | ≤ 1.2 ms | Dynamic hero capsule + fixed compound walls + destructible crates/barrels/debris | Keep static compound colliders **≤ 95**; cap live dynamic debris props at **≤ 24** with aggressive TTL (≤ 2.8s); sleep idle village crates |
| **Shadow Pass (CSM)** | ≤ 3.5 ms | ≤ 1.8 ms | `CSM`: `maxFar: 135`, `cascades: 3`, `mode: 'practical'`, `shadowMapSize: 2048` (High) / `1024` (Med) | Keep `maxFar` capped at **135–150m** (do **not** stretch to 340m or texel density collapses); exclude distant sky/river/tiny props & distant fog particles from casting shadows |
| **Planar Reflector (`bridge1`)** | ≤ 2.0 ms | `0 ms` (off on Low) | `Reflector` at `512×512`, `clipBias: 0.003`, `PlaneGeometry(144, 36)` at `z = -39` | Retain **512×512 max** (or drop to `256×256` on Med); **distance/frustum-toggle** `reflector.visible` when hero is outside `z = +10..-95` so Oakhaven/Citadel pay **0 ms** for river reflection |
| **CubeCamera Reflections** | ≤ 1.5 ms amortized | Off on Low | `WebGLCubeRenderTarget(128)` updated every `4.0s` (`envRefreshTimer = 4.0`) | Keep **128px** cube RT; refresh **every 4.0–6.0s** (never per-frame) or on zone transition trigger (`oakhaven` ↔ `grove` ↔ `citadel`) |
| **Main Scene Render + Draw Calls** | ≤ 5.2 ms | ≤ 4.0 ms | Standard + custom POM/SSS/leaf/flame shaders | Target **≤ 220 draw calls** visible per frame; reuse shared geometries (`rockGeo`, flame cones, lanterns) and `InstancedMesh` for Village fence posts, Grove trees/ferns, and Citadel spikes |
| **Post-Processing (`EffectComposer`)** | ≤ 1.6 ms | ≤ 0.8 ms | `RenderPass` + `UnrealBloomPass` (`0.42` High / `0.22` Med / `0` Low) + `HeatHazeShader` + `OutputPass` | Clamp DPR to **≤ 2.0** (High/Med) and **1.0** (Low); bypass `HeatHazeShader` strength when `heatLevel === 0` (`oakhaven`, `road1`, `courtyard`, `grove`) |
| **JS / React HUD Snapshot** | ≤ 1.0 ms | ≤ 0.8 ms | Throttled snapshot emit from `GameEngine.emitSnapshot()` | Keep snapshot emit throttled (≤ 15–20 Hz for HUD numbers); avoid allocating arrays inside hot 60 Hz loops |
| **Total Frame Budget** | **≤ 16.6 ms** | **≤ 10.6 ms** | — | Reserve ~10% GC/OS headroom before declaring High quality locked |

### 4.2 Production Risk Register

| ID | Risk Description | Prob. | Impact | Owner | Concrete Mitigation Plan |
| :- | :--- | :---: | :---: | :--- | :--- |
| **R1** | **Expanded ground slab / gate seam bug** causes player to clip an invisible wall between `road1` & `courtyard` or fall off `oakhaven` | High | Blocker | Level Designer | Single parameterized gate helper in `physics.ts` deriving collider openings from `WORLD_ZONES`; add automated QA walk-through across all 6 seams |
| **R2** | **Mirror River `Reflector` double-renders entire 340m scene**, tanking FPS in Oakhaven & Citadel | High | High | World Designer | Disable `reflector.visible` (or skip reflection update) whenever `Math.abs(heroZ + 39) > 58`; keep resolution `512×512` max |
| **R3** | **CSM shadow swimming / blurry shadows** if `maxFar` is expanded for the longer world | Med | Med | World Designer / Lead Integrator | Lock `maxFar: 135`–`145` with `3` practical cascades around active camera frustum; never widen to `340m` |
| **R4** | **Typing input conflict** between combat verbs (`run`, `slash`, `left`) and NPC/dialogue/shop commands | Med | High | Game Designer / Narrative Designer | Modal state locks combat slow-mo & suppresses movement verbs while inside active dialogue/shop/forge panels; numeric shortcuts & `esc` always cleanly return focus to combat input |
| **R5** | **Scope creep on 340m asset density** delays M6 boss & combat overhaul | Med | High | Producer | Reuse procedural PBR textures (`createStoneTileTextures`, `createPillarStoneTexture`, `createWoodCrateTexture`) and shader factories; cap Oakhaven to 4–6 hero buildings + instanced props |
| **R6** | **Shader compile stutter on first frame** / WebGL context loss warnings | Med | Med | World Designer | Pre-share shader material instances across similar props; avoid creating dynamic `new ShaderMaterial()` per attack/projectile; wrap `cubeCamera.update()` in safe try/catch (already patterned) |
| **R7** | **Rapier body leak** on game restart, retry, or endless mode resets | Low | High | Level Designer | Always call `this.world.free()` inside `resetOpenWorld()` and keep strict parity between `staticBodies`, `props`, and Three.js `group.dispose()` |
| **R8** | **Minimap scale distortion** once `z` stretches from `[-179, +22]` to `[-180, +106]` | Med | Med | Quest Designer | Drive `Minimap.tsx` dynamically from `WORLD_ZONES` constants (min/max Z) rather than hardcoded offsets |

---

## 5. QA Playtest Checklist

Execute this end-to-end checklist on a clean browser load (no cached `localStorage` save, then verify persisted save reload) before signing off the build.

### 5.1 Movement & Spatial Continuity
- [ ] Hero spawns cleanly in **Oakhaven Village** (`z ≈ +82`) facing north down **King's Road** with unobstructed sightline and grounded feet (no floating/sinking).
- [ ] Core motion verbs work smoothly: `walk`, `run`, `sprint`, `stop`, `left`, `right`, `forward`, `backward`, `dodge`, `dash`, `jump`, `backstep`, `circle`, `crouch`.
- [ ] Player walks seamlessly across every zone boundary with zero invisible walls or clipping:
  - [ ] `oakhaven` ↔ `road1` (`z = +58`)
  - [ ] `road1` ↔ `courtyard` (`z = +22`)
  - [ ] `courtyard` ↔ `bridge1` (`z = -21`)
  - [ ] `bridge1` ↔ `grove` (`z = -57`)
  - [ ] `grove` ↔ `bridge2` (`z = -99`)
  - [ ] `bridge2` ↔ `citadel` (`z = -135`)
- [ ] Arena outer walls & bridge parapet rails reliably contain both hero and knocked-back enemies (no out-of-bounds falls).

### 5.2 Combat Ranges, Combos & Feel
- [ ] Sword range & arcs (`draw`, `slash`, `cleave`, `thrust`, `whirlwind`, `slam`, `cross`, `parry`) connect reliably at advertised ranges (`3.9m`–`9.0m`) with visible VFX, hitstop, and audio.
- [ ] Martial arts (`jab`, `kick`, `roundhouse`, `sweep`, `uppercut`, `palm`, `elbow`, `block`, `flurry`, `dropkick`) launch/stagger foes and crack Stone Golem/shielded Acolyte posture.
- [ ] Magic spells (`fireball`, `ignite`, `freeze`, `ice wall`, `lightning`, `blink`, `heal`, `shield`, `nova`, `meteor`, `time slow`, `levitate`, `quake`, `drain`) spawn cleanly, cost proper Mana, and obey cooldowns.
- [ ] Gun discipline (`aim`, `shoot`, `burst`, `fan`, `snipe`, `reload`, `ricochet`, `flare`, `cannon`) hits aerial Wisps up to `34m`–`46m`, consumes ammo, and reloads properly.
- [ ] Combo reactions trigger with callouts: **Blazing Cleave** (`ignite`→`slash`), **Shatter** (`freeze`→`kick`), **Superconduct** (`freeze`→`lightning`), **Meteor Drop** (`jump`→`slam`), **Deadeye** (`aim`→`snipe`), **Riposte** (`parry` on telegraph).
- [ ] Slow-mo focus triggers while typing, respects `typoMode` (`forgiving` vs `strict`), and updates live WPM / Flow / Overdrive gauges.

### 5.3 NPC `talk`, Branching Story & Quests
- [ ] All 6 canonical NPCs render at their designated zones with clear nameplates and proximity indicators: `seris`, `torin`, `mira`, `garret`, `elowen`, `vance`.
- [ ] Typing `talk` (near NPC) and `talk <id>` opens the dialogue overlay cleanly without triggering stray attack verbs or freezing camera recovery.
- [ ] Branching choices render clearly, accept keyboard/mouse selection, record story flags, and visibly alter follow-up NPC dialogue and/or encounter modifiers.
- [ ] Active quest title, objective progress counter, and completion toast update immediately on kill/talk/reach triggers.
- [ ] Finishing Act I–III main quest line unlocks the final **Malakor** battle and surfaces the correct branching ending epilogue on `EndScreen`.

### 5.4 Shop, Forge & Buffs
- [ ] Visiting `torin` opens forge options; spending Gold applies permanent/run weapon or armor upgrades and accurately deducts Gold (cannot go negative).
- [ ] Visiting `mira` opens apothecary options; buying potions/tonics increments potion count and/or restores/raises HP/Mana stats.
- [ ] Active buffs (forge damage bonus, ignited blade, arcane shield, tonic/elixir buffs) display visibly on HUD and produce measurable damage/defense differences in combat logs.

### 5.5 Minimap & Navigation UI
- [ ] Minimap displays all **7 zones** (`oakhaven`, `road1`, `courtyard`, `bridge1`, `grove`, `bridge2`, `citadel`) proportionally with zero distortion or overlap.
- [ ] Hero marker, active enemy dots, NPC pins, and next-quest waypoint pulse track accurately in real time as hero travels south ↔ north.
- [ ] Zone name header updates accurately on every boundary crossing.

### 5.6 Boss Encounters
- [ ] **Varnok, The Iron Warden** (`courtyard`): readable great-axe windup telegraph, `parry`-able blow, vulnerable to `freeze` → `kick` Shatter; drops Act I Seal.
- [ ] **Sylvara, The Storm Weaver** (`grove`): airborne volley telegraphs blocked by `ice wall`, weak to `aim` → `snipe` / `flare`; drops Act II Seal.
- [ ] **Malakor, Sovereign of Silence** (`citadel`): rotates through all 4 stance auras (Gold=Sword, Orange=Martial, Purple=Magic, Teal=Gun) clearly mirrored on Boss HUD & 3D aura; defeating triggers victory state cleanly.
- [ ] Retrying after defeat or starting a new campaign resets HP, enemies, cooldowns, buffs, and physics cleanly with zero ghost meshes.

### 5.7 Stability & Performance Sign-Off
- [ ] **Zero console errors** (`console.error` count = 0) and **zero uncaught promise rejections** across full session (Title → Hero Select → Oakhaven → Citadel → Victory/Defeat → Retry).
- [ ] **Zero WebGL / GLSL shader warnings** or context-loss messages during zone transitions and post-processing bloom/heat-haze toggles.
- [ ] High quality maintains smooth frame pacing (≥ 50–60 FPS) in `oakhaven`, `bridge1` (river reflection active), `grove`, and `citadel` (heat-haze active); Low quality cleanly disables `CSM`, `Reflector`, and bloom without visual breakage.
- [ ] Pause (`Settings` / `Codex`), tab focus loss, and window resize keep canvas aspect ratio and typing input focus intact.
