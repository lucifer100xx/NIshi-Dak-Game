import * as THREE from 'three';
import { EffectiveGraphicsQuality } from '../game/types';
import { ProceduralTextureSet } from './ProceduralTextures';

export type WaterStyle = 'river' | 'pond' | 'creek' | 'cellar';

export interface WaterSurfaceOptions {
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
  waterY: number;
  style: WaterStyle;
  quality?: EffectiveGraphicsQuality;
  isLowGraphics?: boolean;
  waveAmplitude?: number;
  flowSpeed?: number;
  /** Optional Z coordinates of near/far banks for natural shallow-water tint & bank foam */
  nearBankZ?: number;
  farBankZ?: number;
  /** Optional X coordinate of eastern/western shoreline for shallow foam */
  shoreX?: number;
  skyReflectColor?: number;
  opacity?: number;
}

export interface WaterSurfaceHandle {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  waveAmplitude: number;
  flowSpeed: number;
  waterY: number;
  update: (time: number, windStrength?: number, rainIntensity?: number, skyColor?: THREE.Color) => void;
}

/**
 * Deterministic Bangladeshi river/pond wave height function shared by both the GPU vertex shader
 * and CPU physics (wooden boat pitch/roll/heave, floating leaves, ducks, wake, oar splashes).
 */
export function sampleWaterHeight(
  worldX: number,
  worldZ: number,
  time: number,
  amplitude = 0.055,
  flowSpeed = 0.72,
): number {
  const t = time * flowSpeed;
  const w1 = Math.sin(worldX * 0.28 + t * 1.45 + worldZ * 0.14) * 0.52;
  const w2 = Math.cos(worldZ * 0.36 - t * 1.15 + worldX * 0.11) * 0.30;
  const w3 = Math.sin((worldX - worldZ) * 0.58 + t * 2.15) * 0.18;
  return (w1 + w2 + w3) * amplitude;
}

export interface BoatWavePose {
  y: number;
  pitch: number; // rotation around Z (bow/stern along X)
  roll: number;  // rotation around X (port/starboard along Z)
}

/**
 * Samples 4 hull points (bow, stern, port, starboard) against sampleWaterHeight for believable boat buoyancy.
 * Reuses `out` to avoid per-frame allocations.
 */
export function sampleBoatWavePose(
  boatX: number,
  boatZ: number,
  time: number,
  waterY: number,
  amplitude = 0.058,
  flowSpeed = 0.75,
  halfLen = 1.9,
  halfBeam = 0.55,
  out: BoatWavePose = { y: 0, pitch: 0, roll: 0 },
): BoatWavePose {
  const hBow = sampleWaterHeight(boatX + halfLen, boatZ, time, amplitude, flowSpeed);
  const hStern = sampleWaterHeight(boatX - halfLen, boatZ, time, amplitude, flowSpeed);
  const hPort = sampleWaterHeight(boatX, boatZ - halfBeam, time, amplitude, flowSpeed);
  const hStbd = sampleWaterHeight(boatX, boatZ + halfBeam, time, amplitude, flowSpeed);
  const hAvg = (hBow + hStern + hPort + hStbd) * 0.25;

  out.y = waterY + hAvg;
  // Subtle damped pitch & roll suited for a heavy wooden country boat (নৌকা)
  out.pitch = Math.atan2(hBow - hStern, halfLen * 2) * 0.72;
  out.roll = Math.atan2(hPort - hStbd, halfBeam * 2) * 0.62;
  return out;
}

const STYLE_DEFAULTS: Record<
  WaterStyle,
  {
    shallowColor: number;
    deepColor: number;
    skyReflect: number;
    foamColor: number;
    roughness: number;
    metalness: number;
    waveAmp: number;
    flowSpeed: number;
    rippleScale: number;
  }
