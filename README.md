<div align="center">

# LEXICON — The Typed Grimoire

**No keybindings. Pure 3D fantasy typing combat.**

Type `run`, `walk`, `left`, `right`, `center`, or `jump` to move. Unleash `slash`, `cleave`, `kick`, `parry`, `fireball`, or `snipe` to fight across a connected 3D world with real physics, custom shaders, and typing-speed multipliers.

![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.170-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Rapier3D](https://img.shields.io/badge/Physics-Rapier3D-F97316?style=flat-square)
![anime.js](https://img.shields.io/badge/Animation-anime.js-EC4899?style=flat-square)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)

<br />

<img src="docs/media/hero-banner.jpg" alt="LEXICON — Title Screen overlooking Valdoria Courtyard and Mirror River" width="100%" />

</div>

---

## Live Gameplay Demo

Watch pure typing combat in real time — alternating sword slashes, heavy `cleave` lunges, `fireball` burns, `execute` bursts, live `PARRY` telegraphs, and dynamic camera choreography:

<div align="center">
  <img src="docs/media/gameplay-demo.gif" alt="LEXICON Live Typing Combat Gameplay Demo" width="100%" />
</div>

---

## Screenshots

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/media/combat-slash.jpg" alt="Sword Slash with Weakness Crit and Live Enemy Word Pills" width="100%" />
      <br />
      <sub><b>Tactile Swordplay</b> — Anticipated coils, forward lunges, directional recoil &amp; floating weakness crits</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/media/combat-eclipse.jpg" alt="Crimson Eclipse Synergy Combo Explosion" width="100%" />
      <br />
      <sub><b>Synergy Combos</b> — Chain disciplines for explosive finishers like <i>Crimson Eclipse</i></sub>
    </td>
  </tr>
  <tr>
    <td width="64%" align="center">
      <img src="docs/media/world-map.jpg" alt="Realm of Valdoria Illustrated 3-Act World Map" width="100%" />
      <br />
      <sub><b>Realm of Valdoria</b> — 3 Acts, 9 stages, 3 bosses, NPC quest givers &amp; waystones</sub>
    </td>
    <td width="36%" align="center">
      <img src="docs/media/mobile-view.jpg" alt="Compact 2-Row Mobile Gameplay HUD" width="235" />
      <br />
      <sub><b>Mobile Ready</b> — Compact 2-row HUD &amp; portrait-adaptive FOV</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Pure Typing Combat (`instant` auto-cast or `enter` mode):** 60+ commands and natural synonyms across Swordplay, Martial Arts, Magic, Guns, Movement, and World actions with Write'n'Slash-style per-letter progress highlighting directly over enemies.
- **Typing Speed Multipliers & Focus Slow-Mo:** Type faster to raise your strike damage and Style Rank (`D` → `S+`). Active typing smoothly slows enemy time inside combat.
- **Connected 3D Open World:** Journey from **Oakhaven Village** across **Lantern King's Road**, **Valdoria Courtyard**, **Mirror River Bridge**, **Whispering Grove**, **Ashen Causeway**, and **Ashen Citadel**, with NPCs, shops, branching dialogues, quests, and lore.
- **Weighty Combat Choreography:** Back-foot anticipation coils, forward step-in lunges, timed blade releases, directional enemy hit recoil, 3-beat defeat dissolves (`stagger → tumble → ash dissolve`), hitstop, camera FOV/dolly punches, and `prefers-reduced-motion` support.
- **Real 3D Physics & Custom Shaders:** Rapier3D collisions and destructible props, procedural PBR textures, water caustics, volumetric smoke & fog, heat haze distortion, cascaded shadow maps, bloom, and ACES filmic tone mapping.
- **Responsive & Production-Hardened:** Desktop, tablet, and narrow mobile layouts (`360px`–`1920px+`), scrollable illustrated world map, `ErrorBoundary`, `webglcontextlost` recovery, and immutable CDN asset caching.

---

## Command Reference

| Discipline | Commands |
| --- | --- |
| **Movement** | `walk`, `run`, `sprint`, `stop`, `left`, `right`, `backward`, `forward`, `center`, `jump`, `dodge`, `dash`, `backstep`, `circle`, `target` |
| **Sword** | `draw`, `slash`, `cleave`, `thrust`, `parry`, `whirlwind`, `tempest`, `execute`, `slam`, `cross` |
| **Martial** | `jab`, `kick`, `roundhouse`, `dragon kick`, `sweep`, `uppercut`, `palm`, `grapple`, `block`, `flurry` |
| **Magic** | `fireball`, `ignite`, `freeze`, `frost nova`, `icewall`, `lightning`, `sanctuary`, `heal`, `meteor rain`, `slow` |
| **Guns** | `aim`, `shoot`, `burst`, `fan`, `snipe`, `railgun`, `shadow step`, `reload`, `ricochet`, `cannon` |
| **World** | `talk`, `buy`, `quests`, `potion`, `meditate`, `inspect`, `overdrive`, `fight` |

> **Tip:** `left`, `right`, and `backward` turn **in place** while standing still (`idle`), and smoothly **steer** at your current pace while `walk` / `run` / `sprint` is active. Type `center` anytime to snap the camera and facing straight ahead.

---

## Tech Stack

- **UI & State:** React 18, TypeScript 5, Vite 6, Tailwind CSS 4, Lucide React
- **3D Engine & Physics:** Three.js (`0.170`), `@dimforge/rapier3d-compat` (`0.14`)
- **Animation:** anime.js (`3.2`) + GPU-composited CSS keyframes
- **Persistence:** Client-side `localStorage` (`lexicon_typed_grimoire_v2`) — zero backend required

---

## Run Locally

```bash
git clone https://github.com/VishalVerma249/lexicon.git
cd lexicon
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Production Build & Deploy

```bash
npm run typecheck
npm run build
npm run preview
```

Output is emitted to `dist/` (~**1.12 MB** gzipped total first load) with immutable caching headers (`public/_headers`) and SPA fallback (`public/_redirects`) ready for **Cloudflare Pages**, **Netlify**, or **Vercel**.
