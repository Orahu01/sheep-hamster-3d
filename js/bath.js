/**
 * 3D Bubble Bath & Fluffy Brushing Care System
 * ("あわあわおふろ＆ふわふわブラッシングケア")
 *
 * Coordinate conventions (matching game.html):
 *  - Hamster stands at (0, 0.003, 0), height 0.12m (y in [0.003, 0.123]),
 *    width ±0.044m, depth ±0.038m, floorY ≈ 0.003.
 *  - Hinoki wooden tub sits at (0, 0.003, 0.006), rim height ≈ 0.051m.
 *  - Folded pastel bath towel & wooden soap dish sit at (-0.082, 0.003, 0.042).
 *  - Miniature pastel-wood grooming brush hovers near (y ≈ 0.088, z ≈ 0.048).
 */
import * as THREE from 'three';

const VALID_MODES = new Set(['none', 'bath', 'brush']);

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function createCanvas2D(w, h) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return ctx ? { canvas, ctx } : null;
}

/**
 * Procedural warm hinoki cypress stave wood texture.
 */
function makeHinokiWoodTexture() {
  const c2d = createCanvas2D(256, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  ctx.fillStyle = '#e7c692';
  ctx.fillRect(0, 0, 256, 128);

  const staveCount = 16;
  const staveW = 256 / staveCount;
  const tones = ['#ebd09f', '#e3bf88', '#e8c793', '#dfba81'];

  for (let i = 0; i < staveCount; i++) {
    const x = i * staveW;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(x, 0, staveW - 1, 128);

    // Subtle coopered vertical stave seam
    ctx.fillStyle = 'rgba(132, 86, 42, 0.24)';
    ctx.fillRect(x + staveW - 1.2, 0, 1.2, 128);
    ctx.fillStyle = 'rgba(255, 245, 224, 0.20)';
    ctx.fillRect(x, 0, 1, 128);

    // Delicate vertical hinoki grain lines
    ctx.strokeStyle = 'rgba(155, 105, 52, 0.12)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 3; g++) {
      const gx = x + 3 + g * (staveW * 0.28);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + ((i + g) % 2 === 0 ? 1.8 : -1.8), 42,
        gx + ((i + g) % 2 === 0 ? -1.4 : 1.4), 86,
        gx, 128
      );
      ctx.stroke();
    }
  }

  // Slight warm moisture darkening near bottom of tub wall
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 248, 232, 0.10)');
  grad.addColorStop(0.75, 'rgba(160, 110, 58, 0.02)');
  grad.addColorStop(1, 'rgba(128, 82, 38, 0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Procedural soft shimmering pastel aqua bath water texture.
 */
function makeBathWaterTexture() {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  const rad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  rad.addColorStop(0, '#daf8fc');
  rad.addColorStop(0.55, '#a8e7f2');
  rad.addColorStop(1, '#84d7e6');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 128, 128);

  // Soft sunlit caustic arcs & shimmer flecks
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 2;
  for (let r = 18; r <= 54; r += 12) {
    ctx.beginPath();
    ctx.arc(64, 64, r, 0.3 + r * 0.05, 1.9 + r * 0.05);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 64, r, 3.4 + r * 0.04, 4.9 + r * 0.04);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  const flecks = [
    [40, 38, 4], [86, 44, 3.5], [52, 86, 4.5],
    [88, 82, 3], [34, 72, 2.8], [72, 30, 3.2],
  ];
  for (const [fx, fy, fr] of flecks) {
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural fluffy pastel terrycloth stripe texture for the folded bath towel.
 */
function makeTowelTexture() {
  const c2d = createCanvas2D(128, 128);
  if (!c2d) return null;
  const { canvas, ctx } = c2d;

  ctx.fillStyle = '#fbe3ea';
  ctx.fillRect(0, 0, 128, 128);

  // Pastel woven bands
  ctx.fillStyle = '#fff9f2';
  ctx.fillRect(0, 20, 128, 14);
  ctx.fillRect(0, 94, 128, 14);
  ctx.fillStyle = '#f5bfd0';
  ctx.fillRect(0, 38, 128, 6);
  ctx.fillRect(0, 84, 128, 6);

  // Subtle terrycloth nubs
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let y = 2; y < 128; y += 6) {
    for (let x = (y % 12 === 2 ? 2 : 5); x < 128; x += 6) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  ctx.fillStyle = 'rgba(180, 120, 140, 0.08)';
  for (let y = 4; y < 128; y += 6) {
    for (let x = 3; x < 128; x += 8) {
      ctx.fillRect(x, y, 2, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Builds the miniature 3D Yellow Rubber Ducky that bobs near the front-right water rim.
 */
function createRubberDucky() {
  const duck = new THREE.Group();
  duck.name = 'BathRubberDucky';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffd83b,
    roughness: 0.24,
    metalness: 0.04,
  });
  const billMat = new THREE.MeshStandardMaterial({
    color: 0xff7a24,
    roughness: 0.30,
    metalness: 0.02,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x1c1816,
    roughness: 0.12,
    metalness: 0.10,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekMat = new THREE.MeshStandardMaterial({
    color: 0xff9fb0,
    roughness: 0.55,
  });

  // Plump rounded duck body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 12, 10), bodyMat);
  body.scale.set(0.96, 0.78, 1.22);
  body.position.set(0, 0.0032, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  duck.add(body);

  // Cute upturned tail nub
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.0068, 8), bodyMat);
  tail.position.set(0, 0.0062, -0.0092);
  tail.rotation.x = -0.82;
  tail.castShadow = true;
  duck.add(tail);

  // Tiny side wing puffs
  const wingGeo = new THREE.SphereGeometry(0.0046, 8, 6);
  for (const sgn of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, bodyMat);
    wing.scale.set(0.45, 0.72, 1.15);
    wing.position.set(sgn * 0.0074, 0.0044, -0.0008);
    wing.rotation.z = -sgn * 0.18;
    duck.add(wing);
  }

  // Round head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.0060, 12, 10), bodyMat);
  head.position.set(0, 0.0112, 0.0052);
  head.castShadow = true;
  duck.add(head);

  // Tiny head tuft
  const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.0018, 0.0036, 6), bodyMat);
  tuft.position.set(0, 0.0176, 0.0046);
  tuft.rotation.x = -0.25;
  duck.add(tuft);

  // Flat cute orange duck bill
  const bill = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 10, 8), billMat);
  bill.scale.set(1.12, 0.44, 1.18);
  bill.position.set(0, 0.0102, 0.0110);
  duck.add(bill);

  // Glossy tiny bead eyes + catchlights + rosy cheek dots
  const eyeGeo = new THREE.SphereGeometry(0.00115, 8, 6);
  const glintGeo = new THREE.SphereGeometry(0.00038, 6, 6);
  const cheekGeo = new THREE.SphereGeometry(0.0011, 6, 6);
  for (const sgn of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sgn * 0.0030, 0.0124, 0.0099);
    duck.add(eye);

    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(sgn * 0.0032, 0.0129, 0.0108);
    duck.add(glint);

    const cheek = new THREE.Mesh(cheekGeo, cheekMat);
    cheek.scale.set(1.1, 0.7, 0.5);
    cheek.position.set(sgn * 0.0044, 0.0106, 0.0090);
    duck.add(cheek);
  }

  return duck;
}

