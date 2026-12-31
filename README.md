# LEXICON — The Typed Grimoire

A 3D browser fantasy **typing Action-RPG** built with **React**, **TypeScript**, **Three.js**, **Rapier3D Physics**, **anime.js**, and **Tailwind CSS**.

No fixed combat keybindings — type `run`, `walk`, `jump`, `left`, `right`, `center`, `slash`, `cleave`, `kick`, `parry`, `fireball`, or `snipe` to fight across a connected 3D world powered by real physics and typing speed multipliers.

## Key Features

- **Pure Typing Combat (`instant` auto-cast or `enter` mode):** 60+ commands & natural synonyms across Swordplay, Martial Arts, Magic, Guns, Movement, and World actions, with Write'n'Slash-style per-letter progress highlighting over enemies.
- **Speed Multipliers & Focus Slow-Mo:** Faster typing increases strike power and style rank (`D` → `S+`), while active typing slows enemy time inside combat.
- **Connected 3D Open World:** Travel from **Oakhaven Village** across **Lantern King's Road**, **Valdoria Courtyard**, **Mirror River Bridge**, **Whispering Grove**, **Ashen Causeway**, and **Ashen Citadel**, with 3 acts, 9 stages, 3 sovereign bosses, NPCs, shops, quests, and lore.
- **Tactile Combat Choreography:** Anticipation coils, forward weight-transfer lunges, timed blade releases, directional enemy hit recoil, 3-beat defeat dissolves, hitstop, dynamic camera punches, and `prefers-reduced-motion` support.
- **Real 3D Physics & Custom Shaders:** Rapier3D collision & destructible props, procedural PBR textures, water caustics, volumetric smoke/fog, heat haze distortion, cascaded shadows, bloom, and ACES filmic tone mapping.
- **Responsive Mobile & Desktop UI:** Compact 2-row mobile HUD, portrait-adaptive camera FOV, circular radar minimap, scrollable illustrated world map, collapsible command dock, quest journal, command grimoire, and `ErrorBoundary` / WebGL context-loss recovery.

## Quick Commands

| Category | Examples |
| --- | --- |
| **Movement** | `walk`, `run`, `sprint`, `stop`, `left`, `right`, `backward`, `forward`, `center`, `jump`, `dodge`, `dash`, `backstep`, `circle`, `target` |
| **Sword** | `draw`, `slash`, `cleave`, `thrust`, `parry`, `whirlwind`, `tempest`, `execute`, `slam`, `cross` |
| **Martial** | `jab`, `kick`, `roundhouse`, `dragon kick`, `sweep`, `uppercut`, `palm`, `grapple`, `block`, `flurry` |
| **Magic** | `fireball`, `ignite`, `freeze`, `frost nova`, `icewall`, `lightning`, `sanctuary`, `heal`, `meteor rain`, `slow` |
| **Guns** | `aim`, `shoot`, `burst`, `fan`, `snipe`, `railgun`, `shadow step`, `reload`, `ricochet`, `cannon` |
| **World** | `talk`, `buy`, `quests`, `potion`, `meditate`, `inspect`, `overdrive`, `fight` |

## Tech Stack

- **Frontend:** React 18, TypeScript 5, Vite 6, Tailwind CSS 4, Lucide React
- **3D & Physics:** Three.js (`0.170`), `@dimforge/rapier3d-compat` (`0.14`)
- **Animation:** anime.js (`3.2`) + GPU-composited CSS transitions/keyframes
- **Storage:** Client-side `localStorage` (`lexicon_typed_grimoire_v2`) — zero backend required

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Production Build & Preview

```bash
npm run typecheck
npm run build
npm run preview
```

Output is emitted to `dist/` with immutable caching headers (`public/_headers`) and SPA routing fallback (`public/_redirects`) ready for static CDN hosts such as **Cloudflare Pages** or **Netlify**.
