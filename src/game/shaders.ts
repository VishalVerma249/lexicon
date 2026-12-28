import * as THREE from 'three';
import { PBRSet } from './textures';

/**
 * Steep Parallax Occlusion Mapping (POM) stone surface material.
 * Ray-marches across the heightmap inside fragment shader for true 3D recessed cobblestone depth,
 * paired with ambient occlusion, roughness modulation, directional sun + hemisphere fill, and rim highlights.
 */
export function createPOMStoneMaterial(
  pbr: PBRSet,
  sunDir = new THREE.Vector3(0.5, 0.75, 0.4).normalize(),
  sunColor = 0xffe2b0,
  hemiColor = 0xbad2ff,
  uvScale = 9.0,
  pomDepth = 0.048,
  tint = 0xffffff
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uAlbedo: { value: pbr.map },
      uNormal: { value: pbr.normalMap },
      uRoughness: { value: pbr.roughnessMap },
      uAO: { value: pbr.aoMap },
      uHeight: { value: pbr.heightMap },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(sunColor) },
      uHemiColor: { value: new THREE.Color(hemiColor) },
      uTint: { value: new THREE.Color(tint) },
      uUvScale: { value: uvScale },
      uDepth: { value: pomDepth },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAlbedo;
      uniform sampler2D uNormal;
      uniform sampler2D uRoughness;
      uniform sampler2D uAO;
      uniform sampler2D uHeight;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHemiColor;
      uniform vec3 uTint;
      uniform float uUvScale;
      uniform float uDepth;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      vec2 parallaxOcclusion(vec2 uv, vec3 viewDirTS) {
        const float numLayers = 6.0;
        float layerDepth = 1.0 / numLayers;
        float curLayer = 0.0;
        vec2 P = viewDirTS.xy / max(0.32, viewDirTS.z) * uDepth;
        vec2 deltaUv = P / numLayers;
        vec2 curUv = uv;
        float curH = texture2D(uHeight, curUv).r;
        for (int i = 0; i < 6; i++) {
          if (curLayer >= (1.0 - curH)) break;
          curUv -= deltaUv;
          curH = texture2D(uHeight, curUv).r;
          curLayer += layerDepth;
        }
        vec2 prevUv = curUv + deltaUv;
        float afterD = (1.0 - curH) - curLayer;
        float beforeD = (1.0 - texture2D(uHeight, prevUv).r) - curLayer + layerDepth;
        float w = clamp(afterD / max(0.0001, afterD - beforeD), 0.0, 1.0);
        return mix(curUv, prevUv, w);
      }

      void main() {
        vec3 Ngeom = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Planar top-facing tangent basis with clean fallback on vertical slab/bridge sides
        float upMask = smoothstep(0.35, 0.85, abs(Ngeom.y));
        vec3 T = vec3(1.0, 0.0, 0.0);
        vec3 B = vec3(0.0, 0.0, 1.0);
        vec3 viewTS = vec3(dot(V, T), dot(V, B), abs(dot(V, Ngeom)));

        vec2 tiledUv = vUv * uUvScale;
        float camDist = length(cameraPosition - vWorldPos);
        float pomFade = (1.0 - smoothstep(14.0, 38.0, camDist)) * upMask;
        vec2 pomUv = pomFade > 0.01 ? mix(tiledUv, parallaxOcclusion(tiledUv, viewTS), pomFade) : tiledUv;

        // Warm-contrasted crisp stone albedo (avoid muddy dark gray)
        vec3 rawAlb = texture2D(uAlbedo, pomUv).rgb;
        vec3 albedo = mix(rawAlb, rawAlb * vec3(1.12, 1.07, 1.0), 0.48) * uTint;
        albedo = pow(max(albedo, vec3(0.0)), vec3(0.94));

        vec3 nTS = texture2D(uNormal, pomUv).rgb * 2.0 - 1.0;
        vec3 Ntop = normalize(T * nTS.x * 1.12 + B * nTS.y * 1.12 + Ngeom * max(0.25, nTS.z));
        vec3 N = normalize(mix(Ngeom, Ntop, upMask));

        float rough = clamp(texture2D(uRoughness, pomUv).r, 0.12, 0.96);
        float ao = mix(0.58, 1.0, texture2D(uAO, pomUv).r);

        // Subtle macro world variation so large arenas feel hand-weathered rather than tiled
        float macro = 0.94 + 0.08 * sin(vWorldPos.x * 0.23 + vWorldPos.z * 0.19) * cos(vWorldPos.z * 0.17 - vWorldPos.x * 0.13);

        // Directional sun + Blinn-Phong specular weighted by roughness map
        float ndl = max(dot(N, uSunDir), 0.0);
        float wrapNdl = clamp((dot(N, uSunDir) + 0.25) / 1.25, 0.0, 1.0);
        vec3 H = normalize(uSunDir + V);
        float shininess = mix(88.0, 12.0, rough);
        float spec = pow(max(dot(N, H), 0.0), shininess) * (1.0 - rough) * 0.52;

        // Warm ground bounce + Fresnel sky sheen
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 3.4);
        vec3 lighting = uHemiColor * 0.56 + uSunColor * (ndl * 0.72 + wrapNdl * 0.28);
        vec3 col = albedo * lighting * ao * macro
                 + uSunColor * spec
                 + uHemiColor * fresnel * (1.0 - rough) * 0.24;

        // Gentle warm-violet twilight atmospheric distance blend
        float fogF = smoothstep(52.0, 165.0, camDist);
        col = mix(col, vec3(0.22, 0.20, 0.29), fogF * 0.48);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Animated Voronoi Water Caustics + Shore Foam Shimmer + Fresnel Transparency + Interactive Ripples.
 * Layers directly above a real Three.js Planar Reflector mirror!
 */
