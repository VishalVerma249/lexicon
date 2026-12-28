import * as THREE from 'three';

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  heightMap: THREE.CanvasTexture;
}

export interface FlakeMaps {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

function configureTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function rng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Fast tileable 2D value noise + fBM for organic stone, moss, smoke & terrain
function hash2(ix: number, iy: number, period: number, seed: number): number {
  const x = ((ix % period) + period) % period;
  const y = ((iy % period) + period) % period;
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, period, seed);
  const b = hash2(ix + 1, iy, period, seed);
  const c = hash2(ix, iy + 1, period, seed);
  const d = hash2(ix + 1, iy + 1, period, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function fbm2D(u: number, v: number, basePeriod = 4, octaves = 4, seed = 11): number {
  let value = 0;
  let amp = 0.5;
  let freq = basePeriod;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(u, v, freq, seed + i * 17);
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return value / norm;
}

// Convert a grayscale height canvas into a true tangent-space RGB normalMap
function heightCanvasToNormalCanvas(heightC: HTMLCanvasElement, strength = 2.8): HTMLCanvasElement {
  const w = heightC.width;
  const h = heightC.height;
  const srcCtx = heightC.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w, h);
  const out = outCtx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y + 1);
      const hU = sample(x, y - 1);
      let nx = (hL - hR) * strength;
      let ny = (hD - hU) * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len;
      ny /= len;
      nz /= len;
      const idx = (y * w + x) * 4;
      out.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out.data[idx + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outC;
}

export function createStoneTileTextures(
  variant: 'valdoria' | 'grove' | 'citadel',
  repeat = 10
): PBRSet {
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size, size);
  const [heightC, hCtx] = makeCanvas(size, size);
  const [roughC, rCtx] = makeCanvas(size, size);
  const [aoC, aoCtx] = makeCanvas(size, size);
  const r = rng(variant === 'valdoria' ? 42 : variant === 'grove' ? 137 : 999);

  // Deep recessed mortar base
  if (variant === 'valdoria') {
    aCtx.fillStyle = '#33362c';
  } else if (variant === 'grove') {
    aCtx.fillStyle = '#11251f';
  } else {
    aCtx.fillStyle = '#5e1a0b';
  }
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#141414';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#f0f0f0';
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = '#282828'; // deep AO in mortar crevices!
  aoCtx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const cellW = size / cols;
  const cellH = size / rows;
  const gap = 10;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * cellW + offset + gap * 0.5;
      const y = row * cellH + gap * 0.5;
      const w = cellW - gap;
      const h = cellH - gap;

      let baseR = 132, baseG = 122, baseB = 102;
      if (variant === 'grove') {
        baseR = 46; baseG = 82; baseB = 68;
      } else if (variant === 'citadel') {
        baseR = 54; baseG = 48; baseB = 60;
      }
      const shade = (r() - 0.5) * 32;
      aCtx.fillStyle = `rgb(${Math.round(baseR + shade)}, ${Math.round(baseG + shade)}, ${Math.round(baseB + shade)})`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 9);
      aCtx.fill();

      // Subtle bevel highlight around stone tops
      aCtx.strokeStyle = variant === 'citadel' ? 'rgba(255,120,45,0.18)' : 'rgba(255,248,225,0.22)';
      aCtx.lineWidth = 2.5;
      aCtx.stroke();

      // Soft stone height bevel for crisp Parallax Occlusion Mapping
      const hVal = 200 + Math.round((r() - 0.5) * 34);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.beginPath();
      hCtx.roundRect(x, y, w, h, 9);
      hCtx.fill();
      hCtx.strokeStyle = '#707070';
      hCtx.lineWidth = 4;
      hCtx.stroke();

      // Ambient occlusion: dark edges around mortar, bright centers
      aoCtx.fillStyle = '#e8e8e8';
      aoCtx.beginPath();
      aoCtx.roundRect(x + 4, y + 4, w - 8, h - 8, 7);
      aoCtx.fill();
      aoCtx.strokeStyle = '#808080';
      aoCtx.lineWidth = 5;
      aoCtx.stroke();

      // Roughness variation (polished obsidian lower roughness)
      const rv = variant === 'citadel' ? 75 + Math.round(r() * 55) : 145 + Math.round(r() * 60);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 9);
      rCtx.fill();

      // Micro-grain pitting
      for (let k = 0; k < 28; k++) {
        const px = x + r() * w;
        const py = y + r() * h;
        const rad = 1 + r() * 4.5;
        aCtx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.08)';
        aCtx.beginPath();
        aCtx.arc(px, py, rad, 0, Math.PI * 2);
        aCtx.fill();
        hCtx.fillStyle = 'rgba(70,70,70,0.38)';
        hCtx.beginPath();
        hCtx.arc(px, py, rad, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Layer procedural fBM noise overlay across entire stone albedo & height for rich natural variation
  const aImg = aCtx.getImageData(0, 0, size, size);
  const hImg = hCtx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = fbm2D(x / size, y / size, 6, 3, variant === 'valdoria' ? 3 : variant === 'grove' ? 19 : 53);
      const delta = Math.round((n - 0.5) * 32);
      const hDelta = Math.round((n - 0.5) * 28);
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = ((y + dy) * size + (x + dx)) * 4;
          aImg.data[i] = Math.max(0, Math.min(255, aImg.data[i] + delta));
          aImg.data[i + 1] = Math.max(0, Math.min(255, aImg.data[i + 1] + delta));
          aImg.data[i + 2] = Math.max(0, Math.min(255, aImg.data[i + 2] + delta));
          hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = Math.max(0, Math.min(255, hImg.data[i] + hDelta));
        }
      }
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  if (variant === 'valdoria') {
    for (let i = 0; i < 60; i++) {
      aCtx.fillStyle = `rgba(${64 + Math.round(r() * 32)}, ${112 + Math.round(r() * 38)}, ${46 + Math.round(r() * 18)}, ${0.26 + r() * 0.3})`;
      aCtx.beginPath();
      aCtx.arc(r() * size, r() * size, 4 + r() * 14, 0, Math.PI * 2);
      aCtx.fill();
    }
  } else if (variant === 'grove') {
    for (let i = 0; i < 22; i++) {
      aCtx.strokeStyle = 'rgba(74, 242, 180, 0.42)';
      aCtx.lineWidth = 1.6 + r() * 2;
      aCtx.beginPath();
      let px = r() * size;
      let py = r() * size;
      aCtx.moveTo(px, py);
      for (let s = 0; s < 5; s++) {
        px += (r() - 0.5) * 65;
        py += (r() - 0.5) * 65;
        aCtx.lineTo(px, py);
      }
      aCtx.stroke();
    }
  } else {
    aCtx.strokeStyle = 'rgba(255, 118, 32, 0.85)';
    aCtx.lineWidth = 3.5;
    for (let row = 0; row <= rows; row++) {
      const y = row * cellH;
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.lineTo(size, y);
      aCtx.stroke();
    }
  }

  const normalC = heightCanvasToNormalCanvas(heightC, 3.2);
  return {
    map: configureTex(albedoC, repeat, repeat, true),
    normalMap: configureTex(normalC, repeat, repeat, false),
    bumpMap: configureTex(heightC, repeat, repeat, false),
    roughnessMap: configureTex(roughC, repeat, repeat, false),
    aoMap: configureTex(aoC, repeat, repeat, false),
    heightMap: configureTex(heightC, repeat, repeat, false),
  };
}

