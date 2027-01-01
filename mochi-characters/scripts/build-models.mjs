#!/usr/bin/env node
/**
 * @fileoverview Standalone procedural glTF 2.0 (.glb) generator for 4 original
 * "mochi-mochi" healing 3D characters.
 *
 * Zero external npm dependencies (uses Node.js built-in fs, path, zlib).
 * Each exported .glb includes:
 *  - Sculpted smooth low-poly-to-toon geometry (Y-up, +Z forward, bottom at y=0)
 *  - Embedded soft painterly PNG textures (no external texture files required)
 *  - Standardized 6 morph targets (BlendShapes):
 *      ["blink", "mouthOpen", "happy", "sleepy", "pout", "squish"]
 *  - 5 built-in glTF AnimationClips:
 *      Idle_Breath_Blink, Talk_PakuPaku, Expr_Happy, Expr_Sleepy, Expr_Pout
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../models');

export const MORPH_NAMES = ['blink', 'mouthOpen', 'happy', 'sleepy', 'pout', 'squish'];

// ============================================================================
// Math & Color Utilities
// ============================================================================

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToRgb255(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function hexToLinearRGBA(hex, alpha = 1) {
  const [r, g, b] = hexToRgb255(hex);
  return [srgbToLinear(r / 255), srgbToLinear(g / 255), srgbToLinear(b / 255), alpha];
}

function normalize3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function eulerXYZToQuat(rx, ry, rz) {
  const cx = Math.cos(rx * 0.5), sx = Math.sin(rx * 0.5);
  const cy = Math.cos(ry * 0.5), sy = Math.sin(ry * 0.5);
  const cz = Math.cos(rz * 0.5), sz = Math.sin(rz * 0.5);
  const x = sx * cy * cz + cx * sy * sz;
  const y = cx * sy * cz - sx * cy * sz;
  const z = cx * cy * sz + sx * sy * cz;
  const w = cx * cy * cz - sx * sy * sz;
  const l = Math.hypot(x, y, z, w) || 1;
  return [x / l, y / l, z / l, w / l];
}

// Deterministic pseudo-random noise for soft painterly textures
function hash2(x, y, seed = 1) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x, y, seed = 1) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

// ============================================================================
// Pure Node.js PNG Encoder
// ============================================================================

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    rgba.copy ? rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride)
      : raw.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function makeTexture(width, height, pixelFn) {
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    // v = 0 at top of PNG (glTF UV v=0 is top of image)
    const v = (y + 0.5) / height;
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const [r, g, b, a = 255] = pixelFn(u, v, x, y);
      const idx = (y * width + x) * 4;
      data[idx] = clamp(Math.round(r), 0, 255);
      data[idx + 1] = clamp(Math.round(g), 0, 255);
      data[idx + 2] = clamp(Math.round(b), 0, 255);
      data[idx + 3] = clamp(Math.round(a), 0, 255);
    }
  }
  return encodePNG(width, height, data);
}

// ============================================================================
// Pure Node.js glTF 2.0 (.glb) Writer
// ============================================================================

class GltfBuilder {
  constructor(assetExtras = {}) {
    this.binChunks = [];
    this.binLength = 0;
    this.bufferViews = [];
    this.accessors = [];
    this.images = [];
    this.samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 33071 }];
    this.textures = [];
    this.materials = [];
    this.meshes = [];
    this.nodes = [];
    this.animations = [];
    this.rootNodes = [];
    this.assetExtras = assetExtras;
  }

  _appendBin(buf) {
    const pad = (4 - (this.binLength % 4)) % 4;
    if (pad > 0) {
      this.binChunks.push(Buffer.alloc(pad));
      this.binLength += pad;
    }
    const byteOffset = this.binLength;
    this.binChunks.push(buf);
    this.binLength += buf.length;
    return { byteOffset, byteLength: buf.length };
  }

  addBufferView(buf, target = undefined) {
    const { byteOffset, byteLength } = this._appendBin(buf);
    const bv = { buffer: 0, byteOffset, byteLength };
    if (target !== undefined) bv.target = target;
    const idx = this.bufferViews.length;
    this.bufferViews.push(bv);
    return idx;
  }

  addFloatAccessor(flatArray, type, computeMinMax = true, target = undefined) {
    const comps = type === 'SCALAR' ? 1 : type === 'VEC2' ? 2 : type === 'VEC3' ? 3 : 4;
    const f32 = flatArray instanceof Float32Array ? flatArray : new Float32Array(flatArray);
    const count = f32.length / comps;
    const buf = Buffer.from(f32.buffer, f32.byteOffset, f32.byteLength);
    const bvIdx = this.addBufferView(buf, target);
    const acc = {
      bufferView: bvIdx,
      componentType: 5126,
      count,
      type,
    };
    if (computeMinMax && count > 0) {
      const min = new Array(comps).fill(Infinity);
      const max = new Array(comps).fill(-Infinity);
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < comps; c++) {
          const val = f32[i * comps + c];
          if (val < min[c]) min[c] = val;
          if (val > max[c]) max[c] = val;
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = this.accessors.length;
    this.accessors.push(acc);
    return idx;
  }

  addIndexAccessor(indicesArray) {
    let maxIdx = 0;
    for (let i = 0; i < indicesArray.length; i++) {
      if (indicesArray[i] > maxIdx) maxIdx = indicesArray[i];
    }
    const useU32 = maxIdx > 65534;
    const typed = useU32 ? new Uint32Array(indicesArray) : new Uint16Array(indicesArray);
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const bvIdx = this.addBufferView(buf, 34963);
    const acc = {
      bufferView: bvIdx,
      componentType: useU32 ? 5125 : 5123,
      count: typed.length,
      type: 'SCALAR',
      min: [0],
      max: [maxIdx],
    };
    const idx = this.accessors.length;
    this.accessors.push(acc);
    return idx;
  }

  addTextureFromPNG(pngBuffer, name) {
    const bvIdx = this.addBufferView(pngBuffer);
    const imgIdx = this.images.length;
    this.images.push({ bufferView: bvIdx, mimeType: 'image/png', name });
    const texIdx = this.textures.length;
    this.textures.push({ sampler: 0, source: imgIdx, name });
    return texIdx;
  }

  addMaterial({ name, colorHex = '#ffffff', textureIdx = null, roughness = 0.78, metallic = 0.0, doubleSided = false, emissiveHex = null, emissiveStrength = 0 }) {
    const pbr = {
      baseColorFactor: textureIdx !== null ? [1, 1, 1, 1] : hexToLinearRGBA(colorHex, 1),
      metallicFactor: metallic,
      roughnessFactor: roughness,
    };
    if (textureIdx !== null) {
      pbr.baseColorTexture = { index: textureIdx };
    }
    const mat = {
      name,
      pbrMetallicRoughness: pbr,
      doubleSided,
    };
    if (emissiveHex && emissiveStrength > 0) {
      const [r, g, b] = hexToLinearRGBA(emissiveHex);
      mat.emissiveFactor = [r * emissiveStrength, g * emissiveStrength, b * emissiveStrength];
    }
    const idx = this.materials.length;
    this.materials.push(mat);
    return idx;
  }

  /**
   * Adds a mesh with optional 6 standardized morph targets.
   * geom: { positions: Float32Array, normals: Float32Array, uvs: Float32Array, indices: number[], morphs?: Record<string, Float32Array> }
   */
  addMesh(name, geom, materialIdx, includeStandardMorphs = false) {
    const posAcc = this.addFloatAccessor(geom.positions, 'VEC3', true, 34962);
    const normAcc = this.addFloatAccessor(geom.normals, 'VEC3', false, 34962);
    const uvAcc = this.addFloatAccessor(geom.uvs, 'VEC2', false, 34962);
    const idxAcc = this.addIndexAccessor(geom.indices);

    const primitive = {
      attributes: {
        POSITION: posAcc,
        NORMAL: normAcc,
        TEXCOORD_0: uvAcc,
      },
      indices: idxAcc,
      material: materialIdx,
    };

    const meshDef = { name, primitives: [primitive] };
    if (includeStandardMorphs) {
      const targets = [];
      const zero = new Float32Array(geom.positions.length);
      for (const mName of MORPH_NAMES) {
        const delta = geom.morphs && geom.morphs[mName] ? geom.morphs[mName] : zero;
        const deltaAcc = this.addFloatAccessor(delta, 'VEC3', true, 34962);
        targets.push({ POSITION: deltaAcc });
      }
      primitive.targets = targets;
      meshDef.weights = MORPH_NAMES.map(() => 0);
      meshDef.extras = { targetNames: [...MORPH_NAMES] };
    }

    const idx = this.meshes.length;
    this.meshes.push(meshDef);
    return idx;
  }

  addNode({ name, mesh = undefined, translation = undefined, rotation = undefined, scale = undefined, children = undefined, extras = undefined }) {
    const node = { name };
    if (mesh !== undefined) node.mesh = mesh;
    if (translation) node.translation = translation;
    if (rotation) node.rotation = rotation;
    if (scale) node.scale = scale;
    if (children && children.length > 0) node.children = children;
    if (extras) node.extras = extras;
    const idx = this.nodes.length;
    this.nodes.push(node);
    return idx;
  }

  /**
   * Adds an AnimationClip.
   * tracks: Array<{ node: number, path: 'translation'|'rotation'|'scale'|'weights', times: number[], values: number[] }>
   */
  addAnimation(name, tracks) {
    const samplers = [];
    const channels = [];
    for (const tr of tracks) {
      const inputAcc = this.addFloatAccessor(tr.times, 'SCALAR', true);
      let outType = 'VEC3';
      if (tr.path === 'rotation') outType = 'VEC4';
      else if (tr.path === 'weights') outType = 'SCALAR';
      const outputAcc = this.addFloatAccessor(tr.values, outType, false);
      const samplerIdx = samplers.length;
      samplers.push({
        input: inputAcc,
        interpolation: tr.interpolation || 'LINEAR',
        output: outputAcc,
      });
      channels.push({
        sampler: samplerIdx,
        target: { node: tr.node, path: tr.path },
      });
    }
    this.animations.push({ name, channels, samplers });
  }

  toGLB() {
    const padBin = (4 - (this.binLength % 4)) % 4;
    if (padBin > 0) {
      this.binChunks.push(Buffer.alloc(padBin));
      this.binLength += padBin;
    }
    const binBuf = Buffer.concat(this.binChunks);

    const gltf = {
      asset: {
        version: '2.0',
        generator: 'MochiCharacters Procedural GLB Builder v1.0',
        extras: this.assetExtras,
      },
      scene: 0,
      scenes: [{ name: 'CharacterScene', nodes: this.rootNodes }],
      nodes: this.nodes,
      meshes: this.meshes,
      materials: this.materials,
      textures: this.textures.length ? this.textures : undefined,
      images: this.images.length ? this.images : undefined,
      samplers: this.textures.length ? this.samplers : undefined,
      animations: this.animations.length ? this.animations : undefined,
      accessors: this.accessors,
      bufferViews: this.bufferViews,
      buffers: [{ byteLength: binBuf.length }],
    };

    const jsonStr = JSON.stringify(gltf);
    let jsonBuf = Buffer.from(jsonStr, 'utf8');
    const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
    if (jsonPad > 0) {
      jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
    }

    const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // "glTF"
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLen, 8);

    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonBuf.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuf.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

    return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
  }
}

// ============================================================================
// Geometry Primitives & Sculpting Helpers
// ============================================================================

function computeSmoothNormals(positions, indices, seamMap = null) {
  const count = positions.length / 3;
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const ax = positions[a], ay = positions[a + 1], az = positions[a + 2];
    const bx = positions[b], by = positions[b + 1], bz = positions[b + 2];
    const cx = positions[c], cy = positions[c + 1], cz = positions[c + 2];
    const abx = bx - ax, aby = by - ay, abz = bz - az;
    const acx = cx - ax, acy = cy - ay, acz = cz - az;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    normals[a] += nx; normals[a + 1] += ny; normals[a + 2] += nz;
    normals[b] += nx; normals[b + 1] += ny; normals[b + 2] += nz;
    normals[c] += nx; normals[c + 1] += ny; normals[c + 2] += nz;
  }
  // Weld UV seam normals so back seam is completely invisible
  if (seamMap) {
    for (const [iA, iB] of seamMap) {
      const a = iA * 3, b = iB * 3;
      const nx = normals[a] + normals[b];
      const ny = normals[a + 1] + normals[b + 1];
      const nz = normals[a + 2] + normals[b + 2];
      normals[a] = normals[b] = nx;
      normals[a + 1] = normals[b + 1] = ny;
      normals[a + 2] = normals[b + 2] = nz;
    }
  }
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    const [nx, ny, nz] = normalize3(normals[o], normals[o + 1], normals[o + 2]);
    normals[o] = nx;
    normals[o + 1] = ny;
    normals[o + 2] = nz;
  }
  return normals;
}

/**
 * Generates a closed smooth grid surface parameterized by (u, v) in [0, 1]x[0, 1]
 * where u wraps horizontally around theta ∈ [0, 2π] (theta=0 is +Z front, +theta goes +X)
 * and v goes from bottom pole (v=0) to top pole (v=1).
 * Note: glTF UV v=0 is top of texture, so UV.v = 1 - v (top of head = top of texture!).
 */
function buildSculptedLathe(pointFn, segU = 40, segV = 28) {
  const cols = segU + 1;
  const rows = segV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];
  const seamMap = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Slight epsilon away from exact pole for clean tangents while poles remain closed
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      // theta = 0 at u = 0.5 (+Z front), seam cleanly at back (-Z, u = 0 and u = 1)
      const theta = (u - 0.5) * Math.PI * 2;
      const [x, y, z] = pointFn(v, theta, u);
      const idx = iv * cols + iu;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - v;
    }
    seamMap.push([iv * cols, iv * cols + segU]);
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      // Counter-clockwise when viewed from outside (+theta goes left-to-right on front)
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const normals = computeSmoothNormals(positions, indices, seamMap);
  return { positions, normals, uvs, indices };
}

/**
 * Computes analytical surface point & outward normal on a lathe body at (v, theta).
 */
function sampleSurfaceFrame(pointFn, v, theta) {
  const epsV = 0.002;
  const epsT = 0.004;
  const p = pointFn(v, theta, theta / (Math.PI * 2) + 0.5);
  const pv = pointFn(clamp(v + epsV, 0.001, 0.999), theta, theta / (Math.PI * 2) + 0.5);
  const pt = pointFn(v, theta + epsT, (theta + epsT) / (Math.PI * 2) + 0.5);
  // Tangent along +theta (right when looking from inside, left-to-right in front +X)
  const tRight = normalize3(pt[0] - p[0], pt[1] - p[1], pt[2] - p[2]);
  const tUp = normalize3(pv[0] - p[0], pv[1] - p[1], pv[2] - p[2]);
  const nOut = normalize3(...cross3(tRight, tUp));
  // Re-orthogonalize tUp
  const orthUp = normalize3(...cross3(nOut, tRight));
  return { p, tRight, tUp: orthUp, nOut };
}

/**
 * Creates an ellipsoid / rounded shape centered at origin.
 */
function createEllipsoid(rx, ry, rz, segU = 20, segV = 14, deformFn = null) {
  return buildSculptedLathe((v, theta) => {
    const phi = (v - 0.5) * Math.PI; // -pi/2 to +pi/2
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    let x = Math.sin(theta) * cPhi * rx;
    let y = sPhi * ry;
    let z = Math.cos(theta) * cPhi * rz;
    if (deformFn) [x, y, z] = deformFn(x, y, z, v, theta);
    return [x, y, z];
  }, segU, segV);
}

/**
 * Creates a rounded superellipsoid / pillowed cube (great for butter pat!).
 */
function createRoundedBox(hx, hy, hz, power = 0.35, segU = 24, segV = 16) {
  const spow = (val, p) => Math.sign(val) * Math.pow(Math.abs(val), p);
  return buildSculptedLathe((v, theta) => {
    const phi = (v - 0.5) * Math.PI;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    const x = spow(Math.sin(theta), power) * spow(cPhi, power) * hx;
    const y = spow(sPhi, power) * hy;
    const z = spow(Math.cos(theta), power) * spow(cPhi, power) * hz;
    return [x, y, z];
  }, segU, segV);
}

/**
 * Creates a swept smooth organic tube along a 3D spine curve (great for squirrel tail, stems!).
 * spineFn(t) -> { p: [x,y,z], r: radius, sx?: 1, sz?: 1 }
 */
