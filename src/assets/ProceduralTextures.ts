import * as THREE from 'three';

export interface ProceduralTextureSet {
  // Terrain & Ground PBR
  mudRoad: THREE.CanvasTexture;
  mudBump: THREE.CanvasTexture;
  mudNormal: THREE.CanvasTexture;
  mudRoughness: THREE.CanvasTexture;
  grassGround: THREE.CanvasTexture;
  grassGroundNormal: THREE.CanvasTexture;

  // Architecture & Props PBR
  corrugatedTin: THREE.CanvasTexture;
  corrugatedTinBump: THREE.CanvasTexture;
  corrugatedTinNormal: THREE.CanvasTexture;
  corrugatedTinRoughness: THREE.CanvasTexture;
  wovenBambooWall: THREE.CanvasTexture;
  wovenBambooNormal: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  bambooCulm: THREE.CanvasTexture;
  bambooCulmNormal: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  treeBarkNormal: THREE.CanvasTexture;
  strawThatch: THREE.CanvasTexture;
  strawThatchNormal: THREE.CanvasTexture;
  brickPlaster: THREE.CanvasTexture;
  mansionPlaster: THREE.CanvasTexture;
  mansionPlasterBump: THREE.CanvasTexture;
  stoneFloor: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;

  // Alpha-Tested Realistic Vegetation & Foliage
  bambooLeafCluster: THREE.CanvasTexture;
  grassBladeCluster: THREE.CanvasTexture;
  bananaLeaf: THREE.CanvasTexture;
  banyanLeafCluster: THREE.CanvasTexture;
  palmFrond: THREE.CanvasTexture;
  waterHyacinthTex: THREE.CanvasTexture;

  // Character Fabrics & Cultural Props
  gamchaCloth: THREE.CanvasTexture;
  lungiCloth: THREE.CanvasTexture;
  boatmanLungiTex: THREE.CanvasTexture;
  clothNormal: THREE.CanvasTexture;
  skinDetailNormal: THREE.CanvasTexture;
  mayaKameezTex: THREE.CanvasTexture;
  mayaDupattaTex: THREE.CanvasTexture;
  dadiSareeTex: THREE.CanvasTexture;
  femaleSareeTex: THREE.CanvasTexture;
  nishiMimicSareeTex: THREE.CanvasTexture;
  nishiStalkerSareeTex: THREE.CanvasTexture;
  nishiWraithSareeTex: THREE.CanvasTexture;
  bengaliCalendar: THREE.CanvasTexture;
  familyPhotoTex: THREE.CanvasTexture;
  zamindarPortraits: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture];

  // Atmospheric & Particle Sprites (No raw square points!)
  contactShadow: THREE.CanvasTexture;
  footprintsDecal: THREE.CanvasTexture;
  fireflyGlow: THREE.CanvasTexture;
  lanternGlow: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  fallingLeaf: THREE.CanvasTexture;
  splashRing: THREE.CanvasTexture;

  // Bengali Signboards
  teaStallSign: THREE.CanvasTexture;
  forestWarnSign: THREE.CanvasTexture;
  schoolSign: THREE.CanvasTexture;

  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates a tileable tangent-space normal map from a grayscale height canvas using a Sobel filter.
 */