export interface WaterUniforms {
  uTime: { value: number };
  uRipples: { value: THREE.Vector4[] }; // xyz = worldPos, w = startTime (-999 inactive)
}

export function createCausticWaterMaterial(
  shallowColor = 0x2fd4c8,
  deepColor = 0x0b3650
): { material: THREE.ShaderMaterial; uniforms: WaterUniforms } {
  const ripples: THREE.Vector4[] = [];
  for (let i = 0; i < 8; i++) {
    ripples.push(new THREE.Vector4(0, 0, 0, -999));
  }
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uRipples: { value: ripples },
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: uniforms.uTime,
      uRipples: uniforms.uRipples,
      uShallow: { value: new THREE.Color(shallowColor) },
      uDeep: { value: new THREE.Color(deepColor) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Layered gentle wave displacement (safe above planar reflector)
        p.z += sin(p.x * 0.26 + uTime * 1.45) * 0.06
             + cos(p.y * 0.29 - uTime * 1.15) * 0.06
             + sin((p.x + p.y) * 0.16 + uTime * 0.85) * 0.04;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec4 uRipples[8];
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // Crisp animated Voronoi distance difference for sparkling caustic light webs
      float voronoiCaustic(vec2 x, float t) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md1 = 8.0;
        float md2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash22(n + g);
            o = 0.5 + 0.44 * sin(t + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md1) {
              md2 = md1;
              md1 = d;
            } else if (d < md2) {
              md2 = d;
            }
          }
        }
        float edge = clamp(sqrt(max(md2, 0.0)) - sqrt(max(md1, 0.0)), 0.0, 1.0);
        return pow(max(1.0 - smoothstep(0.0, 0.24, edge), 0.0), 2.2);
      }

      float waterNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453);
        float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9898, 78.233))) * 43758.5453);
        float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
        float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9898, 78.233))) * 43758.5453);
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 flow = vec2(uTime * 0.28, -uTime * 0.09);

        // Dual counter-drifting crisp Voronoi sparkling turquoise caustics
        float c1 = voronoiCaustic(wp * 0.34 + flow * 0.35, uTime * 1.15);
        float c2 = voronoiCaustic(wp * 0.56 - flow * 0.28 + vec2(3.7, -2.1), uTime * 0.92 + 1.8);
        float caustics = clamp(c1 * 0.78 + c2 * 0.62, 0.0, 1.4);
        float sparkle = pow(max(c1 * c2, 0.0), 1.6) * 2.4;

        // Subtle animated shoreline foam shimmer along river banks (vUv.y near 0 & 1)
        float edgeDist = min(vUv.y, 1.0 - vUv.y);
        float foamNoise = waterNoise(wp * 0.75 + vec2(uTime * 0.5, -uTime * 0.25)) * 0.6
                        + waterNoise(wp * 1.8 - vec2(uTime * 0.35, uTime * 0.4)) * 0.4;
        float foamWave = 0.08 + 0.03 * sin(wp.x * 0.45 + uTime * 2.2);
        float shoreFoam = smoothstep(foamWave + 0.06, 0.015, edgeDist - (foamNoise - 0.5) * 0.06);
        // Subtle foam trace beside bridge flanks (x near +-5.2)
        float bridgeEdge = abs(abs(wp.x) - 5.2);
        float pierFoam = smoothstep(1.35, 0.12, bridgeEdge) * smoothstep(0.32, 0.78, foamNoise) * 0.55;
        float foam = clamp(shoreFoam * (0.45 + 0.55 * foamNoise) + pierFoam, 0.0, 1.0);

        // Interactive concentric ripple rings with crisp bright crests + dark inner troughs
        float rippleRing = 0.0;
        float rippleTrough = 0.0;
        for (int i = 0; i < 8; i++) {
          float age = uTime - uRipples[i].w;
          if (age > 0.0 && age < 2.8) {
            float dist = length(wp - uRipples[i].xz);
            float radius = age * 4.4;
            float fade = pow(max(1.0 - age / 2.8, 0.0), 1.25);
            float d1 = dist - radius;
            float d2 = dist - (radius - 1.15);
            float d3 = dist - (radius - 2.2);
            rippleRing += (exp(-d1 * d1 * 11.0) * 1.25
                         + exp(-d2 * d2 * 13.0) * 0.72
                         + exp(-d3 * d3 * 16.0) * 0.38) * fade;
            rippleTrough += exp(-(d1 + 0.38) * (d1 + 0.38) * 14.0) * fade * 0.35;
          }
        }

        // Animated water normal perturbation for sunlit specular glint
        vec2 nOff = vec2(
          sin(wp.x * 0.9 + uTime * 1.7) * cos(wp.y * 0.8 - uTime * 1.3),
          cos(wp.x * 0.7 - uTime * 1.4) * sin(wp.y * 1.0 + uTime * 1.5)
        ) * 0.09;
        vec3 N = normalize(vec3(nOff.x, 1.0, nOff.y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(vec3(0.45, 0.68, -0.55));
        vec3 H = normalize(sunDir + V);
        float sunSpec = pow(max(dot(N, H), 0.0), 110.0) * 0.85;

        // Fresnel grazing opacity so planar reflection shines cleanly beneath!
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.4);
        vec3 waterCol = mix(uDeep, uShallow, clamp(caustics * 0.48 + fresnel * 0.42, 0.0, 1.0));
        waterCol *= (1.0 - clamp(rippleTrough, 0.0, 0.42));
        waterCol += vec3(0.55, 0.98, 0.96) * caustics * 0.48;
        waterCol += vec3(0.92, 1.0, 1.0) * (sparkle * 0.52 + rippleRing * 1.05);
        waterCol += vec3(0.88, 0.98, 0.99) * foam * 0.68;
        waterCol += vec3(1.0, 0.93, 0.76) * sunSpec;

        // Soft fade at far river ends (vUv.x near 0 and 1)
        float endFade = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        float alpha = clamp(0.30 + fresnel * 0.28 + caustics * 0.16 + foam * 0.34 + rippleRing * 0.45 + sunSpec * 0.35, 0.26, 0.88) * endFade;
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Animated Boiling Lava Gorge GLSL Shader.
 * Renders dark floating obsidian crust islands cracked open by roaring molten orange-gold fBM veins!
 */
export function createBoilingLavaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Subtle rolling magma heave
        p.z += sin(p.x * 0.11 + uTime * 0.7) * 0.14 + cos(p.y * 0.13 - uTime * 0.55) * 0.14;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2D(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 p = vWorldPos.xz * 0.115;
        float t = uTime * 0.22;

        // Domain-warped flow for thick viscous magma currents
        vec2 warp = vec2(
          fbm(p + vec2(t * 0.6, -t * 0.35)),
          fbm(p + vec2(-t * 0.42, t * 0.55) + vec2(5.2, 1.3))
        );
        float n = fbm(p * 1.18 + warp * 1.45 - vec2(t * 0.25, t * 0.12));

        // Sharp crust crack ridges where bright molten veins burst between floating obsidian plates
        float ridge = 1.0 - abs(n * 2.0 - 1.0);
        float crack = pow(max(ridge, 0.0), 3.6);

        // Secondary fine spiderweb fissures across cooling crust
        float n2 = fbm(p * 2.8 - warp * 0.7 + vec2(t * 0.3, t * 0.18));
        float fineCrack = pow(max(1.0 - abs(n2 * 2.0 - 1.0), 0.0), 5.0) * 0.85;

        // Pulsing boiling heat swell & localized incandescent bubbles
        float pulse = 0.84 + 0.22 * sin(uTime * 1.9 + n * 8.0 + warp.x * 4.0);
        float bubble = pow(max(noise2D(vWorldPos.xz * 0.42 + vec2(uTime * 0.35, -uTime * 0.28)), 0.0), 8.0) * 0.9;

        float heat = clamp((crack * 1.25 + fineCrack * 0.65 + bubble * 0.55) * pulse, 0.0, 1.35);

        // Obsidian crust -> charred crimson -> roaring orange -> molten gold -> white-yellow core
        vec3 obsidian = vec3(0.055, 0.025, 0.022);
        vec3 crimson  = vec3(0.48, 0.055, 0.015);
        vec3 orange   = vec3(1.0, 0.28, 0.025);
        vec3 gold     = vec3(1.0, 0.76, 0.16);
        vec3 core     = vec3(1.0, 0.96, 0.72);

        vec3 col = mix(obsidian, crimson, smoothstep(0.05, 0.30, heat));
        col = mix(col, orange, smoothstep(0.28, 0.58, heat));
        col = mix(col, gold, smoothstep(0.56, 0.88, heat));
        col = mix(col, core, smoothstep(0.86, 1.18, heat));

        // Subtle hot rim sheen on cooled obsidian plates
        float crustGlow = smoothstep(0.18, 0.02, heat) * pow(max(warp.y, 0.0), 2.5) * 0.08;
        col += vec3(0.75, 0.16, 0.04) * crustGlow;

        // Gentle atmospheric smoky fade at distant gorge walls
        float edgeFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x)
                       * smoothstep(0.0, 0.10, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        float camDist = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(55.0, 155.0, camDist);
        col = mix(col, vec3(0.16, 0.07, 0.06), max(fogF * 0.6, (1.0 - edgeFade) * 0.75));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Animated Waving Cloth War Banner Shader (pinned at top edge uv.y == 1.0).
 */
export function createClothBannerMaterial(
  baseHex = 0x9b2226,
  trimHex = 0xeab308,
  phase = 0.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(baseHex) },
      uTrim: { value: new THREE.Color(trimHex) },
      uPhase: { value: phase },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec3 p = position;
        // Pin top edge (uv.y == 1.0) so banner hangs solidly from crossbar
        float hang = clamp(1.0 - uv.y, 0.0, 1.0);
        float gust = sin(uTime * 2.4 + uPhase - hang * 4.5 + p.x * 1.3) * 0.24
                   + sin(uTime * 4.1 + uPhase * 1.7 - hang * 7.2) * 0.07;
        float swayX = cos(uTime * 1.5 + uPhase - hang * 2.5) * 0.08;
        p.z += gust * hang * hang;
        p.x += swayX * hang;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vec3 approxN = normalize(vec3(cos(uTime * 2.4 + uPhase - hang * 4.5) * 0.28 * hang, 0.0, 1.0));
        vNormalW = normalize(mat3(modelMatrix) * approxN);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uTrim;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        // Swallowtail notch cutout along bottom center
        float notch = 0.20 * (1.0 - abs(vUv.x - 0.5) * 2.0);
        if (vUv.y < notch) discard;

        // Crisp woven border trim + central arcane diamond emblem
        float borderX = smoothstep(0.08, 0.10, vUv.x) * smoothstep(0.92, 0.90, vUv.x);
        float borderY = smoothstep(notch + 0.04, notch + 0.065, vUv.y) * smoothstep(0.97, 0.94, vUv.y);
        float isBorder = 1.0 - borderX * borderY;

        vec2 dUv = vec2((vUv.x - 0.5) * 1.65, (vUv.y - 0.58) * 1.1);
        float diamond = abs(dUv.x) + abs(dUv.y);
        float emblem = smoothstep(0.30, 0.27, diamond) * smoothstep(0.16, 0.19, diamond)
                     + smoothstep(0.10, 0.08, diamond);
        float goldMask = clamp(isBorder * 0.9 + emblem * 0.95, 0.0, 1.0);

        float weave = 0.93 + 0.07 * sin(vUv.x * 70.0) * sin(vUv.y * 120.0);
        vec3 col = mix(uBase * weave, uTrim, goldMask);

        vec3 N = normalize(vNormalW);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 sun = normalize(vec3(0.45, 0.75, 0.45));
        float ndl = max(dot(N, sun), 0.0);
        float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.5);
        col = col * (0.58 + ndl * 0.52) + uTrim * rim * 0.22 * (0.35 + goldMask * 0.65);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Animated Flickering Flame Cone Shader for iron braziers and torches.
 */
export function createFlameShaderMaterial(
  innerHex = 0xfff5c0,
  outerHex = 0xff6b24,
  phase = 0.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: new THREE.Color(innerHex) },
      uOuter: { value: new THREE.Color(outerHex) },
      uPhase: { value: phase },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        p.x += sin(uTime * 8.5 + uPhase + h * 5.0) * 0.12 * h * h;
        p.z += cos(uTime * 7.2 + uPhase * 1.4 + h * 4.5) * 0.10 * h * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uInner;
      uniform vec3 uOuter;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        float h = clamp(vUv.y, 0.0, 1.0);
        float tongue = 0.5 + 0.5 * sin(vUv.x * 18.8495 + uTime * 9.0 + uPhase) * cos(h * 7.0 - uTime * 11.0);
        float core = smoothstep(0.92, 0.08, h + tongue * 0.16);
        vec3 col = mix(uOuter, uInner, pow(max(1.0 - h, 0.0), 1.8));
        float alpha = smoothstep(0.0, 0.15, h) * smoothstep(1.0, 0.25, h + tongue * 0.12) * (0.65 + core * 0.45);
        gl_FragColor = vec4(col * (1.1 + core * 0.45), clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Backlit Leaf Translucency + Multi-Harmonic Wind Sway foliage shader for Whispering Grove canopies.
 */
export function createLeafTranslucencyMaterial(
  baseHex = 0x16654e,
  transHex = 0x7effc7,
  sunDir = new THREE.Vector3(-0.4, 0.75, 0.5).normalize()
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(baseHex) },
      uTrans: { value: new THREE.Color(transHex) },
      uSunDir: { value: sunDir.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vCrownY;
      void main() {
        vec3 p = position;
        vCrownY = clamp(p.y * 0.25 + 0.5, 0.0, 1.0);
        vec4 wp0 = modelMatrix * vec4(p, 1.0);
        float sway = (sin(uTime * 1.45 + wp0.x * 0.35 + wp0.z * 0.28) * 0.18
                    + sin(uTime * 2.8 + wp0.x * 0.9 - wp0.z * 0.7) * 0.06)
                    * smoothstep(-1.2, 2.2, p.y);
        p.x += sway;
        p.z += sway * 0.65;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uTrans;
      uniform vec3 uSunDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vCrownY;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uSunDir), 0.0);
        float dapple = 0.85 + 0.18 * sin(vWorldPos.x * 1.4 + vWorldPos.y * 1.9) * cos(vWorldPos.z * 1.3);
        // Backlit subsurface leaf translucency + crown height gradient!
        vec3 backDir = normalize(uSunDir + N * 0.35);
        float trans = pow(clamp(dot(V, -backDir), 0.0, 1.0), 2.8) * 0.92;
        float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.8);
        vec3 shadeBase = uBase * mix(0.62, 1.24, vCrownY) * dapple;
        vec3 col = shadeBase * (0.48 + ndl * 0.78) + uTrans * (trans * 0.88 + fresnel * 0.36 + vCrownY * 0.12);
        float camDist = length(cameraPosition - vWorldPos);
        float fogF = smoothstep(55.0, 165.0, camDist);
        col = mix(col, vec3(0.11, 0.22, 0.24), fogF * 0.38);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Wrap-lighting Subsurface Scattering (SSS) + Fresnel rim glow shader for crystals, mushrooms & arcane relics.
 */
export function createSSSCrystalMaterial(
  baseHex = 0x10b981,
  sssHex = 0x99f6e4
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(baseHex) },
      uSSS: { value: new THREE.Color(sssHex) },
      uTime: { value: 0 },
      uLightDir: { value: new THREE.Vector3(0.4, 0.8, 0.35).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uSSS;
      uniform float uTime;
      uniform vec3 uLightDir;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float wrap = clamp((dot(N, uLightDir) + 0.55) / 1.55, 0.0, 1.0);
        float scatter = pow(clamp(dot(V, -uLightDir + N * 0.4), 0.0, 1.0), 2.1);
        float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0), 2.3);
        float veins = 0.85 + 0.15 * sin(vWorldPos.y * 5.0 + vWorldPos.x * 3.0 - uTime * 1.8);
        float pulse = 0.88 + sin(uTime * 2.4 + vWorldPos.x * 0.8 + vWorldPos.z * 0.6) * 0.14;
        vec3 col = uBase * (0.48 + wrap * 0.88) * veins + uSSS * (scatter * 0.85 + rim * 1.02) * pulse;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Volumetric Crepuscular God Ray light shaft shader.
 */