function createSweptTube(spineFn, segRing = 18, segLen = 28) {
  const cols = segRing + 1;
  const rows = segLen + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];
  const seamMap = [];

  const samples = [];
  for (let i = 0; i <= segLen; i++) {
    samples.push(spineFn(i / segLen));
  }

  for (let iv = 0; iv <= segLen; iv++) {
    const t = iv / segLen;
    const cur = samples[iv];
    const prev = samples[Math.max(0, iv - 1)];
    const next = samples[Math.min(segLen, iv + 1)];
    const tang = normalize3(
      next.p[0] - prev.p[0],
      next.p[1] - prev.p[1],
      next.p[2] - prev.p[2]
    );
    // Stable side frame (X is perpendicular to YZ plane for tails/stems)
    const ref = Math.abs(tang[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const binorm = normalize3(...cross3(tang, ref));
    const norm = normalize3(...cross3(binorm, tang));

    // Taper to closed caps at t=0 and t=1
    let capScale = 1.0;
    if (iv === 0 || iv === segLen) capScale = 0.001;
    else if (iv === 1) capScale = 0.72;
    else if (iv === segLen - 1) capScale = 0.65;

    const rA = cur.r * (cur.sx || 1) * capScale;
    const rB = cur.r * (cur.sz || 1) * capScale;

    for (let iu = 0; iu <= segRing; iu++) {
      const u = iu / segRing;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = cur.p[0] + norm[0] * ca * rA + binorm[0] * sa * rB;
      const py = cur.p[1] + norm[1] * ca * rA + binorm[1] * sa * rB;
      const pz = cur.p[2] + norm[2] * ca * rA + binorm[2] * sa * rB;
      const idx = iv * cols + iu;
      positions[idx * 3] = px;
      positions[idx * 3 + 1] = py;
      positions[idx * 3 + 2] = pz;
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - t;
    }
    seamMap.push([iv * cols, iv * cols + segRing]);
  }

  for (let iv = 0; iv < segLen; iv++) {
    for (let iu = 0; iu < segRing; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      // Right-handed (norm, binorm, tang): (+binorm) x (+tang) = +norm (outward)
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const normals = computeSmoothNormals(positions, indices, seamMap);
  return { positions, normals, uvs, indices };
}

/**
 * Creates a plump cute leaf mesh oriented along +Z/up from stem at origin.
 */
function createLeaf(length = 0.14, width = 0.075, thickness = 0.016, curl = 0.03) {
  return buildSculptedLathe((v, theta) => {
    // v goes from stem (0) to tip (1); -sin(theta) gives outward (+Y) winding along +Z
    const profile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const w = width * profile;
    const h = thickness * Math.sin(v * Math.PI);
    const x = -Math.sin(theta) * w;
    // Slight midrib cup + gentle upward/outward curl
    const cup = Math.abs(Math.sin(theta)) * 0.010 * profile;
    const y = Math.cos(theta) * h + cup + Math.sin(v * Math.PI) * curl;
    const z = v * length;
    return [x, y, z];
  }, 16, 12);
}

/**
 * Transforms a geometry's positions and recomputes normals.
 */
function transformGeom(geom, fn) {
  const pos = new Float32Array(geom.positions.length);
  for (let i = 0; i < geom.positions.length; i += 3) {
    const [nx, ny, nz] = fn(geom.positions[i], geom.positions[i + 1], geom.positions[i + 2]);
    pos[i] = nx;
    pos[i + 1] = ny;
    pos[i + 2] = nz;
  }
  return {
    positions: pos,
    normals: computeSmoothNormals(pos, geom.indices),
    uvs: new Float32Array(geom.uvs),
    indices: [...geom.indices],
    morphs: geom.morphs,
  };
}

function rotateXYZ(x, y, z, rx, ry, rz) {
  let x1 = x, y1 = y, z1 = z;
  if (rx) {
    const c = Math.cos(rx), s = Math.sin(rx);
    const ny = y1 * c - z1 * s;
    const nz = y1 * s + z1 * c;
    y1 = ny; z1 = nz;
  }
  if (ry) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const nx = x1 * c + z1 * s;
    const nz = -x1 * s + z1 * c;
    x1 = nx; z1 = nz;
  }
  if (rz) {
    const c = Math.cos(rz), s = Math.sin(rz);
    const nx = x1 * c - y1 * s;
    const ny = x1 * s + y1 * c;
    x1 = nx; y1 = ny;
  }
  return [x1, y1, z1];
}

function mergeGeoms(geoms) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of geoms) {
    totalVerts += g.positions.length / 3;
    totalIdx += g.indices.length;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const g of geoms) {
    const nV = g.positions.length / 3;
    positions.set(g.positions, vOff * 3);
    normals.set(g.normals, vOff * 3);
    uvs.set(g.uvs, vOff * 2);
    for (let i = 0; i < g.indices.length; i++) {
      indices[iOff + i] = g.indices[i] + vOff;
    }
    vOff += nV;
    iOff += g.indices.length;
  }
  return { positions, normals, uvs, indices };
}

// ============================================================================
// Shared Mochi Squish Deformation (Keeps All Parts Anchored Together!)
// ============================================================================

/**
 * Computes squish delta for a point in character space (y=0 anchored on floor).
 * Compresses vertically ~15% and bulges plumply horizontally ~12%.
 */
function squishDeltaAt(x, y, z) {
  // Smooth bell bulge peaking around mid-body y=0.35..0.65, zero at feet y=0
  const yNorm = clamp(y, 0, 1.35);
  const dy = -0.155 * yNorm;
  const bulge = 0.125 * Math.sin(clamp(yNorm / 1.02, 0, 1) * Math.PI * 0.92 + 0.08);
  return [x * bulge, dy, z * bulge];
}

function addUniformSquishMorph(geom, offset = [0, 0, 0], rigidAtAnchor = null) {
  if (!geom.morphs) geom.morphs = {};
  const delta = new Float32Array(geom.positions.length);
  for (let i = 0; i < geom.positions.length; i += 3) {
    if (rigidAtAnchor) {
      // Rigidly translates small accessories (like crown berry/butter) so they don't distort while staying seated
      const [dx, dy, dz] = squishDeltaAt(rigidAtAnchor[0], rigidAtAnchor[1], rigidAtAnchor[2]);
      delta[i] = dx;
      delta[i + 1] = dy;
      delta[i + 2] = dz;
    } else {
      const wx = geom.positions[i] + offset[0];
      const wy = geom.positions[i + 1] + offset[1];
      const wz = geom.positions[i + 2] + offset[2];
      const [dx, dy, dz] = squishDeltaAt(wx, wy, wz);
      delta[i] = dx;
      delta[i + 1] = dy;
      delta[i + 2] = dz;
    }
  }
  geom.morphs.squish = delta;
  return geom;
}

// ============================================================================
// Expressive Facial Rig Builder (Blink, Mouth Flap, Happy, Sleepy, Pout!)
// ============================================================================

/**
 * Helper to place a local point (lx, ly, lz) into world space using surface frame.
 */
function frameToWorld(frame, lx, ly, lz) {
  return [
    frame.p[0] + frame.tRight[0] * lx + frame.tUp[0] * ly + frame.nOut[0] * lz,
    frame.p[1] + frame.tRight[1] * lx + frame.tUp[1] * ly + frame.nOut[1] * lz,
    frame.p[2] + frame.tRight[2] * lx + frame.tUp[2] * ly + frame.nOut[2] * lz,
  ];
}

/**
 * Builds one expressive eye bead with smooth morphs:
 *   blink: peaceful downward curved closed lash ◡
 *   happy: joyful upward smiling rainbow arc ◠
 *   sleepy: half-closed drowsy eye
 *   pout: inward-angled sulky eye
 */
function buildEyeGeom(frame, side, cfg) {
  // side: +1 for Left eye (+X, viewer's right), -1 for Right eye (-X, viewer's left)
  const rx = cfg.eyeRx ?? 0.044;
  const ry = cfg.eyeRy ?? 0.052;
  const rz = cfg.eyeRz ?? 0.024;
  const embed = cfg.eyeEmbed ?? 0.005;

  const segU = 22;
  const segV = 14;
  const cols = segU + 1;
  const rows = segV + 1;
  const nVerts = cols * rows;

  const basePos = new Float32Array(nVerts * 3);
  const uvs = new Float32Array(nVerts * 2);
  const indices = [];
  const seamMap = [];

  const morphs = {
    blink: new Float32Array(nVerts * 3),
    mouthOpen: new Float32Array(nVerts * 3),
    happy: new Float32Array(nVerts * 3),
    sleepy: new Float32Array(nVerts * 3),
    pout: new Float32Array(nVerts * 3),
    squish: new Float32Array(nVerts * 3),
  };

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = (v - 0.5) * Math.PI;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const th = (u - 0.5) * Math.PI * 2;
      const ux = Math.sin(th) * cPhi; // -1..1 horizontal
      const uy = sPhi;                // -1..1 vertical
      const uz = Math.cos(th) * cPhi; // -1..1 depth

      const lx = ux * rx;
      const ly = uy * ry;
      const lz = uz * rz + embed;
      const base = frameToWorld(frame, lx, ly, lz);

      const idx = iv * cols + iu;
      basePos[idx * 3] = base[0];
      basePos[idx * 3 + 1] = base[1];
      basePos[idx * 3 + 2] = base[2];
      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = 1 - v;

      // 1. BLINK -> gentle closed curved line ◡
      {
        const bx = ux * rx * 1.24;
        const by = uy * ry * 0.13 - (1 - ux * ux) * 0.008 - 0.004;
        const bz = uz * rz * 0.45 + embed + 0.002;
        const p = frameToWorld(frame, bx, by, bz);
        morphs.blink[idx * 3] = p[0] - base[0];
        morphs.blink[idx * 3 + 1] = p[1] - base[1];
        morphs.blink[idx * 3 + 2] = p[2] - base[2];
      }

      // 2. HAPPY -> super cute smiling rainbow arc ◠
      {
        const hx = ux * rx * 1.26;
        const hy = uy * ry * 0.17 + (1 - ux * ux) * 0.022 + 0.004;
        const hz = uz * rz * 0.48 + embed + 0.004;
        const p = frameToWorld(frame, hx, hy, hz);
        morphs.happy[idx * 3] = p[0] - base[0];
        morphs.happy[idx * 3 + 1] = p[1] - base[1];
        morphs.happy[idx * 3 + 2] = p[2] - base[2];
      }

      // 3. SLEEPY -> top half droops softly down into cozy half-lid eye
      {
        const sy = uy > 0 ? uy * ry * 0.16 : uy * ry * 0.78;
        const p = frameToWorld(frame, ux * rx * 1.04, sy - 0.004, uz * rz * 0.88 + embed);
        morphs.sleepy[idx * 3] = p[0] - base[0];
        morphs.sleepy[idx * 3 + 1] = p[1] - base[1];
        morphs.sleepy[idx * 3 + 2] = p[2] - base[2];
      }

      // 4. POUT -> inner top corner angles downward into adorable grumpy eye
      {
        // inner side is ux * side < 0 (toward center of face)
        const innerFactor = clamp((-ux * side + 0.45) / 1.45, 0, 1);
        const topDrop = uy > 0 ? uy * innerFactor * 0.032 : 0;
        const p = frameToWorld(frame, ux * rx * 0.96, uy * ry * 0.92 - topDrop, uz * rz * 0.95 + embed);
        morphs.pout[idx * 3] = p[0] - base[0];
        morphs.pout[idx * 3 + 1] = p[1] - base[1];
        morphs.pout[idx * 3 + 2] = p[2] - base[2];
      }

      // 5. SQUISH
      const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
      morphs.squish[idx * 3] = sdx;
      morphs.squish[idx * 3 + 1] = sdy;
      morphs.squish[idx * 3 + 2] = sdz;
    }
    seamMap.push([iv * cols, iv * cols + segU]);
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const normals = computeSmoothNormals(basePos, indices, seamMap);
  return { positions: basePos, normals, uvs, indices, morphs };
}

/**
 * Builds twin glossy white catchlights (main upper + mini lower sparkle) per eye.
 * Cleanly hides inside the eye during blink & happy so there are zero stray white dots!
 */
function buildEyeHighlightGeom(frame, side, cfg) {
  const rx = cfg.eyeRx ?? 0.044;
  const ry = cfg.eyeRy ?? 0.052;
  const rz = cfg.eyeRz ?? 0.024;
  const embed = cfg.eyeEmbed ?? 0.005;

  // Main upper-left catchlight + tiny lower-right secondary sparkle
  const dots = [
    { cx: -0.34 * rx, cy: 0.34 * ry, r: 0.0155 },
    { cx: 0.30 * rx, cy: -0.32 * ry, r: 0.0078 },
  ];

  const pieces = [];
  for (const dot of dots) {
    const sph = createEllipsoid(dot.r, dot.r * 1.05, dot.r * 0.55, 10, 8);
    // Project onto front of eye bead
    const nx = dot.cx / rx;
    const ny = dot.cy / ry;
    const nz = Math.sqrt(Math.max(0.15, 1 - nx * nx - ny * ny));
    const cz = nz * rz + embed + 0.0025;

    const nV = sph.positions.length / 3;
    const basePos = new Float32Array(sph.positions.length);
    const morphs = {
      blink: new Float32Array(sph.positions.length),
      mouthOpen: new Float32Array(sph.positions.length),
      happy: new Float32Array(sph.positions.length),
      sleepy: new Float32Array(sph.positions.length),
      pout: new Float32Array(sph.positions.length),
      squish: new Float32Array(sph.positions.length),
    };

    const hiddenCenter = frameToWorld(frame, 0, -0.003, embed - 0.012);
    const sleepyCenter = frameToWorld(frame, dot.cx * 0.85, dot.cy * 0.35 - 0.012, cz - 0.003);
    const poutCenter = frameToWorld(frame, dot.cx * 0.88, dot.cy * 0.80 - 0.008, cz - 0.001);

    for (let i = 0; i < nV; i++) {
      const o = i * 3;
      const sx = sph.positions[o], sy = sph.positions[o + 1], sz = sph.positions[o + 2];
      const base = frameToWorld(frame, dot.cx + sx, dot.cy + sy, cz + sz);
      basePos[o] = base[0];
      basePos[o + 1] = base[1];
      basePos[o + 2] = base[2];

      // Blink & Happy: tuck & collapse cleanly inside eye
      for (const key of ['blink', 'happy']) {
        morphs[key][o] = hiddenCenter[0] - base[0];
        morphs[key][o + 1] = hiddenCenter[1] - base[1];
        morphs[key][o + 2] = hiddenCenter[2] - base[2];
      }

      // Sleepy: shrink & lower slightly into open lower half of sleepy eye
      {
        const s = dot.cy > 0 ? 0.52 : 0.7;
        const p = [
          sleepyCenter[0] + (frame.tRight[0] * sx + frame.tUp[0] * sy + frame.nOut[0] * sz) * s,
          sleepyCenter[1] + (frame.tRight[1] * sx + frame.tUp[1] * sy + frame.nOut[1] * sz) * s,
          sleepyCenter[2] + (frame.tRight[2] * sx + frame.tUp[2] * sy + frame.nOut[2] * sz) * s,
        ];
        morphs.sleepy[o] = p[0] - base[0];
        morphs.sleepy[o + 1] = p[1] - base[1];
        morphs.sleepy[o + 2] = p[2] - base[2];
      }

      // Pout: nudge slightly down
      {
        const s = 0.82;
        const p = [
          poutCenter[0] + (frame.tRight[0] * sx + frame.tUp[0] * sy + frame.nOut[0] * sz) * s,
          poutCenter[1] + (frame.tRight[1] * sx + frame.tUp[1] * sy + frame.nOut[1] * sz) * s,
          poutCenter[2] + (frame.tRight[2] * sx + frame.tUp[2] * sy + frame.nOut[2] * sz) * s,
        ];
        morphs.pout[o] = p[0] - base[0];
        morphs.pout[o + 1] = p[1] - base[1];
        morphs.pout[o + 2] = p[2] - base[2];
      }

      const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
      morphs.squish[o] = sdx;
      morphs.squish[o + 1] = sdy;
      morphs.squish[o + 2] = sdz;
    }

    pieces.push({
      positions: basePos,
      normals: computeSmoothNormals(basePos, sph.indices),
      uvs: sph.uvs,
      indices: sph.indices,
      morphs,
    });
  }

  // Merge both sparkle dots and their morphs
  const merged = mergeGeoms(pieces);
  merged.morphs = {};
  for (const mName of MORPH_NAMES) {
    const arr = new Float32Array(merged.positions.length);
    let off = 0;
    for (const p of pieces) {
      arr.set(p.morphs[mName], off);
      off += p.positions.length;
    }
    merged.morphs[mName] = arr;
  }
  return merged;
}