/**
 * Builds the folded pastel bath towel & miniature wooden soap dish beside the tub.
 */
function createTowelAndSoapProps() {
  const grp = new THREE.Group();
  grp.name = 'BathTowelAndSoapDish';
  grp.position.set(-0.082, 0.003, 0.042);
  grp.rotation.y = 0.46;

  // 1. Folded Pastel Bath Towel (two stacked plush layers + rounded fold spine)
  const towelTex = makeTowelTexture();
  const towelMat = new THREE.MeshStandardMaterial({
    map: towelTex,
    color: towelTex ? 0xffffff : 0xfbe3ea,
    roughness: 0.92,
    metalness: 0.0,
  });
  const towelAccentMat = new THREE.MeshStandardMaterial({
    color: 0xf7cbd9,
    roughness: 0.94,
  });

  const towelGrp = new THREE.Group();
  towelGrp.position.set(-0.006, 0, -0.004);

  const botLayer = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.0062, 0.030), towelMat);
  botLayer.position.y = 0.0031;
  botLayer.castShadow = true;
  botLayer.receiveShadow = true;
  towelGrp.add(botLayer);

  const topLayer = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.0058, 0.0285), towelMat);
  topLayer.position.set(0.0005, 0.0092, 0.0004);
  topLayer.rotation.y = 0.04;
  topLayer.castShadow = true;
  topLayer.receiveShadow = true;
  towelGrp.add(topLayer);

  // Soft rounded folded edges so the towel reads as plush terrycloth
  const spineGeo = new THREE.CylinderGeometry(0.0032, 0.0032, 0.039, 10);
  spineGeo.rotateZ(Math.PI / 2);
  const spineBot = new THREE.Mesh(spineGeo, towelAccentMat);
  spineBot.position.set(0, 0.0032, 0.0148);
  spineBot.castShadow = true;
  const spineTop = new THREE.Mesh(spineGeo, towelAccentMat);
  spineTop.scale.set(0.95, 0.92, 0.92);
  spineTop.position.set(0.0005, 0.0092, 0.0144);
  spineTop.rotation.y = 0.04;
  towelGrp.add(spineBot, spineTop);

  // Cute decorative pastel mint bow ribbon tucked atop the towel
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x9cd6c4, roughness: 0.65 });
  const ribBand = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0128, 0.0305), ribbonMat);
  ribBand.position.set(0, 0.0063, 0.0002);
  towelGrp.add(ribBand);

  grp.add(towelGrp);

  // 2. Miniature Slatted Wooden Soap Dish + Rounded Pastel Soap Bar
  const dishGrp = new THREE.Group();
  dishGrp.position.set(0.017, 0, 0.019);
  dishGrp.rotation.y = -0.28;

  const dishWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad73,
    roughness: 0.64,
    metalness: 0.02,
  });
  const dishDarkMat = new THREE.MeshStandardMaterial({
    color: 0xb9884e,
    roughness: 0.72,
  });

  const baseTray = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.0026, 0.0165), dishDarkMat);
  baseTray.position.y = 0.0013;
  baseTray.castShadow = true;
  baseTray.receiveShadow = true;
  dishGrp.add(baseTray);

  // 4 raised hinoki drainage slats
  const slatGeo = new THREE.BoxGeometry(0.0225, 0.0016, 0.0024);
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(slatGeo, dishWoodMat);
    slat.position.set(0, 0.0032, -0.0054 + i * 0.0036);
    slat.castShadow = true;
    slat.receiveShadow = true;
    dishGrp.add(slat);
  }

  // Cute rounded pastel sakura soap bar
  const soapMat = new THREE.MeshStandardMaterial({
    color: 0xffbfd2,
    roughness: 0.28,
    metalness: 0.02,
  });
  const soapBar = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 12, 10), soapMat);
  soapBar.scale.set(1.06, 0.42, 0.70);
  soapBar.position.set(0, 0.0074, 0);
  soapBar.castShadow = true;
  soapBar.receiveShadow = true;
  dishGrp.add(soapBar);

  // Two tiny clinging soap suds on the soap bar
  const tinySudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xeef9ff,
    emissiveIntensity: 0.14,
    roughness: 0.24,
  });
  const sud1 = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 8, 6), tinySudMat);
  sud1.position.set(0.0058, 0.0102, 0.0024);
  const sud2 = new THREE.Mesh(new THREE.SphereGeometry(0.0017, 8, 6), tinySudMat);
  sud2.position.set(0.0078, 0.0094, 0.0006);
  dishGrp.add(sud1, sud2);

  grp.add(dishGrp);
  return grp;
}

/**
 * Builds the miniature pastel-wood oval grooming brush with soft cream bristle pad.
 * Oriented so bristles face -Z (toward the hamster's cheek/head).
 */