> = {
  // Authentic Bangladeshi freshwater river: muddy olive-brown shallows -> deep slate-teal channel
  river: {
    shallowColor: 0x3f4e3c,
    deepColor: 0x162a31,
    skyReflect: 0x8ea3b0,
    foamColor: 0xc2cbc4,
    roughness: 0.14,
    metalness: 0.28,
    waveAmp: 0.058,
    flowSpeed: 0.82,
    rippleScale: 0.24,
  },
  // Still village / moonlit pond: dark mossy green-indigo, mirror-like Fresnel
  pond: {
    shallowColor: 0x223830,
    deepColor: 0x0a1c26,
    skyReflect: 0x5c7c96,
    foamColor: 0x8fa8ad,
    roughness: 0.08,
    metalness: 0.42,
    waveAmp: 0.022,
    flowSpeed: 0.38,
    rippleScale: 0.34,
  },
  // Storm monsoon creek/canal: choppy faster current
  creek: {
    shallowColor: 0x2a3c35,
    deepColor: 0x0c1e2a,
    skyReflect: 0x4c6b86,
    foamColor: 0xa4bbc7,
    roughness: 0.13,
    metalness: 0.36,
    waveAmp: 0.072,
    flowSpeed: 1.35,
    rippleScale: 0.30,
  },
  // Dark standing rainwater inside ruined Zamindar mansion cellar
  cellar: {
    shallowColor: 0x13222b,
    deepColor: 0x07111a,
    skyReflect: 0x3b5266,
    foamColor: 0x627785,
    roughness: 0.07,
    metalness: 0.52,
    waveAmp: 0.008,
    flowSpeed: 0.22,
    rippleScale: 0.45,
  },
};

/**
 * Builds a PBR-compatible realistic Bangladeshi water surface using MeshStandardMaterial + onBeforeCompile.
 * Preserves full Three.js lighting, shadows, lantern reflections, and FogExp2 while adding:
 * - Multi-layered wave displacement synced with sampleWaterHeight()
 * - Dual scrolling directional normal/ripple perturbation
 * - Physically plausible Schlick Fresnel sky/cloud reflection
 * - Muddy freshwater shallow-to-deep color variation & gentle bank shoreline foam
 * - Lightweight fallback on Low graphics preset
 */