/**
 * Builds soft upper eyelid cushion (hidden tucked inside head at rest, emerges smoothly
 * in sleepy & pout to give warm cartoon half-lids!).
 */
function buildEyelidGeom(frame, side, cfg) {
  const rx = (cfg.eyeRx ?? 0.044) * 1.18;
  const ry = (cfg.eyeRy ?? 0.052) * 0.52;
  const rz = (cfg.eyeRz ?? 0.024) * 1.18;
  const embed = cfg.eyeEmbed ?? 0.005;

  const cap = createEllipsoid(rx, ry, rz, 14, 10);
  const nV = cap.positions.length / 3;
  const basePos = new Float32Array(cap.positions.length);
  const morphs = {
    blink: new Float32Array(cap.positions.length),
    mouthOpen: new Float32Array(cap.positions.length),
    happy: new Float32Array(cap.positions.length),
    sleepy: new Float32Array(cap.positions.length),
    pout: new Float32Array(cap.positions.length),
    squish: new Float32Array(cap.positions.length),
  };

  for (let i = 0; i < nV; i++) {
    const o = i * 3;
    const sx = cap.positions[o], sy = cap.positions[o + 1], sz = cap.positions[o + 2];
    // Rest: tucked invisibly behind upper eye rim inside head
    const base = frameToWorld(frame, sx * 0.25, (cfg.eyeRy ?? 0.052) * 0.95 + sy * 0.2, embed - 0.028 + sz * 0.2);
    basePos[o] = base[0];
    basePos[o + 1] = base[1];
    basePos[o + 2] = base[2];

    // Sleepy: soft cozy drooping lid covering upper half of eye!
    {
      const p = frameToWorld(frame, sx * 1.02, (cfg.eyeRy ?? 0.052) * 0.42 + sy * 0.85, embed + 0.007 + sz * 0.95);
      morphs.sleepy[o] = p[0] - base[0];
      morphs.sleepy[o + 1] = p[1] - base[1];
      morphs.sleepy[o + 2] = p[2] - base[2];
    }

    // Pout: angled sulky upper lid (slants down toward center of face)
    {
      const tilt = side * 0.34;
      const c = Math.cos(tilt), s = Math.sin(tilt);
      const rxp = sx * c - sy * s;
      const ryp = sx * s + sy * c;
      const p = frameToWorld(frame, rxp * 1.0, (cfg.eyeRy ?? 0.052) * 0.56 + ryp * 0.72, embed + 0.007 + sz * 0.92);
      morphs.pout[o] = p[0] - base[0];
      morphs.pout[o + 1] = p[1] - base[1];
      morphs.pout[o + 2] = p[2] - base[2];
    }

    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    morphs.squish[o] = sdx;
    morphs.squish[o + 1] = sdy;
    morphs.squish[o + 2] = sdz;
  }

  return {
    positions: basePos,
    normals: computeSmoothNormals(basePos, cap.indices),
    uvs: cap.uvs,
    indices: cap.indices,
    morphs,
  };
}

/**
 * Builds adorable rounded pill eyebrows above the eyes.
 */
function buildBrowGeom(frame, side, cfg) {
  const bw = cfg.browWidth ?? 0.036;
  const bh = cfg.browHeight ?? 0.011;
  const bz = 0.010;
  const yOff = (cfg.eyeRy ?? 0.052) + (cfg.browOffset ?? 0.038);

  const pill = createEllipsoid(bw, bh, bz, 14, 8, (x, y, z) => {
    // Subtle gentle arch
    const nx = x / bw;
    return [x, y + (1 - nx * nx) * 0.005, z];
  });

  const nV = pill.positions.length / 3;
  const basePos = new Float32Array(pill.positions.length);
  const morphs = {
    blink: new Float32Array(pill.positions.length),
    mouthOpen: new Float32Array(pill.positions.length),
    happy: new Float32Array(pill.positions.length),
    sleepy: new Float32Array(pill.positions.length),
    pout: new Float32Array(pill.positions.length),
    squish: new Float32Array(pill.positions.length),
  };

  for (let i = 0; i < nV; i++) {
    const o = i * 3;
    const sx = pill.positions[o], sy = pill.positions[o + 1], sz = pill.positions[o + 2];
    const base = frameToWorld(frame, sx, yOff + sy, 0.006 + sz);
    basePos[o] = base[0];
    basePos[o + 1] = base[1];
    basePos[o + 2] = base[2];

    // Blink: subtle tiny gentle drop
    {
      const p = frameToWorld(frame, sx, yOff + sy - 0.006, 0.006 + sz);
      morphs.blink[o] = p[0] - base[0];
      morphs.blink[o + 1] = p[1] - base[1];
      morphs.blink[o + 2] = p[2] - base[2];
    }

    // Happy: lifts cheerily upward
    {
      const p = frameToWorld(frame, sx * 1.05, yOff + sy + 0.017, 0.007 + sz);
      morphs.happy[o] = p[0] - base[0];
      morphs.happy[o + 1] = p[1] - base[1];
      morphs.happy[o + 2] = p[2] - base[2];
    }

    // Sleepy: outer corners droop gently (cozy ハ shape)
    {
      const ang = -side * 0.28;
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = sx * c - sy * s;
      const ry = sx * s + sy * c;
      const p = frameToWorld(frame, rx, yOff + ry - 0.009, 0.006 + sz);
      morphs.sleepy[o] = p[0] - base[0];
      morphs.sleepy[o + 1] = p[1] - base[1];
      morphs.sleepy[o + 2] = p[2] - base[2];
    }

    // Pout: inner corners knit downward (\ / cute angry-pouty brow!)
    {
      const ang = side * 0.42;
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = sx * c - sy * s;
      const ry = sx * s + sy * c;
      const p = frameToWorld(frame, rx - side * 0.007, yOff + ry - 0.018, 0.010 + sz);
      morphs.pout[o] = p[0] - base[0];
      morphs.pout[o + 1] = p[1] - base[1];
      morphs.pout[o + 2] = p[2] - base[2];
    }

    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    morphs.squish[o] = sdx;
    morphs.squish[o + 1] = sdy;
    morphs.squish[o + 2] = sdz;
  }

  return {
    positions: basePos,
    normals: computeSmoothNormals(basePos, pill.indices),
    uvs: pill.uvs,
    indices: pill.indices,
    morphs,
  };
}

/**
 * Builds rosy cheek blush cushions below outer eye corners.
 */
function buildCheekBlushGeom(frame, cfg) {
  const rx = cfg.blushRx ?? 0.056;
  const ry = cfg.blushRy ?? 0.032;
  const rz = 0.012;
  const pad = createEllipsoid(rx, ry, rz, 14, 10);
  const nV = pad.positions.length / 3;
  const basePos = new Float32Array(pad.positions.length);
  const morphs = {
    blink: new Float32Array(pad.positions.length),
    mouthOpen: new Float32Array(pad.positions.length),
    happy: new Float32Array(pad.positions.length),
    sleepy: new Float32Array(pad.positions.length),
    pout: new Float32Array(pad.positions.length),
    squish: new Float32Array(pad.positions.length),
  };

  for (let i = 0; i < nV; i++) {
    const o = i * 3;
    const sx = pad.positions[o], sy = pad.positions[o + 1], sz = pad.positions[o + 2];
    const base = frameToWorld(frame, sx, sy, 0.002 + sz);
    basePos[o] = base[0];
    basePos[o + 1] = base[1];
    basePos[o + 2] = base[2];

    // Happy: rises & expands warmly
    {
      const p = frameToWorld(frame, sx * 1.18, sy * 1.15 + 0.014, 0.005 + sz);
      morphs.happy[o] = p[0] - base[0];
      morphs.happy[o + 1] = p[1] - base[1];
      morphs.happy[o + 2] = p[2] - base[2];
    }

    // Pout: puffs outward along with puffed cheeks!
    {
      const p = frameToWorld(frame, sx * 1.16, sy * 1.22 + 0.004, 0.024 + sz * 1.2);
      morphs.pout[o] = p[0] - base[0];
      morphs.pout[o + 1] = p[1] - base[1];
      morphs.pout[o + 2] = p[2] - base[2];
    }

    // Sleepy: relaxes softly lower
    {
      const p = frameToWorld(frame, sx * 1.04, sy - 0.005, 0.002 + sz);
      morphs.sleepy[o] = p[0] - base[0];
      morphs.sleepy[o + 1] = p[1] - base[1];
      morphs.sleepy[o + 2] = p[2] - base[2];
    }

    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    morphs.squish[o] = sdx;
    morphs.squish[o + 1] = sdy;
    morphs.squish[o + 2] = sdz;
  }

  return {
    positions: basePos,
    normals: computeSmoothNormals(basePos, pad.indices),
    uvs: pad.uvs,
    indices: pad.indices,
    morphs,
  };
}

/**
 * Builds an expressive 3D openable mouth assembly (MouthRim + MouthInner + Tongue)
 * contoured smoothly to the head's front curve!
 *
 * At rest (mouthOpen=0): cute closed tiny smile / ω smile.
 * At mouthOpen=1: opens generously into an adorable rounded D/O mouth revealing
 *                 the dark-berry mouth cavity + bouncy pink tongue!
 */
function buildMouthAssembly(pointFn, mouthV, cfg) {
  const frame = sampleSurfaceFrame(pointFn, mouthV, 0);
  const wRest = cfg.mouthWidth ?? 0.044;
  const catStyle = cfg.catMouth ?? false; // cute ω curve for kororisu / mochifuku

  // Helper: map local (mx, my, mz) while curving subtly around head front radius (~0.38)
  const headCurveR = 0.37;
  const placeCurved = (mx, my, mz) => {
    const curveBack = -(mx * mx + my * my * 0.45) / (2 * headCurveR);
    return frameToWorld(frame, mx, my, mz + curveBack);
  };

  // --- 1. MouthRim (closed curved torus-ribbon tracing the lip loop) ---
  const segLoop = 28;
  const segTube = 8;
  const cols = segLoop + 1;
  const rows = segTube + 1;
  const nRim = cols * rows;
  const rimPos = new Float32Array(nRim * 3);
  const rimUvs = new Float32Array(nRim * 2);
  const rimIndices = [];
  const rimSeam = [];
  const rimMorphs = {
    blink: new Float32Array(nRim * 3),
    mouthOpen: new Float32Array(nRim * 3),
    happy: new Float32Array(nRim * 3),
    sleepy: new Float32Array(nRim * 3),
    pout: new Float32Array(nRim * 3),
    squish: new Float32Array(nRim * 3),
  };

  // Loop contour helper: phi in [0, 2π], sin(phi)>0 is upper lip, sin(phi)<0 is lower lip
  const contourState = (phi, state) => {
    const cp = Math.cos(phi); // -1 (left) to +1 (right)
    const sp = Math.sin(phi); // +1 (upper) to -1 (lower)
    const isLower = sp < 0 ? -sp : 0;
    const isUpper = sp > 0 ? sp : 0;

    if (state === 'rest') {
      const mx = cp * wRest;
      const smileArc = cp * cp * 0.011;
      const omega = catStyle ? -Math.abs(cp) * (1 - Math.abs(cp)) * 0.018 : 0;
      const my = sp * 0.0042 + smileArc + omega - 0.004;
      return [mx, my, 0.012];
    }
    if (state === 'mouthOpen') {
      // Generous rounded D / O mouth for unmistakable 口パクパク!
      const mx = cp * (wRest * 1.18);
      const my = isUpper * 0.016 - isLower * 0.056 + cp * cp * 0.006 - 0.006;
      return [mx, my, 0.014];
    }
    if (state === 'happy') {
      // Wide beaming cheerful smile
      const mx = cp * (wRest * 1.38);
      const my = sp * 0.006 + cp * cp * 0.024 - 0.006;
      return [mx, my, 0.013];
    }
    if (state === 'sleepy') {
      // Tiny relaxed oval 'o' yawn/doze mouth
      const mx = cp * (wRest * 0.56);
      const my = sp * 0.020 - 0.006;
      return [mx, my, 0.013];
    }
    if (state === 'pout') {
      // Classic cute 'へ' upside-down arc pout!
      const mx = cp * (wRest * 0.92);
      const my = sp * 0.0045 - cp * cp * 0.018 + 0.007;
      return [mx, my, 0.015];
    }
    return [0, 0, 0.012];
  };

  const tubeR = 0.0062;
  for (let iv = 0; iv <= segTube; iv++) {
    const v = iv / segTube;
    const psi = v * Math.PI * 2;
    const cPsi = Math.cos(psi);
    const sPsi = Math.sin(psi);

    for (let iu = 0; iu <= segLoop; iu++) {
      const u = iu / segLoop;
      const phi = u * Math.PI * 2;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      // Outward radial in mouth plane
      const rxOff = cp * cPsi * tubeR * 0.85;
      const ryOff = sp * cPsi * tubeR * 0.85;
      const rzOff = sPsi * tubeR * 0.72;

      const [bx, by, bz] = contourState(phi, 'rest');
      const base = placeCurved(bx + rxOff, by + ryOff, bz + rzOff);

      const idx = iv * cols + iu;
      rimPos[idx * 3] = base[0];
      rimPos[idx * 3 + 1] = base[1];
      rimPos[idx * 3 + 2] = base[2];
      rimUvs[idx * 2] = u;
      rimUvs[idx * 2 + 1] = v;

      for (const st of ['mouthOpen', 'happy', 'sleepy', 'pout']) {
        const [sx, sy, sz] = contourState(phi, st);
        const p = placeCurved(sx + rxOff, sy + ryOff, sz + rzOff);
        rimMorphs[st][idx * 3] = p[0] - base[0];
        rimMorphs[st][idx * 3 + 1] = p[1] - base[1];
        rimMorphs[st][idx * 3 + 2] = p[2] - base[2];
      }

      const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
      rimMorphs.squish[idx * 3] = sdx;
      rimMorphs.squish[idx * 3 + 1] = sdy;
      rimMorphs.squish[idx * 3 + 2] = sdz;
    }
    rimSeam.push([iv * cols, iv * cols + segLoop]);
  }

  for (let iv = 0; iv < segTube; iv++) {
    for (let iu = 0; iu < segLoop; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      rimIndices.push(a, b, d);
      rimIndices.push(a, d, c);
    }
  }
  const mouthRim = {
    positions: rimPos,
    normals: computeSmoothNormals(rimPos, rimIndices, rimSeam),
    uvs: rimUvs,
    indices: rimIndices,
    morphs: rimMorphs,
  };

  // --- 2. MouthInner (dark berry interior disc that hides at rest and fills open mouth) ---
  const segDisc = 24;
  const rings = 3;
  const dVerts = 1 + rings * segDisc;
  const dPos = new Float32Array(dVerts * 3);
  const dUvs = new Float32Array(dVerts * 2);
  const dIdx = [];
  const dMorphs = {
    blink: new Float32Array(dVerts * 3),
    mouthOpen: new Float32Array(dVerts * 3),
    happy: new Float32Array(dVerts * 3),
    sleepy: new Float32Array(dVerts * 3),
    pout: new Float32Array(dVerts * 3),
    squish: new Float32Array(dVerts * 3),
  };

  const discPoint = (rFrac, phi, state) => {
    const cp = Math.cos(phi);
    const sp = Math.sin(phi);
    const isLower = sp < 0 ? -sp : 0;
    const isUpper = sp > 0 ? sp : 0;
    if (state === 'rest') {
      // Tucked tiny behind closed lip rim (completely invisible inside head)
      return placeCurved(cp * rFrac * 0.008, sp * rFrac * 0.002 - 0.004, -0.010);
    }
    if (state === 'mouthOpen') {
      const mx = cp * rFrac * (wRest * 1.16);
      const my = (isUpper * 0.015 - isLower * 0.054 + cp * cp * 0.005) * rFrac - 0.006;
      const mz = 0.0105 - (1 - rFrac * rFrac) * 0.004;
      return placeCurved(mx, my, mz);
    }
    if (state === 'sleepy') {
      const mx = cp * rFrac * (wRest * 0.52);
      const my = sp * rFrac * 0.018 - 0.006;
      return placeCurved(mx, my, 0.009);
    }
    return placeCurved(cp * rFrac * 0.008, sp * rFrac * 0.002 - 0.004, -0.010);
  };

  // Center vertex (0)
  {
    const base = discPoint(0, 0, 'rest');
    dPos[0] = base[0]; dPos[1] = base[1]; dPos[2] = base[2];
    dUvs[0] = 0.5; dUvs[1] = 0.5;
    for (const st of ['mouthOpen', 'sleepy']) {
      const p = discPoint(0, 0, st);
      dMorphs[st][0] = p[0] - base[0];
      dMorphs[st][1] = p[1] - base[1];
      dMorphs[st][2] = p[2] - base[2];
    }
    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    dMorphs.squish[0] = sdx; dMorphs.squish[1] = sdy; dMorphs.squish[2] = sdz;
  }

  for (let ir = 1; ir <= rings; ir++) {
    const rFrac = ir / rings;
    for (let is = 0; is < segDisc; is++) {
      const phi = (is / segDisc) * Math.PI * 2;
      const idx = 1 + (ir - 1) * segDisc + is;
      const base = discPoint(rFrac, phi, 'rest');
      dPos[idx * 3] = base[0];
      dPos[idx * 3 + 1] = base[1];
      dPos[idx * 3 + 2] = base[2];
      dUvs[idx * 2] = 0.5 + Math.cos(phi) * rFrac * 0.5;
      dUvs[idx * 2 + 1] = 0.5 - Math.sin(phi) * rFrac * 0.5;

      for (const st of ['mouthOpen', 'sleepy']) {
        const p = discPoint(rFrac, phi, st);
        dMorphs[st][idx * 3] = p[0] - base[0];
        dMorphs[st][idx * 3 + 1] = p[1] - base[1];
        dMorphs[st][idx * 3 + 2] = p[2] - base[2];
      }
      const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
      dMorphs.squish[idx * 3] = sdx;
      dMorphs.squish[idx * 3 + 1] = sdy;
      dMorphs.squish[idx * 3 + 2] = sdz;
    }
  }

  for (let is = 0; is < segDisc; is++) {
    const next = (is + 1) % segDisc;
    dIdx.push(0, 1 + is, 1 + next);
  }
  for (let ir = 1; ir < rings; ir++) {
    for (let is = 0; is < segDisc; is++) {
      const next = (is + 1) % segDisc;
      const a = 1 + (ir - 1) * segDisc + is;
      const b = 1 + (ir - 1) * segDisc + next;
      const c = 1 + ir * segDisc + is;
      const d = 1 + ir * segDisc + next;
      dIdx.push(a, c, d);
      dIdx.push(a, d, b);
    }
  }
  const mouthInner = {
    positions: dPos,
    normals: computeSmoothNormals(dPos, dIdx),
    uvs: dUvs,
    indices: dIdx,
    morphs: dMorphs,
  };

  // --- 3. Cute Pink Tongue (tucked inside at rest, pops into lower open mouth!) ---
  const tEll = createEllipsoid(wRest * 0.68, 0.022, 0.011, 14, 10);
  const nT = tEll.positions.length / 3;
  const tPos = new Float32Array(tEll.positions.length);
  const tMorphs = {
    blink: new Float32Array(tEll.positions.length),
    mouthOpen: new Float32Array(tEll.positions.length),
    happy: new Float32Array(tEll.positions.length),
    sleepy: new Float32Array(tEll.positions.length),
    pout: new Float32Array(tEll.positions.length),
    squish: new Float32Array(tEll.positions.length),
  };

  for (let i = 0; i < nT; i++) {
    const o = i * 3;
    const sx = tEll.positions[o], sy = tEll.positions[o + 1], sz = tEll.positions[o + 2];
    const base = placeCurved(sx * 0.12, sy * 0.12 - 0.012, -0.016 + sz * 0.12);
    tPos[o] = base[0];
    tPos[o + 1] = base[1];
    tPos[o + 2] = base[2];

    const openP = placeCurved(sx, sy - 0.036, 0.0085 + sz * 0.85);
    tMorphs.mouthOpen[o] = openP[0] - base[0];
    tMorphs.mouthOpen[o + 1] = openP[1] - base[1];
    tMorphs.mouthOpen[o + 2] = openP[2] - base[2];

    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    tMorphs.squish[o] = sdx;
    tMorphs.squish[o + 1] = sdy;
    tMorphs.squish[o + 2] = sdz;
  }
  const tongue = {
    positions: tPos,
    normals: computeSmoothNormals(tPos, tEll.indices),
    uvs: tEll.uvs,
    indices: tEll.indices,
    morphs: tMorphs,
  };

  return { mouthRim, mouthInner, tongue };
}