function createGroomingBrush() {
  const brush = new THREE.Group();
  brush.name = 'FluffyGroomingBrush';

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xf1cca0,
    roughness: 0.44,
    metalness: 0.02,
  });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: 0xdfb17d,
    roughness: 0.52,
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e4,
    roughness: 0.86,
  });
  const bristleMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf0,
    roughness: 0.72,
  });
  const pastelMintMat = new THREE.MeshStandardMaterial({
    color: 0x9cd9c6,
    roughness: 0.48,
  });
  const pastelPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf6aac1,
    roughness: 0.45,
  });

  // Oval pastel-wood brush head
  const headBack = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 16, 12), woodMat);
  headBack.scale.set(0.84, 1.14, 0.34);
  headBack.castShadow = true;
  headBack.receiveShadow = true;
  brush.add(headBack);

  // Cute decorative pastel medallion on the camera-facing back (+Z)
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.0014, 16), pastelMintMat);
  badge.rotation.x = Math.PI / 2;
  badge.position.set(0, 0.0015, 0.0050);
  brush.add(badge);

  const badgeDot = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 10, 8), pastelPinkMat);
  badgeDot.scale.set(1.0, 1.0, 0.55);
  badgeDot.position.set(0, 0.0015, 0.0058);
  brush.add(badgeDot);

  // Soft cream cushion pad facing the hamster (-Z)
  const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.0132, 14, 10), cushionMat);
  cushion.scale.set(0.76, 1.04, 0.24);
  cushion.position.set(0, 0, -0.0038);
  brush.add(cushion);

  // Soft cream rounded bristles arranged in a tidy oval grid on the -Z pad
  const bristleGeo = new THREE.CapsuleGeometry(0.00085, 0.0032, 4, 6);
  bristleGeo.rotateX(Math.PI / 2);
  const bristleRows = [
    { y:  0.0092, xs: [-0.0036, 0.0036] },
    { y:  0.0046, xs: [-0.0064, 0.0, 0.0064] },
    { y:  0.0000, xs: [-0.0072, -0.0024, 0.0024, 0.0072] },
    { y: -0.0046, xs: [-0.0064, 0.0, 0.0064] },
    { y: -0.0092, xs: [-0.0036, 0.0036] },
  ];
  for (const row of bristleRows) {
    for (const bx of row.xs) {
      const pin = new THREE.Mesh(bristleGeo, bristleMat);
      pin.position.set(bx, row.y, -0.0072);
      brush.add(pin);
    }
  }

  // Ergonomic wooden neck + tapered handle extending downward
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0038, 0.0065, 10), woodTrimMat);
  collar.position.set(0, -0.0175, 0.0004);
  collar.castShadow = true;
  brush.add(collar);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0048, 0.024, 12), woodMat);
  handle.position.set(0, -0.0315, 0.0008);
  handle.castShadow = true;
  handle.receiveShadow = true;
  brush.add(handle);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 8), woodMat);
  pommel.position.set(0, -0.0435, 0.0008);
  pommel.castShadow = true;
  brush.add(pommel);

  // Cute pastel mint bead loop at handle base
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), pastelPinkMat);
  bead.position.set(0, -0.0488, 0.0008);
  brush.add(bead);

  return brush;
}

/**
 * Creates the complete 3D Bubble Bath & Fluffy Brushing Care System.
 *
 * @param {THREE.Scene} scene
 */