export function createWaterSurface(
  textures: ProceduralTextureSet,
  options: WaterSurfaceOptions,
): WaterSurfaceHandle {
  const quality: EffectiveGraphicsQuality =
    options.quality ?? (options.isLowGraphics ? 'low' : 'high');
  const preset = STYLE_DEFAULTS[options.style];
  const waveAmp = options.waveAmplitude ?? preset.waveAmp;
  const flowSpeed = options.flowSpeed ?? preset.flowSpeed;

  const isLow = quality === 'low';
  const segScale =
    quality === 'low' ? 0 : quality === 'medium' ? 0.42 : quality === 'high' ? 0.68 : 0.95;

  const segX = isLow ? 1 : Math.max(12, Math.min(96, Math.round(options.width * segScale)));
  const segZ = isLow ? 1 : Math.max(10, Math.min(64, Math.round(options.depth * segScale)));

  const geo = new THREE.PlaneGeometry(options.width, options.depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  // Clone repeating normal/ripple textures cleanly without mutating shared base textures
  const waterNormal = textures.waterNormal.clone();
  waterNormal.needsUpdate = true;
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(
    Math.max(4, Math.round(options.width * 0.16)),
    Math.max(4, Math.round(options.depth * 0.16)),
  );

  const waterRipple = textures.waterRipple.clone();
  waterRipple.needsUpdate = true;
  waterRipple.wrapS = THREE.RepeatWrapping;
  waterRipple.wrapT = THREE.RepeatWrapping;
  waterRipple.repeat.set(
    Math.max(3, Math.round(options.width * 0.12)),
    Math.max(3, Math.round(options.depth * 0.12)),
  );

  const uniforms = {
    uTime: { value: 0 },
    uWaveAmp: { value: waveAmp },
    uFlowSpeed: { value: flowSpeed },
    uWind: { value: 0.7 },
    uRain: { value: 0.0 },
    uShallowColor: { value: new THREE.Color(preset.shallowColor) },
    uDeepColor: { value: new THREE.Color(preset.deepColor) },
    uSkyReflect: { value: new THREE.Color(options.skyReflectColor ?? preset.skyReflect) },
    uFoamColor: { value: new THREE.Color(preset.foamColor) },
    uNearBankZ: { value: options.nearBankZ ?? 9999 },
    uFarBankZ: { value: options.farBankZ ?? -9999 },
    uShoreX: { value: options.shoreX ?? 9999 },
    uRippleScale: { value: preset.rippleScale },
  };

  const material = new THREE.MeshStandardMaterial({
    map: isLow ? waterRipple : null,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(isLow ? 0.55 : 0.72, isLow ? 0.55 : 0.72),
    color: preset.deepColor,
    roughness: preset.roughness,
    metalness: preset.metalness,
    transparent: options.opacity !== undefined && options.opacity < 0.99,
    opacity: options.opacity ?? 1.0,
  });

  if (!isLow) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uWaveAmp;
        uniform float uFlowSpeed;
        uniform float uWind;
        varying vec3 vWaterWorld;
        varying float vWaveHeight;
        ` +
        shader.vertexShader
          .replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vec3 wPos0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
            float wt = uTime * uFlowSpeed;
            float dynAmp = uWaveAmp * (0.82 + clamp(uWind, 0.0, 2.2) * 0.24);
            float w1 = sin(wPos0.x * 0.28 + wt * 1.45 + wPos0.z * 0.14) * 0.52;
            float w2 = cos(wPos0.z * 0.36 - wt * 1.15 + wPos0.x * 0.11) * 0.30;
            float w3 = sin((wPos0.x - wPos0.z) * 0.58 + wt * 2.15) * 0.18;
            float waveH = (w1 + w2 + w3) * dynAmp;
            transformed.y += waveH;
            vWaveHeight = waveH;
            vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
            `,
          )
          .replace(
            '#include <beginnormal_vertex>',
            `
            #include <beginnormal_vertex>
            vec3 wnPos = (modelMatrix * vec4(position, 1.0)).xyz;
            float wnt = uTime * uFlowSpeed;
            float wnAmp = uWaveAmp * (0.82 + clamp(uWind, 0.0, 2.2) * 0.24);
            float dHx = (
              cos(wnPos.x * 0.28 + wnt * 1.45 + wnPos.z * 0.14) * 0.52 * 0.28 -
              sin(wnPos.z * 0.36 - wnt * 1.15 + wnPos.x * 0.11) * 0.30 * 0.11 +
              cos((wnPos.x - wnPos.z) * 0.58 + wnt * 2.15) * 0.18 * 0.58
            ) * wnAmp;
            float dHz = (
              cos(wnPos.x * 0.28 + wnt * 1.45 + wnPos.z * 0.14) * 0.52 * 0.14 -
              sin(wnPos.z * 0.36 - wnt * 1.15 + wnPos.x * 0.11) * 0.30 * 0.36 -
              cos((wnPos.x - wnPos.z) * 0.58 + wnt * 2.15) * 0.18 * 0.58
            ) * wnAmp;
            objectNormal = normalize(vec3(-dHx * 2.1, 1.0, -dHz * 2.1));
            `,
          );

      shader.fragmentShader =
        `
        uniform float uTime;
        uniform float uFlowSpeed;
        uniform float uWind;
        uniform float uRain;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        uniform vec3 uSkyReflect;
        uniform vec3 uFoamColor;
        uniform float uNearBankZ;
        uniform float uFarBankZ;
        uniform float uShoreX;
        uniform float uRippleScale;
        varying vec3 vWaterWorld;
        varying float vWaveHeight;

        float wHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float wNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
            mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        ` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
            #include <color_fragment>
            // Bank proximity determines muddy shallow green-brown vs deep slate-teal channel
            float dNear = abs(vWaterWorld.z - uNearBankZ);
            float dFar = abs(vWaterWorld.z - uFarBankZ);
            float dShoreX = abs(vWaterWorld.x - uShoreX);
            float bankDist = min(min(dNear, dFar), dShoreX);
            float shallowMask = 1.0 - smoothstep(0.6, 7.2, bankDist);

            // Organic silt/current swirl in freshwater
            float tFlow = uTime * uFlowSpeed;
            float silt = wNoise(vWaterWorld.xz * uRippleScale + vec2(tFlow * 0.35, tFlow * 0.12));
            float fineRipple = wNoise(vWaterWorld.xz * (uRippleScale * 3.1) - vec2(tFlow * 0.55, -tFlow * 0.28));
            float crest = smoothstep(0.012, 0.055, vWaveHeight);

            vec3 waterCol = mix(uDeepColor, uShallowColor, clamp(shallowMask * 0.85 + silt * 0.26, 0.0, 1.0));
            waterCol *= (0.86 + fineRipple * 0.26);

            // Subtle shoreline lapping foam & wind wave crests
            float shoreWave = sin(bankDist * 4.5 - uTime * 2.2 + silt * 4.0) * 0.5 + 0.5;
            float foamMask = (1.0 - smoothstep(0.0, 1.85, bankDist)) * smoothstep(0.42, 0.85, shoreWave * (0.65 + silt * 0.5));
            foamMask += crest * clamp(uWind * 0.16, 0.0, 0.22) * smoothstep(0.55, 0.9, fineRipple);

            // Raindrop surface micro-shimmer
            if (uRain > 0.05) {
              float rainCell = wNoise(floor(vWaterWorld.xz * 2.2) + floor(uTime * 7.5));
              float rainSpark = smoothstep(0.84, 0.99, rainCell) * uRain * 0.26;
              foamMask += rainSpark;
            }

            waterCol = mix(waterCol, uFoamColor, clamp(foamMask * 0.52, 0.0, 0.55));
            diffuseColor.rgb = waterCol;
            `,
          )
          .replace(
            '#include <dithering_fragment>',
            `
            // Schlick Fresnel sky & cloud reflection blended smoothly onto water surface
            vec3 viewDirW = normalize(cameraPosition - vWaterWorld);
            vec3 rippleN = normalize(vec3(
              (wNoise(vWaterWorld.xz * 0.95 + vec2(uTime * 0.52, 0.0)) - 0.5) * 0.18,
              1.0,
              (wNoise(vWaterWorld.xz * 1.15 - vec2(0.0, uTime * 0.44)) - 0.5) * 0.18
            ));
            float ndv = clamp(dot(rippleN, viewDirW), 0.0, 1.0);
            float fresnel = 0.05 + 0.82 * pow(1.0 - ndv, 3.6);
            // Soft cloud shimmer across reflected sky
            float cloudRefl = wNoise(vWaterWorld.xz * 0.08 + vec2(uTime * 0.04, 0.0));
            vec3 reflCol = uSkyReflect * (0.78 + cloudRefl * 0.42);
            gl_FragColor.rgb = mix(gl_FragColor.rgb, reflCol, clamp(fresnel * 0.62, 0.0, 0.65));
            #include <dithering_fragment>
            `,
          );
    };
    material.customProgramCacheKey = () => `nishi_water_v53_${options.style}_${quality}`;
  }

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(options.centerX, options.waterY, options.centerZ);
  mesh.receiveShadow = true;

  const update = (
    time: number,
    windStrength = 0.7,
    rainIntensity = 0.0,
    skyColor?: THREE.Color,
  ) => {
    uniforms.uTime.value = time;
    uniforms.uWind.value = windStrength;
    uniforms.uRain.value = rainIntensity;
    if (skyColor) {
      uniforms.uSkyReflect.value.copy(skyColor);
    }
    // Dual scrolling normal map for fine sunlit / moonlit surface glints
    waterNormal.offset.set(time * 0.022 * flowSpeed, time * 0.011 * flowSpeed);
    if (isLow) {
      waterRipple.offset.set(time * 0.018 * flowSpeed, -time * 0.009 * flowSpeed);
    }
  };

  return {
    mesh,
    material,
    waveAmplitude: waveAmp,
    flowSpeed,
    waterY: options.waterY,
    update,
  };
}

export interface WaterAccentSystem {
  group: THREE.Group;
  update: (dt: number, time: number, waterAmp: number, flowSpeed: number) => void;
}

/**
 * Adds gentle fish/insect surface ripples & drifting leaves/twigs onto a Bangladeshi river or pond.
 */
export function createWaterAccents(
  textures: ProceduralTextureSet,
  options: {
    xMin: number;
    xMax: number;
    zMin: number;
    zMax: number;
    waterY: number;
    rippleCount?: number;
    debrisCount?: number;
  },
): WaterAccentSystem {
  const group = new THREE.Group();
  const rippleCount = options.rippleCount ?? 8;
  const debrisCount = options.debrisCount ?? 14;

  // 1. Expanding fish/surface ripple rings
  const ripples: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    life: number;
    maxScale: number;
    baseX: number;
    baseZ: number;
  }> = [];

  const ringGeo = new THREE.RingGeometry(0.14, 0.22, 20);
  ringGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < rippleCount; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbcd0d6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    const bx = options.xMin + ((i * 37.3) % 100) * 0.01 * (options.xMax - options.xMin);
    const bz = options.zMin + ((i * 61.7) % 100) * 0.01 * (options.zMax - options.zMin);
    mesh.position.set(bx, options.waterY + 0.04, bz);
    group.add(mesh);
    ripples.push({
      mesh,
      mat,
      age: (i / rippleCount) * 4.2,
      life: 2.2 + (i % 4) * 0.65,
      maxScale: 2.2 + (i % 3) * 1.1,
      baseX: bx,
      baseZ: bz,
    });
  }

  // 2. Floating fallen leaves & tiny twigs riding the river current
  const debris: Array<{
    mesh: THREE.Mesh;
    x: number;
    z: number;
    speedMult: number;
    spin: number;
  }> = [];
  const leafGeo = new THREE.PlaneGeometry(0.24, 0.14);
  leafGeo.rotateX(-Math.PI / 2);
  const leafMat = new THREE.MeshStandardMaterial({
    map: textures.fallingLeaf,
    alphaTest: 0.3,
    roughness: 0.55,
    color: 0x6f7c4a,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < debrisCount; i++) {
    const m = new THREE.Mesh(leafGeo, leafMat);
    const x = options.xMin + (((i * 29.1) % 100) / 100) * (options.xMax - options.xMin);
    const z = options.zMin + (((i * 53.7) % 100) / 100) * (options.zMax - options.zMin);
    m.scale.setScalar(0.75 + (i % 4) * 0.28);
    m.rotation.y = i * 1.4;
    group.add(m);
    debris.push({
      mesh: m,
      x,
      z,
      speedMult: 0.25 + (i % 5) * 0.08,
      spin: (i % 2 === 0 ? 1 : -1) * (0.18 + (i % 3) * 0.08),
    });
  }

  return {
    group,
    update(dt, time, waterAmp, flowSpeed) {
      for (let i = 0; i < ripples.length; i++) {
        const r = ripples[i];
        r.age += dt;
        if (r.age >= r.life) {
          r.age = 0;
          r.baseX = options.xMin + Math.random() * (options.xMax - options.xMin);
          r.baseZ = options.zMin + Math.random() * (options.zMax - options.zMin);
        }
        const p = r.age / r.life;
        const wy = options.waterY + sampleWaterHeight(r.baseX, r.baseZ, time, waterAmp, flowSpeed) + 0.032;
        r.mesh.position.set(r.baseX, wy, r.baseZ);
        const s = 0.5 + p * r.maxScale;
        r.mesh.scale.set(s, 1, s);
        r.mat.opacity = Math.sin(p * Math.PI) * 0.28;
      }

      const spanX = options.xMax - options.xMin;
      for (let i = 0; i < debris.length; i++) {
        const d = debris[i];
        d.x += dt * flowSpeed * d.speedMult * 0.45;
        if (d.x > options.xMax) d.x -= spanX;
        const wy = options.waterY + sampleWaterHeight(d.x, d.z, time, waterAmp, flowSpeed) + 0.028;
        d.mesh.position.set(d.x, wy, d.z + Math.sin(time * 0.6 + i) * 0.08);
        d.mesh.rotation.y += dt * d.spin;
      }
    },
  };
}

export interface BoatWakeHandle {
  group: THREE.Group;
  triggerOarSplash: (worldX: number, worldY: number, worldZ: number) => void;
  update: (
    dt: number,
    time: number,
    boatX: number,
    boatZ: number,
    boatSpeed: number,
    waterY: number,
    waterAmp: number,
    flowSpeed: number,
  ) => void;
}

/**
 * Dynamic V-shaped stern wake, hull side ripples, and pooled oar-entry splash droplets for the wooden riverboat.
 */
export function createBoatWakeSystem(textures: ProceduralTextureSet): BoatWakeHandle {
  const group = new THREE.Group();

  // 1. V-wake foaming arms behind the boat
  const wakeMat = new THREE.MeshBasicMaterial({
    map: textures.splashRing,
    color: 0xd0dce0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  const wakeRingGeo = new THREE.PlaneGeometry(1.1, 0.52);
  wakeRingGeo.rotateX(-Math.PI / 2);

  const wakeTrail: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    age: number;
    life: number;
    vx: number;
    vz: number;
  }> = [];

  for (let i = 0; i < 16; i++) {
    const m = wakeMat.clone();
    m.opacity = 0;
    const mesh = new THREE.Mesh(wakeRingGeo, m);
    mesh.position.set(-999, -5, 0);
    group.add(mesh);
    wakeTrail.push({
      mesh,
      mat: m,
      age: 99,
      life: 1.8,
      vx: 0,
      vz: 0,
    });
  }
  let wakeCursor = 0;
  let wakeSpawnAccum = 0;

  // 2. Pooled oar splash water droplets + impact ring
  const dropletGeo = new THREE.SphereGeometry(0.036, 5, 4);
  const dropletMat = new THREE.MeshBasicMaterial({
    color: 0xd6e6ec,
    transparent: true,
    opacity: 0.78,
  });
  const droplets: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    age: number;
    life: number;
  }> = [];
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(dropletGeo, dropletMat);
    mesh.visible = false;
    group.add(mesh);
    droplets.push({ mesh, vx: 0, vy: 0, vz: 0, age: 99, life: 0.65 });
  }

  const oarRingMat = new THREE.MeshBasicMaterial({
    map: textures.splashRing,
    color: 0xdbe9ee,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const oarRing = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), oarRingMat);
  group.add(oarRing);
  let oarRingAge = 99;

  const triggerOarSplash = (worldX: number, worldY: number, worldZ: number) => {
    oarRing.position.set(worldX, worldY + 0.045, worldZ);
    oarRingAge = 0;
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      const ang = (i / droplets.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const spd = 0.55 + Math.random() * 1.15;
      d.mesh.position.set(worldX, worldY + 0.06, worldZ);
      d.vx = Math.cos(ang) * spd - 0.35;
      d.vy = 1.15 + Math.random() * 1.1;
      d.vz = Math.sin(ang) * spd;
      d.age = 0;
      d.life = 0.42 + Math.random() * 0.28;
      d.mesh.visible = true;
    }
  };

  return {
    group,
    triggerOarSplash,
    update(dt, time, boatX, boatZ, boatSpeed, waterY, waterAmp, flowSpeed) {
      // Spawn subtle trailing V-wake ripples behind bow/stern whenever boat glides
      const speedFactor = THREE.MathUtils.clamp(boatSpeed / 1.4, 0, 1.3);
      if (speedFactor > 0.12) {
        wakeSpawnAccum += dt * (2.6 + speedFactor * 3.8);
        while (wakeSpawnAccum >= 1) {
          wakeSpawnAccum -= 1;
          const w = wakeTrail[wakeCursor];
          wakeCursor = (wakeCursor + 1) % wakeTrail.length;
          const side = wakeCursor % 2 === 0 ? 1 : -1;
          w.age = 0;
          w.life = 1.45 + Math.random() * 0.55;
          w.vx = -0.35 - speedFactor * 0.25;
          w.vz = side * (0.28 + speedFactor * 0.26);
          const spawnX = boatX - 1.6 + (side > 0 ? 0.2 : -0.15);
          const spawnZ = boatZ + side * 0.46;
          const wy = waterY + sampleWaterHeight(spawnX, spawnZ, time, waterAmp, flowSpeed) + 0.04;
          w.mesh.position.set(spawnX, wy, spawnZ);
          w.mesh.rotation.y = side * 0.32;
          w.mesh.scale.set(0.6, 1, 0.55);
        }
      }

      for (let i = 0; i < wakeTrail.length; i++) {
        const w = wakeTrail[i];
        if (w.age >= w.life) continue;
        w.age += dt;
        const p = w.age / w.life;
        if (p >= 1) {
          w.mat.opacity = 0;
          continue;
        }
        w.mesh.position.x += w.vx * dt;
        w.mesh.position.z += w.vz * dt;
        w.mesh.position.y =
          waterY + sampleWaterHeight(w.mesh.position.x, w.mesh.position.z, time, waterAmp, flowSpeed) + 0.036;
        const sx = 0.7 + p * 2.1;
        const sz = 0.55 + p * 1.45;
        w.mesh.scale.set(sx, 1, sz);
        w.mat.opacity = Math.sin(p * Math.PI) * 0.28 * Math.max(0.35, speedFactor);
      }

      // Update oar impact ring
      if (oarRingAge < 1.1) {
        oarRingAge += dt;
        const p = oarRingAge / 1.1;
        if (p >= 1) {
          oarRingMat.opacity = 0;
        } else {
          const s = 0.55 + p * 2.35;
          oarRing.scale.set(s, 1, s);
          oarRingMat.opacity = (1 - p) * 0.45;
        }
      }

      // Update oar splash droplets under gravity
      for (let i = 0; i < droplets.length; i++) {
        const d = droplets[i];
        if (d.age >= d.life) continue;
        d.age += dt;
        if (d.age >= d.life) {
          d.mesh.visible = false;
          continue;
        }
        d.vy -= 5.8 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        const s = 1 - (d.age / d.life) * 0.65;
        d.mesh.scale.setScalar(s);
      }
    },
  };
}