export function createPillarStoneTexture(variant: 'valdoria' | 'grove' | 'citadel'): PBRSet {
  const size = 256;
  const [ac, actx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [aoc, aoctx] = makeCanvas(size, size);
  const r = rng(variant === 'valdoria' ? 7 : variant === 'grove' ? 21 : 55);

  actx.fillStyle = variant === 'valdoria' ? '#d4c6ab' : variant === 'grove' ? '#3d6356' : '#40384a';
  actx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#c8c8c8';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c4c4c4';
  rctx.fillRect(0, 0, size, size);
  aoctx.fillStyle = '#ededed';
  aoctx.fillRect(0, 0, size, size);

  const flutes = 12;
  const fw = size / flutes;
  for (let i = 0; i < flutes; i++) {
    const x = i * fw;
    const grad = actx.createLinearGradient(x, 0, x + fw, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    actx.fillStyle = grad;
    actx.fillRect(x, 0, fw, size);

    const bgrad = hctx.createLinearGradient(x, 0, x + fw, 0);
    bgrad.addColorStop(0, '#3a3a3a');
    bgrad.addColorStop(0.5, '#f2f2f2');
    bgrad.addColorStop(1, '#3a3a3a');
    hctx.fillStyle = bgrad;
    hctx.fillRect(x, 0, fw, size);

    const aograd = aoctx.createLinearGradient(x, 0, x + fw, 0);
    aograd.addColorStop(0, '#6a6a6a');
    aograd.addColorStop(0.5, '#ffffff');
    aograd.addColorStop(1, '#6a6a6a');
    aoctx.fillStyle = aograd;
    aoctx.fillRect(x, 0, fw, size);
  }

  for (let i = 0; i < 160; i++) {
    actx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.05)';
    actx.fillRect(r() * size, r() * size, 3 + r() * 14, 1 + r() * 3);
  }

  actx.fillStyle =
    variant === 'valdoria'
      ? 'rgba(245, 199, 107, 0.55)'
      : variant === 'grove'
        ? 'rgba(74, 242, 180, 0.6)'
        : 'rgba(255, 92, 38, 0.72)';
  actx.fillRect(0, size * 0.48, size, 8);

  const normalC = heightCanvasToNormalCanvas(hc, 2.4);
  return {
    map: configureTex(ac, 1, 1, true),
    normalMap: configureTex(normalC, 1, 1, false),
    bumpMap: configureTex(hc, 1, 1, false),
    roughnessMap: configureTex(rc, 1, 1, false),
    aoMap: configureTex(aoc, 1, 1, false),
    heightMap: configureTex(hc, 1, 1, false),
  };
}

export function createWoodCrateTexture(): PBRSet {
  const size = 256;
  const [ac, actx] = makeCanvas(size, size);
  const [hc, hctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const [aoc, aoctx] = makeCanvas(size, size);
  const r = rng(314);

  actx.fillStyle = '#7c5333';
  actx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#a0a0a0';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);
  aoctx.fillStyle = '#d8d8d8';
  aoctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6; i++) {
    const y = (i * size) / 6;
    actx.fillStyle = `rgb(${112 + Math.round((r() - 0.5) * 24)}, ${74 + Math.round((r() - 0.5) * 16)}, ${42 + Math.round((r() - 0.5) * 12)})`;
    actx.fillRect(0, y + 2, size, size / 6 - 4);
    hctx.fillStyle = '#1f1f1f';
    hctx.fillRect(0, y, size, 3);
    aoctx.fillStyle = '#404040';
    aoctx.fillRect(0, y, size, 4);
    for (let g = 0; g < 16; g++) {
      actx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,220,170,0.08)';
      actx.fillRect(0, y + r() * (size / 6), size, 1.5);
    }
  }

  actx.strokeStyle = '#4e331e';
  actx.lineWidth = 22;
  actx.strokeRect(11, 11, size - 22, size - 22);
  actx.beginPath();
  actx.moveTo(22, 22);
  actx.lineTo(size - 22, size - 22);
  actx.stroke();

  hctx.strokeStyle = '#f5f5f5';
  hctx.lineWidth = 22;
  hctx.strokeRect(11, 11, size - 22, size - 22);

  actx.fillStyle = '#333';
  for (const [rx, ry] of [[18, 18], [size - 18, 18], [18, size - 18], [size - 18, size - 18]]) {
    actx.beginPath();
    actx.arc(rx, ry, 5, 0, Math.PI * 2);
    actx.fill();
  }

  const normalC = heightCanvasToNormalCanvas(hc, 2.2);
  return {
    map: configureTex(ac, 1, 1, true),
    normalMap: configureTex(normalC, 1, 1, false),
    bumpMap: configureTex(hc, 1, 1, false),
    roughnessMap: configureTex(rc, 1, 1, false),
    aoMap: configureTex(aoc, 1, 1, false),
    heightMap: configureTex(hc, 1, 1, false),
  };
}