/**
 * Builds an adorable articulating 3D bird beak for Yukimaru (Shima-enaga)!
 * Upper & lower beak hinge smoothly open for 口パクパク (ぴよぴよ!), showing pink tongue inside!
 */
function buildBirdBeakAssembly(pointFn, beakV) {
  const frame = sampleSurfaceFrame(pointFn, beakV, 0);

  // Upper beak: plump rounded golden triangle dome protruding along +nOut
  const makeHalfBeak = (isUpper) => {
    const raw = createEllipsoid(0.044, 0.022, 0.046, 16, 12, (x, y, z) => {
      // Shift forward so hinge is at z=0, taper gently toward tip at +z
      const tz = clamp((z + 0.046) / 0.092, 0, 1);
      const taper = lerp(1.0, 0.36, Math.pow(tz, 1.35));
      const nx = x * taper;
      // Flatten mating face cleanly
      let ny = y * taper;
      if (isUpper && ny < 0) ny *= 0.25;
      if (!isUpper && ny > 0) ny *= 0.25;
      const nz = tz * 0.068 - 0.014;
      const yShift = isUpper ? 0.004 : -0.005;
      return [nx, ny + yShift, nz];
    });

    const nV = raw.positions.length / 3;
    const basePos = new Float32Array(raw.positions.length);
    const morphs = {
      blink: new Float32Array(raw.positions.length),
      mouthOpen: new Float32Array(raw.positions.length),
      happy: new Float32Array(raw.positions.length),
      sleepy: new Float32Array(raw.positions.length),
      pout: new Float32Array(raw.positions.length),
      squish: new Float32Array(raw.positions.length),
    };

    const openAngle = isUpper ? -0.42 : 0.62; // radians around local right axis
    const sleepyAngle = isUpper ? -0.08 : 0.22;

    for (let i = 0; i < nV; i++) {
      const o = i * 3;
      const sx = raw.positions[o], sy = raw.positions[o + 1], sz = raw.positions[o + 2];
      const base = frameToWorld(frame, sx, sy, sz + 0.004);
      basePos[o] = base[0];
      basePos[o + 1] = base[1];
      basePos[o + 2] = base[2];

      // mouthOpen: hinge cleanly open around z=-0.010
      {
        const hz = sz + 0.010;
        const c = Math.cos(openAngle), s = Math.sin(openAngle);
        const ry = sy * c - hz * s;
        const rz = sy * s + hz * c - 0.010;
        const p = frameToWorld(frame, sx * 1.04, ry + (isUpper ? 0.005 : -0.006), rz + 0.004);
        morphs.mouthOpen[o] = p[0] - base[0];
        morphs.mouthOpen[o + 1] = p[1] - base[1];
        morphs.mouthOpen[o + 2] = p[2] - base[2];
      }

      // happy: cheerful slight upward perk
      {
        const p = frameToWorld(frame, sx * 1.06, sy + 0.008, sz + 0.006);
        morphs.happy[o] = p[0] - base[0];
        morphs.happy[o + 1] = p[1] - base[1];
        morphs.happy[o + 2] = p[2] - base[2];
      }

      // sleepy: tiny drowsy open yawn
      {
        const hz = sz + 0.010;
        const c = Math.cos(sleepyAngle), s = Math.sin(sleepyAngle);
        const ry = sy * c - hz * s;
        const rz = sy * s + hz * c - 0.010;
        const p = frameToWorld(frame, sx * 0.96, ry - 0.003, rz + 0.004);
        morphs.sleepy[o] = p[0] - base[0];
        morphs.sleepy[o + 1] = p[1] - base[1];
        morphs.sleepy[o + 2] = p[2] - base[2];
      }

      // pout: purses slightly tighter & forward
      {
        const p = frameToWorld(frame, sx * 0.88, sy + 0.003, sz + 0.011);
        morphs.pout[o] = p[0] - base[0];
        morphs.pout[o + 1] = p[1] - base[1];
        morphs.pout[o + 2] = p[2] - base[2];
      }

      const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
      morphs.squish[o] = sdx;
      morphs.squish[o + 1] = sdy;
      morphs.squish[o + 2] = sdz;
    }

    return {
      positions: basePos,
      normals: computeSmoothNormals(basePos, raw.indices),
      uvs: raw.uvs,
      indices: raw.indices,
      morphs,
    };
  };

  const beakUpper = makeHalfBeak(true);
  const beakLower = makeHalfBeak(false);

  // Cute rosy tongue tucked inside beak, revealed when beak opens!
  const tRaw = createEllipsoid(0.024, 0.014, 0.026, 12, 8);
  const nT = tRaw.positions.length / 3;
  const tPos = new Float32Array(tRaw.positions.length);
  const tMorphs = {
    blink: new Float32Array(tRaw.positions.length),
    mouthOpen: new Float32Array(tRaw.positions.length),
    happy: new Float32Array(tRaw.positions.length),
    sleepy: new Float32Array(tRaw.positions.length),
    pout: new Float32Array(tRaw.positions.length),
    squish: new Float32Array(tRaw.positions.length),
  };
  for (let i = 0; i < nT; i++) {
    const o = i * 3;
    const sx = tRaw.positions[o], sy = tRaw.positions[o + 1], sz = tRaw.positions[o + 2];
    const base = frameToWorld(frame, sx * 0.2, sy * 0.2, -0.008 + sz * 0.2);
    tPos[o] = base[0];
    tPos[o + 1] = base[1];
    tPos[o + 2] = base[2];

    const openP = frameToWorld(frame, sx, sy - 0.008, 0.018 + sz);
    tMorphs.mouthOpen[o] = openP[0] - base[0];
    tMorphs.mouthOpen[o + 1] = openP[1] - base[1];
    tMorphs.mouthOpen[o + 2] = openP[2] - base[2];

    const [sdx, sdy, sdz] = squishDeltaAt(base[0], base[1], base[2]);
    tMorphs.squish[o] = sdx;
    tMorphs.squish[o + 1] = sdy;
    tMorphs.squish[o + 2] = sdz;
  }
  const tongue = {
    positions: tPos,
    normals: computeSmoothNormals(tPos, tRaw.indices),
    uvs: tRaw.uvs,
    indices: tRaw.indices,
    morphs: tMorphs,
  };

  return { beakUpper, beakLower, tongue };
}

/**
 * Adds cheek puff morph (`pout`) + vertical mochi `squish` morph to a Body geometry.
 */
function addBodyMorphs(bodyGeom, cheekY, cheekSpreadX = 0.22, cheekZ = 0.25) {
  const nV = bodyGeom.positions.length / 3;
  const pout = new Float32Array(bodyGeom.positions.length);
  const squish = new Float32Array(bodyGeom.positions.length);

  for (let i = 0; i < nV; i++) {
    const o = i * 3;
    const x = bodyGeom.positions[o];
    const y = bodyGeom.positions[o + 1];
    const z = bodyGeom.positions[o + 2];

    // Squish
    const [sdx, sdy, sdz] = squishDeltaAt(x, y, z);
    squish[o] = sdx;
    squish[o + 1] = sdy;
    squish[o + 2] = sdz;

    // Pout cheek puff: smooth Gaussian bump over both front cheeks!
    if (z > 0.02) {
      const dxL = x - cheekSpreadX;
      const dxR = x + cheekSpreadX;
      const dy = y - cheekY;
      const dz = z - cheekZ;
      const dL = dxL * dxL + dy * dy * 1.3 + dz * dz * 1.1;
      const dR = dxR * dxR + dy * dy * 1.3 + dz * dz * 1.1;
      const puff = Math.exp(-dL / 0.026) + Math.exp(-dR / 0.026);
      if (puff > 0.01) {
        const [nx, ny, nz] = normalize3(x, (y - cheekY) * 0.25, z);
        pout[o] = nx * puff * 0.036;
        pout[o + 1] = ny * puff * 0.018;
        pout[o + 2] = nz * puff * 0.032;
      }
    }
  }

  bodyGeom.morphs = { pout, squish };
  return bodyGeom;
}

// ============================================================================
// Built-in glTF Animation Generator (5 Standard Clips per Character!)
// ============================================================================