export function createBathSystem(scene) {
  let currentMode = 'none';
  let rubGlow = 0;
  let brushPhase = 0;
  let celebrateTimer = 0;
  let ambientBubbleTimer = 0;
  let rubBubbleAccum = 0;
  let rubPopAccum = 0;
  let rubSparkleAccum = 0;
  let lastBrushX = 0.030;
  let brushVelX = 0;

  // =========================================================================
  // 1. Bath Group: Hinoki Tub, Shimmering Water, 16 Foam Spheres, Ducky, Towel
  // =========================================================================
  const bathGroup = new THREE.Group();
  bathGroup.name = 'BubbleBathGroup';
  bathGroup.visible = false;

  const tubGroup = new THREE.Group();
  tubGroup.name = 'HinokiWoodenTub';
  tubGroup.position.set(0, 0.003, 0.006);

  const hinokiTex = makeHinokiWoodTexture();
  const tubWallMat = new THREE.MeshStandardMaterial({
    map: hinokiTex,
    color: hinokiTex ? 0xffffff : 0xe6c38d,
    roughness: 0.60,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const tubRimMat = new THREE.MeshStandardMaterial({
    color: 0xeed4a8,
    roughness: 0.48,
    metalness: 0.02,
  });
  const tubFloorMat = new THREE.MeshStandardMaterial({
    color: 0xdcb882,
    roughness: 0.72,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdfb254,
    roughness: 0.26,
    metalness: 0.78,
  });

  // Open-ended tapered hinoki cylinder wall (top r=0.068, bottom r=0.060, h=0.048)
  const tubWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.060, 0.048, 32, 1, true),
    tubWallMat
  );
  tubWall.position.y = 0.024;
  tubWall.castShadow = true;
  tubWall.receiveShadow = true;
  tubGroup.add(tubWall);

  // Solid wooden floor disc inside tub base
  const tubFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0596, 0.0596, 0.0036, 32),
    tubFloorMat
  );
  tubFloor.position.y = 0.0018;
  tubFloor.receiveShadow = true;
  tubGroup.add(tubFloor);

  // Smooth rounded top wood rim (TorusGeometry at y = 0.048 local => 0.051 world)
  const tubRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.0035, 10, 32),
    tubRimMat
  );
  tubRim.rotation.x = Math.PI / 2;
  tubRim.position.y = 0.048;
  tubRim.castShadow = true;
  tubRim.receiveShadow = true;
  tubGroup.add(tubRim);

  // Two slim brass barrel hoops snugly wrapping the tapered outside wall
  // Radius at height y is 0.060 + 0.008 * (y / 0.048)
  const hoopSpecs = [
    { y: 0.013, r: 0.0626 },
    { y: 0.035, r: 0.0663 },
  ];
  for (const h of hoopSpecs) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(h.r, 0.0014, 8, 32), brassMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.scale.set(1, 1, 1.45);
    hoop.position.y = h.y;
    hoop.castShadow = true;
    tubGroup.add(hoop);
  }

  // Warm shimmering bath water disc (world y ≈ 0.040 => local y = 0.037, radius 0.0654)
  const waterTex = makeBathWaterTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    map: waterTex,
    color: 0xbaf0f7,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.90,
    clearcoatRoughness: 0.10,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(0.0654, 32), waterMat);
  waterDisc.rotation.x = -Math.PI / 2;
  waterDisc.position.y = 0.037;
  waterDisc.renderOrder = 1;
  tubGroup.add(waterDisc);

  // Subtle concentric water ripple ring
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const rippleRing = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.0275, 24), rippleMat);
  rippleRing.rotation.x = -Math.PI / 2;
  rippleRing.position.y = 0.0376;
  rippleRing.renderOrder = 2;
  tubGroup.add(rippleRing);

  // 16 Fluffy 3D white soap foam spheres clustered naturally around water surface & rim
  const foamGeo = new THREE.SphereGeometry(1, 10, 8);
  const foamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xebf7ff,
    emissiveIntensity: 0.14,
    roughness: 0.34,
    metalness: 0.02,
  });
  // Arranged organically around the tub perimeter so the hamster stays unobstructed
  const foamLayout = [
    // Front-left cozy foam mound (hugging rim & water)
    [-0.044, 0.040,  0.036, 0.0135],
    [-0.055, 0.044,  0.022, 0.0110],
    [-0.030, 0.038,  0.047, 0.0105],
    [-0.058, 0.048,  0.008, 0.0085],
    // Front-center subtle suds framing hamster's chest
    [-0.012, 0.038,  0.052, 0.0095],
    [ 0.009, 0.038,  0.053, 0.0082],
    // Left & back-left puffy cluster
    [-0.053, 0.041, -0.016, 0.0130],
    [-0.041, 0.043, -0.038, 0.0122],
    [-0.020, 0.041, -0.050, 0.0140],
    // Back-center & back-right cloud
    [ 0.004, 0.042, -0.053, 0.0128],
    [ 0.026, 0.043, -0.046, 0.0135],
    [ 0.045, 0.046, -0.032, 0.0110],
    // Right rim fluffy edge (leaving front-right open for the rubber ducky!)
    [ 0.056, 0.042, -0.012, 0.0120],
    [ 0.058, 0.046,  0.004, 0.0092],
    // Rim-perched accent foam puffs
    [-0.049, 0.049,  0.039, 0.0072],
    [ 0.034, 0.049, -0.049, 0.0076],
  ];
  const foamItems = [];
  for (let i = 0; i < foamLayout.length; i++) {
    const [fx, fy, fz, fr] = foamLayout[i];
    const m = new THREE.Mesh(foamGeo, foamMat);
    m.position.set(fx, fy, fz);
    m.scale.set(fr, fr * 0.78, fr);
    m.receiveShadow = true;
    tubGroup.add(m);
    foamItems.push({
      mesh: m,
      baseY: fy,
      radius: fr,
      phase: i * 0.85,
      speed: 2.0 + (i % 5) * 0.35,
      amp: 0.0010 + (i % 3) * 0.0004,
    });
  }

  // Adorable miniature 3D Yellow Rubber Ducky bobbing near the front-right water rim
  const ducky = createRubberDucky();
  ducky.position.set(0.038, 0.0375, 0.031);
  tubGroup.add(ducky);

  bathGroup.add(tubGroup);

  // Folded pastel bath towel & wooden soap dish on the rug beside the tub
  const towelSoapProps = createTowelAndSoapProps();
  bathGroup.add(towelSoapProps);

  if (scene) scene.add(bathGroup);

  // =========================================================================
  // 2. Brush Group: Miniature Pastel-Wood Oval Grooming Brush
  // =========================================================================
  const brushGroup = createGroomingBrush();
  brushGroup.visible = false;
  const brushRestPos = new THREE.Vector3(0.030, 0.088, 0.048);
  const brushTarget = brushRestPos.clone();
  const brushCurrent = brushRestPos.clone();
  brushGroup.position.copy(brushCurrent);
  brushGroup.rotation.set(0.10, -0.32, -0.40);
  if (scene) scene.add(brushGroup);

  // =========================================================================
  // 3. 28-Bubble Rising 3D Soap Bubble Pool
  // =========================================================================
  const bubbleGroup = new THREE.Group();
  bubbleGroup.name = 'SoapBubblePool';
  const bubbleGeo = new THREE.SphereGeometry(1, 12, 10);
  const bubbleMaterials = [
    new THREE.MeshPhysicalMaterial({
      color: 0xf7fdff,
      roughness: 0.05,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.95,
      iridescenceIOR: 1.32,
      transparent: true,
      opacity: 0.50,
      depthWrite: false,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff6ff,
      roughness: 0.06,
      metalness: 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0xffeaf6,
      roughness: 0.06,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      iridescence: 0.90,
      iridescenceIOR: 1.28,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  ];

  const BUBBLE_POOL_SIZE = 28;
  const bubbles = [];
  for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(bubbleGeo, bubbleMaterials[i % bubbleMaterials.length]);
    mesh.visible = false;
    mesh.renderOrder = 4;
    bubbleGroup.add(mesh);
    bubbles.push({
      mesh,
      active: false,
      popping: false,
      popTimer: 0,
      age: 0,
      maxLife: 2.2,
      radius: 0.007,
      originX: 0,
      originY: 0.045,
      originZ: 0.006,
      vx: 0,
      vy: 0.06,
      vz: 0,
      swayPhase: 0,
      swayFreq: 2.8,
      swayAmp: 0.008,
    });
  }
  if (scene) scene.add(bubbleGroup);

  function activateBubble(slot, origin) {
    let ox = 0;
    let oy = 0.044;
    let oz = 0.006;

    if (origin) {
      if (Array.isArray(origin)) {
        ox = Number.isFinite(origin[0]) ? origin[0] : 0;
        oy = Number.isFinite(origin[1]) ? origin[1] : 0.044;
        oz = Number.isFinite(origin[2]) ? origin[2] : 0.006;
      } else {
        ox = Number.isFinite(origin.x) ? origin.x : 0;
        oy = Number.isFinite(origin.y) ? origin.y : 0.044;
        oz = Number.isFinite(origin.z) ? origin.z : 0.006;
      }
      ox += (Math.random() - 0.5) * 0.024;
      oy += (Math.random() - 0.5) * 0.014;
      oz += (Math.random() - 0.5) * 0.022;
    } else {
      const a = Math.random() * Math.PI * 2;
      const r = 0.018 + Math.random() * 0.038;
      ox = Math.cos(a) * r;
      oy = 0.043 + Math.random() * 0.009;
      oz = 0.006 + Math.sin(a) * r;
    }

    slot.active = true;
    slot.popping = false;
    slot.popTimer = 0;
    slot.age = 0;
    slot.maxLife = 1.65 + Math.random() * 1.45;
    slot.radius = 0.0042 + Math.random() * 0.0072;
    slot.originX = ox;
    slot.originY = oy;
    slot.originZ = oz;
    slot.vx = (Math.random() - 0.5) * 0.024;
    slot.vy = 0.046 + Math.random() * 0.048;
    slot.vz = (Math.random() - 0.5) * 0.022;
    slot.swayPhase = Math.random() * Math.PI * 2;
    slot.swayFreq = 2.4 + Math.random() * 2.2;
    slot.swayAmp = 0.005 + Math.random() * 0.008;

    slot.mesh.position.set(ox, oy, oz);
    slot.mesh.scale.setScalar(slot.radius * 0.15);
    slot.mesh.visible = true;
  }

  function spawnBubbles(count = 4, origin = null) {
    const n = clamp(Math.floor(Number.isFinite(count) ? count : 4), 0, BUBBLE_POOL_SIZE);
    for (let k = 0; k < n; k++) {
      let chosen = null;
      let oldest = null;
      for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
        const b = bubbles[i];
        if (!b.active) {
          chosen = b;
          break;
        }
        if (!b.popping && (!oldest || b.age > oldest.age)) {
          oldest = b;
        }
      }
      if (!chosen) chosen = oldest || bubbles[0];
      activateBubble(chosen, origin);
    }
  }

  function popBubbleNear(wx, wy) {
    let best = null;
    let bestDistSq = Infinity;
    for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
      const b = bubbles[i];
      if (!b.active || b.popping || b.age < 0.08) continue;
      const dx = b.mesh.position.x - wx;
      const dy = b.mesh.position.y - wy;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = b;
      }
    }
    if (best && (bestDistSq < 0.0032 || rubPopAccum >= 46)) {
      best.popping = true;
      best.popTimer = 0;
      rubPopAccum = 0;
      return true;
    }
    return false;
  }

  // =========================================================================
  // 4. 14 Golden 3D Cleanliness Sparkles (Octahedron Stars)
  // =========================================================================
  const sparkleGroup = new THREE.Group();
  sparkleGroup.name = 'CleanlinessSparkles';
  const sparkleGeo = new THREE.OctahedronGeometry(1, 0);
  const sparkleMats = [
    new THREE.MeshStandardMaterial({
      color: 0xffe46b,
      emissive: 0xffc83d,
      emissiveIntensity: 0.62,
      roughness: 0.18,
      metalness: 0.45,
      transparent: true,
      opacity: 0.94,
    }),
    new THREE.MeshStandardMaterial({
      color: 0xfff8cc,
      emissive: 0xffe57f,
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    }),
  ];

  const SPARKLE_POOL_SIZE = 14;
  const sparkles = [];
  for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
    const mesh = new THREE.Mesh(sparkleGeo, sparkleMats[i % sparkleMats.length]);
    mesh.visible = false;
    mesh.renderOrder = 5;
    sparkleGroup.add(mesh);
    sparkles.push({
      mesh,
      burstLife: 0,
      burstMax: 0.85,
      baseAngle: (i / SPARKLE_POOL_SIZE) * Math.PI * 2,
      orbitRadius: 0.046 + (i % 4) * 0.011,
      baseY: 0.042 + ((i * 5) % 14) * 0.0068,
      phase: i * 1.17,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 0.9),
      size: 0.0036 + (i % 3) * 0.0014,
      burstX: 0,
      burstY: 0.08,
      burstZ: 0.04,
      burstVx: 0,
      burstVy: 0.03,
      burstVz: 0,
    });
  }
  if (scene) scene.add(sparkleGroup);

  function spawnBrushSparkles(count, originX, originY, originZ) {
    let spawned = 0;
    for (let i = 0; i < SPARKLE_POOL_SIZE && spawned < count; i++) {
      const s = sparkles[i];
      if (s.burstLife <= 0.05) {
        s.burstMax = 0.62 + Math.random() * 0.38;
        s.burstLife = s.burstMax;
        s.burstX = originX + (Math.random() - 0.5) * 0.032;
        s.burstY = originY + (Math.random() - 0.5) * 0.024;
        s.burstZ = originZ + (Math.random() - 0.5) * 0.018;
        s.burstVx = (Math.random() - 0.5) * 0.032;
        s.burstVy = 0.026 + Math.random() * 0.028;
        s.burstVz = 0.006 + (Math.random() - 0.5) * 0.016;
        s.size = 0.0038 + Math.random() * 0.0022;
        spawned++;
      }
    }
  }

  function triggerSparkleCelebration() {
    celebrateTimer = 3.2;
    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      const s = sparkles[i];
      const a = (i / SPARKLE_POOL_SIZE) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const r = 0.038 + Math.random() * 0.036;
      s.burstMax = 1.45 + Math.random() * 0.85;
      s.burstLife = s.burstMax;
      s.burstX = Math.cos(a) * r;
      s.burstY = 0.045 + Math.random() * 0.068;
      s.burstZ = 0.006 + Math.sin(a) * r;
      s.burstVx = Math.cos(a) * (0.018 + Math.random() * 0.018);
      s.burstVy = 0.030 + Math.random() * 0.028;
      s.burstVz = Math.sin(a) * (0.018 + Math.random() * 0.018);
      s.size = 0.0046 + Math.random() * 0.0026;
    }
  }

  // =========================================================================
  // 5. Public Mode & Interaction Handlers
  // =========================================================================
  function setMode(mode) {
    const next = VALID_MODES.has(mode) ? mode : 'none';
    const changed = next !== currentMode;
    currentMode = next;

    bathGroup.visible = currentMode === 'bath';
    brushGroup.visible = currentMode === 'brush';

    if (changed) {
      rubGlow = 0;
      rubBubbleAccum = 0;
      rubPopAccum = 0;
      rubSparkleAccum = 0;

      if (currentMode === 'bath') {
        ambientBubbleTimer = 0.1;
        spawnBubbles(6, { x: 0, y: 0.046, z: 0.006 });
      } else if (currentMode === 'brush') {
        brushTarget.copy(brushRestPos);
        brushCurrent.copy(brushRestPos);
        brushGroup.position.copy(brushCurrent);
        lastBrushX = brushCurrent.x;
        brushVelX = 0;
      }
    }
  }

  function getMode() {
    return currentMode;
  }

  /**
   * Maps user pointer rub input to brush sweeps, soap bubble bursts, or sparkles.
   * Accepts (dist, xPct, yPct, ndcX, ndcY) where ndcX/ndcY are normalized [-1, 1]
   * (falling back cleanly to xPct/yPct in [0, 100] if omitted).
   */
  function onRub(dist, xPct, yPct, ndcX, ndcY) {
    if (currentMode === 'none') {
      return { progressDelta: 0, poppedBubble: false };
    }

    const safeDist = Number.isFinite(dist) ? clamp(dist, 0, 80) : 8;
    if (safeDist <= 0.01) {
      return { progressDelta: 0, poppedBubble: false };
    }

    // Resolve normalized screen coordinates [-1, 1]
    let nx = Number.isFinite(ndcX) ? ndcX : ((Number.isFinite(xPct) ? xPct : 50) / 50 - 1);
    let ny = Number.isFinite(ndcY) ? ndcY : (1 - (Number.isFinite(yPct) ? yPct : 50) / 50);
    nx = clamp(nx, -1, 1);
    ny = clamp(ny, -1, 1);

    rubGlow = Math.min(1.0, rubGlow + safeDist * 0.020);
    brushPhase += safeDist * 0.095;

    const progressDelta = safeDist * 0.22;
    let poppedBubble = false;

    if (currentMode === 'bath') {
      const washX = clamp(nx * 0.075, -0.048, 0.048);
      const washY = clamp(0.068 + ny * 0.045, 0.044, 0.108);
      const washZ = 0.028 + 0.014 * Math.cos(clamp(washX / 0.05, -1, 1) * Math.PI * 0.5);

      rubBubbleAccum += safeDist;
      rubPopAccum += safeDist;

      if (rubBubbleAccum >= 13) {
        const count = rubBubbleAccum >= 26 ? 2 : 1;
        rubBubbleAccum = 0;
        spawnBubbles(count, { x: washX, y: washY, z: washZ });
      }
      poppedBubble = popBubbleNear(washX, washY);
    } else if (currentMode === 'brush') {
      const targetX = clamp(nx * 0.088, -0.042, 0.042);
      const targetY = clamp(0.088 + ny * 0.062, 0.058, 0.118);
      const xNorm = targetX / 0.042;
      // Follow curved front contour of the hamster's round sheep hood & cheeks
      const targetZ = 0.051 - 0.009 * (xNorm * xNorm);

      brushTarget.set(targetX, targetY, targetZ);

      rubSparkleAccum += safeDist;
      if (rubSparkleAccum >= 16) {
        rubSparkleAccum = 0;
        spawnBrushSparkles(2, targetX, targetY, targetZ - 0.004);
      }
    }

    return { progressDelta, poppedBubble };
  }

  // =========================================================================
  // 6. Per-Frame Animation Update
  // =========================================================================
  function update(dt, t, cleanliness = 0) {
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0.016;
    const time = Number.isFinite(t) ? t : 0;
    const clean = Number.isFinite(cleanliness) ? cleanliness : 0;

    rubGlow = Math.max(0, rubGlow - safeDt * 1.55);
    celebrateTimer = Math.max(0, celebrateTimer - safeDt);

    // 1. Bath water, foam, rubber ducky & ambient bubbles
    if (currentMode === 'bath') {
      const splashBoost = 1 + rubGlow * 1.3;
      waterDisc.rotation.z = time * 0.14;
      waterDisc.position.y = 0.037 + 0.00045 * Math.sin(time * 2.4);

      // Concentric water ripple expanding outward
      const rippleProg = (time * (0.55 + rubGlow * 0.85)) % 1;
      const rScale = 0.85 + rippleProg * 1.25;
      rippleRing.scale.set(rScale, rScale, 1);
      rippleMat.opacity = (1 - rippleProg) * (0.22 + rubGlow * 0.24);

      // Fluffy foam bobbing & cozy breathing
      for (let i = 0; i < foamItems.length; i++) {
        const f = foamItems[i];
        const bob = Math.sin(time * f.speed + f.phase);
        f.mesh.position.y = f.baseY + bob * f.amp * splashBoost;
        const puff = 1 + 0.055 * Math.sin(time * (f.speed * 1.3) + f.phase) + rubGlow * 0.09;
        f.mesh.scale.set(f.radius * puff, f.radius * 0.78 * puff, f.radius * puff);
      }

      // Miniature rubber ducky gently orbiting & rocking near front-right rim
      const duckAngle = 0.76 + 0.20 * Math.sin(time * 0.65);
      const duckOrbitR = 0.0485;
      ducky.position.set(
        Math.sin(duckAngle) * duckOrbitR,
        0.0374 + 0.0014 * Math.sin(time * 3.1 + 0.4) + rubGlow * 0.0012 * Math.sin(time * 9.0),
        Math.cos(duckAngle) * duckOrbitR
      );
      ducky.rotation.y = duckAngle - Math.PI * 0.62 + 0.22 * Math.cos(time * 0.65);
      ducky.rotation.z = 0.11 * Math.sin(time * 2.7) + rubGlow * 0.14 * Math.sin(time * 8.5);
      ducky.rotation.x = 0.08 * Math.cos(time * 2.3);

      // Ambient warm-bath bubbles rising gently
      ambientBubbleTimer -= safeDt;
      if (ambientBubbleTimer <= 0) {
        ambientBubbleTimer = 0.34 + Math.random() * 0.28;
        spawnBubbles(1, null);
      }
    }

    // 2. Grooming brush hovering & smooth sweeping motion
    if (currentMode === 'brush') {
      const smooth = 1 - Math.exp(-11.5 * safeDt);
      let goalX;
      let goalY;
      let goalZ;

      if (rubGlow > 0.04) {
        // Active silky sweeping arc following user's finger
        const stroke = Math.sin(brushPhase);
        goalX = clamp(brushTarget.x + stroke * 0.009 * rubGlow, -0.044, 0.044);
        goalY = clamp(brushTarget.y + Math.cos(brushPhase * 0.5) * 0.004 * rubGlow, 0.056, 0.120);
        const xNorm = goalX / 0.044;
        goalZ = 0.050 - 0.009 * (xNorm * xNorm) + 0.0025 * Math.abs(stroke) * rubGlow;
      } else {
        // Gentle inviting hover beside the cheek ready to brush
        goalX = brushRestPos.x + 0.007 * Math.sin(time * 1.7);
        goalY = brushRestPos.y + 0.004 * Math.sin(time * 2.3 + 0.6);
        goalZ = brushRestPos.z + 0.003 * Math.cos(time * 1.7);
      }

      brushCurrent.x += (goalX - brushCurrent.x) * smooth;
      brushCurrent.y += (goalY - brushCurrent.y) * smooth;
      brushCurrent.z += (goalZ - brushCurrent.z) * smooth;
      brushGroup.position.copy(brushCurrent);

      const rawVelX = safeDt > 0.0001 ? (brushCurrent.x - lastBrushX) / safeDt : 0;
      lastBrushX = brushCurrent.x;
      brushVelX += (clamp(rawVelX, -0.4, 0.4) - brushVelX) * smooth;

      // Keep bristle face angled gently inward toward hamster head center (0, 0.088, 0)
      const normX = clamp(brushCurrent.x / 0.042, -1, 1);
      const targetRotY = -normX * 0.42;
      const targetRotZ = -0.34 - normX * 0.16 - brushVelX * 0.65 + 0.07 * Math.sin(time * 2.2) * (1 - rubGlow);
      const targetRotX = 0.10 + (brushCurrent.y - 0.088) * 2.4;

      brushGroup.rotation.x += (targetRotX - brushGroup.rotation.x) * smooth;
      brushGroup.rotation.y += (targetRotY - brushGroup.rotation.y) * smooth;
      brushGroup.rotation.z += (targetRotZ - brushGroup.rotation.z) * smooth;
    }

    // 3. 28-Bubble rising & swaying pool update
    for (let i = 0; i < BUBBLE_POOL_SIZE; i++) {
      const b = bubbles[i];
      if (!b.active) continue;

      if (b.popping) {
        b.popTimer += safeDt;
        const p = b.popTimer / 0.095;
        if (p >= 1) {
          b.active = false;
          b.popping = false;
          b.mesh.visible = false;
        } else {
          // Crisp pop swell then vanish
          const popScale = p < 0.55 ? (1 + p * 0.85) : Math.max(0.01, (1 - p) * 2.2);
          b.mesh.scale.setScalar(b.radius * popScale);
        }
        continue;
      }

      // Fade out lingering bubbles faster once bath mode is closed
      const lifeRate = currentMode === 'bath' ? 1.0 : 2.4;
      b.age += safeDt * lifeRate;

      const x = b.originX + b.vx * b.age + Math.sin(time * b.swayFreq + b.swayPhase) * b.swayAmp;
      const y = b.originY + b.vy * b.age;
      const z = b.originZ + b.vz * b.age + Math.cos(time * (b.swayFreq * 0.82) + b.swayPhase) * (b.swayAmp * 0.7);
      b.mesh.position.set(x, y, z);

      const grow = Math.min(1, b.age / 0.18);
      const wob = 0.075 * Math.sin(time * 6.4 + b.swayPhase);
      const r = b.radius * grow;
      b.mesh.scale.set(r * (1 + wob), r * (1 - wob * 0.8), r * (1 + wob * 0.5));

      if (b.age >= b.maxLife || y > 0.225) {
        b.popping = true;
        b.popTimer = 0;
      }
    }

    // 4. 14 Golden 3D Cleanliness Sparkles update
    const ambientCleanAura = clean >= 92;
    const inCelebration = celebrateTimer > 0;

    for (let i = 0; i < SPARKLE_POOL_SIZE; i++) {
      const s = sparkles[i];

      if (s.burstLife > 0) {
        s.burstLife = Math.max(0, s.burstLife - safeDt);
        const prog = 1 - (s.burstLife / Math.max(0.001, s.burstMax));
        const fadeIn = Math.min(1, prog / 0.10 + 0.25);
        const fadeOut = prog < 0.55 ? 1.0 : Math.max(0, (1 - prog) / 0.45);
        const envelope = fadeIn * fadeOut;
        const twinkle = 0.68 + 0.32 * Math.sin(time * 16.0 + s.phase);
        const sc = s.size * envelope * twinkle * (inCelebration ? 1.25 : 1.0);

        s.burstX += s.burstVx * safeDt;
        s.burstY += s.burstVy * safeDt;
        s.burstZ += s.burstVz * safeDt;
        s.burstVx *= Math.exp(-1.5 * safeDt);
        s.burstVz *= Math.exp(-1.5 * safeDt);

        if (sc > 0.00025) {
          s.mesh.visible = true;
          s.mesh.position.set(s.burstX, s.burstY, s.burstZ);
          s.mesh.scale.set(sc * 0.72, sc * 1.42, sc * 0.72);
          s.mesh.rotation.y = time * s.spinSpeed + s.phase;
          s.mesh.rotation.z = 0.28 * Math.sin(time * 3.5 + s.phase);
        } else {
          s.mesh.visible = false;
        }
      } else if (ambientCleanAura || inCelebration) {
        // Gentle orbital twinkling stars around the squeaky-clean fluffy hamster
        const wave = Math.sin(time * (inCelebration ? 4.4 : 2.3) + s.phase);
        const pulse = Math.max(0, wave);
        // Smooth peaked twinkle using pulse * pulse (no negative Math.pow)
        const twinkle = pulse * pulse;
        const sc = s.size * (inCelebration ? 1.15 : 0.88) * twinkle;

        if (sc > 0.00025) {
          const angle = s.baseAngle + time * (inCelebration ? 0.95 : 0.42);
          const rad = s.orbitRadius + 0.006 * Math.sin(time * 1.9 + s.phase);
          const sy = s.baseY + 0.008 * Math.sin(time * 1.6 + s.phase);
          s.mesh.visible = true;
          s.mesh.position.set(Math.cos(angle) * rad, sy, 0.006 + Math.sin(angle) * rad);
          s.mesh.scale.set(sc * 0.72, sc * 1.42, sc * 0.72);
          s.mesh.rotation.y = time * s.spinSpeed + s.phase;
          s.mesh.rotation.z = 0.22 * Math.cos(time * 2.8 + s.phase);
        } else {
          s.mesh.visible = false;
        }
      } else {
        s.mesh.visible = false;
      }
    }
  }

  // =========================================================================
  // 7. Hamster Animation Pose Targets for game.html's updateAnimation()
  // =========================================================================
  function getPose(t, rubEnergy = 0, floorY = 0.003) {
    if (currentMode === 'none') return null;

    const time = Number.isFinite(t) ? t : 0;
    const baseFloor = Number.isFinite(floorY) ? floorY : 0.003;
    const extRub = Number.isFinite(rubEnergy) ? clamp(rubEnergy, 0, 1) : 0;
    const rub = clamp(Math.max(extRub, rubGlow * 0.9), 0, 1);

    if (currentMode === 'bath') {
      const delight = rub > 0.1 ? rub : 0;
      const bob = Math.sin(time * 2.3);
      const splashRate = delight > 0 ? 8.2 : 3.5;
      const splash = Math.sin(time * splashRate);
      const giggle = delight > 0 ? Math.sin(time * 11.0) : 0;

      const bodyScaleX = 0.94 + 0.014 * Math.abs(giggle) * delight;
      const bodyScaleY = 0.90 - 0.014 * Math.abs(giggle) * delight;
      const bodyScaleZ = 0.94;

      return {
        mode: 'bath',
        bodyX: 0,
        bodyY: baseFloor + 0.008 + 0.0022 * bob + 0.0018 * Math.abs(giggle) * delight,
        bodyZ: 0.006,
        bodyRotX: -0.04 + 0.025 * Math.sin(time * 1.9),
        bodyRotY: 0.04 * Math.sin(time * 1.2),
        bodyRotZ: 0.032 * Math.sin(time * 2.1) + 0.042 * giggle * delight,
        bodyScaleX,
        bodyScaleY,
        bodyScaleZ,
        bodyScale: { x: bodyScaleX, y: bodyScaleY, z: bodyScaleZ },
        headPitch: -0.06 + 0.028 * Math.sin(time * 2.0) - 0.065 * delight,
        headRoll: 0.068 * Math.sin(time * 1.8) + 0.115 * Math.sin(time * 7.8) * delight,
        headYaw: 0.075 * Math.sin(time * 1.1),
        headRoundCompY: 1.05,
        armRX: -0.34 + 0.20 * splash,
        armRY: 0.18 + 0.08 * Math.cos(time * splashRate),
        armRZ: -0.28 - 0.14 * Math.abs(splash) - 0.10 * delight,
        armLX: -0.34 - 0.20 * splash,
        armLY: -0.18 - 0.08 * Math.cos(time * splashRate),
        armLZ: 0.28 + 0.14 * Math.abs(splash) + 0.10 * delight,
        footRX: 0.18 * Math.sin(time * 3.2),
        footLX: -0.18 * Math.sin(time * 3.2),
        targetOpen: delight > 0 ? (0.36 + 0.28 * Math.abs(giggle) * delight) : (0.24 + 0.07 * Math.sin(time * 2.3)),
        targetPuff: delight > 0 ? 0.18 * delight : 0.06,
        hug: 0,
        squint: delight > 0 ? Math.min(0.92, 0.48 + 0.44 * delight) : (0.34 + 0.07 * Math.sin(time * 1.6)),
        noseTwitch: delight > 0 ? 0.55 * Math.sin(time * 18.0) * delight : 0.12 * Math.sin(time * 6.0),
        showPlate: false,
        showHeld: false,
        showFork: false,
        showPlateFork: false,
        showForkBite: false,
        showBlanket: false,
      };
    }

    // mode === 'brush'
    const brushSide = clamp(brushCurrent.x / 0.042, -1, 1);
    // Negative Z rotation tilts head right (+X) in Three.js, leaning blissfully into the brush
    const leanRoll = -brushSide * (0.10 + 0.08 * rub);
    const sway = Math.sin(time * (rub > 0.1 ? 6.4 : 2.2));
    const breath = Math.sin(time * 2.6);

    const bodyScaleX = 1.0 + 0.012 * breath;
    const bodyScaleY = 1.0 - 0.008 * breath;
    const bodyScaleZ = 1.0 + 0.010 * breath;

    return {
      mode: 'brush',
      bodyX: 0,
      bodyY: baseFloor + 0.003 + 0.0012 * breath + 0.0014 * Math.abs(sway) * rub,
      bodyZ: 0,
      bodyRotX: -0.02 - 0.025 * rub,
      bodyRotY: brushSide * 0.06,
      bodyRotZ: leanRoll * 0.35,
      bodyScaleX,
      bodyScaleY,
      bodyScaleZ,
      bodyScale: { x: bodyScaleX, y: bodyScaleY, z: bodyScaleZ },
      headPitch: -0.05 - 0.045 * rub + 0.022 * Math.sin(time * 2.4),
      headRoll: leanRoll + 0.065 * sway * (0.45 + 0.55 * rub),
      headYaw: brushSide * 0.12,
      headRoundCompY: 1.0,
      armRX: -0.14 - 0.06 * rub + 0.04 * Math.sin(time * 3.0),
      armRY: 0.24,
      armRZ: -0.14 - 0.10 * rub,
      armLX: -0.14 - 0.06 * rub - 0.04 * Math.sin(time * 3.0),
      armLY: -0.24,
      armLZ: 0.14 + 0.10 * rub,
      footRX: 0,
      footLX: 0,
      targetOpen: 0.24 + 0.18 * rub + 0.05 * Math.sin(time * 3.0),
      targetPuff: 0.08 + 0.10 * rub,
      hug: 0,
      squint: Math.min(0.90, 0.65 + 0.24 * rub),
      noseTwitch: 0.22 * Math.sin(time * 10.0) * (0.3 + 0.7 * rub),
      showPlate: false,
      showHeld: false,
      showFork: false,
      showPlateFork: false,
      showForkBite: false,
      showBlanket: false,
    };
  }

  return {
    setMode,
    getMode,
    spawnBubbles,
    triggerSparkleCelebration,
    onRub,
    update,
    getPose,
  };
}