function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [out, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);
  const d = dst.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      d[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return out;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function createPortraitCanvas(variant: 0 | 1 | 2): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 320);
  const bg = ctx.createRadialGradient(128, 120, 18, 128, 160, 210);
  bg.addColorStop(0, variant === 2 ? '#3e2d22' : '#2d2620');
  bg.addColorStop(1, '#0f0c0a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  ctx.strokeStyle = '#6c5331';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 232, 296);

  ctx.fillStyle = variant === 1 ? '#1a1512' : '#14110f';
  ctx.beginPath();
  ctx.ellipse(128, 280, 86, 75, 0, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = variant === 2 ? '#8f8479' : '#7b6d5e';
  ctx.beginPath();
  ctx.ellipse(128, 134, 34, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0d0b0a';
  if (variant === 0) {
    ctx.beginPath();
    ctx.arc(128, 114, 36, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(108, 148, 40, 7);
  } else if (variant === 1) {
    ctx.beginPath();
    ctx.ellipse(128, 148, 48, 68, 0, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(128, 138, 42, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b2424';
    ctx.lineWidth = 4;
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.moveTo(96 + s * 14, 96);
      ctx.lineTo(156 - s * 10, 178);
      ctx.stroke();
    }
  }

  ctx.fillStyle = variant === 2 ? '#d8e9ff' : '#181412';
  ctx.beginPath();
  ctx.arc(116, 132, 3.2, 0, Math.PI * 2);
  ctx.arc(140, 132, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    ctx.moveTo((i * 53) % 240, (i * 37) % 300);
    ctx.lineTo(((i * 53) % 240) + 28, ((i * 37) % 300) + 42);
    ctx.stroke();
  }

  ctx.fillStyle = '#c8aa7a';
  ctx.font = 'bold 18px "Noto Serif Bengali", serif';
  ctx.textAlign = 'center';
  ctx.fillText(variant === 0 ? '১৩০০ বঙ্গাব্দ' : variant === 1 ? '১৩১৮ বঙ্গাব্দ' : 'নাম মুছে ফেলা', 128, 294);
  return c;
}

/**
 * Generates high-detail RGBA alpha-tested foliage textures so bamboo, grass,
 * banana leaves, banyan canopies, palm fronds, and hyacinths look organic and natural.
 */
function createBambooLeafClusterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Delicate dark olive woody twigs branching from bottom center
  ctx.strokeStyle = '#2d3b22';
  ctx.lineCap = 'round';
  const twigs: Array<[number, number, number, number, number]> = [
    [256, 488, 256, 110, 4.5],
    [256, 390, 118, 210, 3],
    [256, 360, 396, 195, 3],
    [256, 260, 134, 118, 2.4],
    [256, 240, 378, 108, 2.4],
    [256, 310, 92, 320, 2.2],
    [256, 300, 422, 305, 2.2],
  ];
  for (const [x1, y1, x2, y2, lw] of twigs) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 24, x2, y2);
    ctx.stroke();
  }

  const drawLanceLeaf = (
    ox: number,
    oy: number,
    angle: number,
    len: number,
    wid: number,
    shade: number,
  ) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, 0, len, 0);
    const r = Math.round(28 + shade * 24);
    const gr = Math.round(52 + shade * 42);
    const b = Math.round(24 + shade * 18);
    g.addColorStop(0, `rgb(${Math.round(r * 0.72)}, ${Math.round(gr * 0.75)}, ${Math.round(b * 0.75)})`);
    g.addColorStop(0.55, `rgb(${r}, ${gr}, ${b})`);
    g.addColorStop(1, `rgb(${Math.min(130, r + 22)}, ${Math.min(145, gr + 20)}, ${b + 6})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -wid, len * 0.68, -wid * 0.62, len, 4);
    ctx.bezierCurveTo(len * 0.68, wid * 0.68, len * 0.25, wid * 0.9, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Central slender bamboo leaf vein
    ctx.strokeStyle = 'rgba(135, 168, 102, 0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.quadraticCurveTo(len * 0.5, 1, len * 0.92, 3.5);
    ctx.stroke();
    ctx.restore();
  };

  // Dense clusters of slender drooping bamboo leaves (28 leaves per card)
  const nodes: Array<[number, number]> = [
    [256, 125],
    [256, 195],
    [256, 280],
    [175, 295],
    [338, 285],
    [138, 215],
    [378, 205],
    [155, 145],
    [358, 140],
    [125, 315],
    [390, 312],
  ];
  nodes.forEach(([nx, ny], ni) => {
    const leavesAtNode = 4 + (ni % 2);
    for (let j = 0; j < leavesAtNode; j++) {
      const side = j % 2 === 0 ? -1 : 1;
      const spread = (j / leavesAtNode - 0.5) * 1.4;
      const baseAngle = side < 0 ? Math.PI - 0.55 + spread : 0.55 + spread;
      const len = 85 + hash2(ni, j) * 62;
      const wid = 11 + hash2(j, ni) * 7;
      drawLanceLeaf(nx, ny, baseAngle, len, wid, hash2(ni * 3, j * 7));
    }
  });

  return c;
}

function createGrassBladeClusterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // 22 organic overlapping slender grass blades with natural curve and earthy-green tips
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const baseX = 76 + t * 360 + (hash2(i, 1) - 0.5) * 28;
    const height = 220 + hash2(i, 2) * 255;
    const bend = (t - 0.5) * 145 + (hash2(i, 3) - 0.5) * 95;
    const width = 10 + hash2(i, 4) * 11;
    const isDry = i % 5 === 0;

    const grad = ctx.createLinearGradient(baseX, 512, baseX + bend, 512 - height);
    if (isDry) {
      grad.addColorStop(0, '#202618');
      grad.addColorStop(0.5, '#4b4727');
      grad.addColorStop(1, '#786c3d');
    } else {
      const gVar = Math.round(hash2(i, 5) * 26);
      grad.addColorStop(0, '#142113');
      grad.addColorStop(0.48, `rgb(${28 + Math.round(gVar * 0.4)}, ${56 + gVar}, ${25 + Math.round(gVar * 0.3)})`);
      grad.addColorStop(1, `rgb(${54 + Math.round(gVar * 0.5)}, ${86 + gVar}, ${38 + Math.round(gVar * 0.4)})`);
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - width * 0.5, 512);
    ctx.quadraticCurveTo(baseX + bend * 0.32 - width * 0.25, 512 - height * 0.56, baseX + bend, 512 - height);
    ctx.quadraticCurveTo(baseX + bend * 0.36 + width * 0.3, 512 - height * 0.52, baseX + width * 0.5, 512);
    ctx.closePath();
    ctx.fill();

    // Subtle blade highlight rib
    ctx.strokeStyle = isDry ? 'rgba(150,136,82,0.28)' : 'rgba(110,148,76,0.25)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(baseX, 512);
    ctx.quadraticCurveTo(baseX + bend * 0.34, 512 - height * 0.54, baseX + bend * 0.94, 512 - height * 0.94);
    ctx.stroke();
  }

  return c;
}

function createBananaLeafCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Full paddle-shaped banana leaf silhouette (base at bottom y=500, tip at top y=18)
  const leafGrad = ctx.createLinearGradient(0, 500, 0, 18);
  leafGrad.addColorStop(0, '#223e1f');
  leafGrad.addColorStop(0.45, '#2f5829');
  leafGrad.addColorStop(0.85, '#3b6a30');
  leafGrad.addColorStop(1, '#4c7232');

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(256, 504);
  ctx.bezierCurveTo(175, 472, 68, 372, 62, 224);
  ctx.bezierCurveTo(58, 108, 145, 36, 256, 16);
  ctx.bezierCurveTo(367, 36, 454, 108, 450, 224);
  ctx.bezierCurveTo(444, 372, 337, 472, 256, 504);
  ctx.closePath();
  ctx.fillStyle = leafGrad;
  ctx.fill();

  // Clip inside leaf for veins & weathering
  ctx.clip();

  // Parallel diagonal banana leaf veins radiating from central midrib
  for (let y = 38; y < 485; y += 9) {
    const shade = y % 18 === 0 ? 'rgba(130, 178, 86, 0.24)' : 'rgba(16, 32, 14, 0.22)';
    ctx.strokeStyle = shade;
    ctx.lineWidth = y % 18 === 0 ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(170, y - 6, 48, y - 22);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(342, y - 6, 464, y - 22);
    ctx.stroke();
  }

  // Subtle dark wet-monsoon blotches
  for (let i = 0; i < 16; i++) {
    const bx = 90 + hash2(i, 11) * 330;
    const by = 60 + hash2(i, 19) * 390;
    const br = 18 + hash2(i, 23) * 38;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, i % 4 === 0 ? 'rgba(72, 62, 28, 0.34)' : 'rgba(12, 24, 12, 0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Thick central pale-green midrib stem
  const ribGrad = ctx.createLinearGradient(244, 0, 268, 0);
  ribGrad.addColorStop(0, '#2a4722');
  ribGrad.addColorStop(0.5, '#6a8b48');
  ribGrad.addColorStop(1, '#26421f');
  ctx.fillStyle = ribGrad;
  ctx.beginPath();
  ctx.moveTo(246, 512);
  ctx.lineTo(253, 24);
  ctx.lineTo(259, 24);
  ctx.lineTo(266, 512);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Authentic wind-torn splits along banana leaf edges (destination-out cutouts!)
  ctx.globalCompositeOperation = 'destination-out';
  const tears: Array<[number, number, number, number]> = [
    [60, 145, 224, 175],
    [54, 248, 218, 268],
    [78, 342, 232, 360],
    [452, 118, 284, 145],
    [458, 212, 290, 232],
    [442, 314, 278, 336],
    [418, 396, 296, 412],
  ];
  for (const [x1, y1, x2, y2] of tears) {
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 8);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x1, y1 + 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  return c;
}

function createBanyanLeafClusterCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Branching dark woody twigs
  ctx.strokeStyle = '#2d241c';
  ctx.lineCap = 'round';
  const branches: Array<[number, number, number, number, number]> = [
    [256, 470, 256, 130, 8],
    [256, 355, 110, 215, 5],
    [256, 330, 405, 210, 5],
    [256, 240, 140, 105, 4],
    [256, 230, 380, 110, 4],
  ];
  for (const [x1, y1, x2, y2, w] of branches) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) * 0.5, (y1 + y2) * 0.5 + 18, x2, y2);
    ctx.stroke();
  }

  // 72 layered broad leathery oval banyan/village tree leaves with depth shading
  for (let i = 0; i < 72; i++) {
    const angle = hash2(i, 1) * Math.PI * 2;
    const rad = Math.sqrt(hash2(i, 2)) * 188;
    const cx = 256 + Math.cos(angle) * rad;
    const cy = 248 + Math.sin(angle) * rad * 0.88;
    const rx = 24 + hash2(i, 3) * 20;
    const ry = 14 + hash2(i, 4) * 11;
    const rot = angle + (hash2(i, 5) - 0.5) * 0.8;
    const layer = i / 72; // darker inside, slightly brighter outer leaves

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const r = Math.round(18 + layer * 24 + hash2(i, 6) * 10);
    const g = Math.round(36 + layer * 38 + hash2(i, 7) * 16);
    const b = Math.round(20 + layer * 16);
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(${r + 30}, ${g + 42}, ${b + 18}, 0.35)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.8, 0);
    ctx.lineTo(rx * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  }
  return c;
}

function createPalmFrondCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);

  // Central arching rachis
  ctx.strokeStyle = '#47592d';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(256, 510);
  ctx.lineTo(256, 22);
  ctx.stroke();

  // 28 pairs of slender feathery pinnate leaflets
  for (let i = 0; i < 28; i++) {
    const t = i / 27;
    const y = 492 - t * 455;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const len = 34 + env * 195;

    for (const side of [-1, 1]) {
      const tipX = 256 + side * len;
      const tipY = y - 28 - env * 22 + hash2(i, side) * 12;
      const g = Math.round(52 + env * 30 + hash2(i, side + 4) * 14);
      ctx.fillStyle = `rgb(${Math.round(g * 0.55)}, ${g}, ${Math.round(g * 0.45)})`;
      ctx.beginPath();
      ctx.moveTo(256, y - 5);
      ctx.quadraticCurveTo(256 + side * len * 0.55, y - 22, tipX, tipY);
      ctx.quadraticCurveTo(256 + side * len * 0.48, y + 2, 256, y + 5);
      ctx.closePath();
      ctx.fill();
    }
  }
  return c;
}

function createWaterHyacinthCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Rosette of 8 glossy rounded floating water-hyacinth leaves
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + hash2(i, 3) * 0.25;
    const dist = 42 + hash2(i, 7) * 28;
    const lx = 128 + Math.cos(a) * dist;
    const ly = 128 + Math.sin(a) * dist;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a);
    const grad = ctx.createRadialGradient(-8, -4, 4, 0, 0, 44);
    grad.addColorStop(0, '#3e6e36');
    grad.addColorStop(0.65, '#254a24');
    grad.addColorStop(1, '#163018');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 38, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Subtle pale violet-lavender Kochuripana blossom at center
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    ctx.fillStyle = 'rgba(155, 138, 198, 0.85)';
    ctx.beginPath();
    ctx.ellipse(128 + Math.cos(a) * 14, 128 + Math.sin(a) * 14, 10, 7, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c8b25a';
  ctx.beginPath();
  ctx.arc(128, 128, 5, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Muddy Village Road Albedo + Height/Bump + Normal + Roughness (wet puddles & monsoon ruts)
  const [mudC, mudCtx] = makeCanvas(512, 512);
  const [mudHC, mudHCtx] = makeCanvas(256, 256);
  const [mudRC, mudRCtx] = makeCanvas(256, 256);
  mudCtx.fillStyle = '#2d241c';
  mudCtx.fillRect(0, 0, 512, 512);
  mudHCtx.fillStyle = '#808080';
  mudHCtx.fillRect(0, 0, 256, 256);
  mudRCtx.fillStyle = '#c8c8c8'; // default rough soil ~0.78
  mudRCtx.fillRect(0, 0, 256, 256);

  // Longitudinal cart ruts & foot-worn tracks
  for (let i = 0; i < 20; i++) {
    const y = (i / 20) * 512;
    const isRut = i === 5 || i === 6 || i === 13 || i === 14;
    mudCtx.fillStyle = isRut ? 'rgba(18, 14, 11, 0.45)' : i % 3 === 0 ? 'rgba(62, 50, 38, 0.24)' : 'rgba(24, 19, 14, 0.22)';
    mudCtx.fillRect(0, y, 512, 18 + (i % 4) * 5);
    if (isRut) {
      mudHCtx.fillStyle = 'rgba(55, 55, 55, 0.5)';
      mudHCtx.fillRect(0, y * 0.5, 256, 12);
      mudRCtx.fillStyle = 'rgba(72, 72, 72, 0.55)'; // damp ruts slightly glossier
      mudRCtx.fillRect(0, y * 0.5, 256, 12);
    }
  }
  // Organic soil pebbles, loam, twigs & clumps
  for (let i = 0; i < 2400; i++) {
    const px = hash2(i, 1) * 512;
    const py = hash2(i, 2) * 512;
    const r = 1.2 + hash2(i, 3) * 5.2;
    mudCtx.fillStyle =
      i % 7 === 0
        ? 'rgba(22, 30, 22, 0.34)'
        : i % 3 === 0
          ? 'rgba(78, 62, 46, 0.25)'
          : 'rgba(20, 15, 11, 0.3)';
    mudCtx.beginPath();
    mudCtx.arc(px, py, r, 0, Math.PI * 2);
    mudCtx.fill();

    const hShade = 72 + Math.round(hash2(i, 4) * 108);
    mudHCtx.fillStyle = `rgb(${hShade},${hShade},${hShade})`;
    mudHCtx.fillRect(px * 0.5, py * 0.5, r * 0.8, r * 0.65);
  }
  // Wet monsoon sheen patches (dark wet mud with low roughness)
  for (let i = 0; i < 16; i++) {
    const px = ((i * 97) % 440) + 36;
    const py = ((i * 151) % 380) + 60;
    const rad = 32 + (i % 4) * 14;
    const grad = mudCtx.createRadialGradient(px, py, 4, px, py, rad);
    grad.addColorStop(0, 'rgba(18, 26, 34, 0.52)');
    grad.addColorStop(1, 'rgba(18, 26, 34, 0)');
    mudCtx.fillStyle = grad;
    mudCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

    const rGrad = mudRCtx.createRadialGradient(px * 0.5, py * 0.5, 2, px * 0.5, py * 0.5, rad * 0.5);
    rGrad.addColorStop(0, 'rgba(120, 120, 120, 0.85)');
    rGrad.addColorStop(1, 'rgba(200, 200, 200, 0)');
    mudRCtx.fillStyle = rGrad;
    mudRCtx.fillRect(px * 0.5 - rad * 0.5, py * 0.5 - rad * 0.5, rad, rad);
  }
  const mudRoad = reg(configureTexture(mudC, true, maxAnisotropy, 10, 2));
  const mudBump = reg(configureTexture(mudHC, false, maxAnisotropy, 10, 2));
  const mudNormal = reg(configureTexture(heightCanvasToNormalCanvas(mudHC, 2.2), false, maxAnisotropy, 10, 2));
  const mudRoughness = reg(configureTexture(mudRC, false, maxAnisotropy, 10, 2));

  // 1b. Lush Rural Grass & Mossy Embankment Terrain Texture
  const [grC, grCtx] = makeCanvas(512, 512);
  const [grHC, grHCtx] = makeCanvas(256, 256);
  grCtx.fillStyle = '#1b2b19';
  grCtx.fillRect(0, 0, 512, 512);
  grHCtx.fillStyle = '#808080';
  grHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const gx = hash2(i, 31) * 512;
    const gy = hash2(i, 37) * 512;
    const len = 6 + hash2(i, 41) * 14;
    const ang = hash2(i, 43) * Math.PI * 2;
    grCtx.strokeStyle =
      i % 6 === 0
        ? 'rgba(72, 66, 36, 0.42)'
        : i % 2 === 0
          ? 'rgba(34, 62, 28, 0.48)'
          : 'rgba(18, 34, 17, 0.46)';
    grCtx.lineWidth = 1.5;
    grCtx.beginPath();
    grCtx.moveTo(gx, gy);
    grCtx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    grCtx.stroke();

    const s = 68 + Math.round(hash2(i, 47) * 120);
    grHCtx.fillStyle = `rgb(${s},${s},${s})`;
    grHCtx.fillRect(gx * 0.5, gy * 0.5, 3, 3);
  }
  const grassGround = reg(configureTexture(grC, true, maxAnisotropy, 12, 6));
  const grassGroundNormal = reg(configureTexture(heightCanvasToNormalCanvas(grHC, 2.0), false, maxAnisotropy, 12, 6));

  // 2. Corrugated Tin Roof (Galvanized steel + oxidized rust + monsoon moss + Normal + Roughness)
  const [tinC, tinCtx] = makeCanvas(512, 512);
  const [tinBC, tinBCtx] = makeCanvas(256, 256);
  const [tinRC, tinRCtx] = makeCanvas(256, 256);
  tinRCtx.fillStyle = '#787878'; // base galvanized roughness ~0.47
  tinRCtx.fillRect(0, 0, 256, 256);
  const flutes = 28;
  for (let i = 0; i < flutes; i++) {
    const x0 = (i / flutes) * 512;
    const w = 512 / flutes;
    const grad = tinCtx.createLinearGradient(x0, 0, x0 + w, 0);
    grad.addColorStop(0, '#232c33');
    grad.addColorStop(0.32, '#5a6872');
    grad.addColorStop(0.52, '#76858f');
    grad.addColorStop(1, '#1e262d');
    tinCtx.fillStyle = grad;
    tinCtx.fillRect(x0, 0, w + 1, 512);

    const bx0 = (i / flutes) * 256;
    const bw = 256 / flutes;
    const bgrad = tinBCtx.createLinearGradient(bx0, 0, bx0 + bw, 0);
    bgrad.addColorStop(0, '#181818');
    bgrad.addColorStop(0.5, '#f4f4f4');
    bgrad.addColorStop(1, '#181818');
    tinBCtx.fillStyle = bgrad;
    tinBCtx.fillRect(bx0, 0, bw + 1, 256);
  }
  // Rust & monsoon moss patches (higher roughness so rust looks matte while wet tin gleams)
  for (let i = 0; i < 64; i++) {
    const rx = ((i * 83) % 480) + 16;
    const ry = ((i * 137) % 480) + 16;
    const rr = 14 + (i % 34);
    const isMoss = i % 4 === 0;
    const rgrad = tinCtx.createRadialGradient(rx, ry, 2, rx, ry, rr);
    if (isMoss) {
      rgrad.addColorStop(0, 'rgba(24, 48, 28, 0.72)');
      rgrad.addColorStop(1, 'rgba(24, 48, 28, 0)');
    } else {
      rgrad.addColorStop(0, 'rgba(116, 48, 20, 0.75)');
      rgrad.addColorStop(1, 'rgba(116, 48, 20, 0)');
    }
    tinCtx.fillStyle = rgrad;
    tinCtx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);

    const rrGrad = tinRCtx.createRadialGradient(rx * 0.5, ry * 0.5, 2, rx * 0.5, ry * 0.5, rr * 0.5);
    rrGrad.addColorStop(0, 'rgba(235, 235, 235, 0.9)');
    rrGrad.addColorStop(1, 'rgba(235, 235, 235, 0)');
    tinRCtx.fillStyle = rrGrad;
    tinRCtx.fillRect(rx * 0.5 - rr * 0.5, ry * 0.5 - rr * 0.5, rr, rr);
  }
  // Horizontal sheet overlap seam & roofing nails
  tinCtx.fillStyle = 'rgba(10,12,15,0.68)';
  tinCtx.fillRect(0, 252, 512, 6);
  for (let n = 0; n < 14; n++) {
    tinCtx.fillStyle = '#201815';
    tinCtx.beginPath();
    tinCtx.arc(18 + n * 36, 246, 3.2, 0, Math.PI * 2);
    tinCtx.fill();
  }
  const corrugatedTin = reg(configureTexture(tinC, true, maxAnisotropy, 2, 2));
  const corrugatedTinBump = reg(configureTexture(tinBC, false, maxAnisotropy, 2, 2));
  const corrugatedTinNormal = reg(configureTexture(heightCanvasToNormalCanvas(tinBC, 3.2), false, maxAnisotropy, 2, 2));
  const corrugatedTinRoughness = reg(configureTexture(tinRC, false, maxAnisotropy, 2, 2));

  // 3. Woven Bamboo Mat Wall (Chatai / Bera) + Normal
  const [bamWallC, bwCtx] = makeCanvas(256, 256);
  const [bamWallHC, bwHCtx] = makeCanvas(256, 256);
  bwCtx.fillStyle = '#473b2a';
  bwCtx.fillRect(0, 0, 256, 256);
  bwHCtx.fillStyle = '#505050';
  bwHCtx.fillRect(0, 0, 256, 256);
  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      bwCtx.fillStyle = diag ? '#5f4e37' : '#3a3022';
      bwCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      bwCtx.strokeStyle = 'rgba(16, 12, 8, 0.52)';
      bwCtx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);

      bwHCtx.fillStyle = diag ? '#d8d8d8' : '#787878';
      bwHCtx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  const dampGrad = bwCtx.createLinearGradient(0, 140, 0, 256);
  dampGrad.addColorStop(0, 'rgba(14, 22, 16, 0)');
  dampGrad.addColorStop(1, 'rgba(14, 24, 16, 0.78)');
  bwCtx.fillStyle = dampGrad;
  bwCtx.fillRect(0, 140, 256, 116);
  const wovenBambooWall = reg(configureTexture(bamWallC, true, maxAnisotropy, 3, 2));
  const wovenBambooNormal = reg(configureTexture(heightCanvasToNormalCanvas(bamWallHC, 2.4), false, maxAnisotropy, 3, 2));

  // 4. Weathered Wood Planks + Normal
  const [woodC, wCtx] = makeCanvas(256, 256);
  const [woodHC, wHCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#3c2b1d';
  wCtx.fillRect(0, 0, 256, 256);
  wHCtx.fillStyle = '#909090';
  wHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    wCtx.fillStyle = i % 2 === 0 ? '#493424' : '#38271a';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#150e08';
    wCtx.fillRect(0, y + 30, 256, 2);
    wHCtx.fillStyle = '#1a1a1a';
    wHCtx.fillRect(0, y + 30, 256, 2);
    for (let g = 0; g < 12; g++) {
      wCtx.fillStyle = 'rgba(18, 10, 5, 0.24)';
      wCtx.fillRect(0, y + 2 + g * 2.4, 256, 1);
      wHCtx.fillStyle = g % 2 === 0 ? '#a8a8a8' : '#787878';
      wHCtx.fillRect(0, y + 2 + g * 2.4, 256, 1);
    }
  }
  const woodPlank = reg(configureTexture(woodC, true, maxAnisotropy, 2, 2));
  const woodNormal = reg(configureTexture(heightCanvasToNormalCanvas(woodHC, 2.3), false, maxAnisotropy, 2, 2));

  // 5. Segmented Wet Bamboo Culm + Normal
  const [culmC, cCtx] = makeCanvas(128, 256);
  const [culmHC, cHCtx] = makeCanvas(128, 256);
  const cGrad = cCtx.createLinearGradient(0, 0, 128, 0);
  cGrad.addColorStop(0, '#1a2d1b');
  cGrad.addColorStop(0.38, '#415d34');
  cGrad.addColorStop(0.68, '#2d4726');
  cGrad.addColorStop(1, '#162718');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 128, 256);
  cHCtx.fillStyle = '#808080';
  cHCtx.fillRect(0, 0, 128, 256);
  // Subtle vertical bamboo fibers
  for (let x = 0; x < 128; x += 4) {
    cCtx.fillStyle = x % 8 === 0 ? 'rgba(110, 140, 80, 0.12)' : 'rgba(12, 22, 12, 0.14)';
    cCtx.fillRect(x, 0, 2, 256);
  }
  for (const ny of [36, 108, 180, 246]) {
    cCtx.fillStyle = '#121c12';
    cCtx.fillRect(0, ny, 128, 4);
    cCtx.fillStyle = '#758a5a';
    cCtx.fillRect(0, ny + 4, 128, 4);
    cHCtx.fillStyle = '#202020';
    cHCtx.fillRect(0, ny, 128, 3);
    cHCtx.fillStyle = '#f2f2f2';
    cHCtx.fillRect(0, ny + 3, 128, 5);
  }
  const bambooCulm = reg(configureTexture(culmC, true, maxAnisotropy, 1, 2));
  const bambooCulmNormal = reg(configureTexture(heightCanvasToNormalCanvas(culmHC, 2.8), false, maxAnisotropy, 1, 2));

  // 5b. Fissured Tropical Tree Bark (Banyan / Village Trees) + Normal
  const [barkC, bkCtx] = makeCanvas(256, 256);
  const [barkHC, bkHCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#2e261f';
  bkCtx.fillRect(0, 0, 256, 256);
  bkHCtx.fillStyle = '#707070';
  bkHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = hash2(i, 51) * 256;
    const w = 4 + hash2(i, 53) * 10;
    bkCtx.fillStyle = i % 3 === 0 ? '#1b1510' : i % 5 === 0 ? '#273322' : '#40352b';
    bkCtx.fillRect(x, 0, w, 256);
    bkHCtx.fillStyle = i % 3 === 0 ? '#282828' : '#c8c8c8';
    bkHCtx.fillRect(x, 0, w, 256);
  }
  for (let i = 0; i < 180; i++) {
    const x = hash2(i, 61) * 256;
    const y = hash2(i, 67) * 256;
    bkCtx.fillStyle = i % 4 === 0 ? 'rgba(26, 46, 24, 0.35)' : 'rgba(12, 9, 7, 0.42)';
    bkCtx.fillRect(x, y, 5 + (i % 8), 16 + (i % 24));
  }
  const treeBark = reg(configureTexture(barkC, true, maxAnisotropy, 2, 2));
  const treeBarkNormal = reg(configureTexture(heightCanvasToNormalCanvas(barkHC, 3.0), false, maxAnisotropy, 2, 2));

  // 5c. Dried Paddy Straw Thatch (Haystacks) + Normal
  const [strawC, stwCtx] = makeCanvas(256, 256);
  const [strawHC, stwHCtx] = makeCanvas(256, 256);
  stwCtx.fillStyle = '#624d2b';
  stwCtx.fillRect(0, 0, 256, 256);
  stwHCtx.fillStyle = '#787878';
  stwHCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const sx = hash2(i, 71) * 256;
    const sy = hash2(i, 73) * 256;
    const len = 14 + hash2(i, 79) * 26;
    const tilt = (hash2(i, 83) - 0.5) * 0.45;
    stwCtx.strokeStyle =
      i % 4 === 0 ? '#8c723e' : i % 3 === 0 ? '#44351c' : '#735b32';
    stwCtx.lineWidth = 1.4;
    stwCtx.beginPath();
    stwCtx.moveTo(sx, sy);
    stwCtx.lineTo(sx + Math.sin(tilt) * len, sy + len);
    stwCtx.stroke();

    stwHCtx.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#353535';
    stwHCtx.lineWidth = 1.5;
    stwHCtx.beginPath();
    stwHCtx.moveTo(sx, sy);
    stwHCtx.lineTo(sx + Math.sin(tilt) * len, sy + len);
    stwHCtx.stroke();
  }
  // Damp darkened bottom straw gradient
  const sDamp = stwCtx.createLinearGradient(0, 175, 0, 256);
  sDamp.addColorStop(0, 'rgba(20,16,10,0)');
  sDamp.addColorStop(1, 'rgba(20,16,10,0.68)');
  stwCtx.fillStyle = sDamp;
  stwCtx.fillRect(0, 175, 256, 81);
  const strawThatch = reg(configureTexture(strawC, true, maxAnisotropy, 3, 2));
  const strawThatchNormal = reg(configureTexture(heightCanvasToNormalCanvas(strawHC, 2.6), false, maxAnisotropy, 3, 2));

  // 6. Aged Brick & Mossy Lime Plaster
  const [brickC, brCtx] = makeCanvas(256, 256);
  brCtx.fillStyle = '#4e4840';
  brCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row * 7 + col * 13) % 3 === 0) {
        const bx = col * 52 + (row % 2) * 24;
        const by = row * 26;
        brCtx.fillStyle = '#623526';
        brCtx.fillRect(bx, by, 44, 20);
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const x = (i * 53) % 240;
    const y = (i * 89) % 240;
    const g = brCtx.createRadialGradient(x, y, 2, x, y, 36);
    g.addColorStop(0, 'rgba(18, 34, 22, 0.56)');
    g.addColorStop(1, 'rgba(18, 34, 22, 0)');
    brCtx.fillStyle = g;
    brCtx.fillRect(x - 36, y - 36, 72, 72);
  }
  const brickPlaster = reg(configureTexture(brickC, true, maxAnisotropy, 2, 1));

  // 7. Cracked Zamindar Mansion Lime Plaster + Exposed Red Terracotta Bricks + Bump
  const [manC, manCtx] = makeCanvas(512, 512);
  const [manBC, manBCtx] = makeCanvas(256, 256);
  manCtx.fillStyle = '#6d6253';
  manCtx.fillRect(0, 0, 512, 512);
  manBCtx.fillStyle = '#909090';
  manBCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 16; p++) {
    const px = ((p * 117) % 410) + 40;
    const py = ((p * 163) % 410) + 40;
    manCtx.fillStyle = '#5c2f24';
    manCtx.fillRect(px, py, 78, 52);
    manBCtx.fillStyle = '#555555';
    manBCtx.fillRect(px * 0.5, py * 0.5, 39, 26);
    manCtx.strokeStyle = '#331c15';
    manCtx.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      manCtx.strokeRect(px, py + r * 13, 38, 12);
      manCtx.strokeRect(px + 38, py + r * 13, 40, 12);
    }
  }
  for (let s = 0; s < 32; s++) {
    const sx = (s * 41) % 500;
    const g = manCtx.createLinearGradient(sx, 0, sx, 512);
    g.addColorStop(0, 'rgba(18, 28, 20, 0.52)');
    g.addColorStop(0.5, 'rgba(14, 18, 16, 0.25)');
    g.addColorStop(1, 'rgba(14, 24, 18, 0.65)');
    manCtx.fillStyle = g;
    manCtx.fillRect(sx, 0, 12 + (s % 16), 512);
  }
  manCtx.strokeStyle = 'rgba(15, 12, 10, 0.72)';
  manCtx.lineWidth = 2;
  for (let k = 0; k < 10; k++) {
    let cx = (k * 93) % 480;
    let cy = (k * 71) % 420;
    manCtx.beginPath();
    manCtx.moveTo(cx, cy);
    for (let seg = 0; seg < 6; seg++) {
      cx += seg % 2 === 0 ? 14 : -10;
      cy += 18;
      manCtx.lineTo(cx, cy);
    }
    manCtx.stroke();
  }
  const mansionPlaster = reg(configureTexture(manC, true, maxAnisotropy, 2, 1));
  const mansionPlasterBump = reg(configureTexture(manBC, false, maxAnisotropy, 2, 1));

  // 8. Weathered Mansion Checkered Stone Tile Floor
  const [stC, stCtx] = makeCanvas(256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const dark = (r + c) % 2 === 0;
      stCtx.fillStyle = dark ? '#2a2d30' : '#58534a';
      stCtx.fillRect(c * 64, r * 64, 64, 64);
      stCtx.strokeStyle = 'rgba(10,12,14,0.65)';
      stCtx.strokeRect(c * 64 + 0.5, r * 64 + 0.5, 63, 63);
    }
  }
  for (let d = 0; d < 24; d++) {
    stCtx.fillStyle = 'rgba(18, 22, 20, 0.28)';
    stCtx.beginPath();
    stCtx.arc((d * 47) % 256, (d * 83) % 256, 12 + (d % 16), 0, Math.PI * 2);
    stCtx.fill();
  }
  const stoneFloor = reg(configureTexture(stC, true, maxAnisotropy, 12, 3));

  // 9. Dark Pond/River Water Ripple + Bump + Normal
  const [watC, watCtx] = makeCanvas(256, 256);
  const [watBC, watBCtx] = makeCanvas(256, 256);
  watCtx.fillStyle = '#071119';
  watCtx.fillRect(0, 0, 256, 256);
  watBCtx.fillStyle = '#808080';
  watBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    const x = (i * 71) % 256;
    const y = (i * 113) % 256;
    const rx = 14 + (i % 20);
    const ry = 3.5 + (i % 6);
    watCtx.strokeStyle = 'rgba(130, 168, 194, 0.05)';
    watCtx.lineWidth = 2.5;
    watCtx.beginPath();
    watCtx.moveTo(x - rx, y);
    watCtx.quadraticCurveTo(x, y - ry, x + rx, y);
    watCtx.stroke();

    watBCtx.strokeStyle = i % 2 === 0 ? '#929292' : '#6e6e6e';
    watBCtx.lineWidth = 3;
    watBCtx.beginPath();
    watBCtx.moveTo(x - rx, y);
    watBCtx.quadraticCurveTo(x, y - ry, x + rx, y);
    watBCtx.stroke();
  }
  const waterRipple = reg(configureTexture(watC, true, maxAnisotropy, 5, 5));
  const waterBump = reg(configureTexture(watBC, false, maxAnisotropy, 5, 5));
  const waterNormal = reg(configureTexture(heightCanvasToNormalCanvas(watBC, 0.9), false, maxAnisotropy, 5, 5));

  // 10. Alpha-Tested Foliage Textures
  const bambooLeafCluster = reg(configureTexture(createBambooLeafClusterCanvas(), true, maxAnisotropy, 1, 1, true));
  const grassBladeCluster = reg(configureTexture(createGrassBladeClusterCanvas(), true, maxAnisotropy, 1, 1, true));
  const bananaLeaf = reg(configureTexture(createBananaLeafCanvas(), true, maxAnisotropy, 1, 1, true));
  const banyanLeafCluster = reg(configureTexture(createBanyanLeafClusterCanvas(), true, maxAnisotropy, 1, 1, true));
  const palmFrond = reg(configureTexture(createPalmFrondCanvas(), true, maxAnisotropy, 1, 1, true));
  const waterHyacinthTex = reg(configureTexture(createWaterHyacinthCanvas(), true, maxAnisotropy, 1, 1, true));

  // 11. Traditional Fabrics & V5.6 Reference-Matched Character Cloth / Skin Micro-Detail
  const [gamC, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#9b4638';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) {
    gCtx.fillStyle = i % 32 === 0 ? 'rgba(222, 206, 178, 0.72)' : 'rgba(64, 34, 28, 0.44)';
    gCtx.fillRect(i, 0, 6, 256);
    gCtx.fillRect(0, i, 256, 6);
  }
  for (let i = 8; i < 256; i += 32) {
    gCtx.fillStyle = 'rgba(42, 68, 56, 0.35)';
    gCtx.fillRect(i, 0, 3, 256);
    gCtx.fillRect(0, i, 256, 3);
  }
  const gamchaCloth = reg(configureTexture(gamC, true, maxAnisotropy, 1, 1));

  const [lunC, lCtx] = makeCanvas(256, 256);
  lCtx.fillStyle = '#3c5058';
  lCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 20) {
    lCtx.fillStyle = i % 40 === 0 ? 'rgba(178, 186, 184, 0.24)' : 'rgba(22, 34, 42, 0.45)';
    lCtx.fillRect(i, 0, 4, 256);
    lCtx.fillRect(0, i, 256, 4);
  }
  lCtx.fillStyle = 'rgba(208, 198, 178, 0.56)';
  lCtx.fillRect(0, 214, 256, 8);
  lCtx.fillRect(0, 228, 256, 6);
  const lungiCloth = reg(configureTexture(lunC, true, maxAnisotropy, 2, 1));

  // Boatman & Elderly Villager faded slate-teal checkered lungi with pale horizontal hem stripes
  const [bLunC, blCtx] = makeCanvas(256, 256);
  blCtx.fillStyle = '#33545c';
  blCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 16) {
    blCtx.fillStyle = i % 32 === 0 ? 'rgba(182, 190, 172, 0.28)' : 'rgba(18, 36, 42, 0.44)';
    blCtx.fillRect(i, 0, 3, 256);
    blCtx.fillRect(0, i, 256, 3);
  }
  for (let s = 0; s < 160; s++) {
    blCtx.fillStyle = 'rgba(84, 66, 46, 0.14)';
    blCtx.fillRect(hash2(s, 3) * 256, 150 + hash2(s, 7) * 100, 10, 8);
  }
  blCtx.fillStyle = 'rgba(205, 194, 170, 0.65)';
  blCtx.fillRect(0, 210, 256, 7);
  blCtx.fillRect(0, 222, 256, 5);
  blCtx.fillRect(0, 232, 256, 6);
  const boatmanLungiTex = reg(configureTexture(bLunC, true, maxAnisotropy, 2, 1));

  const [clHC, clHCtx] = makeCanvas(128, 128);
  clHCtx.fillStyle = '#808080';
  clHCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      clHCtx.fillStyle = (x + y) % 8 === 0 ? '#a4a4a4' : '#646464';
      clHCtx.fillRect(x, y, 2, 2);
    }
  }
  const clothNormal = reg(configureTexture(heightCanvasToNormalCanvas(clHC, 1.4), false, maxAnisotropy, 3, 3));

  // Subtle organic skin micro-pore normal map (eliminates plastic smooth look on character skin)
  const [skHC, skHCtx] = makeCanvas(128, 128);
  skHCtx.fillStyle = '#808080';
  skHCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 620; i++) {
    const sx = hash2(i, 19) * 128;
    const sy = hash2(i, 23) * 128;
    const v = i % 2 === 0 ? 142 : 114;
    skHCtx.fillStyle = `rgb(${v},${v},${v})`;
    skHCtx.fillRect(sx, sy, 2, 2);
  }
  const skinDetailNormal = reg(configureTexture(heightCanvasToNormalCanvas(skHC, 0.85), false, maxAnisotropy, 2, 2));

  // Maya Rahman's muted forest-teal embroidered cotton salwar kameez
  const [mkC, mkCtx] = makeCanvas(256, 256);
  mkCtx.fillStyle = '#3b534b';
  mkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    mkCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    mkCtx.fillRect(0, y, 256, 2);
  }
  // Fine beige woven hem embroidery bands matching reference
  mkCtx.fillStyle = '#b69c74';
  mkCtx.fillRect(0, 222, 256, 4);
  mkCtx.fillRect(0, 238, 256, 4);
  for (let x = 4; x < 256; x += 12) {
    mkCtx.fillRect(x, 229, 5, 5);
  }
  const mayaKameezTex = reg(configureTexture(mkC, true, maxAnisotropy, 2, 1));

  // Maya's warm sand-beige woven cotton dupatta with teal end-stripes
  const [mdC, mdCtx] = makeCanvas(128, 256);
  mdCtx.fillStyle = '#b89c74';
  mdCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 3) {
    mdCtx.fillStyle = y % 6 === 0 ? 'rgba(255,244,220,0.08)' : 'rgba(65,50,32,0.08)';
    mdCtx.fillRect(0, y, 128, 1.5);
  }
  mdCtx.fillStyle = '#4f6259';
  mdCtx.fillRect(0, 214, 128, 7);
  mdCtx.fillRect(0, 228, 128, 5);
  mdCtx.fillRect(0, 240, 128, 4);
  const mayaDupattaTex = reg(configureTexture(mdC, true, maxAnisotropy, 1, 1));

  // Dadi's charcoal-taupe handloom cotton saree with broad oatmeal-beige woven border
  const [dsC, dsCtx] = makeCanvas(256, 256);
  dsCtx.fillStyle = '#524a42';
  dsCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 4) {
    dsCtx.fillStyle = i % 8 === 0 ? 'rgba(218, 204, 180, 0.06)' : 'rgba(20, 16, 14, 0.08)';
    dsCtx.fillRect(i, 0, 2, 256);
    dsCtx.fillRect(0, i, 256, 2);
  }
  dsCtx.fillStyle = '#a58e6d';
  dsCtx.fillRect(0, 218, 256, 18);
  dsCtx.fillStyle = '#524a42';
  dsCtx.fillRect(0, 224, 256, 3);
  dsCtx.fillRect(0, 230, 256, 2);
  const dadiSareeTex = reg(configureTexture(dsC, true, maxAnisotropy, 2, 1));

  // Female Villager's warm ochre-mustard cotton saree with olive-charcoal woven border
  const [fsC, fsCtx] = makeCanvas(256, 256);
  fsCtx.fillStyle = '#96733e';
  fsCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 5) {
    fsCtx.fillStyle = i % 10 === 0 ? 'rgba(232, 200, 130, 0.08)' : 'rgba(56, 40, 18, 0.09)';
    fsCtx.fillRect(0, i, 256, 2);
  }
  fsCtx.fillStyle = '#4b4c3e';
  fsCtx.fillRect(0, 212, 256, 26);
  fsCtx.fillStyle = '#b99658';
  fsCtx.fillRect(0, 219, 256, 4);
  fsCtx.fillRect(0, 228, 256, 3);
  const femaleSareeTex = reg(configureTexture(fsC, true, maxAnisotropy, 2, 1));

  // Nishi Form 1 (Mimic): dark soiled charcoal-olive floral cotton saree with faded maroon-gold border
  const [nmC, nmCtx] = makeCanvas(256, 256);
  nmCtx.fillStyle = '#3a362e';
  nmCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const fx = hash2(i, 41) * 240 + 8;
    const fy = hash2(i, 43) * 195 + 8;
    nmCtx.fillStyle = 'rgba(130, 118, 92, 0.22)';
    nmCtx.beginPath();
    nmCtx.arc(fx, fy, 4.5, 0, Math.PI * 2);
    nmCtx.fill();
    nmCtx.fillStyle = 'rgba(84, 52, 46, 0.26)';
    nmCtx.beginPath();
    nmCtx.arc(fx + 5, fy + 4, 3, 0, Math.PI * 2);
    nmCtx.fill();
  }
  nmCtx.fillStyle = '#5e342d';
  nmCtx.fillRect(0, 214, 256, 26);
  nmCtx.fillStyle = '#8d754e';
  nmCtx.fillRect(0, 220, 256, 4);
  nmCtx.fillRect(0, 232, 256, 3);
  const nishiMimicSareeTex = reg(configureTexture(nmC, true, maxAnisotropy, 2, 1));

  // Nishi Form 2 (Stalker): soiled damp cream saree with earthy mud stains & faded dark maroon border
  const [nsC, nsCtx] = makeCanvas(256, 256);
  nsCtx.fillStyle = '#8f8372';
  nsCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 55; i++) {
    const sx = hash2(i, 61) * 256;
    const sy = hash2(i, 67) * 256;
    const sr = 10 + hash2(i, 71) * 24;
    const g = nsCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    g.addColorStop(0, 'rgba(48, 38, 28, 0.38)');
    g.addColorStop(1, 'rgba(48, 38, 28, 0)');
    nsCtx.fillStyle = g;
    nsCtx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  nsCtx.fillStyle = '#522b28';
  nsCtx.fillRect(0, 218, 256, 24);
  nsCtx.fillStyle = '#7b6c58';
  nsCtx.fillRect(0, 224, 256, 4);
  const nishiStalkerSareeTex = reg(configureTexture(nsC, true, maxAnisotropy, 2, 1));

  // Nishi Form 3 (Wraith): shredded mud-and-blood-stained cream tattered saree
  const [nwC, nwCtx] = makeCanvas(256, 256);
  nwCtx.fillStyle = '#8a7e70';
  nwCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const sx = hash2(i, 83) * 256;
    const sy = hash2(i, 89) * 256;
    const sr = 12 + hash2(i, 97) * 28;
    const isBlood = i % 4 === 0;
    const g = nwCtx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    g.addColorStop(0, isBlood ? 'rgba(68, 18, 16, 0.54)' : 'rgba(34, 28, 22, 0.5)');
    g.addColorStop(1, 'rgba(34, 28, 22, 0)');
    nwCtx.fillStyle = g;
    nwCtx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  nwCtx.fillStyle = '#482220';
  nwCtx.fillRect(0, 220, 256, 22);
  const nishiWraithSareeTex = reg(configureTexture(nwC, true, maxAnisotropy, 2, 1));

  // 12. Cultural & Story Props (Calendar, Family Photo, Zamindar Portraits)
  const [calC, calCtx] = makeCanvas(192, 256);
  calCtx.fillStyle = '#9a8c72';
  calCtx.fillRect(0, 0, 192, 256);
  // Subtle damp edge vignette so calendar never glows artificially in dark rooms
  const calVig = calCtx.createRadialGradient(96, 128, 36, 96, 128, 150);
  calVig.addColorStop(0, 'rgba(0,0,0,0)');
  calVig.addColorStop(1, 'rgba(34,26,18,0.42)');
  calCtx.fillStyle = calVig;
  calCtx.fillRect(0, 0, 192, 256);
  calCtx.fillStyle = '#4f1b1b';
  calCtx.fillRect(0, 0, 192, 62);
  calCtx.fillStyle = '#cfc0a3';
  calCtx.font = 'bold 24px "Noto Serif Bengali", serif';
  calCtx.textAlign = 'center';
  calCtx.fillText('শ্রাবণ ১৪৩১', 96, 40);
  calCtx.font = '14px monospace';
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 7; c++) {
      const num = r * 7 + c + 1;
      if (num <= 31) {
        calCtx.fillStyle = num === 12 ? '#6e1919' : '#26211c';
        calCtx.fillText(String(num), 22 + c * 24, 96 + r * 30);
        if (num === 12) {
          calCtx.strokeStyle = '#6e1919';
          calCtx.lineWidth = 2;
          calCtx.beginPath();
          calCtx.arc(22 + c * 24, 91 + r * 30, 10, 0, Math.PI * 2);
          calCtx.stroke();
        }
      }
    }
  }
  const bengaliCalendar = reg(configureTexture(calC, true, maxAnisotropy, 1, 1, true));

  const [famC, famCtx] = makeCanvas(256, 192);
  famCtx.fillStyle = '#2d2620';
  famCtx.fillRect(0, 0, 256, 192);
  famCtx.fillStyle = '#8a7e6e';
  famCtx.fillRect(14, 14, 228, 164);
  famCtx.fillStyle = '#332d27';
  for (const [fx, fy, fr] of [
    [72, 92, 18],
    [128, 98, 16],
    [184, 102, 15],
  ]) {
    famCtx.beginPath();
    famCtx.arc(fx, fy, fr, 0, Math.PI * 2);
    famCtx.fill();
    famCtx.beginPath();
    famCtx.ellipse(fx, 166, 24, 48, 0, Math.PI, 0);
    famCtx.fill();
  }
  const familyPhotoTex = reg(configureTexture(famC, true, maxAnisotropy, 1, 1, true));

  const zamindarPortraits: [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] = [
    reg(configureTexture(createPortraitCanvas(0), true, maxAnisotropy, 1, 1, true)),
    reg(configureTexture(createPortraitCanvas(1), true, maxAnisotropy, 1, 1, true)),
    reg(configureTexture(createPortraitCanvas(2), true, maxAnisotropy, 1, 1, true)),
  ];

  // 13. Soft Contact Shadow & Wet Footprints
  const [shC, shCtx] = makeCanvas(128, 128);
  const shG = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shG.addColorStop(0, 'rgba(0,0,0,0.78)');
  shG.addColorStop(0.52, 'rgba(0,0,0,0.36)');
  shG.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shG;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(configureTexture(shC, true, 1, 1, 1, true));

  const [fpC, fpCtx] = makeCanvas(256, 128);
  fpCtx.clearRect(0, 0, 256, 128);
  const drawFoot = (cx: number, cy: number, flip: number) => {
    fpCtx.save();
    fpCtx.translate(cx, cy);
    fpCtx.fillStyle = 'rgba(10, 14, 18, 0.88)';
    fpCtx.beginPath();
    fpCtx.ellipse(-10, 0, 16, 9, 0.08 * flip, 0, Math.PI * 2);
    fpCtx.fill();
    fpCtx.beginPath();
    fpCtx.ellipse(12, 1 * flip, 12, 8, -0.05 * flip, 0, Math.PI * 2);
    fpCtx.fill();
    for (let t = 0; t < 5; t++) {
      fpCtx.beginPath();
      fpCtx.arc(25 + (t === 0 ? 3 : 0), (-7 + t * 3.5) * flip, t === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
      fpCtx.fill();
    }
    fpCtx.strokeStyle = 'rgba(130, 166, 190, 0.55)';
    fpCtx.lineWidth = 1.5;
    fpCtx.beginPath();
    fpCtx.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
    fpCtx.stroke();
    fpCtx.restore();
  };
  drawFoot(64, 42, 1);
  drawFoot(176, 86, -1);
  const footprintsDecal = reg(configureTexture(fpC, true, maxAnisotropy, 1, 1, true));

  // 14. Organic Particle Sprites (Firefly Glow, Lantern Halo, Wispy Mist, Falling Leaf, Splash Ring)
  const [ffC, ffCtx] = makeCanvas(64, 64);
  const ffG = ffCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  ffG.addColorStop(0, 'rgba(255, 255, 210, 1)');
  ffG.addColorStop(0.25, 'rgba(218, 255, 130, 0.82)');
  ffG.addColorStop(0.6, 'rgba(165, 215, 78, 0.22)');
  ffG.addColorStop(1, 'rgba(120, 180, 50, 0)');
  ffCtx.fillStyle = ffG;
  ffCtx.fillRect(0, 0, 64, 64);
  const fireflyGlow = reg(configureTexture(ffC, true, 1, 1, 1, true));

  const [lgC, lgCtx] = makeCanvas(128, 128);
  const lgG = lgCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  lgG.addColorStop(0, 'rgba(255, 224, 155, 0.92)');
  lgG.addColorStop(0.32, 'rgba(255, 168, 76, 0.42)');
  lgG.addColorStop(0.7, 'rgba(220, 118, 42, 0.12)');
  lgG.addColorStop(1, 'rgba(180, 80, 20, 0)');
  lgCtx.fillStyle = lgG;
  lgCtx.fillRect(0, 0, 128, 128);
  const lanternGlow = reg(configureTexture(lgC, true, 1, 1, 1, true));

  const [mpC, mpCtx] = makeCanvas(256, 256);
  mpCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) {
    const mx = 68 + hash2(i, 91) * 120;
    const my = 78 + hash2(i, 97) * 100;
    const mr = 42 + hash2(i, 101) * 56;
    const mg = mpCtx.createRadialGradient(mx, my, 4, mx, my, mr);
    mg.addColorStop(0, 'rgba(130, 162, 182, 0.16)');
    mg.addColorStop(0.6, 'rgba(105, 138, 160, 0.07)');
    mg.addColorStop(1, 'rgba(90, 120, 145, 0)');
    mpCtx.fillStyle = mg;
    mpCtx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }
  const mistPuff = reg(configureTexture(mpC, true, 1, 1, 1, true));

  const [flC, flCtx] = makeCanvas(64, 64);
  flCtx.clearRect(0, 0, 64, 64);
  flCtx.fillStyle = '#4a4326';
  flCtx.beginPath();
  flCtx.moveTo(8, 32);
  flCtx.quadraticCurveTo(32, 10, 56, 32);
  flCtx.quadraticCurveTo(32, 54, 8, 32);
  flCtx.fill();
  const fallingLeaf = reg(configureTexture(flC, true, 1, 1, 1, true));

  const [spC, spCtx] = makeCanvas(64, 64);
  spCtx.clearRect(0, 0, 64, 64);
  spCtx.strokeStyle = 'rgba(175, 208, 228, 0.72)';
  spCtx.lineWidth = 3;
  spCtx.beginPath();
  spCtx.arc(32, 32, 24, 0, Math.PI * 2);
  spCtx.stroke();
  const splashRing = reg(configureTexture(spC, true, 1, 1, 1, true));

  // 15. Authentic Bengali Signboards
  const [signC, sCtx] = makeCanvas(512, 160);
  sCtx.fillStyle = '#1b2c2a';
  sCtx.fillRect(0, 0, 512, 160);
  sCtx.strokeStyle = '#c89b54';
  sCtx.lineWidth = 8;
  sCtx.strokeRect(8, 8, 496, 144);
  sCtx.fillStyle = '#e8d7b4';
  sCtx.font = 'bold 44px "Noto Serif Bengali", serif';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText('রহিমের চায়ের দোকান', 256, 68);
  sCtx.fillStyle = '#b99764';
  sCtx.font = '24px "Noto Serif Bengali", serif';
  sCtx.fillText('চা · বিস্কুট · পান', 256, 118);
  sCtx.fillStyle = 'rgba(12, 16, 18, 0.35)';
  sCtx.fillRect(0, 0, 512, 24);
  const teaStallSign = reg(configureTexture(signC, true, maxAnisotropy, 1, 1, true));

  const [warnC, warnCtx] = makeCanvas(384, 160);
  warnCtx.fillStyle = '#33251a';
  warnCtx.fillRect(0, 0, 384, 160);
  warnCtx.strokeStyle = '#6b2020';
  warnCtx.lineWidth = 6;
  warnCtx.strokeRect(8, 8, 368, 144);
  warnCtx.fillStyle = '#d6c2a2';
  warnCtx.font = 'bold 36px "Noto Serif Bengali", serif';
  warnCtx.textAlign = 'center';
  warnCtx.fillText('সাবধান — বাঁশবন', 192, 66);
  warnCtx.fillStyle = '#b55a4a';
  warnCtx.font = '22px "Noto Serif Bengali", serif';
  warnCtx.fillText('রাতে প্রবেশ নিষেধ', 192, 116);
  const forestWarnSign = reg(configureTexture(warnC, true, maxAnisotropy, 1, 1, true));

  const [schC, schCtx] = makeCanvas(512, 140);
  schCtx.fillStyle = '#243540';
  schCtx.fillRect(0, 0, 512, 140);
  schCtx.strokeStyle = '#c4baa8';
  schCtx.lineWidth = 6;
  schCtx.strokeRect(6, 6, 500, 128);
  schCtx.fillStyle = '#e6dfd3';
  schCtx.font = 'bold 34px "Noto Serif Bengali", serif';
  schCtx.textAlign = 'center';
  schCtx.fillText('শিমুলতলী সরকারি প্রাথমিক বিদ্যালয়', 256, 58);
  schCtx.fillStyle = '#a4b2bc';
  schCtx.font = '20px "Noto Serif Bengali", serif';
  schCtx.fillText('স্থাপিত: ১৯৭৮ (পরিত্যক্ত)', 256, 102);
  const schoolSign = reg(configureTexture(schC, true, maxAnisotropy, 1, 1, true));

  return {
    mudRoad,
    mudBump,
    mudNormal,
    mudRoughness,
    grassGround,
    grassGroundNormal,
    corrugatedTin,
    corrugatedTinBump,
    corrugatedTinNormal,
    corrugatedTinRoughness,
    wovenBambooWall,
    wovenBambooNormal,
    woodPlank,
    woodNormal,
    bambooCulm,
    bambooCulmNormal,
    treeBark,
    treeBarkNormal,
    strawThatch,
    strawThatchNormal,
    brickPlaster,
    mansionPlaster,
    mansionPlasterBump,
    stoneFloor,
    waterRipple,
    waterBump,
    waterNormal,
    bambooLeafCluster,
    grassBladeCluster,
    bananaLeaf,
    banyanLeafCluster,
    palmFrond,
    waterHyacinthTex,
    gamchaCloth,
    lungiCloth,
    boatmanLungiTex,
    clothNormal,
    skinDetailNormal,
    mayaKameezTex,
    mayaDupattaTex,
    dadiSareeTex,
    femaleSareeTex,
    nishiMimicSareeTex,
    nishiStalkerSareeTex,
    nishiWraithSareeTex,
    bengaliCalendar,
    familyPhotoTex,
    zamindarPortraits,
    contactShadow,
    footprintsDecal,
    fireflyGlow,
    lanternGlow,
    mistPuff,
    fallingLeaf,
    splashRing,
    teaStallSign,
    forestWarnSign,
    schoolSign,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