function addStandardAnimations(builder, refs) {
  const { bodyPivotNode, morphNodeIds, armLNode, armRNode, accessoryNode, tailNode, earLNode, earRNode } = refs;

  // Helper to pack 6-target weight keyframes: list of [t, blink, mouthOpen, happy, sleepy, pout, squish]
  const makeWeightTracks = (frames) => {
    const times = frames.map((f) => f[0]);
    const vals = [];
    for (const f of frames) {
      vals.push(f[1], f[2], f[3], f[4], f[5], f[6]);
    }
    return morphNodeIds.map((node) => ({
      node,
      path: 'weights',
      times,
      values: vals,
    }));
  };

  // 1. Idle_Breath_Blink (4.0s loop: gentle breathing + natural double blink + soft limb sway)
  {
    const tracks = [
      ...makeWeightTracks([
        // t,   blink, mouth, happy, sleepy, pout, squish
        [0.00, 0.0, 0.0, 0.0, 0.0, 0.0, 0.00],
        [1.00, 0.0, 0.0, 0.0, 0.0, 0.0, 0.14],
        [1.65, 0.0, 0.0, 0.0, 0.0, 0.0, 0.04],
        [1.76, 1.0, 0.0, 0.0, 0.0, 0.0, 0.03],
        [1.88, 0.0, 0.0, 0.0, 0.0, 0.0, 0.02],
        [2.00, 0.0, 0.0, 0.0, 0.0, 0.0, 0.00],
        [3.00, 0.0, 0.0, 0.0, 0.0, 0.0, 0.14],
        [4.00, 0.0, 0.0, 0.0, 0.0, 0.0, 0.00],
      ]),
      {
        node: bodyPivotNode,
        path: 'rotation',
        times: [0, 1.0, 2.0, 3.0, 4.0],
        values: [
          ...eulerXYZToQuat(0, 0, 0),
          ...eulerXYZToQuat(0.015, 0.03, 0.02),
          ...eulerXYZToQuat(0, 0, 0),
          ...eulerXYZToQuat(0.015, -0.03, -0.02),
          ...eulerXYZToQuat(0, 0, 0),
        ],
      },
    ];
    if (armLNode !== undefined && armRNode !== undefined) {
      tracks.push(
        {
          node: armLNode,
          path: 'rotation',
          times: [0, 1.0, 2.0, 3.0, 4.0],
          values: [
            ...eulerXYZToQuat(0, 0, 0),
            ...eulerXYZToQuat(0.06, 0, 0.09),
            ...eulerXYZToQuat(0, 0, 0),
            ...eulerXYZToQuat(-0.04, 0, -0.05),
            ...eulerXYZToQuat(0, 0, 0),
          ],
        },
        {
          node: armRNode,
          path: 'rotation',
          times: [0, 1.0, 2.0, 3.0, 4.0],
          values: [
            ...eulerXYZToQuat(0, 0, 0),
            ...eulerXYZToQuat(-0.04, 0, 0.05),
            ...eulerXYZToQuat(0, 0, 0),
            ...eulerXYZToQuat(0.06, 0, -0.09),
            ...eulerXYZToQuat(0, 0, 0),
          ],
        }
      );
    }
    if (tailNode !== undefined) {
      tracks.push({
        node: tailNode,
        path: 'rotation',
        times: [0, 1.0, 2.0, 3.0, 4.0],
        values: [
          ...eulerXYZToQuat(0, 0.0, 0),
          ...eulerXYZToQuat(0.05, 0.14, 0),
          ...eulerXYZToQuat(0, 0.0, 0),
          ...eulerXYZToQuat(0.05, -0.14, 0),
          ...eulerXYZToQuat(0, 0.0, 0),
        ],
      });
    }
    builder.addAnimation('Idle_Breath_Blink', tracks);
  }

  // 2. Talk_PakuPaku (2.0s loop: rhythmic mouth-open talking + happy nod + natural blink)
  {
    const tracks = [
      ...makeWeightTracks([
        // t,   blink, mouth, happy, sleepy, pout, squish
        [0.00, 0.0, 0.05, 0.0, 0.0, 0.0, 0.00],
        [0.18, 0.0, 0.92, 0.0, 0.0, 0.0, 0.12],
        [0.36, 0.0, 0.12, 0.0, 0.0, 0.0, 0.02],
        [0.54, 0.0, 0.78, 0.0, 0.0, 0.0, 0.10],
        [0.72, 0.0, 0.05, 0.0, 0.0, 0.0, 0.00],
        [0.90, 0.0, 1.00, 0.0, 0.0, 0.0, 0.15],
        [1.08, 0.0, 0.10, 0.0, 0.0, 0.0, 0.03],
        [1.22, 1.0, 0.45, 0.0, 0.0, 0.0, 0.06],
        [1.36, 0.0, 0.85, 0.0, 0.0, 0.0, 0.11],
        [1.56, 0.0, 0.15, 0.0, 0.0, 0.0, 0.02],
        [1.76, 0.0, 0.72, 0.0, 0.0, 0.0, 0.09],
        [2.00, 0.0, 0.05, 0.0, 0.0, 0.0, 0.00],
      ]),
      {
        node: bodyPivotNode,
        path: 'rotation',
        times: [0, 0.35, 0.75, 1.15, 1.55, 2.0],
        values: [
          ...eulerXYZToQuat(0, 0, 0),
          ...eulerXYZToQuat(-0.04, 0.05, 0.04),
          ...eulerXYZToQuat(0.02, 0, 0),
          ...eulerXYZToQuat(-0.04, -0.05, -0.04),
          ...eulerXYZToQuat(0.02, 0.02, 0.02),
          ...eulerXYZToQuat(0, 0, 0),
        ],
      },
    ];
    builder.addAnimation('Talk_PakuPaku', tracks);
  }

  // 3. Expr_Happy (1.6s joyful bounce + happy smile morph + lively arm/ear/tail wiggle)
  {
    const tracks = [
      ...makeWeightTracks([
        [0.00, 0.0, 0.25, 1.0, 0.0, 0.0, 0.26],
        [0.40, 0.0, 0.55, 1.0, 0.0, 0.0, 0.00],
        [0.80, 0.0, 0.25, 1.0, 0.0, 0.0, 0.26],
        [1.20, 0.0, 0.55, 1.0, 0.0, 0.0, 0.00],
        [1.60, 0.0, 0.25, 1.0, 0.0, 0.0, 0.26],
      ]),
      {
        node: bodyPivotNode,
        path: 'translation',
        times: [0, 0.4, 0.8, 1.2, 1.6],
        values: [
          0, 0.0, 0,
          0, 0.07, 0,
          0, 0.0, 0,
          0, 0.07, 0,
          0, 0.0, 0,
        ],
      },
    ];
    if (armLNode !== undefined && armRNode !== undefined) {
      tracks.push(
        {
          node: armLNode,
          path: 'rotation',
          times: [0, 0.4, 0.8, 1.2, 1.6],
          values: [
            ...eulerXYZToQuat(0, 0, 0.05),
            ...eulerXYZToQuat(0, 0, 0.48),
            ...eulerXYZToQuat(0, 0, 0.05),
            ...eulerXYZToQuat(0, 0, 0.48),
            ...eulerXYZToQuat(0, 0, 0.05),
          ],
        },
        {
          node: armRNode,
          path: 'rotation',
          times: [0, 0.4, 0.8, 1.2, 1.6],
          values: [
            ...eulerXYZToQuat(0, 0, -0.05),
            ...eulerXYZToQuat(0, 0, -0.48),
            ...eulerXYZToQuat(0, 0, -0.05),
            ...eulerXYZToQuat(0, 0, -0.48),
            ...eulerXYZToQuat(0, 0, -0.05),
          ],
        }
      );
    }
    if (tailNode !== undefined) {
      tracks.push({
        node: tailNode,
        path: 'rotation',
        times: [0, 0.4, 0.8, 1.2, 1.6],
        values: [
          ...eulerXYZToQuat(0.08, -0.25, 0),
          ...eulerXYZToQuat(0.12, 0.25, 0),
          ...eulerXYZToQuat(0.08, -0.25, 0),
          ...eulerXYZToQuat(0.12, 0.25, 0),
          ...eulerXYZToQuat(0.08, -0.25, 0),
        ],
      });
    }
    builder.addAnimation('Expr_Happy', tracks);
  }

  // 4. Expr_Sleepy (3.6s slow drowsy sway + sleepy half-lid morph)
  {
    const tracks = [
      ...makeWeightTracks([
        [0.00, 0.0, 0.0, 0.0, 1.0, 0.0, 0.10],
        [1.50, 0.0, 0.15, 0.0, 1.0, 0.0, 0.26],
        [1.90, 0.7, 0.08, 0.0, 1.0, 0.0, 0.22],
        [2.30, 0.0, 0.0, 0.0, 1.0, 0.0, 0.14],
        [3.60, 0.0, 0.0, 0.0, 1.0, 0.0, 0.10],
      ]),
      {
        node: bodyPivotNode,
        path: 'rotation',
        times: [0, 1.2, 2.4, 3.6],
        values: [
          ...eulerXYZToQuat(0.03, 0, -0.05),
          ...eulerXYZToQuat(0.10, 0, 0.06),
          ...eulerXYZToQuat(0.04, 0, -0.04),
          ...eulerXYZToQuat(0.03, 0, -0.05),
        ],
      },
    ];
    builder.addAnimation('Expr_Sleepy', tracks);
  }

  // 5. Expr_Pout (2.4s sulky cheek puff + cute turned-away tilt)
  {
    const tracks = [
      ...makeWeightTracks([
        [0.00, 0.0, 0.0, 0.0, 0.0, 1.0, 0.08],
        [1.20, 0.0, 0.0, 0.0, 0.0, 1.0, 0.18],
        [2.40, 0.0, 0.0, 0.0, 0.0, 1.0, 0.08],
      ]),
      {
        node: bodyPivotNode,
        path: 'rotation',
        times: [0, 0.8, 1.6, 2.4],
        values: [
          ...eulerXYZToQuat(0.04, -0.18, 0.06),
          ...eulerXYZToQuat(0.06, -0.22, 0.08),
          ...eulerXYZToQuat(0.03, -0.15, 0.05),
          ...eulerXYZToQuat(0.04, -0.18, 0.06),
        ],
      },
    ];
    if (earLNode !== undefined && earRNode !== undefined) {
      tracks.push(
        {
          node: earLNode,
          path: 'rotation',
          times: [0, 1.2, 2.4],
          values: [
            ...eulerXYZToQuat(0, 0, -0.18),
            ...eulerXYZToQuat(0, 0, -0.24),
            ...eulerXYZToQuat(0, 0, -0.18),
          ],
        },
        {
          node: earRNode,
          path: 'rotation',
          times: [0, 1.2, 2.4],
          values: [
            ...eulerXYZToQuat(0, 0, 0.18),
            ...eulerXYZToQuat(0, 0, 0.24),
            ...eulerXYZToQuat(0, 0, 0.18),
          ],
        }
      );
    }
    builder.addAnimation('Expr_Pout', tracks);
  }
}

// ============================================================================
// Shared Character Assembler
// ============================================================================

function assembleCharacter({
  id,
  name,
  bodyPointFn,
  bodyTexturePNG,
  bodyColorHex,
  bodyRoughness = 0.78,
  eyelidColorHex,
  eyeColorHex = '#3D241E',
  browColorHex = '#4E2E24',
  blushColorHex = '#FF93A8',
  mouthRimHex = '#5B312B',
  mouthInnerHex = '#9E3C4C',
  tongueHex = '#FF8DA1',
  beakHex = null,
  faceCfg,
  limbsFn,
  accessoryFn,
  extraBodyMeshesFn = null,
  extrasMeta = {},
}) {
  const builder = new GltfBuilder({
    characterId: id,
    characterName: name,
    mochiRigVersion: '1.0',
    morphTargets: MORPH_NAMES,
    ...extrasMeta,
  });

  // Shared materials
  const bodyTexIdx = bodyTexturePNG ? builder.addTextureFromPNG(bodyTexturePNG, `${id}_BodyTex`) : null;
  const matBody = builder.addMaterial({
    name: `${id}_BodyMat`,
    colorHex: bodyColorHex,
    textureIdx: bodyTexIdx,
    roughness: bodyRoughness,
  });
  const matEyelid = builder.addMaterial({
    name: `${id}_EyelidMat`,
    colorHex: eyelidColorHex,
    roughness: bodyRoughness,
  });
  const matEye = builder.addMaterial({
    name: `${id}_EyeMat`,
    colorHex: eyeColorHex,
    roughness: 0.16,
    metallic: 0.04,
  });
  const matHighlight = builder.addMaterial({
    name: `${id}_EyeHighlightMat`,
    colorHex: '#FFFFFF',
    roughness: 0.08,
    emissiveHex: '#FFFFFF',
    emissiveStrength: 0.45,
  });
  const matBrow = builder.addMaterial({
    name: `${id}_BrowMat`,
    colorHex: browColorHex,
    roughness: 0.65,
  });
  const matBlush = builder.addMaterial({
    name: `${id}_CheekBlushMat`,
    colorHex: blushColorHex,
    roughness: 0.85,
  });
  const matMouthRim = builder.addMaterial({
    name: `${id}_MouthRimMat`,
    colorHex: mouthRimHex,
    roughness: 0.55,
  });
  const matMouthInner = builder.addMaterial({
    name: `${id}_MouthInnerMat`,
    colorHex: mouthInnerHex,
    roughness: 0.72,
  });
  const matTongue = builder.addMaterial({
    name: `${id}_TongueMat`,
    colorHex: tongueHex,
    roughness: 0.55,
  });

  const pivotChildren = [];
  const morphNodeIds = [];

  const addMorphPart = (partName, geom, matIdx) => {
    const meshIdx = builder.addMesh(partName, geom, matIdx, true);
    const nodeIdx = builder.addNode({ name: partName, mesh: meshIdx });
    pivotChildren.push(nodeIdx);
    morphNodeIds.push(nodeIdx);
    return nodeIdx;
  };

  // 1. Sculpted Main Body
  const bodyGeom = buildSculptedLathe(bodyPointFn, 44, 32);
  addBodyMorphs(bodyGeom, faceCfg.cheekY, faceCfg.cheekSpreadX ?? 0.22, faceCfg.cheekZ ?? 0.26);
  addMorphPart('Body', bodyGeom, matBody);

  // Optional body-attached extras (e.g. glossy mitarashi glaze cap, collar ruff, nose)
  if (extraBodyMeshesFn) {
    extraBodyMeshesFn({ builder, addMorphPart, pivotChildren, bodyPointFn });
  }

  // 2. Expressive Facial Rig (Eyes, Catchlights, Eyelids, Brows, Cheek Blushes, Mouth/Beak)
  const eyeV = faceCfg.eyeV;
  const eyeTheta = faceCfg.eyeTheta; // radians from +Z center
  const frameEyeL = sampleSurfaceFrame(bodyPointFn, eyeV, eyeTheta);
  const frameEyeR = sampleSurfaceFrame(bodyPointFn, eyeV, -eyeTheta);

  addMorphPart('Eye_L', buildEyeGeom(frameEyeL, 1, faceCfg), matEye);
  addMorphPart('Eye_R', buildEyeGeom(frameEyeR, -1, faceCfg), matEye);
  addMorphPart('EyeHighlight_L', buildEyeHighlightGeom(frameEyeL, 1, faceCfg), matHighlight);
  addMorphPart('EyeHighlight_R', buildEyeHighlightGeom(frameEyeR, -1, faceCfg), matHighlight);
  addMorphPart('Eyelid_L', buildEyelidGeom(frameEyeL, 1, faceCfg), matEyelid);
  addMorphPart('Eyelid_R', buildEyelidGeom(frameEyeR, -1, faceCfg), matEyelid);
  addMorphPart('Brow_L', buildBrowGeom(frameEyeL, 1, faceCfg), matBrow);
  addMorphPart('Brow_R', buildBrowGeom(frameEyeR, -1, faceCfg), matBrow);

  const blushV = faceCfg.blushV;
  const blushTheta = faceCfg.blushTheta;
  const frameBlushL = sampleSurfaceFrame(bodyPointFn, blushV, blushTheta);
  const frameBlushR = sampleSurfaceFrame(bodyPointFn, blushV, -blushTheta);
  addMorphPart('CheekBlush_L', buildCheekBlushGeom(frameBlushL, faceCfg), matBlush);
  addMorphPart('CheekBlush_R', buildCheekBlushGeom(frameBlushR, faceCfg), matBlush);

  if (beakHex) {
    const matBeak = builder.addMaterial({
      name: `${id}_BeakMat`,
      colorHex: beakHex,
      roughness: 0.42,
    });
    const { beakUpper, beakLower, tongue } = buildBirdBeakAssembly(bodyPointFn, faceCfg.mouthV);
    addMorphPart('BeakUpper', beakUpper, matBeak);
    addMorphPart('BeakLower', beakLower, matBeak);
    addMorphPart('Tongue', tongue, matTongue);
  } else {
    const { mouthRim, mouthInner, tongue } = buildMouthAssembly(bodyPointFn, faceCfg.mouthV, faceCfg);
    addMorphPart('MouthRim', mouthRim, matMouthRim);
    addMorphPart('MouthInner', mouthInner, matMouthInner);
    addMorphPart('Tongue', tongue, matTongue);
  }

  // 3. Limbs (Arms/Wings, Feet, Ears, Tail)
  const limbRefs = limbsFn({ builder, pivotChildren, morphNodeIds });

  // 4. Head Accessory (Berry / Butter / Forest Berries / Acorn Cap)
  const accessoryNode = accessoryFn({ builder, pivotChildren, morphNodeIds });

  // 5. Root Hierarchy
  const bodyPivotNode = builder.addNode({
    name: 'BodyPivot',
    children: pivotChildren,
  });
  const rootNode = builder.addNode({
    name: `Root_${id}`,
    children: [bodyPivotNode],
  });
  builder.rootNodes.push(rootNode);

  // 6. Standard Embedded Animations
  addStandardAnimations(builder, {
    bodyPivotNode,
    morphNodeIds,
    accessoryNode,
    ...limbRefs,
  });

  return builder.toGLB();
}

// ============================================================================
// Character 1: いちごもちふく (mochifuku) — Sakura Strawberry Daifuku
// ============================================================================