export function createGodRayMaterial(colorHex = 0xffdca0, opacity = 0.16): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float edge = pow(abs(dot(normalize(vNormalW), V)), 1.75);
        float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float shimmer = 0.68 + 0.32 * sin(vUv.x * 16.0 + uTime * 0.55) * cos(vUv.y * 5.0 - uTime * 0.35);
        gl_FragColor = vec4(uColor, edge * vert * shimmer * uOpacity);
      }
    `,
  });
}

/**
 * Fresnel Rim Light aura shell for hero, bosses, and mystical relics.
 */
export function createFresnelRimMaterial(colorHex = 0xfcd34d, power = 2.6, intensity = 0.85): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uPower: { value: power },
      uIntensity: { value: intensity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rim = pow(max(1.0 - max(dot(normalize(vNormalW), V), 0.0), 0.0), uPower);
        gl_FragColor = vec4(uColor, rim * uIntensity);
      }
    `,
  });
}

/**
 * Post-processing Heat Haze Distortion & Subtle Focus Grading ShaderPass.
 * Gentle & crystal-clear at low uHeat; tasteful volcanic shimmer when uHeat rises.
 */
export const HeatHazeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uHeat: { value: 0.0 },      // 0..1 intensity (boosts in Citadel & on explosions/meteors!)
    uSlowMo: { value: 0.0 },    // 0..1 crisp focus desat/edge tint
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uHeat;
    uniform float uSlowMo;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      // Smooth ramp so low uHeat remains ultra-crisp and never blurry
      float effHeat = smoothstep(0.08, 1.0, clamp(uHeat, 0.0, 1.0));
      if (effHeat > 0.002) {
        float mask = smoothstep(0.92, 0.16, uv.y) * smoothstep(0.0, 0.14, uv.y);
        float waveX = sin(uv.y * 38.0 - uTime * 6.5 + uv.x * 11.0) * 0.0019 * effHeat * mask;
        float waveY = cos(uv.x * 30.0 - uTime * 5.2 + uv.y * 6.0) * 0.00095 * effHeat * mask;
        uv.x = clamp(uv.x + waveX, 0.001, 0.999);
        uv.y = clamp(uv.y + waveY, 0.001, 0.999);
      }
      vec4 col = texture2D(tDiffuse, uv);
      // Subtle warm atmospheric tint on intense heat
      if (effHeat > 0.2) {
        vec2 c = uv - 0.5;
        float vig = smoothstep(0.32, 0.85, dot(c, c) * 2.1);
        col.rgb = mix(col.rgb, col.rgb * vec3(1.06, 0.97, 0.90), vig * effHeat * 0.28);
      }
      // Subtle cool focus slow-mo grading
      if (uSlowMo > 0.01) {
        float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        vec3 graded = mix(col.rgb, vec3(lum) * vec3(0.82, 0.92, 1.15), uSlowMo * 0.34);
        col.rgb = graded;
      }
      gl_FragColor = col;
    }
  `,
};
