import * as THREE from 'three';

export interface ProceduralTextureSet {
  mudRoad: THREE.CanvasTexture;
  mudBump: THREE.CanvasTexture;
  corrugatedTin: THREE.CanvasTexture;
  corrugatedTinBump: THREE.CanvasTexture;
  wovenBambooWall: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  bambooCulm: THREE.CanvasTexture;
  brickPlaster: THREE.CanvasTexture;
  waterRipple: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  footprintsDecal: THREE.CanvasTexture;
  teaStallSign: THREE.CanvasTexture;
  forestWarnSign: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const created: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    created.push(t);
    return t;
  };

  // 1. Muddy village road albedo + bump
  const [mudC, mudCtx] = makeCanvas(512, 512);
  mudCtx.fillStyle = '#362c22';
  mudCtx.fillRect(0, 0, 512, 512);
  // Subtle wheel/foot ruts along X
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * 512;
    mudCtx.fillStyle = i % 3 === 0 ? 'rgba(20,16,12,0.35)' : 'rgba(72,59,45,0.25)';
    mudCtx.fillRect(0, y, 512, 18 + (i % 4) * 5);
  }
  // Organic wet mud patches & pebbles
  for (let i = 0; i < 1600; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const r = 1.5 + (i % 6);
    mudCtx.fillStyle =
      i % 5 === 0
        ? 'rgba(18, 22, 26, 0.32)'
        : i % 3 === 0
          ? 'rgba(84, 68, 52, 0.22)'
          : 'rgba(30, 24, 18, 0.25)';
    mudCtx.beginPath();
    mudCtx.arc(px, py, r, 0, Math.PI * 2);
    mudCtx.fill();
  }
  // Puddle sheen zones
  for (let i = 0; i < 12; i++) {
    const px = ((i * 97) % 440) + 36;
    const py = ((i * 151) % 380) + 60;
    const grad = mudCtx.createRadialGradient(px, py, 4, px, py, 45);
    grad.addColorStop(0, 'rgba(24, 34, 44, 0.55)');
    grad.addColorStop(1, 'rgba(24, 34, 44, 0)');
    mudCtx.fillStyle = grad;
    mudCtx.fillRect(px - 45, py - 45, 90, 90);
  }
  const mudRoad = reg(configureTexture(mudC, true, maxAnisotropy, 10, 2));

  const [mudBC, mudBCtx] = makeCanvas(256, 256);
  mudBCtx.fillStyle = '#808080';
  mudBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const px = Math.abs((Math.sin(i * 45.164) * 9991.3) % 1) * 256;
    const py = Math.abs((Math.sin(i * 91.771) * 7711.9) % 1) * 256;
    const shade = 95 + (i % 70);
    mudBCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    mudBCtx.fillRect(px, py, 3 + (i % 5), 2 + (i % 4));
  }
  const mudBump = reg(configureTexture(mudBC, false, maxAnisotropy, 10, 2));

  // 2. Corrugated Tin Roof (Galvanized + monsoon rust + moss)
  const [tinC, tinCtx] = makeCanvas(512, 512);
  const [tinBC, tinBCtx] = makeCanvas(256, 256);
  const flutes = 28;
  for (let i = 0; i < flutes; i++) {
    const x0 = (i / flutes) * 512;
    const w = 512 / flutes;
    const grad = tinCtx.createLinearGradient(x0, 0, x0 + w, 0);
    grad.addColorStop(0, '#2a333b');
    grad.addColorStop(0.35, '#596770');
    grad.addColorStop(0.55, '#6d7c86');
    grad.addColorStop(1, '#262e35');
    tinCtx.fillStyle = grad;
    tinCtx.fillRect(x0, 0, w + 1, 512);

    const bx0 = (i / flutes) * 256;
    const bw = 256 / flutes;
    const bgrad = tinBCtx.createLinearGradient(bx0, 0, bx0 + bw, 0);
    bgrad.addColorStop(0, '#303030');
    bgrad.addColorStop(0.5, '#e8e8e8');
    bgrad.addColorStop(1, '#303030');
    tinBCtx.fillStyle = bgrad;
    tinBCtx.fillRect(bx0, 0, bw + 1, 256);
  }
  // Rust & monsoon stain patches
  for (let i = 0; i < 42; i++) {
    const rx = ((i * 83) % 480) + 16;
    const ry = ((i * 137) % 480) + 16;
    const rr = 14 + (i % 28);
    const rgrad = tinCtx.createRadialGradient(rx, ry, 2, rx, ry, rr);
    if (i % 4 === 0) {
      rgrad.addColorStop(0, 'rgba(30, 52, 34, 0.55)'); // monsoon moss
      rgrad.addColorStop(1, 'rgba(30, 52, 34, 0)');
    } else {
      rgrad.addColorStop(0, 'rgba(104, 48, 24, 0.62)'); // oxidized rust
      rgrad.addColorStop(1, 'rgba(104, 48, 24, 0)');
    }
    tinCtx.fillStyle = rgrad;
    tinCtx.fillRect(rx - rr, ry - rr, rr * 2, rr * 2);
  }
  // Horizontal sheet seam
  tinCtx.fillStyle = 'rgba(10,12,15,0.55)';
  tinCtx.fillRect(0, 252, 512, 5);
  const corrugatedTin = reg(configureTexture(tinC, true, maxAnisotropy, 2, 2));
  const corrugatedTinBump = reg(configureTexture(tinBC, false, maxAnisotropy, 2, 2));

  // 3. Woven Bamboo Mat Wall (Bangladeshi Chatai / Bera)
  const [bamWallC, bwCtx] = makeCanvas(256, 256);
  bwCtx.fillStyle = '#473c2b';
  bwCtx.fillRect(0, 0, 256, 256);
  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      bwCtx.fillStyle = diag ? '#5a4b35' : '#3a3022';
      bwCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      bwCtx.strokeStyle = 'rgba(18, 14, 10, 0.45)';
      bwCtx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);
    }
  }
  // Damp bottom grime gradient
  const dampGrad = bwCtx.createLinearGradient(0, 150, 0, 256);
  dampGrad.addColorStop(0, 'rgba(15, 22, 16, 0)');
  dampGrad.addColorStop(1, 'rgba(18, 26, 18, 0.65)');
  bwCtx.fillStyle = dampGrad;
  bwCtx.fillRect(0, 150, 256, 106);
  const wovenBambooWall = reg(configureTexture(bamWallC, true, maxAnisotropy, 3, 2));

  // 4. Weathered Wood Planks
  const [woodC, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#3d2c1e';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    wCtx.fillStyle = i % 2 === 0 ? '#453222' : '#38281b';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = '#1b120b';
    wCtx.fillRect(0, y + 30, 256, 2);
    // Grain streaks
    for (let g = 0; g < 10; g++) {
      wCtx.fillStyle = 'rgba(20, 12, 6, 0.2)';
      wCtx.fillRect(0, y + 3 + g * 2.6, 256, 1);
    }
  }
  const woodPlank = reg(configureTexture(woodC, true, maxAnisotropy, 2, 2));

  // 5. Bamboo Culm (segmented green-olive stalks)
  const [culmC, cCtx] = makeCanvas(128, 256);
  const cGrad = cCtx.createLinearGradient(0, 0, 128, 0);
  cGrad.addColorStop(0, '#1e3222');
  cGrad.addColorStop(0.45, '#3b5734');
  cGrad.addColorStop(0.7, '#2d4528');
  cGrad.addColorStop(1, '#1a2b1d');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 128, 256);
  // Segment nodes
  for (const ny of [42, 128, 214]) {
    cCtx.fillStyle = '#141f14';
    cCtx.fillRect(0, ny, 128, 4);
    cCtx.fillStyle = '#60744e';
    cCtx.fillRect(0, ny + 4, 128, 3);
  }
  const bambooCulm = reg(configureTexture(culmC, true, maxAnisotropy, 1, 2));

  // 6. Aged Brick & Mossy Lime Plaster
  const [brickC, brCtx] = makeCanvas(256, 256);
  brCtx.fillStyle = '#4e4840';
  brCtx.fillRect(0, 0, 256, 256);
  // Exposed weathered red bricks peeking through plaster
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row * 7 + col * 13) % 3 === 0) {
        const bx = col * 52 + (row % 2) * 24;
        const by = row * 26;
        brCtx.fillStyle = '#5e3528';
        brCtx.fillRect(bx, by, 44, 20);
      }
    }
  }
  // Damp patches
  for (let i = 0; i < 20; i++) {
    const x = (i * 53) % 240;
    const y = (i * 89) % 240;
    const g = brCtx.createRadialGradient(x, y, 2, x, y, 36);
    g.addColorStop(0, 'rgba(20, 32, 24, 0.5)');
    g.addColorStop(1, 'rgba(20, 32, 24, 0)');
    brCtx.fillStyle = g;
    brCtx.fillRect(x - 36, y - 36, 72, 72);
  }
  const brickPlaster = reg(configureTexture(brickC, true, maxAnisotropy, 2, 1));

  // 7. Water Ripple Texture
  const [watC, watCtx] = makeCanvas(256, 256);
  watCtx.fillStyle = '#0c1821';
  watCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const x = (i * 71) % 256;
    const y = (i * 113) % 256;
    watCtx.strokeStyle = 'rgba(130, 156, 176, 0.22)';
    watCtx.lineWidth = 1.5;
    watCtx.beginPath();
    watCtx.ellipse(x, y, 14 + (i % 16), 5 + (i % 6), 0, 0, Math.PI * 2);
    watCtx.stroke();
  }
  const waterRipple = reg(configureTexture(watC, true, maxAnisotropy, 4, 4));

  // 8. Soft Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const shG = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shG.addColorStop(0, 'rgba(0,0,0,0.72)');
  shG.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  shG.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shG;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = reg(configureTexture(shC, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Wet Mud Footprints Decal (barefoot human prints)
  const [fpC, fpCtx] = makeCanvas(256, 128);
  fpCtx.clearRect(0, 0, 256, 128);
  const drawFoot = (cx: number, cy: number, flip: number) => {
    fpCtx.save();
    fpCtx.translate(cx, cy);
    fpCtx.fillStyle = 'rgba(10, 14, 18, 0.85)';
    fpCtx.beginPath();
    fpCtx.ellipse(-10, 0, 16, 9, 0.08 * flip, 0, Math.PI * 2);
    fpCtx.fill();
    fpCtx.beginPath();
    fpCtx.ellipse(12, 1 * flip, 12, 8, -0.05 * flip, 0, Math.PI * 2);
    fpCtx.fill();
    // Toes
    for (let t = 0; t < 5; t++) {
      fpCtx.beginPath();
      fpCtx.arc(25 + (t === 0 ? 3 : 0), (-7 + t * 3.5) * flip, t === 0 ? 3.2 : 2.1, 0, Math.PI * 2);
      fpCtx.fill();
    }
    // Wet pale specular rim so player can spot footprints under lantern light
    fpCtx.strokeStyle = 'rgba(130, 166, 190, 0.55)';
    fpCtx.lineWidth = 1.5;
    fpCtx.beginPath();
    fpCtx.ellipse(0, 0, 28, 12, 0, 0, Math.PI * 2);
    fpCtx.stroke();
    fpCtx.restore();
  };
  drawFoot(64, 42, 1);
  drawFoot(176, 86, -1);
  const footprintsDecal = reg(configureTexture(fpC, true, maxAnisotropy, 1, 1));
  footprintsDecal.wrapS = THREE.ClampToEdgeWrapping;
  footprintsDecal.wrapT = THREE.ClampToEdgeWrapping;

  // 10. Authentic Rural Bengali Tea Stall Signboard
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
  // Weather grime
  sCtx.fillStyle = 'rgba(12, 16, 18, 0.35)';
  sCtx.fillRect(0, 0, 512, 24);
  const teaStallSign = reg(configureTexture(signC, true, maxAnisotropy, 1, 1));
  teaStallSign.wrapS = THREE.ClampToEdgeWrapping;
  teaStallSign.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Forest Warning Signboard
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
  const forestWarnSign = reg(configureTexture(warnC, true, maxAnisotropy, 1, 1));
  forestWarnSign.wrapS = THREE.ClampToEdgeWrapping;
  forestWarnSign.wrapT = THREE.ClampToEdgeWrapping;

  return {
    mudRoad,
    mudBump,
    corrugatedTin,
    corrugatedTinBump,
    wovenBambooWall,
    woodPlank,
    bambooCulm,
    brickPlaster,
    waterRipple,
    contactShadow,
    footprintsDecal,
    teaStallSign,
    forestWarnSign,
    dispose: () => {
      created.forEach((t) => t.dispose());
    },
  };
}