function buildMochifuku() {
  // 2.15-head-tall plush round sakura-daifuku silhouette using spherical cosine y(v)
  // so both bottom settle and top crown are 100% smooth pillowy round domes!
  const bodyPointFn = (v, theta) => {
    const phi = (v - 0.5) * Math.PI; // -pi/2 .. +pi/2
    const sPhi = Math.sin(phi);      // -1 .. +1
    const cPhi = Math.cos(phi);      //  0 .. 1 .. 0 (horizontal tangent at poles!)

    // Smooth height from y=0.03 to y=0.95 (plump settled mochi!)
    const yBase = 0.49 + sPhi * 0.46;
    // Slight gentle settle at bottom & tiny soft cushion flat on crown for strawberry
    const settle = v < 0.16 ? (0.16 - v) * 0.12 : 0;
    const crownFlat = v > 0.88 ? -smoothstep(0.88, 1.0, v) * 0.025 : 0;
    const y = yBase + settle + crownFlat;

    // Two-lobe cuddly mochi fullness: plump lower belly + slightly wider round head + tiny waist
    const waistIndent = 0.13 * Math.exp(-Math.pow((v - 0.44) / 0.095, 2));
    const headPlump = 1.08 + 0.14 * Math.exp(-Math.pow((v - 0.67) / 0.22, 2));
    const bellyPlump = 1.0 + 0.10 * Math.exp(-Math.pow((v - 0.25) / 0.20, 2));
    const r = 0.375 * Math.pow(Math.max(0.0001, cPhi), 0.84) * (headPlump * 0.52 + bellyPlump * 0.48 - waistIndent);

    // Subtle soft cheek roundness on front-lower sides
    const front = Math.max(0, Math.cos(theta));
    const cheekBand = Math.exp(-Math.pow((v - 0.58) / 0.12, 2));
    const cheekLobe = Math.pow(Math.sin(theta), 2) * front * cheekBand * 0.024;

    const x = Math.sin(theta) * (r * 1.06 + cheekLobe);
    const z = Math.cos(theta) * (r * 0.96 + cheekLobe * 0.4);
    return [x, y, z];
  };

  // Richer cozy sakura-pink daifuku texture (pops warmly against light & dark scenes!)
  const topRGB = hexToRgb255('#FFE8EE');
  const midRGB = hexToRgb255('#FAD0DC');
  const botRGB = hexToRgb255('#F0ADC1');
  const bellyRGB = hexToRgb255('#FFF5F8');

  const bodyTex = makeTexture(256, 256, (u, v) => {
    const n = (valueNoise2D(u * 22, v * 22, 11) - 0.5) * 4;
    let r, g, b;
    if (v < 0.52) {
      const t = v / 0.52;
      r = lerp(topRGB[0], midRGB[0], t);
      g = lerp(topRGB[1], midRGB[1], t);
      b = lerp(topRGB[2], midRGB[2], t);
    } else {
      const t = (v - 0.52) / 0.48;
      r = lerp(midRGB[0], botRGB[0], t);
      g = lerp(midRGB[1], botRGB[1], t);
      b = lerp(midRGB[2], botRGB[2], t);
    }
    const du = (u - 0.5) / 0.15;
    const dv = (v - 0.74) / 0.13;
    const bellyMask = Math.exp(-(du * du + dv * dv) * 2.1) * 0.68;
    r = lerp(r, bellyRGB[0], bellyMask) + n;
    g = lerp(g, bellyRGB[1], bellyMask) + n;
    b = lerp(b, bellyRGB[2], bellyMask) + n;
    return [r, g, b, 255];
  });

  // Glossy strawberry texture with crisp golden-cream seeds
  const berryTex = makeTexture(128, 128, (u, v) => {
    const topB = hexToRgb255('#F25464');
    const botB = hexToRgb255('#C92E42');
    let r = lerp(topB[0], botB[0], v);
    let g = lerp(topB[1], botB[1], v);
    let b = lerp(topB[2], botB[2], v);
    const row = Math.floor(v * 6);
    const gxStagger = ((u * 9 + (row % 2) * 0.5) % 1) - 0.5;
    const gy = ((v * 6) % 1) - 0.5;
    if (v > 0.20 && v < 0.86) {
      const d = Math.hypot(gxStagger * 1.15, gy * 1.4);
      if (d < 0.16) {
        const s = smoothstep(0.16, 0.05, d);
        r = lerp(r, 255, s);
        g = lerp(g, 236, s);
        b = lerp(b, 178, s);
      }
    }
    return [r, g, b, 255];
  });

  return assembleCharacter({
    id: 'mochifuku',
    name: 'いちごもちふく',
    bodyPointFn,
    bodyTexturePNG: bodyTex,
    bodyColorHex: '#FAD4DF',
    bodyRoughness: 0.76,
    eyelidColorHex: '#FAD4DF',
    eyeColorHex: '#4A2C2A',
    browColorHex: '#633B37',
    blushColorHex: '#FF8AA2',
    mouthRimHex: '#6B3438',
    mouthInnerHex: '#A63A4F',
    tongueHex: '#FF94A8',
    faceCfg: {
      eyeV: 0.62,
      eyeTheta: 0.43,
      eyeRx: 0.044,
      eyeRy: 0.051,
      blushV: 0.54,
      blushTheta: 0.62,
      blushRx: 0.056,
      blushRy: 0.030,
      mouthV: 0.545,
      mouthWidth: 0.042,
      catMouth: true,
      cheekY: 0.54,
      cheekSpreadX: 0.22,
      cheekZ: 0.28,
    },
    limbsFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const matLimb = builder.addMaterial({
        name: 'mochifuku_LimbMat',
        colorHex: '#F7C6D5',
        roughness: 0.78,
      });
      const matFoot = builder.addMaterial({
        name: 'mochifuku_FootMat',
        colorHex: '#F2B2C6',
        roughness: 0.78,
      });

      const makeArm = (side) => {
        const raw = createEllipsoid(0.072, 0.095, 0.070, 14, 10, (x, y, z) => [x, y - 0.045, z]);
        const armG = transformGeom(raw, (x, y, z) => rotateXYZ(x, y, z, -0.25, 0, side * 0.55));
        addUniformSquishMorph(armG, [side * 0.34, 0.36, 0.10], [side * 0.34, 0.36, 0.10]);
        const meshIdx = builder.addMesh(side > 0 ? 'Arm_L' : 'Arm_R', armG, matLimb, true);
        const nodeIdx = builder.addNode({
          name: side > 0 ? 'Arm_L' : 'Arm_R',
          mesh: meshIdx,
          translation: [side * 0.34, 0.36, 0.10],
        });
        pivotChildren.push(nodeIdx);
        morphNodeIds.push(nodeIdx);
        return nodeIdx;
      };

      const armLNode = makeArm(1);
      const armRNode = makeArm(-1);

      const makeFoot = (side) => {
        const footG = createEllipsoid(0.088, 0.052, 0.112, 14, 10, (x, y, z) => [
          x,
          Math.max(-0.044, y),
          z,
        ]);
        const meshIdx = builder.addMesh(side > 0 ? 'Foot_L' : 'Foot_R', footG, matFoot, false);
        const nodeIdx = builder.addNode({
          name: side > 0 ? 'Foot_L' : 'Foot_R',
          mesh: meshIdx,
          translation: [side * 0.145, 0.044, 0.11],
        });
        pivotChildren.push(nodeIdx);
        return nodeIdx;
      };
      makeFoot(1);
      makeFoot(-1);

      return { armLNode, armRNode };
    },
    accessoryFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const berryTexIdx = builder.addTextureFromPNG(berryTex, 'mochifuku_BerryTex');
      const matBerry = builder.addMaterial({
        name: 'mochifuku_BerryMat',
        textureIdx: berryTexIdx,
        roughness: 0.24,
      });
      const matLeaf = builder.addMaterial({
        name: 'mochifuku_LeafMat',
        colorHex: '#62B368',
        roughness: 0.54,
      });

      const anchor = [0.02, 0.905, 0.01];
      // Plump smooth spherical-dome strawberry (NO sharp pointy tip!)
      const berryRaw = buildSculptedLathe((v, theta) => {
        const phi = (v - 0.5) * Math.PI;
        const cPhi = Math.cos(phi);
        const sPhi = Math.sin(phi);
        // Slightly fuller bottom, gently tapered soft round berry apex
        const taper = lerp(1.12, 0.72, smoothstep(0.15, 0.95, v));
        const r = Math.max(0.001, cPhi * 0.135 * taper);
        const y = 0.125 + sPhi * 0.105;
        return [Math.sin(theta) * r, y, Math.cos(theta) * r];
      }, 24, 16);
      const berryG = transformGeom(berryRaw, (x, y, z) => rotateXYZ(x, y, z, 0.08, 0, -0.13));
      addUniformSquishMorph(berryG, anchor, anchor);

      // Proud bright-green 5-petal star calyx collar fanning out visibly beneath the strawberry
      // + 2 lively sprout leaves curving out the side!
      const leaves = [];
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + 0.35;
        const lf = createLeaf(0.205, 0.068, 0.016, 0.028);
        leaves.push(
          transformGeom(lf, (x, y, z) => {
            // Fan outward gently above crown surface so all 5 green star leaves show clearly!
            const [rx, ry, rz] = rotateXYZ(x, y, z, 0.08, ang, 0);
            return rotateXYZ(rx, ry + 0.022, rz, 0.08, 0, -0.13);
          })
        );
      }
      for (const [angY, tiltX, rollZ] of [[-1.15, -0.58, 0.22], [-0.55, -0.45, 0.15]]) {
        const lf = createLeaf(0.17, 0.065, 0.016, 0.042);
        leaves.push(
          transformGeom(lf, (x, y, z) => {
            const [rx, ry, rz] = rotateXYZ(x, y, z, tiltX, angY, rollZ);
            return [rx - 0.06, ry + 0.035, rz + 0.01];
          })
        );
      }
      const leafMerged = addUniformSquishMorph(mergeGeoms(leaves), anchor, anchor);

      const berryNode = builder.addNode({
        name: 'Accessory_Strawberry',
        mesh: builder.addMesh('Accessory_Strawberry', berryG, matBerry, true),
      });
      const leafNode = builder.addNode({
        name: 'Accessory_BerryLeaves',
        mesh: builder.addMesh('Accessory_BerryLeaves', leafMerged, matLeaf, true),
      });
      morphNodeIds.push(berryNode, leafNode);

      const accRoot = builder.addNode({
        name: 'HeadAccessory',
        translation: anchor,
        children: [berryNode, leafNode],
      });
      pivotChildren.push(accRoot);
      return accRoot;
    },
    extrasMeta: {
      motif: 'Sakura Strawberry Daifuku (Wagashi)',
      headAccessory: 'Strawberry & Leaves',
    },
  });
}

// ============================================================================
// Character 2: バタみたらん (mitaran) — Toasted Mitarashi Dango & Melting Butter
// ============================================================================

function buildMitaran() {
  // 2.2-head-tall plump stacked two-tier squishy mochi dango with smooth spherical crown!
  const bodyPointFn = (v, theta) => {
    const phi = (v - 0.5) * Math.PI;
    const sPhi = Math.sin(phi);
    const cPhi = Math.cos(phi);

    // Height 0.03 .. 0.97 with cozy flat-ish dango crown for butter pat
    const crownFlat = v > 0.86 ? -smoothstep(0.86, 1.0, v) * 0.038 : 0;
    const y = 0.50 + sPhi * 0.47 + crownFlat;

    // Distinct cuddly two-tier stacked dango (plump belly + plump wider head, short cozy waist)
    const belly = 1.02 + 0.14 * Math.exp(-Math.pow((v - 0.24) / 0.17, 2));
    const head = 1.08 + 0.20 * Math.exp(-Math.pow((v - 0.69) / 0.19, 2));
    const waist = 0.20 * Math.exp(-Math.pow((v - 0.45) / 0.075, 2));
    const r = 0.365 * Math.pow(Math.max(0.0001, cPhi), 0.80) * ((belly + head) * 0.5 - waist);

    const front = Math.max(0, Math.cos(theta));
    const cheekBand = Math.exp(-Math.pow((v - 0.61) / 0.11, 2));
    const cheekLobe = Math.pow(Math.sin(theta), 2) * front * cheekBand * 0.022;

    const x = Math.sin(theta) * (r * 1.07 + cheekLobe);
    const z = Math.cos(theta) * (r * 0.97 + cheekLobe * 0.4);
    return [x, y, z];
  };

  // Warm toasted dango dough texture with soft golden-brown grilled spots
  const doughRGB = hexToRgb255('#FFF2D6');
  const warmRGB = hexToRgb255('#F5DCB2');
  const grillRGB = hexToRgb255('#D99B58');

  const bodyTex = makeTexture(256, 256, (u, v) => {
    const n = (valueNoise2D(u * 20, v * 20, 27) - 0.5) * 5;
    let r = lerp(doughRGB[0], warmRGB[0], v);
    let g = lerp(doughRGB[1], warmRGB[1], v);
    let b = lerp(doughRGB[2], warmRGB[2], v);

    const toastSpots = [
      { cu: 0.50, cv: 0.77, su: 0.16, sv: 0.085, str: 0.38 },
      { cu: 0.22, cv: 0.72, su: 0.11, sv: 0.09, str: 0.30 },
      { cu: 0.78, cv: 0.72, su: 0.11, sv: 0.09, str: 0.30 },
      { cu: 0.02, cv: 0.36, su: 0.14, sv: 0.10, str: 0.32 },
      { cu: 0.98, cv: 0.36, su: 0.14, sv: 0.10, str: 0.32 },
    ];
    let toast = 0;
    for (const sp of toastSpots) {
      const du = (u - sp.cu) / sp.su;
      const dv = (v - sp.cv) / sp.sv;
      toast = Math.max(toast, Math.exp(-(du * du + dv * dv) * 2.0) * sp.str);
    }
    r = lerp(r, grillRGB[0], toast) + n;
    g = lerp(g, grillRGB[1], toast) + n;
    b = lerp(b, grillRGB[2], toast) + n;
    return [r, g, b, 255];
  });

  // Rich glossy amber mitarashi glaze texture
  const glazeTex = makeTexture(128, 128, (u, v) => {
    const deep = hexToRgb255('#9C4410');
    const mid = hexToRgb255('#C4631B');
    const edge = hexToRgb255('#E28C36');
    const t = smoothstep(0.12, 0.94, v);
    const r = lerp(lerp(deep[0], mid[0], t), edge[0], smoothstep(0.68, 1.0, v));
    const g = lerp(lerp(deep[1], mid[1], t), edge[1], smoothstep(0.68, 1.0, v));
    const b = lerp(lerp(deep[2], mid[2], t), edge[2], smoothstep(0.68, 1.0, v));
    return [r, g, b, 255];
  });

  return assembleCharacter({
    id: 'mitaran',
    name: 'バタみたらん',
    bodyPointFn,
    bodyTexturePNG: bodyTex,
    bodyColorHex: '#FFF2D6',
    bodyRoughness: 0.78,
    eyelidColorHex: '#FCEBD0',
    eyeColorHex: '#432617',
    browColorHex: '#59331E',
    blushColorHex: '#F48B68',
    mouthRimHex: '#69341D',
    mouthInnerHex: '#94372E',
    tongueHex: '#F78A7E',
    faceCfg: {
      eyeV: 0.65,
      eyeTheta: 0.44,
      eyeRx: 0.044,
      eyeRy: 0.050,
      blushV: 0.57,
      blushTheta: 0.63,
      blushRx: 0.056,
      blushRy: 0.030,
      mouthV: 0.575,
      mouthWidth: 0.044,
      catMouth: false,
      cheekY: 0.58,
      cheekSpreadX: 0.22,
      cheekZ: 0.28,
    },
    extraBodyMeshesFn: ({ builder, addMorphPart }) => {
      // Luscious wavy dripping glossy mitarashi glaze cap draped over head crown!
      const glazeTexIdx = builder.addTextureFromPNG(glazeTex, 'mitaran_GlazeTex');
      const matGlaze = builder.addMaterial({
        name: 'mitaran_GlazeMat',
        textureIdx: glazeTexIdx,
        roughness: 0.16,
        metallic: 0.04,
      });

      const glazeGeom = buildSculptedLathe((vv, theta) => {
        const frontGuard = Math.pow(Math.max(0, Math.cos(theta)), 1.6);
        const wave = Math.sin(theta * 7 + 0.5) * 0.034 + Math.cos(theta * 4 - 0.3) * 0.020;
        const rimV = 0.74 + frontGuard * 0.085 + wave * (1 - frontGuard * 0.45);
        const bodyV = lerp(rimV, 0.999, vv);
        const [bx, by, bz] = bodyPointFn(bodyV, theta);
        const thick = 0.018 * Math.sin(Math.pow(vv, 0.4) * Math.PI * 0.88 + 0.12);
        const [nx, ny, nz] = normalize3(bx, (by - 0.68) * 1.1, bz);
        return [bx + nx * thick, by + ny * thick, bz + nz * thick];
      }, 48, 16);

      addUniformSquishMorph(glazeGeom);
      addMorphPart('MitarashiGlaze', glazeGeom, matGlaze);
    },
    limbsFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const matArm = builder.addMaterial({
        name: 'mitaran_ArmMat',
        colorHex: '#FCE7C5',
        roughness: 0.78,
      });
      const matFoot = builder.addMaterial({
        name: 'mitaran_FootMat',
        colorHex: '#EBC592',
        roughness: 0.76,
      });

      const makeArm = (side) => {
        const raw = createEllipsoid(0.072, 0.092, 0.068, 14, 10, (x, y, z) => [x, y - 0.042, z]);
        const armG = transformGeom(raw, (x, y, z) => rotateXYZ(x, y, z, -0.22, 0, side * 0.52));
        addUniformSquishMorph(armG, [side * 0.33, 0.37, 0.10], [side * 0.33, 0.37, 0.10]);
        const meshIdx = builder.addMesh(side > 0 ? 'Arm_L' : 'Arm_R', armG, matArm, true);
        const nodeIdx = builder.addNode({
          name: side > 0 ? 'Arm_L' : 'Arm_R',
          mesh: meshIdx,
          translation: [side * 0.33, 0.37, 0.10],
        });
        pivotChildren.push(nodeIdx);
        morphNodeIds.push(nodeIdx);
        return nodeIdx;
      };
      const armLNode = makeArm(1);
      const armRNode = makeArm(-1);

      const makeFoot = (side) => {
        const footG = createEllipsoid(0.086, 0.050, 0.11, 14, 10, (x, y, z) => [
          x,
          Math.max(-0.042, y),
          z,
        ]);
        const meshIdx = builder.addMesh(side > 0 ? 'Foot_L' : 'Foot_R', footG, matFoot, false);
        const nodeIdx = builder.addNode({
          name: side > 0 ? 'Foot_L' : 'Foot_R',
          mesh: meshIdx,
          translation: [side * 0.14, 0.042, 0.10],
        });
        pivotChildren.push(nodeIdx);
        return nodeIdx;
      };
      makeFoot(1);
      makeFoot(-1);

      return { armLNode, armRNode };
    },
    accessoryFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const matButter = builder.addMaterial({
        name: 'mitaran_ButterMat',
        colorHex: '#FFE26D',
        roughness: 0.28,
      });
      const matMelt = builder.addMaterial({
        name: 'mitaran_ButterMeltMat',
        colorHex: '#FFF0A6',
        roughness: 0.20,
      });
      const matMint = builder.addMaterial({
        name: 'mitaran_MintLeafMat',
        colorHex: '#5BA869',
        roughness: 0.56,
      });

      const anchor = [0.02, 0.945, 0.01];
      const butterRaw = createRoundedBox(0.118, 0.052, 0.118, 0.42, 24, 16);
      const butterG = transformGeom(butterRaw, (x, y, z) => {
        const [rx, ry, rz] = rotateXYZ(x, y + 0.046, z, 0.08, 0.35, -0.10);
        return [rx, ry, rz];
      });
      addUniformSquishMorph(butterG, anchor, anchor);

      const puddleRaw = buildSculptedLathe((v, theta) => {
        const phi = (v - 0.5) * Math.PI;
        const lobe = 1 + 0.14 * Math.sin(theta * 5 + 0.4) + 0.08 * Math.cos(theta * 3);
        const r = Math.cos(phi) * 0.160 * lobe;
        return [Math.sin(theta) * r, Math.sin(phi) * 0.022 + 0.008, Math.cos(theta) * r];
      }, 28, 10);
      const puddleG = transformGeom(puddleRaw, (x, y, z) => rotateXYZ(x, y, z, 0.08, 0.35, -0.10));
      addUniformSquishMorph(puddleG, anchor, anchor);

      const mintLeaves = [];
      for (const [angY, tiltX, offX] of [[-0.85, -0.45, -0.075], [-1.35, -0.25, -0.095], [1.15, -0.42, 0.085]]) {
        const lf = createLeaf(0.14, 0.058, 0.015, 0.034);
        mintLeaves.push(
          transformGeom(lf, (x, y, z) => {
            const [rx, ry, rz] = rotateXYZ(x, y, z, tiltX, angY, 0.10);
            return [rx + offX, ry + 0.035, rz + 0.01];
          })
        );
      }
      const mintG = addUniformSquishMorph(mergeGeoms(mintLeaves), anchor, anchor);

      const butterNode = builder.addNode({
        name: 'Accessory_ButterPat',
        mesh: builder.addMesh('Accessory_ButterPat', butterG, matButter, true),
      });
      const puddleNode = builder.addNode({
        name: 'Accessory_ButterMelt',
        mesh: builder.addMesh('Accessory_ButterMelt', puddleG, matMelt, true),
      });
      const mintNode = builder.addNode({
        name: 'Accessory_MintLeaves',
        mesh: builder.addMesh('Accessory_MintLeaves', mintG, matMint, true),
      });
      morphNodeIds.push(butterNode, puddleNode, mintNode);

      const accRoot = builder.addNode({
        name: 'HeadAccessory',
        translation: anchor,
        children: [butterNode, puddleNode, mintNode],
      });
      pivotChildren.push(accRoot);
      return accRoot;
    },
    extrasMeta: {
      motif: 'Toasted Mitarashi Dango & Melting Butter (Wagashi)',
      headAccessory: 'Melting Butter Pat & Mint Leaves',
    },
  });
}