// Clearcoat Metallic Micro-Flake Normal + Roughness Map for car-paint / enchanted armor sheen!
export function createMetallicFlakeMaps(): FlakeMaps {
  const size = 256;
  const [nc, nctx] = makeCanvas(size, size);
  const [rc, rctx] = makeCanvas(size, size);
  const nImg = nctx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const r = rng(777);

  for (let i = 0; i < size * size; i++) {
    const isFlake = r() > 0.72;
    const tiltX = isFlake ? (r() - 0.5) * 0.65 : (r() - 0.5) * 0.08;
    const tiltY = isFlake ? (r() - 0.5) * 0.65 : (r() - 0.5) * 0.08;
    const nz = 1.0;
    const len = Math.hypot(tiltX, tiltY, nz);
    const idx = i * 4;
    nImg.data[idx] = Math.round(((tiltX / len) * 0.5 + 0.5) * 255);
    nImg.data[idx + 1] = Math.round(((tiltY / len) * 0.5 + 0.5) * 255);
    nImg.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
    nImg.data[idx + 3] = 255;

    const rv = isFlake ? 35 + Math.round(r() * 45) : 130 + Math.round(r() * 40);
    rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv;
    rImg.data[idx + 3] = 255;
  }
  nctx.putImageData(nImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  return {
    normalMap: configureTex(nc, 3, 3, false),
    roughnessMap: configureTex(rc, 3, 3, false),
  };
}

export function createRuneCircleTexture(color = '#c084fc'): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;

  for (const [rad, lw] of [[228, 6], [204, 2.5], [148, 5], [96, 2]]) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 4;
  for (let offset = 0; offset < 2; offset++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * Math.PI * 2) / 3 + offset * (Math.PI / 3);
      const x = cx + Math.cos(a) * 148;
      const y = cy + Math.sin(a) * 148;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.font = 'bold 26px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 176, cy + Math.sin(a) * 176);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(glyphs[i % glyphs.length], 0, 0);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Soft fBM billowing cloud texture for Volumetric Smoke & Ground Fog
export function createSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x / size - 0.5) * 2;
      const dy = (y / size - 0.5) * 2;
      const dist = Math.hypot(dx, dy);
      const radial = Math.max(0, 1 - dist * dist);
      const n = fbm2D(x / size, y / size, 4, 3, 91);
      const alpha = Math.max(0, Math.min(1, radial * (0.55 + n * 0.75)));
      const shade = Math.round(215 + n * 40);
      const idx = (y * size + x) * 4;
      img.data[idx] = shade;
      img.data[idx + 1] = shade;
      img.data[idx + 2] = shade;
      img.data[idx + 3] = Math.round(alpha * alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrushedMetalTexture(base = '#c8d0dc'): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const r = rng(808);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, r() * size, size, 1);
  }
  return configureTex(c, 1, 1, true);
}
