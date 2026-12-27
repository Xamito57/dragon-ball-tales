// Procedural PBR texture & unique ant chitin skin generator.
// Materiality follows antialgorithm: no flat plastic gradients; every surface carries
// soil grit, quartz flecks, root strata, worn clay, condensation, and hand-painted uniqueness.

import * as THREE from 'three';
import { WORLD, getSurfaceY, evalCutawaySDF, sampleSoilLayer } from './constants.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast value noise for organic soil granularity
function hash2(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function fbm2(x, y, octaves = 3) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const px = x * freq;
    const py = y * freq;
    const ix = Math.floor(px);
    const iy = Math.floor(py);
    const fx = px - ix;
    const fy = py - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    v += (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * amp;
    freq *= 2.05;
    amp *= 0.48;
  }
  return v;
}

// High-resolution cutaway soil texture showing Brazilian Terra Roxa strata,
// gravel seams, root shadows, and recessed chamber cavity ambient occlusion.
export function createCutawayTextures(width = 768, height = 420) {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const ctx = colorCanvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(width, height);
  const bData = bImg.data;

  const maxY = 4.2;
  const minY = WORLD.bottomY;

  for (let py = 0; py < height; py++) {
    const v = 1 - py / (height - 1);
    const y = minY + v * (maxY - minY);
    for (let px = 0; px < width; px++) {
      const u = px / (width - 1);
      const x = WORLD.minX + u * (WORLD.maxX - WORLD.minX);
      const surfY = getSurfaceY(x, WORLD.frontZ);
      const sdf = evalCutawaySDF(x, y);
      const idx = (py * width + px) * 4;

      if (y > surfY + 0.08) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 255;
        continue;
      }

      const layer = sampleSoilLayer(x, y, surfY);
      const n1 = fbm2(x * 1.4, y * 1.8, 3);
      const n2 = fbm2(x * 5.2 + 12, y * 5.5 - 7, 2);
      const grain = hash2(px * 0.7, py * 0.7);
      const stratum = Math.sin(y * 3.8 + fbm2(x * 0.45, y * 0.6, 2) * 3.2) * 0.5 + 0.5;

      // Cavity factor: 0 on solid impassable wall, 1 deep inside open walkable tunnel/chamber
      const inCavity = Math.max(0, Math.min(1, sdf / 0.45));
      const edgeLip = Math.exp(-Math.pow((sdf - 0.03) * 7.5, 2)); // crisp sunlit bevel showing tunnel wall boundary

      let r = layer.base[0] * (1 - inCavity * 0.68) + 22 * (inCavity * 0.68);
      let g = layer.base[1] * (1 - inCavity * 0.68) + 12 * (inCavity * 0.68);
      let b = layer.base[2] * (1 - inCavity * 0.68) + 9 * (inCavity * 0.68);

      // Blend horizontal clay bands & fine humus/ochre variegation on solid wall
      const mod = 0.8 + n1 * 0.34 + (stratum - 0.5) * 0.14 + (grain - 0.5) * 0.11;
      r *= mod;
      g *= mod * (layer.horizon === 1 ? 0.96 : 1.0);
      b *= mod * (layer.horizon === 2 ? 0.94 : 1.0);

      // Crisp warm sunlit rim along the exact open/closed soil edge so paths read in 1 glance
      if (edgeLip > 0.05 && inCavity < 0.7) {
        r += edgeLip * 42 * (1 - inCavity * 0.4);
        g += edgeLip * 26 * (1 - inCavity * 0.4);
        b += edgeLip * 14 * (1 - inCavity * 0.4);
      }

      // Quartz/pebble flecks more common in Horizonte B & C
      const pebbleChance = layer.horizon === 3 ? 0.965 : layer.horizon === 2 ? 0.985 : 0.992;
      if (n2 > 0.63 && grain > pebbleChance && inCavity < 0.85) {
        r = 188 + grain * 36;
        g = 171 + grain * 32;
        b = 148 + grain * 26;
      }

      // Subtle deeper cavity damp sheen near drainage sump & royal chamber
      if (inCavity > 0.25 && y < -6.5) {
        const damp = Math.min(0.28, (-y - 6.5) * 0.045);
        r *= 1 - damp * 0.6;
        g *= 1 - damp * 0.4;
        b += damp * 14;
      }

      // Very dark rim AO right at the wall crease of each chamber
      const crease = sdf > 0.02 && sdf < 0.35 ? Math.sin(((sdf - 0.02) / 0.33) * Math.PI) * 0.22 : 0;
      r *= 1 - crease;
      g *= 1 - crease;
      b *= 1 - crease;

      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;

      const bumpVal = Math.max(0, Math.min(255, 118 + (n2 - 0.5) * 140 + (grain - 0.5) * 70 - edgeLip * 30));
      bData[idx] = bumpVal;
      bData[idx + 1] = bumpVal;
      bData[idx + 2] = bumpVal;
      bData[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  // Paint delicate organic root shadows & fine earthworm cracks directly across the strata
  const rand = mulberry32(4217);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    let rx = rand() * width;
    let ry = (0.04 + rand() * 0.16) * height;
    const len = 36 + rand() * 140;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.strokeStyle = `rgba(68, 42, 24, ${0.22 + rand() * 0.36})`;
    ctx.lineWidth = 0.8 + rand() * 2.2;
    for (let s = 0; s < len; s += 8) {
      rx += (rand() - 0.5) * 10;
      ry += 4 + rand() * 6;
      ctx.lineTo(rx, ry);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Fine natural mineral flecks, mica specks & tiny clay nodules (no blurry polka-dots!)
  for (let i = 0; i < 320; i++) {
    const px = rand() * width;
    const py = height * 0.14 + rand() * height * 0.84;
    const rad = 0.7 + rand() * 1.6;
    const isClay = rand() < 0.45;
    ctx.fillStyle = isClay
      ? `rgba(164, 78, 48, ${0.22 + rand() * 0.25})`
      : `rgba(196, 178, 152, ${0.14 + rand() * 0.2})`;
    ctx.beginPath();
    ctx.ellipse(px, py, rad, rad * (0.5 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = width >= 512 ? 4 : 1;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = width >= 512 ? 4 : 1;

  return { colorTex, bumpTex, minY, maxY };
}

// Surface soil & dry grass/serrapilheira texture
export function createSurfaceTexture(size = 384) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const v = py / size;
      const n1 = fbm2(u * 8, v * 8, 3);
      const n2 = fbm2(u * 26 + 4, v * 26 - 9, 2);
      const g = hash2(px * 0.9, py * 0.9);

      // Rich terracotta dirt mixed with mossy dark humus patches
      const mossMix = Math.max(0, Math.min(1, (n1 - 0.56) * 2.8));
      let r = 138 * (1 - mossMix) + 74 * mossMix;
      let gr = 68 * (1 - mossMix) + 92 * mossMix;
      let b = 45 * (1 - mossMix) + 46 * mossMix;

      const s = 0.78 + n2 * 0.34 + (g - 0.5) * 0.14;
      const idx = (py * size + px) * 4;
      d[idx] = Math.min(255, r * s);
      d[idx + 1] = Math.min(255, gr * s);
      d[idx + 2] = Math.min(255, b * s);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Hand-scattered dry leaf specks & twigs across the surface texture
  const rand = mulberry32(991);
  const speckCount = Math.round(size * 0.8);
  for (let i = 0; i < speckCount; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(92,58,34,0.34)' : 'rgba(156,112,62,0.28)';
    ctx.beginPath();
    ctx.ellipse(rand() * size, rand() * size, 2 + rand() * 5, 1 + rand() * 2.5, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1.4);
  tex.anisotropy = size >= 384 ? 4 : 1;
  return tex;
}

// Subtle optical glass edge smear & condensation rim texture (makes the cutaway feel physical!)
export function createGlassOverlayTexture() {
  const w = 512;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Subtle dusty soil vignette near the outer rim edges only — keep center crystal clear!
  const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.14);
  topGrad.addColorStop(0, 'rgba(182, 128, 92, 0.22)');
  topGrad.addColorStop(1, 'rgba(182, 128, 92, 0.0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, w, h * 0.14);

  const botGrad = ctx.createLinearGradient(0, h * 0.84, 0, h);
  botGrad.addColorStop(0, 'rgba(116, 128, 134, 0.0)');
  botGrad.addColorStop(1, 'rgba(145, 168, 178, 0.18)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, h * 0.84, w, h * 0.16);

  const rand = mulberry32(3031);
  // Sparse tiny condensation beads near bottom humid corners
  for (let i = 0; i < 65; i++) {
    const x = rand() < 0.5 ? rand() * w * 0.18 : w * (0.76 + rand() * 0.24);
    const y = h * (0.62 + rand() * 0.36);
    ctx.fillStyle = `rgba(226, 238, 245, ${0.14 + rand() * 0.24})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.8 + rand() * 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Diagonal faint glass reflection sheen
  const sheen = ctx.createLinearGradient(0, 0, w, h * 0.9);
  sheen.addColorStop(0.0, 'rgba(255, 244, 224, 0.08)');
  sheen.addColorStop(0.22, 'rgba(255, 244, 224, 0.0)');
  sheen.addColorStop(0.75, 'rgba(210, 228, 240, 0.0)');
  sheen.addColorStop(0.84, 'rgba(255, 246, 232, 0.045)');
  sheen.addColorStop(1.0, 'rgba(255, 246, 232, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Unique procedural chitin skin texture per individual ant!
// Generates a distinct dorsal banding / mottled / striped / saddle carapace + biologist paint dot.
export function createAntSkinTexture(skin) {
  const w = 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Rich base carapace gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, skin.highlightHex);
  grad.addColorStop(0.42, skin.primaryHex);
  grad.addColorStop(0.82, skin.secondaryHex);
  grad.addColorStop(1, '#140c0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = mulberry32(skin.seed);

  ctx.save();
  if (skin.pattern === 'bands') {
    const count = 3 + (skin.seed % 3);
    for (let i = 0; i < count; i++) {
      const y = h * (0.2 + i * (0.6 / count));
      ctx.fillStyle = skin.stripeHex;
      ctx.globalAlpha = 0.72 + rand() * 0.2;
      ctx.fillRect(0, y, w, 6 + rand() * 7);
    }
  } else if (skin.pattern === 'chevron') {
    ctx.strokeStyle = skin.stripeHex;
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.75;
    for (let y = 18; y < h; y += 22) {
      ctx.beginPath();
      ctx.moveTo(0, y + 10);
      ctx.lineTo(w * 0.5, y - 6);
      ctx.lineTo(w, y + 10);
      ctx.stroke();
    }
  } else if (skin.pattern === 'speckle') {
    ctx.fillStyle = skin.stripeHex;
    for (let i = 0; i < 42; i++) {
      ctx.globalAlpha = 0.4 + rand() * 0.5;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 3 + rand() * 7, 2 + rand() * 4, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'saddle') {
    ctx.fillStyle = skin.stripeHex;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.46, w * 0.42, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.pattern === 'dipped') {
    const dip = ctx.createLinearGradient(0, h * 0.52, 0, h);
    dip.addColorStop(0, 'rgba(0,0,0,0)');
    dip.addColorStop(1, skin.stripeHex);
    ctx.fillStyle = dip;
    ctx.fillRect(0, h * 0.48, w, h * 0.52);
  } else {
    // 'stripe' — dorsal longitudinal split stripe
    ctx.fillStyle = skin.stripeHex;
    ctx.globalAlpha = 0.82;
    ctx.fillRect(w * 0.42, 0, w * 0.16, h);
    ctx.fillRect(w * 0.25, h * 0.22, w * 0.08, h * 0.55);
    ctx.fillRect(w * 0.67, h * 0.22, w * 0.08, h * 0.55);
  }

  // Subtle biological micro-pitting grain across carapace
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rand() < 0.5 ? 'rgba(255,245,230,0.08)' : 'rgba(10,5,3,0.12)';
    ctx.globalAlpha = 1;
    ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// Bark & terracotta side block texture
export function createSideSoilTexture() {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let py = 0; py < h; py++) {
    const v = 1 - py / (h - 1);
    const y = WORLD.bottomY + v * (3.6 - WORLD.bottomY);
    for (let px = 0; px < w; px++) {
      const layer = sampleSoilLayer(px * 0.1, y, 0.4);
      const n = fbm2(px * 0.06, py * 0.09, 3);
      const g = hash2(px, py);
      const mod = 0.66 + n * 0.34 + (g - 0.5) * 0.12;
      const idx = (py * w + px) * 4;
      d[idx] = Math.min(255, layer.base[0] * mod);
      d[idx + 1] = Math.min(255, layer.base[1] * mod);
      d[idx + 2] = Math.min(255, layer.base[2] * mod);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Organic spongy white-cream fungus garden texture
export function createFungusTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d7ccb2';
  ctx.fillRect(0, 0, s, s);
  const rand = mulberry32(773);
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = rand() < 0.65 ? '#5e563f' : '#efe7d2';
    ctx.globalAlpha = 0.35 + rand() * 0.45;
    ctx.beginPath();
    ctx.arc(rand() * s, rand() * s, 1 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