// ============================================================================
// Character 3: ベリーゆきまる (yukimaru) — Round Snowball Shima-enaga Bird
// ============================================================================

function buildYukimaru() {
  // 2.0-head-tall TRUE spherical fluffy marshmallow snowball Shima-enaga!
  // Zero pointy top — pure chubby round Hokkaido snow-bird silhouette!
  const bodyPointFn = (v, theta) => {
    const phi = (v - 0.5) * Math.PI; // -pi/2 .. +pi/2
    const sPhi = Math.sin(phi);
    const cPhi = Math.cos(phi);

    // Chubby round snowball (slightly wider than tall, sitting on cute little orange bird feet!)
    const y = 0.505 + sPhi * 0.425; // 0.08 .. 0.93
    // Softly fuller around lower-mid belly like a real fluffed-up winter Shima-enaga
    const fluff = 1.0 + 0.065 * Math.exp(-Math.pow((v - 0.40) / 0.25, 2));
    const r = 0.435 * Math.pow(Math.max(0.0001, cPhi), 0.92) * fluff;

    const front = Math.max(0, Math.cos(theta));
    const cheekBand = Math.exp(-Math.pow((v - 0.54) / 0.14, 2));
    const cheekLobe = Math.pow(Math.sin(theta), 2) * front * cheekBand * 0.020;

    // Gentle bird rump curve toward back tail
    const backPull = Math.max(0, -Math.cos(theta)) * Math.exp(-Math.pow((v - 0.36) / 0.24, 2)) * 0.032;

    const x = Math.sin(theta) * (r * 1.05 + cheekLobe);
    const z = Math.cos(theta) * (r * 1.00 + cheekLobe * 0.35) - backPull;
    return [x, y, z];
  };

  // Warm snow-white feathery body texture with soft cream-latte back/under shading
  const snowRGB = hexToRgb255('#FFFDF9');
  const warmShadowRGB = hexToRgb255('#EFE6DC');
  const latteBackRGB = hexToRgb255('#DEC9B7');

  const bodyTex = makeTexture(256, 256, (u, v) => {
    const n = (valueNoise2D(u * 24, v * 24, 41) - 0.5) * 4;
    let r = lerp(snowRGB[0], warmShadowRGB[0], smoothstep(0.60, 1.0, v));
    let g = lerp(snowRGB[1], warmShadowRGB[1], smoothstep(0.60, 1.0, v));
    let b = lerp(snowRGB[2], warmShadowRGB[2], smoothstep(0.60, 1.0, v));

    // Soft latte-cream feather mantle across back (u near 0 or 1)
    const backDist = Math.min(u, 1 - u) / 0.26;
    const backV = (v - 0.54) / 0.24;
    const backMask = Math.exp(-(backDist * backDist + backV * backV) * 1.6) * 0.65;
    r = lerp(r, latteBackRGB[0], backMask) + n;
    g = lerp(g, latteBackRGB[1], backMask) + n;
    b = lerp(b, latteBackRGB[2], backMask) + n;
    return [r, g, b, 255];
  });

  // Cafe-latte & cocoa wing/tail feather gradient texture
  const wingTex = makeTexture(128, 128, (u, v) => {
    const topC = hexToRgb255('#DEC4AE');
    const midC = hexToRgb255('#8A6450');
    const tipC = hexToRgb255('#583D31');
    let r, g, b;
    if (v < 0.42) {
      const t = v / 0.42;
      r = lerp(topC[0], midC[0], t);
      g = lerp(topC[1], midC[1], t);
      b = lerp(topC[2], midC[2], t);
    } else {
      const t = (v - 0.42) / 0.58;
      r = lerp(midC[0], tipC[0], t);
      g = lerp(midC[1], tipC[1], t);
      b = lerp(midC[2], tipC[2], t);
    }
    return [r, g, b, 255];
  });

  return assembleCharacter({
    id: 'yukimaru',
    name: 'ベリーゆきまる',
    bodyPointFn,
    bodyTexturePNG: bodyTex,
    bodyColorHex: '#FFFDF8',
    bodyRoughness: 0.80,
    eyelidColorHex: '#FFFBF3',
    eyeColorHex: '#33231D',
    browColorHex: '#5D4438',
    blushColorHex: '#FF9DA6',
    tongueHex: '#FF919D',
    beakHex: '#F4A948',
    faceCfg: {
      eyeV: 0.59,
      eyeTheta: 0.44,
      eyeRx: 0.043,
      eyeRy: 0.048,
      blushV: 0.50,
      blushTheta: 0.64,
      blushRx: 0.056,
      blushRy: 0.030,
      mouthV: 0.53,
      cheekY: 0.50,
      cheekSpreadX: 0.24,
      cheekZ: 0.30,
    },
    limbsFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const wingTexIdx = builder.addTextureFromPNG(wingTex, 'yukimaru_WingTex');
      const matWing = builder.addMaterial({
        name: 'yukimaru_WingMat',
        textureIdx: wingTexIdx,
        roughness: 0.78,
      });
      const matTail = builder.addMaterial({
        name: 'yukimaru_TailMat',
        textureIdx: wingTexIdx,
        roughness: 0.78,
      });
      const matFoot = builder.addMaterial({
        name: 'yukimaru_FootMat',
        colorHex: '#F4A948',
        roughness: 0.52,
      });

      // Cute plump rounded cafe-latte wings positioned cleanly at the sides so BOTH wings
      // frame the fluffy white snowball body unmistakably from front and 3/4 angles!
      const makeWing = (side) => {
        const anchor = [side * 0.435, 0.54, 0.045];
        const raw = buildSculptedLathe((v, theta) => {
          const phi = (v - 0.5) * Math.PI;
          const cPhi = Math.cos(phi);
          const sPhi = Math.sin(phi);
          const rx = 0.068 * cPhi;
          const ry = (sPhi - 0.68) * 0.145;
          const rz = 0.145 * cPhi * lerp(0.85, 1.05, v);
          const hug = -side * (1 - v) * 0.015;
          return [Math.sin(theta) * rx + hug, ry, Math.cos(theta) * rz - (1 - v) * 0.045];
        }, 18, 14);
        const wingG = transformGeom(raw, (x, y, z) => rotateXYZ(x, y, z, 0.16, side * 0.10, side * 0.34));
        addUniformSquishMorph(wingG, anchor, anchor);
        const name = side > 0 ? 'Arm_L' : 'Arm_R';
        const meshIdx = builder.addMesh(name, wingG, matWing, true);
        const nodeIdx = builder.addNode({
          name,
          mesh: meshIdx,
          translation: anchor,
          extras: { partType: 'wing' },
        });
        pivotChildren.push(nodeIdx);
        morphNodeIds.push(nodeIdx);
        return nodeIdx;
      };
      const armLNode = makeWing(1);
      const armRNode = makeWing(-1);

      // Iconic cute long rounded Shima-enaga tail feather angling upward-back!
      const tailAnchor = [0, 0.30, -0.38];
      const tailRaw = createSweptTube(
        (t) => ({
          p: [0, t * 0.22 + Math.sin(t * Math.PI) * 0.02, -t * 0.38],
          r: lerp(0.055, 0.072, Math.sin(t * Math.PI * 0.82 + 0.15)),
          sx: 0.44,
          sz: 1.08,
        }),
        14,
        18
      );
      addUniformSquishMorph(tailRaw, tailAnchor, tailAnchor);
      const tailNode = builder.addNode({
        name: 'Tail',
        mesh: builder.addMesh('Tail', tailRaw, matTail, true),
        translation: tailAnchor,
      });
      pivotChildren.push(tailNode);
      morphNodeIds.push(tailNode);

      // Cute tiny orange bird feet (3 stubby rounded toes!) resting at y = 0
      const makeFoot = (side) => {
        const toes = [];
        for (const [ang, len] of [[-0.45, 0.088], [0.0, 0.105], [0.45, 0.088]]) {
          const toe = createEllipsoid(0.024, 0.020, len * 0.55, 10, 8);
          toes.push(
            transformGeom(toe, (x, y, z) => {
              const [rx, ry, rz] = rotateXYZ(x, y, z + len * 0.42, 0, ang, 0);
              return [rx, ry + 0.020, rz];
            })
          );
        }
        const ankle = createEllipsoid(0.026, 0.056, 0.026, 10, 8);
        toes.push(transformGeom(ankle, (x, y, z) => [x, y + 0.064, z - 0.005]));
        const footG = mergeGeoms(toes);
        const name = side > 0 ? 'Foot_L' : 'Foot_R';
        const nodeIdx = builder.addNode({
          name,
          mesh: builder.addMesh(name, footG, matFoot, false),
          translation: [side * 0.125, 0.0, 0.05],
        });
        pivotChildren.push(nodeIdx);
        return nodeIdx;
      };
      makeFoot(1);
      makeFoot(-1);

      return { armLNode, armRNode, tailNode };
    },
    accessoryFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const matBerry1 = builder.addMaterial({
        name: 'yukimaru_BerryMat1',
        colorHex: '#D94B4B',
        roughness: 0.20,
      });
      const matBerry2 = builder.addMaterial({
        name: 'yukimaru_BerryMat2',
        colorHex: '#EA6358',
        roughness: 0.22,
      });
      const matLeaf = builder.addMaterial({
        name: 'yukimaru_LeafMat',
        colorHex: '#68B260',
        roughness: 0.54,
      });
      const matTwig = builder.addMaterial({
        name: 'yukimaru_TwigMat',
        colorHex: '#6F4932',
        roughness: 0.80,
      });

      const anchor = [0.03, 0.915, 0.03];
      const b1 = transformGeom(createEllipsoid(0.075, 0.070, 0.075, 16, 12), (x, y, z) => [
        x - 0.044,
        y + 0.062,
        z + 0.025,
      ]);
      const b2 = transformGeom(createEllipsoid(0.060, 0.058, 0.060, 16, 12), (x, y, z) => [
        x + 0.052,
        y + 0.052,
        z - 0.012,
      ]);
      addUniformSquishMorph(b1, anchor, anchor);
      addUniformSquishMorph(b2, anchor, anchor);

      const twig = createSweptTube(
        (t) => ({
          p: [lerp(-0.02, 0.015, t), t * 0.090, lerp(0.0, -0.02, t)],
          r: lerp(0.014, 0.010, t),
        }),
        8,
        10
      );
      addUniformSquishMorph(twig, anchor, anchor);

      const leaves = [];
      for (const [angY, tiltX, rollZ, ox, oz] of [
        [0.85, -0.42, -0.15, 0.02, 0.0],
        [-1.30, -0.32, 0.18, -0.02, -0.01],
      ]) {
        const lf = createLeaf(0.185, 0.072, 0.016, 0.040);
        leaves.push(
          transformGeom(lf, (x, y, z) => {
            const [rx, ry, rz] = rotateXYZ(x, y, z, tiltX, angY, rollZ);
            return [rx + ox, ry + 0.038, rz + oz];
          })
        );
      }
      const leafG = addUniformSquishMorph(mergeGeoms(leaves), anchor, anchor);

      const n1 = builder.addNode({ name: 'Accessory_BerryMain', mesh: builder.addMesh('Accessory_BerryMain', b1, matBerry1, true) });
      const n2 = builder.addNode({ name: 'Accessory_BerrySub', mesh: builder.addMesh('Accessory_BerrySub', b2, matBerry2, true) });
      const nT = builder.addNode({ name: 'Accessory_Twig', mesh: builder.addMesh('Accessory_Twig', twig, matTwig, true) });
      const nL = builder.addNode({ name: 'Accessory_ForestLeaves', mesh: builder.addMesh('Accessory_ForestLeaves', leafG, matLeaf, true) });
      morphNodeIds.push(n1, n2, nT, nL);

      const accRoot = builder.addNode({
        name: 'HeadAccessory',
        translation: anchor,
        children: [n1, n2, nT, nL],
      });
      pivotChildren.push(accRoot);
      return accRoot;
    },
    extrasMeta: {
      motif: 'Snowball Shima-enaga Bird (Forest Animal)',
      headAccessory: 'Red Forest Berries & Young Leaves',
    },
  });
}

// ============================================================================
// Character 4: どんぐりころりす (kororisu) — Acorn-Cap Forest Squirrel
// ============================================================================

function buildKororisu() {
  // 2.3-head-tall smooth plush round squirrel with chubby lower cheeks & big curly tail!
  const bodyPointFn = (v, theta) => {
    const phi = (v - 0.5) * Math.PI;
    const sPhi = Math.sin(phi);
    const cPhi = Math.cos(phi);

    const y = 0.50 + sPhi * 0.47; // 0.03 .. 0.97

    // Smooth cuddly squirrel torso + round head with soft neck transition
    const belly = 0.96 + 0.14 * Math.exp(-Math.pow((v - 0.25) / 0.18, 2));
    const head = 1.06 + 0.20 * Math.exp(-Math.pow((v - 0.69) / 0.20, 2));
    const neckPinch = 0.22 * Math.exp(-Math.pow((v - 0.46) / 0.075, 2));
    const r = 0.355 * Math.pow(Math.max(0.0001, cPhi), 0.82) * ((belly + head) * 0.5 - neckPinch);

    // Soft round chubby lower cheeks (smoothly curved, no upper-cheek angularity!)
    const front = Math.max(0, Math.cos(theta));
    const cheekBand = Math.exp(-Math.pow((v - 0.58) / 0.105, 2));
    const cheekLobe = Math.pow(Math.sin(theta), 2) * (0.35 + 0.65 * front) * cheekBand * 0.044;
    const snout = Math.pow(front, 4) * Math.exp(-Math.pow((v - 0.58) / 0.08, 2)) * 0.022;

    const x = Math.sin(theta) * (r * 1.06 + cheekLobe);
    const z = Math.cos(theta) * (r * 0.96 + cheekLobe * 0.4) + snout;
    return [x, y, z];
  };

  // Warm cinnamon fur + vanilla cream tummy/lower cheeks + cocoa chipmunk back stripes!
  const furRGB = hexToRgb255('#D9935B');
  const furDeepRGB = hexToRgb255('#BC7440');
  const creamRGB = hexToRgb255('#FFF2DC');
  const stripeRGB = hexToRgb255('#784424');

  const bodyTex = makeTexture(256, 256, (u, v) => {
    const n = (valueNoise2D(u * 22, v * 22, 63) - 0.5) * 6;
    let r = lerp(furRGB[0], furDeepRGB[0], smoothstep(0.35, 0.95, v));
    let g = lerp(furRGB[1], furDeepRGB[1], smoothstep(0.35, 0.95, v));
    let b = lerp(furRGB[2], furDeepRGB[2], smoothstep(0.35, 0.95, v));

    const tu = (u - 0.5) / 0.145;
    const tv = (v - 0.74) / 0.15;
    const tummy = smoothstep(1.15, 0.52, Math.hypot(tu, tv));

    const mu = (u - 0.5) / 0.16;
    const mv = (v - 0.43) / 0.075;
    const muzzle = smoothstep(1.2, 0.45, Math.hypot(mu, mv)) * 0.76;

    const creamMask = Math.max(tummy, muzzle);
    r = lerp(r, creamRGB[0], creamMask);
    g = lerp(g, creamRGB[1], creamMask);
    b = lerp(b, creamRGB[2], creamMask);

    // Chipmunk stripes along the back
    const backU = u > 0.5 ? 1 - u : u;
    if (v > 0.36 && v < 0.88 && backU < 0.18) {
      const vFade = smoothstep(0.36, 0.45, v) * smoothstep(0.88, 0.78, v);
      const centerStripe = smoothstep(0.036, 0.016, backU) * vFade;
      const creamStripe = smoothstep(0.025, 0.008, Math.abs(backU - 0.056)) * vFade;
      const outerStripe = smoothstep(0.025, 0.008, Math.abs(backU - 0.092)) * vFade;
      r = lerp(r, stripeRGB[0], Math.max(centerStripe, outerStripe));
      g = lerp(g, stripeRGB[1], Math.max(centerStripe, outerStripe));
      b = lerp(b, stripeRGB[2], Math.max(centerStripe, outerStripe));
      r = lerp(r, creamRGB[0], creamStripe * 0.85);
      g = lerp(g, creamRGB[1], creamStripe * 0.85);
      b = lerp(b, creamRGB[2], creamStripe * 0.85);
    }

    return [r + n, g + n, b + n, 255];
  });

  // Woven diamond cross-hatch texture for the acorn cap!
  const acornTex = makeTexture(128, 128, (u, v) => {
    const baseA = hexToRgb255('#8D5631');
    const darkA = hexToRgb255('#6A3D1F');
    const hiA = hexToRgb255('#A76B41');
    const p1 = Math.abs(Math.sin((u * 14 + v * 7) * Math.PI));
    const p2 = Math.abs(Math.sin((u * 14 - v * 7) * Math.PI));
    const groove = smoothstep(0.18, 0.0, Math.min(p1, p2));
    const puff = smoothstep(0.3, 0.9, p1 * p2);
    let r = lerp(baseA[0], hiA[0], puff * 0.45);
    let g = lerp(baseA[1], hiA[1], puff * 0.45);
    let b = lerp(baseA[2], hiA[2], puff * 0.45);
    r = lerp(r, darkA[0], groove * 0.72);
    g = lerp(g, darkA[1], groove * 0.72);
    b = lerp(b, darkA[2], groove * 0.72);
    return [r, g, b, 255];
  });

  // Fluffy striped squirrel tail texture
  const tailTex = makeTexture(128, 128, (u, v) => {
    const baseC = hexToRgb255('#D68C52');
    const bandC = hexToRgb255('#7E4A29');
    const tipC = hexToRgb255('#FCE8CA');
    let r = baseC[0], g = baseC[1], b = baseC[2];
    const band = smoothstep(0.14, 0.02, Math.abs(v - 0.42)) + smoothstep(0.10, 0.02, Math.abs(v - 0.68)) * 0.6;
    r = lerp(r, bandC[0], clamp(band, 0, 0.85));
    g = lerp(g, bandC[1], clamp(band, 0, 0.85));
    b = lerp(b, bandC[2], clamp(band, 0, 0.85));
    const tip = smoothstep(0.24, 0.05, v);
    r = lerp(r, tipC[0], tip * 0.82);
    g = lerp(g, tipC[1], tip * 0.82);
    b = lerp(b, tipC[2], tip * 0.82);
    return [r, g, b, 255];
  });

  return assembleCharacter({
    id: 'kororisu',
    name: 'どんぐりころりす',
    bodyPointFn,
    bodyTexturePNG: bodyTex,
    bodyColorHex: '#D9935B',
    bodyRoughness: 0.82,
    eyelidColorHex: '#D9935B',
    eyeColorHex: '#3B2115',
    browColorHex: '#59321E',
    blushColorHex: '#F48A76',
    mouthRimHex: '#5D311E',
    mouthInnerHex: '#963A40',
    tongueHex: '#FF8FA0',
    faceCfg: {
      eyeV: 0.67,
      eyeTheta: 0.43,
      eyeRx: 0.044,
      eyeRy: 0.050,
      blushV: 0.585,
      blushTheta: 0.64,
      blushRx: 0.056,
      blushRy: 0.030,
      mouthV: 0.57,
      mouthWidth: 0.040,
      catMouth: true,
      cheekY: 0.60,
      cheekSpreadX: 0.24,
      cheekZ: 0.27,
    },
    extraBodyMeshesFn: ({ builder, addMorphPart }) => {
      const matNose = builder.addMaterial({
        name: 'kororisu_NoseMat',
        colorHex: '#4A2616',
        roughness: 0.24,
      });
      const nFrame = sampleSurfaceFrame(bodyPointFn, 0.615, 0);
      const rawN = createEllipsoid(0.024, 0.017, 0.016, 12, 8);
      const noseG = transformGeom(rawN, (x, y, z) => frameToWorld(nFrame, x, y, z + 0.008));
      addUniformSquishMorph(noseG);
      addMorphPart('Nose', noseG, matNose);
    },
    limbsFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const matFur = builder.addMaterial({
        name: 'kororisu_LimbMat',
        colorHex: '#D48A51',
        roughness: 0.82,
      });
      const matEarInner = builder.addMaterial({
        name: 'kororisu_EarInnerMat',
        colorHex: '#F9D8C0',
        roughness: 0.82,
      });
      const matFoot = builder.addMaterial({
        name: 'kororisu_FootMat',
        colorHex: '#C97E47',
        roughness: 0.82,
      });
      const tailTexIdx = builder.addTextureFromPNG(tailTex, 'kororisu_TailTex');
      const matTail = builder.addMaterial({
        name: 'kororisu_TailMat',
        textureIdx: tailTexIdx,
        roughness: 0.84,
      });

      const makeEar = (side) => {
        const anchor = [side * 0.275, 0.865, 0.0];
        const outer = createEllipsoid(0.072, 0.098, 0.048, 16, 12, (x, y, z) => [x, y + 0.062, z]);
        const outerG = transformGeom(outer, (x, y, z) => rotateXYZ(x, y, z, 0.06, side * -0.18, side * -0.24));
        addUniformSquishMorph(outerG, anchor, anchor);

        const inner = createEllipsoid(0.044, 0.064, 0.022, 12, 8, (x, y, z) => [x, y + 0.056, z + 0.032]);
        const innerG = transformGeom(inner, (x, y, z) => rotateXYZ(x, y, z, 0.06, side * -0.18, side * -0.24));
        addUniformSquishMorph(innerG, anchor, anchor);

        const outerN = builder.addNode({
          name: side > 0 ? 'EarOuter_L' : 'EarOuter_R',
          mesh: builder.addMesh(side > 0 ? 'EarOuter_L' : 'EarOuter_R', outerG, matFur, true),
        });
        const innerN = builder.addNode({
          name: side > 0 ? 'EarInner_L' : 'EarInner_R',
          mesh: builder.addMesh(side > 0 ? 'EarInner_L' : 'EarInner_R', innerG, matEarInner, true),
        });
        morphNodeIds.push(outerN, innerN);

        const earNode = builder.addNode({
          name: side > 0 ? 'Ear_L' : 'Ear_R',
          translation: anchor,
          children: [outerN, innerN],
        });
        pivotChildren.push(earNode);
        return earNode;
      };
      const earLNode = makeEar(1);
      const earRNode = makeEar(-1);

      const makeArm = (side) => {
        const raw = createEllipsoid(0.065, 0.092, 0.064, 14, 10, (x, y, z) => [x, y - 0.042, z]);
        const armG = transformGeom(raw, (x, y, z) => rotateXYZ(x, y, z, -0.28, 0, side * 0.48));
        addUniformSquishMorph(armG, [side * 0.305, 0.37, 0.12], [side * 0.305, 0.37, 0.12]);
        const name = side > 0 ? 'Arm_L' : 'Arm_R';
        const nodeIdx = builder.addNode({
          name,
          mesh: builder.addMesh(name, armG, matFur, true),
          translation: [side * 0.305, 0.37, 0.12],
        });
        pivotChildren.push(nodeIdx);
        morphNodeIds.push(nodeIdx);
        return nodeIdx;
      };
      const armLNode = makeArm(1);
      const armRNode = makeArm(-1);

      const tailAnchor = [0, 0.22, -0.27];
      const tailRaw = createSweptTube(
        (t) => {
          const y = t * 0.72 + Math.sin(t * Math.PI) * 0.08 - Math.max(0, t - 0.78) * 0.32;
          const z = -Math.sin(t * Math.PI * 0.88) * 0.34 - t * 0.12 + Math.pow(Math.max(0, t - 0.72), 1.4) * 0.32;
          const r = 0.065 + Math.sin(Math.pow(t, 0.65) * Math.PI) * 0.145;
          return { p: [0, y, z], r, sx: 0.92, sz: 1.05 };
        },
        20,
        28
      );
      addUniformSquishMorph(tailRaw, tailAnchor, tailAnchor);
      const tailNode = builder.addNode({
        name: 'Tail',
        mesh: builder.addMesh('Tail', tailRaw, matTail, true),
        translation: tailAnchor,
      });
      pivotChildren.push(tailNode);
      morphNodeIds.push(tailNode);

      const makeFoot = (side) => {
        const footG = createEllipsoid(0.082, 0.048, 0.118, 14, 10, (x, y, z) => [
          x,
          Math.max(-0.042, y),
          z,
        ]);
        const name = side > 0 ? 'Foot_L' : 'Foot_R';
        const nodeIdx = builder.addNode({
          name,
          mesh: builder.addMesh(name, footG, matFoot, false),
          translation: [side * 0.14, 0.042, 0.12],
        });
        pivotChildren.push(nodeIdx);
        return nodeIdx;
      };
      makeFoot(1);
      makeFoot(-1);

      return { armLNode, armRNode, tailNode, earLNode, earRNode };
    },
    accessoryFn: ({ builder, pivotChildren, morphNodeIds }) => {
      const acornTexIdx = builder.addTextureFromPNG(acornTex, 'kororisu_AcornTex');
      const matCap = builder.addMaterial({
        name: 'kororisu_AcornCapMat',
        textureIdx: acornTexIdx,
        roughness: 0.76,
      });
      const matBrim = builder.addMaterial({
        name: 'kororisu_AcornBrimMat',
        colorHex: '#6E4122',
        roughness: 0.78,
      });
      const matLeaf = builder.addMaterial({
        name: 'kororisu_LeafMat',
        colorHex: '#70B462',
        roughness: 0.56,
      });

      const anchor = [-0.035, 0.905, 0.01];
      const tilt = [0.06, 0.0, 0.16];

      const capRaw = buildSculptedLathe((v, theta) => {
        const phi = v * Math.PI * 0.5;
        const r = Math.cos(phi) * 0.252;
        const y = Math.sin(phi) * 0.155;
        return [Math.sin(theta) * r, y, Math.cos(theta) * r];
      }, 28, 14);
      const capG = transformGeom(capRaw, (x, y, z) => rotateXYZ(x, y, z, ...tilt));
      addUniformSquishMorph(capG, anchor, anchor);

      const brimRaw = buildSculptedLathe((v, theta) => {
        const psi = v * Math.PI * 2;
        const maj = 0.248;
        const min = 0.028;
        const r = maj + Math.cos(psi) * min;
        return [Math.sin(theta) * r, Math.sin(psi) * min + 0.008, Math.cos(theta) * r];
      }, 32, 10);
      const brimG = transformGeom(brimRaw, (x, y, z) => rotateXYZ(x, y, z, ...tilt));
      addUniformSquishMorph(brimG, anchor, anchor);

      const stemRaw = createSweptTube(
        (t) => ({
          p: [Math.sin(t * 1.4) * 0.028, 0.145 + t * 0.095, -t * 0.018],
          r: lerp(0.024, 0.016, t),
        }),
        10,
        10
      );
      const stemG = transformGeom(stemRaw, (x, y, z) => rotateXYZ(x, y, z, ...tilt));
      addUniformSquishMorph(stemG, anchor, anchor);

      const lfRaw = createLeaf(0.165, 0.066, 0.016, 0.038);
      const leafG = transformGeom(lfRaw, (x, y, z) => {
        const [rx, ry, rz] = rotateXYZ(x, y, z, -0.42, 1.15, -0.15);
        return rotateXYZ(rx + 0.015, ry + 0.165, rz, ...tilt);
      });
      addUniformSquishMorph(leafG, anchor, anchor);

      const nCap = builder.addNode({ name: 'Accessory_AcornCap', mesh: builder.addMesh('Accessory_AcornCap', capG, matCap, true) });
      const nBrim = builder.addNode({ name: 'Accessory_AcornBrim', mesh: builder.addMesh('Accessory_AcornBrim', brimG, matBrim, true) });
      const nStem = builder.addNode({ name: 'Accessory_AcornStem', mesh: builder.addMesh('Accessory_AcornStem', stemG, matBrim, true) });
      const nLeaf = builder.addNode({ name: 'Accessory_AcornLeaf', mesh: builder.addMesh('Accessory_AcornLeaf', leafG, matLeaf, true) });
      morphNodeIds.push(nCap, nBrim, nStem, nLeaf);

      const accRoot = builder.addNode({
        name: 'HeadAccessory',
        translation: anchor,
        children: [nCap, nBrim, nStem, nLeaf],
      });
      pivotChildren.push(accRoot);
      return accRoot;
    },
    extrasMeta: {
      motif: 'Acorn-Cap Forest Squirrel (Forest Animal)',
      headAccessory: 'Woven Acorn Beret Cap & Young Leaf',
    },
  });
}

// ============================================================================
// Validation & Export Runner
// ============================================================================

function validateGLB(buf, name) {
  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  if (magic !== 'glTF' || version !== 2 || totalLen !== buf.length) {
    throw new Error(`${name}: invalid GLB header`);
  }
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  let totalVerts = 0;
  let totalTris = 0;
  let morphMeshes = 0;
  for (const m of gltf.meshes) {
    for (const p of m.primitives) {
      totalVerts += gltf.accessors[p.attributes.POSITION].count;
      totalTris += gltf.accessors[p.indices].count / 3;
      if (p.targets && p.targets.length === MORPH_NAMES.length) morphMeshes++;
    }
  }
  // Check bounding box of Body (min Y should be >= 0 across whole model)
  const bodyAcc = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
  const minY = bodyAcc.min[1];
  const maxY = bodyAcc.max[1];
  return {
    bytes: buf.length,
    nodes: gltf.nodes.length,
    meshes: gltf.meshes.length,
    morphMeshes,
    animations: gltf.animations.map((a) => a.name),
    totalVerts,
    totalTris,
    bodyY: [Number(minY.toFixed(3)), Number(maxY.toFixed(3))],
  };
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const builders = [
    ['mochifuku', buildMochifuku],
    ['mitaran', buildMitaran],
    ['yukimaru', buildYukimaru],
    ['kororisu', buildKororisu],
  ];

  for (const [id, fn] of builders) {
    const glb = fn();
    const outPath = path.join(OUT_DIR, `${id}.glb`);
    fs.writeFileSync(outPath, glb);
    const stats = validateGLB(glb, `${id}.glb`);
    console.log(`Generated ${id}.glb (${(stats.bytes / 1024).toFixed(1)} KB):`, JSON.stringify(stats));
  }
}

main();
