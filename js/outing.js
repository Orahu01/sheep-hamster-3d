import * as THREE from 'three';

// ============================================================================
// 1. Outing Destinations Catalog
// ============================================================================
export const OUTING_SPOTS = [
  {
    id: 'room',
    name: 'いつものお部屋',
    emoji: '🏠',
    label: '🏠 いつものお部屋',
    cost: 0,
    desc: 'まったりおうち時間',
  },
  {
    id: 'cafe',
    name: 'スイーツカフェ',
    emoji: '☕',
    label: '☕ スイーツカフェ',
    cost: 0,
    desc: 'あまいケーキの香り♪',
  },
  {
    id: 'meadow',
    name: 'お花畑の公園',
    emoji: '🌼',
    label: '🌼 お花畑の公園',
    cost: 0,
    desc: 'ちょうちょとおさんぽ',
  },
];

// ============================================================================
// 2. Procedural Canvas Texture Helpers (SRGBColorSpace for crisp colors)
// ============================================================================
function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  drawFn(g, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function makeCafeTileTex() {
  return makeCanvasTex(512, 512, (g, w, h) => {
    const cells = 4;
    const step = w / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const isCream = (r + c) % 2 === 0;
        g.fillStyle = isCream ? '#fbf2e3' : '#d8aa78';
        g.fillRect(c * step, r * step, step, step);
        // Subtle warm sheen on tile interior
        g.fillStyle = isCream ? 'rgba(255,255,255,0.22)' : 'rgba(255,244,225,0.10)';
        g.fillRect(c * step + 6, r * step + 6, step - 12, step - 12);
        // Soft grout line
        g.strokeStyle = 'rgba(126, 84, 48, 0.22)';
        g.lineWidth = 4;
        g.strokeRect(c * step + 2, r * step + 2, step - 4, step - 4);
      }
    }
  }, 4.5, 4.5);
}

function makeAwningTex() {
  return makeCanvasTex(256, 128, (g, w, h) => {
    const stripes = 12;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#d84550' : '#fff8ee';
      g.fillRect(i * sw, 0, sw + 0.5, h);
    }
    // Subtle cloth weave shade near bottom edge
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0.08)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.12)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
}

function makeChalkboardTex() {
  return makeCanvasTex(512, 340, (g, w, h) => {
    // Soft sage-charcoal patisserie chalkboard
    g.fillStyle = '#36463e';
    g.fillRect(0, 0, w, h);
    // Faint chalk dust wash
    const dust = g.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, w * 0.6);
    dust.addColorStop(0, 'rgba(255,255,255,0.06)');
    dust.addColorStop(1, 'rgba(0,0,0,0.16)');
    g.fillStyle = dust;
    g.fillRect(0, 0, w, h);

    // Pastel dotted chalk frame
    g.strokeStyle = '#f8d7df';
    g.lineWidth = 5;
    g.setLineDash([10, 8]);
    g.strokeRect(18, 18, w - 36, h - 36);
    g.setLineDash([]);

    // Header banner
    g.fillStyle = '#ffe599';
    g.font = 'bold 34px "Hiragino Maru Gothic ProN", "Rounded Mplus 1c", sans-serif';
    g.textAlign = 'center';
    g.fillText('♡ SWEETS CAFE ♡', w * 0.5, 72);

    // Divider line
    g.strokeStyle = 'rgba(255, 232, 184, 0.65)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(64, 92);
    g.lineTo(w - 64, 92);
    g.stroke();

    // Menu lines
    g.textAlign = 'left';
    g.font = 'bold 28px "Hiragino Maru Gothic ProN", sans-serif';
    const rows = [
      ['🍓 いちごショート', '¥450', '#ffd2dc'],
      ['🍮 とろけるプリン', '¥380', '#fff0b3'],
      ['☕ ふわふわラテ',   '¥400', '#d8f3dc'],
      ['🍪 マカロンセット', '¥500', '#e2d4ff'],
    ];
    rows.forEach(([label, price, color], idx) => {
      const y = 144 + idx * 48;
      g.fillStyle = color;
      g.fillText(label, 50, y);
      g.textAlign = 'right';
      g.fillStyle = '#fff9f0';
      g.fillText(price, w - 50, y);
      g.textAlign = 'left';
    });
  });
}

function makeLaceClothTex() {
  return makeCanvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fffaf2';
    g.fillRect(0, 0, w, h);
    const cx = w * 0.5;
    const cy = h * 0.5;
    // Delicate floral doily lace rings
    g.strokeStyle = 'rgba(222, 198, 174, 0.65)';
    g.lineWidth = 3;
    for (const r of [112, 92, 66]) {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
    }
    // Scalloped eyelet embroidery along rim
    g.fillStyle = 'rgba(232, 206, 185, 0.55)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 102, cy + Math.sin(a) * 102, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(238, 186, 198, 0.45)';
    g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.arc(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44, 14, 0, Math.PI * 2);
      g.stroke();
    }
  });
}

function makeGrassTex() {
  return makeCanvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#82c562';
    g.fillRect(0, 0, w, h);

    // Deterministic pseudo-random helper so texture stays crisp and reproducible
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Soft sunlit meadow patches
    for (let i = 0; i < 42; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 24 + rand() * 54;
      const warm = rand() > 0.45;
      g.fillStyle = warm ? 'rgba(164, 218, 108, 0.24)' : 'rgba(94, 165, 72, 0.18)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }

    // Subtle grass blades
    g.lineWidth = 2;
    for (let i = 0; i < 260; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const len = 6 + rand() * 10;
      const lean = (rand() - 0.5) * 6;
      g.strokeStyle = rand() > 0.5 ? 'rgba(176, 228, 120, 0.42)' : 'rgba(78, 146, 58, 0.34)';
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + lean, y - len);
      g.stroke();
    }

    // Tiny three-leaf clover tufts
    for (let i = 0; i < 36; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      g.fillStyle = 'rgba(72, 148, 62, 0.46)';
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + rand() * 0.4;
        g.beginPath();
        g.arc(cx + Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2, 3.6, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Tiny scattered micro blossoms
    for (let i = 0; i < 22; i++) {
      const x = rand() * w;
      const y = rand() * h;
      g.fillStyle = rand() > 0.35 ? 'rgba(255, 253, 236, 0.65)' : 'rgba(255, 224, 130, 0.65)';
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }, 3, 3);
}

function makeGinghamTex() {
  return makeCanvasTex(256, 256, (g, w, h) => {
    const cells = 8;
    const step = w / cells;
    g.fillStyle = '#fff9fa';
    g.fillRect(0, 0, w, h);

    // Pink horizontal & vertical translucent weave stripes -> classic gingham!
    g.fillStyle = 'rgba(244, 146, 170, 0.48)';
    for (let i = 0; i < cells; i += 2) {
      g.fillRect(0, i * step, w, step);
      g.fillRect(i * step, 0, step, h);
    }

    // Delicate white stitched picnic blanket border
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.strokeRect(5, 5, w - 10, h - 10);
    g.strokeStyle = 'rgba(232, 114, 144, 0.55)';
    g.lineWidth = 2;
    g.setLineDash([6, 5]);
    g.strokeRect(12, 12, w - 24, h - 24);
    g.setLineDash([]);
  });
}

// ============================================================================
// 3. 3D Outing Environments: Sweets Cafe & Wildflower Meadow
// ============================================================================
function buildSweetsCafe() {
  const cafeGroup = new THREE.Group();
  cafeGroup.name = 'SweetsCafeEnvironment';
  cafeGroup.visible = false;

  // Shared materials (lightweight mobile-friendly palette)
  const mats = {
    wallUpper:   new THREE.MeshStandardMaterial({ color: 0xf9ecd9, roughness: 0.88 }),
    woodWarm:    new THREE.MeshStandardMaterial({ color: 0xc68e5b, roughness: 0.72 }),
    woodDark:    new THREE.MeshStandardMaterial({ color: 0x7a4c2a, roughness: 0.70 }),
    creamTrim:   new THREE.MeshStandardMaterial({ color: 0xfdf8ef, roughness: 0.65 }),
    pastelPink:  new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.60 }),
    pastelMint:  new THREE.MeshStandardMaterial({ color: 0xaedcc6, roughness: 0.55 }),
    redBerry:    new THREE.MeshStandardMaterial({ color: 0xd93848, roughness: 0.30 }),
    creamWhip:   new THREE.MeshStandardMaterial({ color: 0xfffdf8, roughness: 0.38 }),
    spongeGold:  new THREE.MeshStandardMaterial({ color: 0xf3cb72, roughness: 0.82 }),
    choco:       new THREE.MeshStandardMaterial({ color: 0x4b2916, roughness: 0.42 }),
    lemon:       new THREE.MeshStandardMaterial({ color: 0xfce068, roughness: 0.35 }),
    matcha:      new THREE.MeshStandardMaterial({ color: 0x7fb069, roughness: 0.72 }),
    lavender:    new THREE.MeshStandardMaterial({ color: 0xd3b8f5, roughness: 0.48 }),
    brass:       new THREE.MeshStandardMaterial({ color: 0xdfb95b, roughness: 0.28, metalness: 0.74 }),
    chrome:      new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.20, metalness: 0.82 }),
    ironDark:    new THREE.MeshStandardMaterial({ color: 0x473832, roughness: 0.52, metalness: 0.42 }),
    espressoRed: new THREE.MeshStandardMaterial({ color: 0xcf4654, roughness: 0.28, metalness: 0.24 }),
    porcelain:   new THREE.MeshStandardMaterial({ color: 0xfffdf9, roughness: 0.18, metalness: 0.04 }),
    latte:       new THREE.MeshStandardMaterial({ color: 0xa87143, roughness: 0.32 }),
    glass:       new THREE.MeshStandardMaterial({
      color: 0xeef8ff,
      roughness: 0.08,
      metalness: 0.08,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    lampGlow:    new THREE.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: 0xffc670,
      emissiveIntensity: 0.52,
      roughness: 0.45,
    }),
    steam:       new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  };

  // 1) Warm cream/caramel checkered cafe tile floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 48),
    new THREE.MeshStandardMaterial({ map: makeCafeTileTex(), roughness: 0.55, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  cafeGroup.add(floor);

  // 2) Warm patisserie back wall (z = -0.148) + wainscoting + chair rail
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.012), mats.wallUpper);
  backWall.position.set(0, 0.17, -0.148);
  backWall.receiveShadow = true;
  cafeGroup.add(backWall);

  const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.088, 0.008), mats.woodWarm);
  wainscot.position.set(0, 0.044, -0.140);
  wainscot.receiveShadow = true;
  cafeGroup.add(wainscot);

  const chairRail = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.008, 0.012), mats.creamTrim);
  chairRail.position.set(0, 0.090, -0.138);
  cafeGroup.add(chairRail);

  // 3) Cute red-and-cream striped cafe awning with scalloped fringe
  const awningGrp = new THREE.Group();
  awningGrp.position.set(0, 0.222, -0.140);

  const awningBeam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.010, 0.012), mats.woodDark);
  awningGrp.add(awningBeam);

  const awningSlope = new THREE.Group();
  awningSlope.rotation.x = 0.34;
  const awningTex = makeAwningTex();
  const awningCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.007, 0.062),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78 })
  );
  awningCanopy.position.set(0, 0, 0.031);
  awningCanopy.castShadow = true;
  awningSlope.add(awningCanopy);
  awningGrp.add(awningSlope);

  // Alternating red & cream scallops hanging downward along the awning front edge
  const scallopCount = 14;
  const scallopSpan = 0.44;
  const scallopStep = scallopSpan / scallopCount;
  const scallopGeo = new THREE.CylinderGeometry(
    scallopStep * 0.5,
    scallopStep * 0.5,
    0.005,
    10,
    1,
    false,
    -Math.PI / 2,
    Math.PI
  );
  const scallopRed = new THREE.MeshStandardMaterial({ color: 0xd84550, roughness: 0.78 });
  const scallopCream = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.78 });
  const frontY = -Math.sin(0.34) * 0.062 - 0.002;
  const frontZ = Math.cos(0.34) * 0.062;
  for (let i = 0; i < scallopCount; i++) {
    const sx = -scallopSpan * 0.5 + (i + 0.5) * scallopStep;
    const sc = new THREE.Mesh(scallopGeo, i % 2 === 0 ? scallopRed : scallopCream);
    sc.rotation.x = Math.PI / 2;
    sc.position.set(sx, frontY, frontZ);
    awningGrp.add(sc);
  }
  cafeGroup.add(awningGrp);

  // 4) Pastel menu chalkboard mounted neatly on back wall
  const boardGrp = new THREE.Group();
  boardGrp.position.set(0.022, 0.144, -0.138);

  const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.074, 0.007), mats.pastelPink);
  boardFrame.castShadow = true;
  boardGrp.add(boardFrame);

  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.100, 0.064),
    new THREE.MeshStandardMaterial({ map: makeChalkboardTex(), roughness: 0.85 })
  );
  boardFace.position.z = 0.004;
  boardGrp.add(boardFace);

  const chalkTray = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.005, 0.011), mats.creamTrim);
  chalkTray.position.set(0, -0.038, 0.003);
  boardGrp.add(chalkTray);
  cafeGroup.add(boardGrp);

  // Pair of warm glowing patisserie wall sconces flanking the chalkboard
  const sconceGlobeGeo = new THREE.SphereGeometry(0.011, 12, 10);
  const sconceBaseGeo = new THREE.CylinderGeometry(0.005, 0.006, 0.006, 10);
  for (const sx of [-0.074, 0.118]) {
    const scGrp = new THREE.Group();
    scGrp.position.set(sx, 0.156, -0.136);
    const mount = new THREE.Mesh(sconceBaseGeo, mats.brass);
    mount.rotation.x = Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 0.014), mats.brass);
    arm.position.set(0, 0, 0.007);
    const globe = new THREE.Mesh(sconceGlobeGeo, mats.lampGlow);
    globe.position.set(0, 0.008, 0.014);
    scGrp.add(mount, arm, globe);
    cafeGroup.add(scGrp);
  }

  // 5) Glass pastry counter on back-left with tiny colorful tarts/cakes & espresso machine
  const counterGrp = new THREE.Group();
  counterGrp.position.set(-0.142, 0, -0.092);
  counterGrp.rotation.y = 0.28;

  // Cabinet base with pastel mint front panels & cream marble counter top
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.052, 0.048), mats.creamTrim);
  cabBase.position.y = 0.026;
  cabBase.castShadow = true;
  cabBase.receiveShadow = true;
  counterGrp.add(cabBase);

  for (const px of [-0.034, 0.0, 0.034]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.036, 0.003), mats.pastelMint);
    panel.position.set(px, 0.027, 0.024);
    counterGrp.add(panel);
  }

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.005, 0.053), mats.porcelain);
  counterTop.position.y = 0.0545;
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  counterGrp.add(counterTop);

  // Glass pastry display showcase (right half of counter)
  const caseGrp = new THREE.Group();
  caseGrp.position.set(0.019, 0.057, 0);

  // Subtle brass frame posts
  const postGeo = new THREE.CylinderGeometry(0.0014, 0.0014, 0.040, 6);
  for (const [cx, cz] of [[-0.035, -0.020], [0.035, -0.020], [-0.035, 0.020], [0.035, 0.020]]) {
    const p = new THREE.Mesh(postGeo, mats.brass);
    p.position.set(cx, 0.020, cz);
    caseGrp.add(p);
  }
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.0025, 0.042), mats.brass);
  topRim.position.y = 0.0405;
  caseGrp.add(topRim);

  // Middle shelf inside display case
  const midShelf = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.002, 0.036), mats.porcelain);
  midShelf.position.y = 0.019;
  caseGrp.add(midShelf);

  // Transparent glass enclosure
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(0.071, 0.039, 0.041), mats.glass);
  glassBox.position.y = 0.020;
  caseGrp.add(glassBox);

  // Tiny colorful tarts & cakes inside the showcase
  const miniPlateGeo = new THREE.CylinderGeometry(0.0095, 0.008, 0.0015, 12);

  // (a) Strawberry Shortcake (bottom left)
  const cake1 = new THREE.Group();
  cake1.position.set(-0.020, 0.001, 0.003);
  cake1.add(new THREE.Mesh(miniPlateGeo, mats.porcelain));
  const c1Body = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0072, 0.009, 12), mats.creamWhip);
  c1Body.position.y = 0.0052;
  const c1Mid = new THREE.Mesh(new THREE.CylinderGeometry(0.0071, 0.0071, 0.0022, 12), mats.pastelPink);
  c1Mid.position.y = 0.0052;
  const c1Berry = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 8), mats.redBerry);
  c1Berry.position.y = 0.0112;
  cake1.add(c1Body, c1Mid, c1Berry);
  caseGrp.add(cake1);

  // (b) Lemon Custard Tart (bottom center)
  const cake2 = new THREE.Group();
  cake2.position.set(0.0, 0.001, 0.004);
  cake2.add(new THREE.Mesh(miniPlateGeo, mats.porcelain));
  const c2Crust = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.006, 0.0048, 12), mats.spongeGold);
  c2Crust.position.y = 0.0032;
  const c2Fill = new THREE.Mesh(new THREE.CylinderGeometry(0.0064, 0.0064, 0.002, 12), mats.lemon);
  c2Fill.position.y = 0.0058;
  const c2Cream = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 8, 6), mats.creamWhip);
  c2Cream.position.y = 0.0076;
  cake2.add(c2Crust, c2Fill, c2Cream);
  caseGrp.add(cake2);

  // (c) Chocolate Berry Cake (bottom right)
  const cake3 = new THREE.Group();
  cake3.position.set(0.020, 0.001, 0.002);
  cake3.add(new THREE.Mesh(miniPlateGeo, mats.porcelain));
  const c3Body = new THREE.Mesh(new THREE.CylinderGeometry(0.0066, 0.0070, 0.009, 12), mats.choco);
  c3Body.position.y = 0.0052;
  const c3Top = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 8), mats.pastelPink);
  c3Top.scale.set(1.1, 0.7, 1.1);
  c3Top.position.y = 0.0108;
  cake3.add(c3Body, c3Top);
  caseGrp.add(cake3);

  // (d) Matcha Roll Cake (top left)
  const cake4 = new THREE.Group();
  cake4.position.set(-0.016, 0.0205, 0.002);
  cake4.add(new THREE.Mesh(miniPlateGeo, mats.porcelain));
  const c4Roll = new THREE.Mesh(new THREE.CylinderGeometry(0.0058, 0.0058, 0.010, 12), mats.matcha);
  c4Roll.rotation.z = Math.PI / 2;
  c4Roll.position.y = 0.0062;
  const c4Swirl = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0105, 10), mats.creamWhip);
  c4Swirl.rotation.z = Math.PI / 2;
  c4Swirl.position.y = 0.0062;
  cake4.add(c4Roll, c4Swirl);
  caseGrp.add(cake4);

  // (e) Pastel Macaron Stack (top right)
  const cake5 = new THREE.Group();
  cake5.position.set(0.015, 0.0205, 0.002);
  cake5.add(new THREE.Mesh(miniPlateGeo, mats.brass));
  const macGeo = new THREE.CylinderGeometry(0.0054, 0.0054, 0.0032, 10);
  const macMats = [mats.pastelPink, mats.lavender, mats.lemon];
  macMats.forEach((mMat, idx) => {
    const mac = new THREE.Mesh(macGeo, mMat);
    mac.position.set((idx - 1) * 0.001, 0.0028 + idx * 0.0038, 0);
    cake5.add(mac);
  });
  caseGrp.add(cake5);

  counterGrp.add(caseGrp);

  // Cute Retro Espresso Machine (left side of counter)
  const espGrp = new THREE.Group();
  espGrp.position.set(-0.038, 0.057, -0.002);

  const espBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.005, 0.030), mats.chrome);
  espBase.position.y = 0.0025;
  const espBack = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.031, 0.015), mats.espressoRed);
  espBack.position.set(0, 0.018, -0.0075);
  espBack.castShadow = true;
  const espHead = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.011, 0.016), mats.espressoRed);
  espHead.position.set(0, 0.028, 0.006);
  const espGauge = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.002, 12), mats.porcelain);
  espGauge.rotation.x = Math.PI / 2;
  espGauge.position.set(0, 0.028, 0.0145);
  const espSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.005, 10), mats.chrome);
  espSpout.position.set(0, 0.020, 0.008);
  const espHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.012, 8), mats.woodDark);
  espHandle.rotation.x = Math.PI / 2;
  espHandle.position.set(0, 0.019, 0.016);
  const espCup = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0036, 0.006, 10), mats.porcelain);
  espCup.position.set(0, 0.008, 0.008);
  // Two stacked mini porcelain cups warming on top!
  const warmCup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0034, 0.0055, 10), mats.porcelain);
  warmCup1.position.set(-0.006, 0.036, -0.003);
  const warmCup2 = warmCup1.clone();
  warmCup2.position.set(0.006, 0.036, -0.003);
  espGrp.add(espBase, espBack, espHead, espGauge, espSpout, espHandle, espCup, warmCup1, warmCup2);
  counterGrp.add(espGrp);

  cafeGroup.add(counterGrp);

  // 6) Cozy round bistro table on back-right (0.112, 0, -0.048) with lace cloth & teacup
  const bistroGrp = new THREE.Group();
  bistroGrp.position.set(0.112, 0, -0.048);

  const footDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.023, 0.005, 16), mats.ironDark);
  footDisc.position.y = 0.0025;
  footDisc.castShadow = true;
  footDisc.receiveShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0048, 0.052, 12), mats.ironDark);
  stem.position.y = 0.029;
  stem.castShadow = true;
  const stemRing = new THREE.Mesh(new THREE.TorusGeometry(0.0056, 0.0016, 8, 14), mats.brass);
  stemRing.rotation.x = Math.PI / 2;
  stemRing.position.y = 0.032;
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.005, 24), mats.woodWarm);
  tableTop.position.y = 0.0565;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  bistroGrp.add(footDisc, stem, stemRing, tableTop);

  // Lace tablecloth top & gentle draped skirt
  const laceTex = makeLaceClothTex();
  const laceMat = new THREE.MeshStandardMaterial({ map: laceTex, roughness: 0.85, side: THREE.DoubleSide });
  const laceTop = new THREE.Mesh(new THREE.CircleGeometry(0.0365, 24), laceMat);
  laceTop.rotation.x = -Math.PI / 2;
  laceTop.position.y = 0.0596;
  laceTop.receiveShadow = true;
  const laceSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0362, 0.0385, 0.014, 24, 1, true),
    laceMat
  );
  laceSkirt.position.y = 0.0526;
  laceSkirt.castShadow = true;
  bistroGrp.add(laceTop, laceSkirt);

  // Porcelain teacup & saucer with latte + heart art
  const teaGrp = new THREE.Group();
  teaGrp.position.set(0.011, 0.060, 0.004);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0075, 0.0022, 16), mats.porcelain);
  saucer.position.y = 0.0011;
  saucer.castShadow = true;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.0076, 0.0054, 0.0095, 16), mats.porcelain);
  cup.position.y = 0.0066;
  cup.castShadow = true;
  const cupRim = new THREE.Mesh(new THREE.TorusGeometry(0.0076, 0.0006, 6, 16), mats.brass);
  cupRim.rotation.x = Math.PI / 2;
  cupRim.position.y = 0.0112;
  const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.0036, 0.0009, 6, 12, Math.PI * 1.25), mats.porcelain);
  cupHandle.rotation.z = -Math.PI * 0.62;
  cupHandle.position.set(0.0074, 0.0068, 0);
  const teaSurf = new THREE.Mesh(new THREE.CircleGeometry(0.0068, 14), mats.latte);
  teaSurf.rotation.x = -Math.PI / 2;
  teaSurf.position.y = 0.0102;
  const foamDot = new THREE.Mesh(new THREE.CircleGeometry(0.0025, 10), mats.creamWhip);
  foamDot.rotation.x = -Math.PI / 2;
  foamDot.position.y = 0.0105;
  teaGrp.add(saucer, cup, cupRim, cupHandle, teaSurf, foamDot);
  bistroGrp.add(teaGrp);

  // Tiny companion berry tart on bistro table
  const bistroTart = new THREE.Group();
  bistroTart.position.set(-0.014, 0.060, 0.010);
  bistroTart.add(new THREE.Mesh(miniPlateGeo, mats.porcelain));
  const btBase = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.005, 0.0042, 12), mats.spongeGold);
  btBase.position.y = 0.0028;
  const btCream = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8), mats.creamWhip);
  btCream.scale.set(1, 0.65, 1);
  btCream.position.y = 0.0056;
  const btBerry = new THREE.Mesh(new THREE.SphereGeometry(0.0024, 8, 8), mats.redBerry);
  btBerry.position.y = 0.0086;
  bistroTart.add(btBase, btCream, btBerry);
  bistroGrp.add(bistroTart);

  // Delicate mini flower bud vase at back of bistro table
  const vaseGrp = new THREE.Group();
  vaseGrp.position.set(-0.002, 0.060, -0.015);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0050, 0.014, 12), mats.pastelMint);
  vase.position.y = 0.007;
  const roseStem = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0007, 0.011, 6), mats.matcha);
  roseStem.position.y = 0.017;
  const roseBud = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 8, 8), mats.pastelPink);
  roseBud.position.y = 0.023;
  vaseGrp.add(vase, roseStem, roseBud);
  bistroGrp.add(vaseGrp);

  cafeGroup.add(bistroGrp);

  // Cozy miniature bistro chair tucked neatly behind-right of table
  const chairGrp = new THREE.Group();
  chairGrp.position.set(0.156, 0, -0.066);
  chairGrp.rotation.y = -0.92;
  const cSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.0045, 16), mats.pastelPink);
  cSeat.position.y = 0.036;
  cSeat.castShadow = true;
  chairGrp.add(cSeat);
  const cLegGeo = new THREE.CylinderGeometry(0.0018, 0.0015, 0.036, 8);
  for (const [lx, lz] of [[-0.012, -0.012], [0.012, -0.012], [-0.012, 0.012], [0.012, 0.012]]) {
    const leg = new THREE.Mesh(cLegGeo, mats.ironDark);
    leg.position.set(lx, 0.018, lz);
    leg.castShadow = true;
    chairGrp.add(leg);
  }
  const cBackRing = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0018, 8, 16), mats.ironDark);
  cBackRing.position.set(0, 0.056, -0.015);
  cBackRing.castShadow = true;
  chairGrp.add(cBackRing);
  cafeGroup.add(chairGrp);

  // Subtle animated steam wisps above the teacup
  const steamWisps = [];
  const steamGeo = new THREE.SphereGeometry(0.0032, 8, 6);
  for (let i = 0; i < 3; i++) {
    const wisp = new THREE.Mesh(steamGeo, mats.steam);
    wisp.position.set(0.123, 0.078 + i * 0.010, -0.044);
    cafeGroup.add(wisp);
    steamWisps.push({ mesh: wisp, phase: i * 2.1, baseX: 0.123, baseZ: -0.044 });
  }

  return { group: cafeGroup, steamWisps };
}

function buildFlowerMeadow() {
  const meadowGroup = new THREE.Group();
  meadowGroup.name = 'WildflowerMeadowEnvironment';
  meadowGroup.visible = false;

  // 1) Lush sunlit green grass disc
  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(0.50, 48),
    new THREE.MeshStandardMaterial({ map: makeGrassTex(), roughness: 0.90, metalness: 0.0 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  meadowGroup.add(grass);

  // 2) Gingham pink-and-white picnic blanket centered at (0, 0.002, 0.008), 0.18 x 0.15
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.0018, 0.15),
    new THREE.MeshStandardMaterial({ map: makeGinghamTex(), roughness: 0.92 })
  );
  blanket.position.set(0, 0.0019, 0.008);
  blanket.receiveShadow = true;
  meadowGroup.add(blanket);

  // Cute miniature wicker picnic basket tucked outside the wander zone (back-right edge)
  const basketGrp = new THREE.Group();
  basketGrp.position.set(0.126, 0, -0.048);
  basketGrp.rotation.y = -0.42;
  const wickerMat = new THREE.MeshStandardMaterial({ color: 0xcf9b5e, roughness: 0.85 });
  const wickerDark = new THREE.MeshStandardMaterial({ color: 0xa47139, roughness: 0.84 });
  const clothPink = new THREE.MeshStandardMaterial({ color: 0xf7b0c0, roughness: 0.88 });
  const bBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.026), wickerMat);
  bBody.position.y = 0.011;
  bBody.castShadow = true;
  bBody.receiveShadow = true;
  const bCloth = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.005, 0.028), clothPink);
  bCloth.position.y = 0.022;
  const bLid = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.004, 0.027), wickerDark);
  bLid.position.y = 0.0255;
  bLid.castShadow = true;
  const bHandle = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0022, 8, 16, Math.PI), wickerDark);
  bHandle.position.y = 0.026;
  bHandle.castShadow = true;
  basketGrp.add(bBody, bCloth, bLid, bHandle);
  meadowGroup.add(basketGrp);

  // 3) White wooden miniature picket fence curving along the back (z ≈ -0.14)
  const fenceGrp = new THREE.Group();
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xfbf9f3, roughness: 0.76 });
  const picketPlankGeo = new THREE.BoxGeometry(0.0135, 0.064, 0.0045);
  const picketCapGeo = new THREE.ConeGeometry(0.0095, 0.012, 4);

  const arcRadius = 0.42;
  const arcCenterZ = 0.28; // at angle 0, z = 0.28 - 0.42 = -0.140!
  const picketCount = 19;
  const maxTheta = 0.58;
  const picketCoords = [];

  for (let i = 0; i < picketCount; i++) {
    const u = i / (picketCount - 1);
    const theta = -maxTheta + u * (maxTheta * 2);
    const px = Math.sin(theta) * arcRadius;
    const pz = arcCenterZ - Math.cos(theta) * arcRadius;
    picketCoords.push([px, pz]);

    const pGrp = new THREE.Group();
    pGrp.position.set(px, 0, pz);
    pGrp.rotation.y = -theta;

    const plank = new THREE.Mesh(picketPlankGeo, fenceMat);
    plank.position.y = 0.032;
    plank.castShadow = true;
    plank.receiveShadow = true;
    const cap = new THREE.Mesh(picketCapGeo, fenceMat);
    cap.rotation.y = Math.PI / 4;
    cap.scale.set(1.0, 1.0, 0.34);
    cap.position.y = 0.0695;
    cap.castShadow = true;
    pGrp.add(plank, cap);
    fenceGrp.add(pGrp);
  }

  // Curved horizontal fence rails connecting consecutive pickets
  for (let i = 0; i < picketCoords.length - 1; i++) {
    const [x1, z1] = picketCoords[i];
    const [x2, z2] = picketCoords[i + 1];
    const dx = x2 - x1;
    const dz = z2 - z1;
    const segLen = Math.hypot(dx, dz) + 0.003;
    const segAng = Math.atan2(dx, dz);
    const railGeo = new THREE.BoxGeometry(0.0036, 0.0065, segLen);
    for (const ry of [0.020, 0.050]) {
      const rail = new THREE.Mesh(railGeo, fenceMat);
      rail.position.set((x1 + x2) * 0.5, ry, (z1 + z2) * 0.5);
      rail.rotation.y = segAng;
      rail.castShadow = true;
      fenceGrp.add(rail);
    }
  }
  meadowGroup.add(fenceGrp);

  // Soft storybook hedge bushes tucked behind the picket fence
  const bushMatA = new THREE.MeshStandardMaterial({ color: 0x5ea654, roughness: 0.88 });
  const bushMatB = new THREE.MeshStandardMaterial({ color: 0x70b861, roughness: 0.86 });
  const bushGeo = new THREE.SphereGeometry(0.038, 12, 10);
  const bushSpecs = [
    [-0.19, 0.028, -0.145, 1.1, 0.85, 0.9, true],
    [-0.11, 0.032, -0.168, 1.25, 0.95, 0.9, false],
    [-0.02, 0.026, -0.178, 1.15, 0.80, 0.85, true],
    [0.08,  0.034, -0.172, 1.30, 0.98, 0.9, false],
    [0.17,  0.028, -0.150, 1.15, 0.85, 0.9, true],
  ];
  for (const [bx, by, bz, sx, sy, sz, alt] of bushSpecs) {
    const b = new THREE.Mesh(bushGeo, alt ? bushMatA : bushMatB);
    b.position.set(bx, by, bz);
    b.scale.set(sx, sy, sz);
    b.castShadow = true;
    b.receiveShadow = true;
    meadowGroup.add(b);
  }

  // 4) 24 cute colorful 3D wildflowers (daisies, tulips, lavender) framing edges
  // Center picnic blanket (x ∈ [-0.095, +0.095], z ∈ [-0.072, +0.088]) stays 100% clear!
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f9946, roughness: 0.78 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x62af52, roughness: 0.75 });
  const yellowCenterMat = new THREE.MeshStandardMaterial({ color: 0xffcf40, roughness: 0.55 });
  const daisyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfffef8, roughness: 0.65 });
  const daisyPinkMat  = new THREE.MeshStandardMaterial({ color: 0xffcad8, roughness: 0.62 });
  const tulipCoralMat = new THREE.MeshStandardMaterial({ color: 0xff7082, roughness: 0.50 });
  const tulipGoldMat  = new THREE.MeshStandardMaterial({ color: 0xffc845, roughness: 0.50 });
  const tulipPeachMat = new THREE.MeshStandardMaterial({ color: 0xff9a6c, roughness: 0.52 });
  const lavMatA       = new THREE.MeshStandardMaterial({ color: 0xa47be8, roughness: 0.68 });
  const lavMatB       = new THREE.MeshStandardMaterial({ color: 0xc29ef5, roughness: 0.68 });

  // Shared flower part geometries for mobile performance
  const stemGeo = new THREE.CylinderGeometry(0.0011, 0.0014, 1.0, 6);
  const leafGeo = new THREE.SphereGeometry(0.0042, 7, 6);
  const daisyCenterGeo = new THREE.SphereGeometry(0.0042, 8, 6);
  const daisyPetalGeo = new THREE.SphereGeometry(0.0038, 7, 6);
  const tulipPetalGeo = new THREE.SphereGeometry(0.0056, 8, 8);
  const lavBudGeo = new THREE.SphereGeometry(0.0030, 7, 6);

  const animatedFlowers = [];

  function createDaisy(h, pink) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.y = h;
    stem.position.y = h * 0.5;
    g.add(stem);

    for (const sgn of [-1, 1]) {
      const lf = new THREE.Mesh(leafGeo, leafMat);
      lf.scale.set(1.3, 0.38, 0.65);
      lf.position.set(sgn * 0.005, h * 0.38, 0);
      lf.rotation.z = sgn * 0.45;
      g.add(lf);
    }

    const head = new THREE.Group();
    head.position.y = h;
    head.rotation.x = 0.28; // tilted slightly toward viewer!
    const center = new THREE.Mesh(daisyCenterGeo, yellowCenterMat);
    center.scale.set(1, 0.65, 1);
    head.add(center);

    const pMat = pink ? daisyPinkMat : daisyWhiteMat;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(daisyPetalGeo, pMat);
      petal.scale.set(1.25, 0.35, 0.72);
      petal.position.set(Math.cos(a) * 0.0064, 0, Math.sin(a) * 0.0064);
      petal.rotation.y = -a;
      head.add(petal);
    }
    g.add(head);
    return g;
  }

  function createTulip(h, petalMat) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.y = h;
    stem.position.y = h * 0.5;
    g.add(stem);

    for (const sgn of [-1, 1]) {
      const lf = new THREE.Mesh(leafGeo, leafMat);
      lf.scale.set(0.65, 2.2, 0.40);
      lf.position.set(sgn * 0.0042, h * 0.34, 0.001);
      lf.rotation.z = -sgn * 0.28;
      g.add(lf);
    }

    const cup = new THREE.Group();
    cup.position.y = h + 0.003;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const pt = new THREE.Mesh(tulipPetalGeo, petalMat);
      pt.scale.set(0.76, 1.35, 0.62);
      pt.position.set(Math.cos(a) * 0.0024, 0, Math.sin(a) * 0.0024);
      pt.rotation.y = -a;
      pt.rotation.z = -0.14;
      cup.add(pt);
    }
    g.add(cup);
    return g;
  }

  function createLavender(h) {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.scale.y = h;
    stem.position.y = h * 0.5;
    g.add(stem);

    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const bud = new THREE.Mesh(lavBudGeo, i % 2 === 0 ? lavMatA : lavMatB);
      const sc = 1.05 - t * 0.35;
      bud.scale.set(sc, sc * 1.15, sc);
      const ang = i * 1.9;
      bud.position.set(Math.cos(ang) * 0.0022, h * 0.62 + i * 0.0046, Math.sin(ang) * 0.0022);
      g.add(bud);
    }
    return g;
  }

  // 24 hand-placed flowers framing left, right, and back (plus front corner accents)
  const flowerLayout = [
    // Left flowerbed cluster
    { x: -0.118, z: -0.042, type: 'daisy',    h: 0.030, v: 0 },
    { x: -0.142, z: -0.068, type: 'tulip',    h: 0.038, v: 0 },
    { x: -0.168, z: -0.046, type: 'lavender', h: 0.046, v: 0 },
    { x: -0.126, z: -0.005, type: 'daisy',    h: 0.026, v: 1 },
    { x: -0.156, z:  0.012, type: 'tulip',    h: 0.034, v: 1 },
    { x: -0.184, z: -0.014, type: 'lavender', h: 0.044, v: 0 },
    { x: -0.138, z:  0.048, type: 'daisy',    h: 0.025, v: 0 },
    { x: -0.172, z:  0.056, type: 'tulip',    h: 0.032, v: 2 },
    // Back edge along the picket fence
    { x: -0.115, z: -0.098, type: 'lavender', h: 0.048, v: 0 },
    { x: -0.078, z: -0.106, type: 'tulip',    h: 0.038, v: 1 },
    { x: -0.044, z: -0.114, type: 'daisy',    h: 0.030, v: 0 },
    { x: -0.008, z: -0.118, type: 'tulip',    h: 0.036, v: 0 },
    { x:  0.028, z: -0.115, type: 'daisy',    h: 0.028, v: 1 },
    { x:  0.064, z: -0.108, type: 'lavender', h: 0.046, v: 0 },
    { x:  0.098, z: -0.102, type: 'tulip',    h: 0.036, v: 2 },
    { x:  0.140, z: -0.092, type: 'daisy',    h: 0.030, v: 0 },
    // Right flowerbed cluster (around picnic basket & right edge)
    { x:  0.165, z: -0.062, type: 'lavender', h: 0.048, v: 0 },
    { x:  0.184, z: -0.026, type: 'tulip',    h: 0.036, v: 0 },
    { x:  0.130, z:  0.004, type: 'daisy',    h: 0.027, v: 1 },
    { x:  0.162, z:  0.018, type: 'tulip',    h: 0.034, v: 1 },
    { x:  0.188, z:  0.038, type: 'lavender', h: 0.042, v: 0 },
    { x:  0.136, z:  0.056, type: 'daisy',    h: 0.025, v: 0 },
    // Subtle front-side framing blossoms
    { x: -0.114, z:  0.088, type: 'daisy',    h: 0.022, v: 1 },
    { x:  0.116, z:  0.084, type: 'tulip',    h: 0.028, v: 2 },
  ];

  const tulipPalette = [tulipCoralMat, tulipGoldMat, tulipPeachMat];
  flowerLayout.forEach((f, idx) => {
    let mesh;
    if (f.type === 'daisy') {
      mesh = createDaisy(f.h, f.v === 1);
    } else if (f.type === 'tulip') {
      mesh = createTulip(f.h, tulipPalette[f.v % tulipPalette.length]);
    } else {
      mesh = createLavender(f.h);
    }
    mesh.position.set(f.x, 0, f.z);
    mesh.rotation.y = (idx * 1.13) % (Math.PI * 2);
    meadowGroup.add(mesh);
    animatedFlowers.push({ group: mesh, phase: idx * 0.72 });
  });

  // 5) 3 fluffy white 3D clouds drifting gently overhead (y ≈ 0.24..0.28, z ≈ -0.16)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    emissive: 0xfffef8,
    emissiveIntensity: 0.08,
  });
  const puffGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const clouds = [];
  const cloudSpecs = [
    { x: -0.145, y: 0.248, z: -0.160, scale: 1.00, speed: 0.011, phase: 0.2 },
    { x:  0.020, y: 0.274, z: -0.174, scale: 1.18, speed: 0.0085, phase: 2.1 },
    { x:  0.168, y: 0.244, z: -0.156, scale: 0.92, speed: 0.013, phase: 4.3 },
  ];
  for (const cs of cloudSpecs) {
    const cg = new THREE.Group();
    const puffs = [
      [-0.022, -0.003, 0.000, 0.82],
      [-0.008,  0.006, 0.003, 1.08],
      [ 0.012,  0.004, -0.002, 0.98],
      [ 0.026, -0.004, 0.002, 0.74],
      [ 0.002, -0.005, 0.008, 0.84],
    ];
    for (const [px, py, pz, ps] of puffs) {
      const p = new THREE.Mesh(puffGeo, cloudMat);
      p.position.set(px, py, pz);
      p.scale.set(ps, ps * 0.76, ps * 0.72);
      cg.add(p);
    }
    cg.scale.setScalar(cs.scale);
    cg.position.set(cs.x, cs.y, cs.z);
    meadowGroup.add(cg);
    clouds.push({ group: cg, baseY: cs.y, speed: cs.speed, phase: cs.phase });
  }

  // 6) 2 animated fluttering 3D butterflies (two flapping wings each!)
  const butterflies = [];
  const bodyGeo = new THREE.SphereGeometry(0.0026, 8, 6);
  const foreWingGeo = new THREE.CircleGeometry(0.0085, 10);
  const hindWingGeo = new THREE.CircleGeometry(0.0062, 10);
  const wingSpotGeo = new THREE.CircleGeometry(0.0024, 8);
  const bfBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.7 });

  function makeButterfly(upperHex, lowerHex, spotHex) {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';

    const body = new THREE.Mesh(bodyGeo, bfBodyMat);
    body.scale.set(0.75, 0.75, 2.6);
    root.add(body);

    const upperMat = new THREE.MeshStandardMaterial({
      color: upperHex,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    const lowerMat = new THREE.MeshStandardMaterial({
      color: lowerHex,
      roughness: 0.48,
      side: THREE.DoubleSide,
    });
    const spotMat = new THREE.MeshBasicMaterial({
      color: spotHex,
      side: THREE.DoubleSide,
    });

    const buildWing = (sideSign) => {
      const pivot = new THREE.Group();
      pivot.position.set(sideSign * 0.0012, 0.0006, 0);

      const fore = new THREE.Mesh(foreWingGeo, upperMat);
      fore.rotation.x = -Math.PI / 2;
      fore.scale.set(1.15, 0.92, 1);
      fore.position.set(sideSign * 0.0082, 0, 0.0034);

      const hind = new THREE.Mesh(hindWingGeo, lowerMat);
      hind.rotation.x = -Math.PI / 2;
      hind.scale.set(1.0, 1.05, 1);
      hind.position.set(sideSign * 0.0058, 0, -0.0044);

      const spot = new THREE.Mesh(wingSpotGeo, spotMat);
      spot.rotation.x = -Math.PI / 2;
      spot.position.set(sideSign * 0.0096, 0.0003, 0.0042);

      pivot.add(fore, hind, spot);
      return pivot;
    };

    const wingL = buildWing(1);
    const wingR = buildWing(-1);
    root.add(wingL, wingR);
    return { root, wingL, wingR };
  }

  const bf1 = makeButterfly(0xffe169, 0xffbe3b, 0xfffdf2);
  meadowGroup.add(bf1.root);
  butterflies.push({
    ...bf1,
    cx: -0.025,
    cz: -0.018,
    rx: 0.115,
    rz: 0.068,
    baseY: 0.116,
    freqX: 0.56,
    freqZ: 0.84,
    phase: 0.0,
    flapSpeed: 18.5,
  });

  const bf2 = makeButterfly(0x9bd8ff, 0xc9b6ff, 0xffffff);
  meadowGroup.add(bf2.root);
  butterflies.push({
    ...bf2,
    cx: 0.030,
    cz: -0.028,
    rx: 0.125,
    rz: 0.062,
    baseY: 0.134,
    freqX: -0.48,
    freqZ: 0.72,
    phase: 2.6,
    flapSpeed: 16.5,
  });

  return { group: meadowGroup, butterflies, clouds, animatedFlowers };
}

// ============================================================================
// 4. Outing System Controller
// ============================================================================
export function createOutingSystem(scene, roomGroup) {
  const cafe = buildSweetsCafe();
  const meadow = buildFlowerMeadow();

  scene.add(cafe.group);
  scene.add(meadow.group);

  let currentLocation = 'room';

  function setLocation(locId) {
    const valid = locId === 'cafe' || locId === 'meadow' ? locId : 'room';
    currentLocation = valid;
    if (roomGroup) roomGroup.visible = valid === 'room';
    cafe.group.visible = valid === 'cafe';
    meadow.group.visible = valid === 'meadow';
    return currentLocation;
  }

  function getLocation() {
    return currentLocation;
  }

  function update(t, dt) {
    const safeT = Number.isFinite(t) ? t : 0;
    const safeDt = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.1);

    if (meadow.group.visible) {
      // Animate fluttering butterflies along gentle curved 3D paths
      for (const bf of meadow.butterflies) {
        const ax = safeT * bf.freqX + bf.phase;
        const az = safeT * bf.freqZ + bf.phase * 1.3;
        const x = bf.cx + Math.sin(ax) * bf.rx;
        const z = bf.cz + Math.cos(az) * bf.rz;
        const y = bf.baseY + Math.sin(safeT * 2.5 + bf.phase) * 0.017 + Math.cos(safeT * 4.3 + bf.phase) * 0.005;

        // Analytical velocity tangent so butterfly faces direction of flight
        const vx = Math.cos(ax) * bf.rx * bf.freqX;
        const vz = -Math.sin(az) * bf.rz * bf.freqZ;
        const vy = Math.cos(safeT * 2.5 + bf.phase) * 0.017 * 2.5;

        bf.root.position.set(x, y, z);
        if (vx * vx + vz * vz > 1e-8) {
          bf.root.rotation.y = Math.atan2(vx, vz);
        }
        bf.root.rotation.x = Math.max(-0.35, Math.min(0.35, -vy * 2.2));
        bf.root.rotation.z = Math.sin(safeT * 1.8 + bf.phase) * 0.12;

        // Crisp double-wing flapping
        const flap = Math.sin(safeT * bf.flapSpeed + bf.phase) * 0.84 + 0.16;
        bf.wingL.rotation.z = flap;
        bf.wingR.rotation.z = -flap;
      }

      // Gently drift the 3 fluffy clouds overhead
      for (const cl of meadow.clouds) {
        cl.group.position.x += cl.speed * safeDt;
        if (cl.group.position.x > 0.30) {
          cl.group.position.x = -0.30;
        }
        cl.group.position.y = cl.baseY + Math.sin(safeT * 0.65 + cl.phase) * 0.0045;
      }

      // Subtle meadow breeze swaying the wildflowers
      for (const fl of meadow.animatedFlowers) {
        fl.group.rotation.z = Math.sin(safeT * 1.9 + fl.phase) * 0.045;
        fl.group.rotation.x = Math.cos(safeT * 1.4 + fl.phase) * 0.025;
      }
    }

    if (cafe.group.visible) {
      // Gentle warm teacup steam wisps floating upward
      for (const sw of cafe.steamWisps) {
        const cycle = ((safeT * 0.48 + sw.phase) % 1 + 1) % 1;
        sw.mesh.position.set(
          sw.baseX + Math.sin(safeT * 2.6 + sw.phase) * 0.0035,
          0.075 + cycle * 0.032,
          sw.baseZ + Math.cos(safeT * 2.1 + sw.phase) * 0.0025
        );
        const s = 0.08 + Math.sin(cycle * Math.PI) * 1.1;
        sw.mesh.scale.setScalar(s);
      }
    }
  }

  function getAtmosphereOverrides(locId, timeSlot) {
    const loc = locId || currentLocation;
    if (loc === 'room') return null;

    const slot = timeSlot || 'day';

    if (loc === 'meadow') {
      const meadowPalettes = {
        morning: { bgHex: 0xa6dfff, keyColorHex: 0xfff3d4, keyIntensity: 1.65 },
        day:     { bgHex: 0x87d2ff, keyColorHex: 0xfffdf2, keyIntensity: 1.75 },
        evening: { bgHex: 0xf4a884, keyColorHex: 0xffb370, keyIntensity: 1.48 },
        night:   { bgHex: 0x151c38, keyColorHex: 0x9ab5ec, keyIntensity: 0.58 },
      };
      return meadowPalettes[slot] || meadowPalettes.day;
    }

    if (loc === 'cafe') {
      const cafePalettes = {
        morning: { bgHex: 0xf7e6cf, keyColorHex: 0xffe9c4, keyIntensity: 1.55 },
        day:     { bgHex: 0xf3dfc4, keyColorHex: 0xffebd0, keyIntensity: 1.58 },
        evening: { bgHex: 0xdfb88f, keyColorHex: 0xffbd75, keyIntensity: 1.45 },
        night:   { bgHex: 0x2b1e1b, keyColorHex: 0xffc682, keyIntensity: 0.88 },
      };
      return cafePalettes[slot] || cafePalettes.day;
    }

    return null;
  }

  return {
    setLocation,
    getLocation,
    update,
    getAtmosphereOverrides,
  };
}

// ============================================================================
// 5. 自律おさんぽ＆ペットらしい可愛い仕草AIコントローラー
//    （障害物回避・タップおいで・ドアップ覗き込み・ベッドボヨン・植物くんくん・
//      全力ズーミーズ・顔くしゅ毛づくろい・コテン転び・お腹見せごろーん）
// ============================================================================

/** ロケーションごとの安全な歩き回り可能範囲（ワールド座標メートル） */
const LOCATION_BOUNDS = {
  room:   { minX: -0.072, maxX: 0.072, minZ: -0.068, maxZ: 0.088 },
  cafe:   { minX: -0.095, maxX: 0.095, minZ: -0.055, maxZ: 0.085 },
  meadow: { minX: -0.095, maxX: 0.095, minZ: -0.055, maxZ: 0.085 },
};

/** おへや内の円形障害物リスト（回し車・ベッド・サイドテーブル・観葉植物） */
const ROOM_CIRCLE_OBSTACLES = [
  { id: 'wheel',      x: -0.105, z: -0.036, r: 0.056 }, // 木製回し車
  { id: 'bed',        x:  0.102, z: -0.018, r: 0.054 }, // クッションベッド
  { id: 'nightstand', x:  0.128, z: -0.095, r: 0.066 }, // ナイトスタンド＆ランプ
  { id: 'plant',      x: -0.095, z: -0.108, r: 0.048 }, // 観葉植物の鉢植え
];

/** おへや内のロフト＆すべり台フットプリント（矩形障害物：loftSlide.js 実座標に完全一致） */
const ROOM_LOFT_BOX = {
  minX: -0.020,
  maxX:  0.054,
  minZ: -0.110,
  maxZ: -0.055,
};

/** カフェ内の円形障害物リスト（ビストロテーブル・ショーケースカウンター） */
const CAFE_CIRCLE_OBSTACLES = [
  { id: 'table',   x:  0.112, z: -0.048, r: 0.080 }, // 丸テーブル
  { id: 'counter', x: -0.142, z: -0.092, r: 0.088 }, // ペストリーカウンター
];

/** 専用アクション用スポット座標 */
const BED_APPROACH_SPOT  = { x:  0.058, z: -0.016 }; // ベッド手前の踏み切り位置
const BED_CENTER_SPOT    = { x:  0.102, z: -0.018 }; // クッションベッド中央
const BED_DISMOUNT_SPOT  = { x:  0.052, z:  0.005 }; // ベッドから降りる安全フロア
const PLANT_APPROACH_MID = { x: -0.048, z: -0.042 }; // ロフトを迂回して植物へ向かう中継点
const PLANT_SNIFF_SPOT   = { x: -0.068, z: -0.064 }; // 観葉植物の前のくんくん位置
const PLANT_POS          = { x: -0.095, z: -0.108 }; // 観葉植物の中心座標

/** ズーミーズ（全力爆走）の安全な楕円／8の字ループ設定 */
const ZOOMIES_RX = 0.062;
const ZOOMIES_RZ = 0.050;
const ZOOMIES_CENTER_Z = 0.014;
const ZOOMIES_DURATION_SEC = 4.2;
const ZOOMIES_OMEGA = 3.4; // 爆走角速度（rad/s）

/** くんくん探索時のランダムひとことセリフ */
const SNIFF_LINES = {
  room: [
    '🐾 おへやパトロール中！',
    '🍪 あれ？おやつのにおいするかも？',
    '🏠 きょうもおへやぽかぽか〜',
  ],
  cafe: [
    '🍰 ケーキのあまい香りする！',
    '☕ ふわ〜いいコーヒーのにおい♪',
    '🍓 いちごタルトおいしそ〜！',
  ],
  meadow: [
    '🌼 おはなのいいにおい〜！',
    '🦋 ちょうちょさん見つけたっ！',
    '🍀 四つ葉のクローバーあるかな〜？',
  ],
};

/** トリガー可能な全ビヘイビア名一覧 */
const VALID_BEHAVIORS = new Set([
  'stand',
  'walk',
  'sniff',
  'happy_hop',
  'yawn',
  'come_here',
  'camera_peek',
  'bed_bounce',
  'plant_sniff',
  'zoomies',
  'groom',
  'tumble',
  'belly_flop',
]);

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function angleDiff(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function getBoundsForLocation(loc) {
  return LOCATION_BOUNDS[loc] || LOCATION_BOUNDS.room;
}

/**
 * 指定座標 (x, z) がロケーション内の安全範囲内かつ家具に干渉しないか判定
 */
function isSafePointForLocation(loc, x, z) {
  const b = getBoundsForLocation(loc);
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;

  if (loc === 'room') {
    // ロフト＆すべり台の設置エリアを回避
    if (
      x >= ROOM_LOFT_BOX.minX &&
      x <= ROOM_LOFT_BOX.maxX &&
      z >= ROOM_LOFT_BOX.minZ &&
      z <= ROOM_LOFT_BOX.maxZ
    ) {
      return false;
    }
    // 回し車・ベッド・ナイトスタンド・観葉植物のクリアランスを確認
    for (let i = 0; i < ROOM_CIRCLE_OBSTACLES.length; i++) {
      const ob = ROOM_CIRCLE_OBSTACLES[i];
      if (Math.hypot(x - ob.x, z - ob.z) < ob.r) return false;
    }
  } else if (loc === 'cafe') {
    // カフェの丸テーブル＆ペストリーカウンターのクリアランスを維持
    for (let i = 0; i < CAFE_CIRCLE_OBSTACLES.length; i++) {
      const ob = CAFE_CIRCLE_OBSTACLES[i];
      if (Math.hypot(x - ob.x, z - ob.z) < ob.r) return false;
    }
  }

  return true;
}

/**
 * 座標 (x, z) を障害物の外へ優しく押し出し、ロケーション境界内に収める
 * タップ移動先や移動中の障害物スライド回避に使用
 */
function clampToSafePoint(loc, x, z, ignoreObstacleIds = null) {
  const b = getBoundsForLocation(loc);
  let sx = clamp(Number.isFinite(x) ? x : 0, b.minX, b.maxX);
  let sz = clamp(Number.isFinite(z) ? z : 0, b.minZ, b.maxZ);

  const circles = loc === 'room'
    ? ROOM_CIRCLE_OBSTACLES
    : (loc === 'cafe' ? CAFE_CIRCLE_OBSTACLES : []);

  // 障害物からの押し出しを数回反復して滑らかに安全座標へ射影
  for (let iter = 0; iter < 6; iter++) {
    let pushed = false;

    if (loc === 'room' && (!ignoreObstacleIds || !ignoreObstacleIds.has('loft'))) {
      if (
        sx >= ROOM_LOFT_BOX.minX &&
        sx <= ROOM_LOFT_BOX.maxX &&
        sz >= ROOM_LOFT_BOX.minZ &&
        sz <= ROOM_LOFT_BOX.maxZ
      ) {
        // 最短脱出方向（手前 +Z・左 -X・右 +X）を選んで押し出す
        const dFront = Math.abs(ROOM_LOFT_BOX.maxZ - sz) + 0.002;
        const dLeft  = Math.abs(sx - ROOM_LOFT_BOX.minX) + 0.002;
        const dRight = Math.abs(ROOM_LOFT_BOX.maxX - sx) + 0.002;
        if (dFront <= dLeft && dFront <= dRight) {
          sz = ROOM_LOFT_BOX.maxZ + 0.002;
        } else if (dRight <= dLeft) {
          sx = ROOM_LOFT_BOX.maxX + 0.002;
        } else {
          sx = ROOM_LOFT_BOX.minX - 0.002;
        }
        pushed = true;
      }
    }

    for (let i = 0; i < circles.length; i++) {
      const ob = circles[i];
      if (ignoreObstacleIds && ignoreObstacleIds.has(ob.id)) continue;
      const dx = sx - ob.x;
      const dz = sz - ob.z;
      const dist = Math.hypot(dx, dz);
      if (dist < ob.r) {
        const pushR = ob.r + 0.0015;
        if (dist > 1e-5) {
          sx = ob.x + (dx / dist) * pushR;
          sz = ob.z + (dz / dist) * pushR;
        } else {
          // 中心ちょうどに重なった場合は中央方向へ退避
          const toCX = -ob.x;
          const toCZ = 0.015 - ob.z;
          const toCLen = Math.hypot(toCX, toCZ) || 1;
          sx = ob.x + (toCX / toCLen) * pushR;
          sz = ob.z + (toCZ / toCLen) * pushR;
        }
        pushed = true;
      }
    }

    sx = clamp(sx, b.minX, b.maxX);
    sz = clamp(sz, b.minZ, b.maxZ);
    if (!pushed) break;
  }

  // 万一まだ安全でない場合は部屋の中央 (0, 0.015) 方向へ段階的に引き戻す
  if (!ignoreObstacleIds && !isSafePointForLocation(loc, sx, sz)) {
    const safeCX = 0;
    const safeCZ = 0.015;
    for (let step = 1; step <= 12; step++) {
      const alpha = step / 12;
      const tx = sx + (safeCX - sx) * alpha;
      const tz = sz + (safeCZ - sz) * alpha;
      if (isSafePointForLocation(loc, tx, tz)) {
        return { x: tx, z: tz };
      }
    }
    return { x: safeCX, z: safeCZ };
  }

  return { x: sx, z: sz };
}

/**
 * 2点間の直線経路が家具を横切らないか簡易チェック（3等分点を検証）
 */
function isPathClear(loc, x0, z0, x1, z1) {
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    if (!isSafePointForLocation(loc, x0 + (x1 - x0) * u, z0 + (z1 - z0) * u)) {
      return false;
    }
  }
  return true;
}

/**
 * 障害物を避けつつ自然な距離感のあるおさんぽ目的地を選ぶ
 */
function pickSafeWalkTarget(loc, curX, curZ, minDist = 0.032) {
  const b = getBoundsForLocation(loc);
  let bestX = 0;
  let bestZ = 0.012;
  let bestScore = -1;

  for (let i = 0; i < 24; i++) {
    const cx = randRange(b.minX, b.maxX);
    const cz = randRange(b.minZ, b.maxZ);
    if (!isSafePointForLocation(loc, cx, cz)) continue;
    const d = Math.hypot(cx - curX, cz - curZ);
    const clear = isPathClear(loc, curX, curZ, cx, cz);
    if (d >= minDist && clear) {
      return { x: cx, z: cz };
    }
    const score = d + (clear ? 0.04 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestX = cx;
      bestZ = cz;
    }
  }
  return { x: bestX, z: bestZ };
}

export function createAutonomyController(callbacks = {}) {
  const cb = callbacks || {};

  // 歩行・駆け寄り速度＆音声・セリフ間隔のチューニング定数
  const WALK_SPEED = 0.044;               // 通常のトコトコ歩き速度（m/s）
  const COME_HERE_SPEED = 0.085;          // タップ「おいで！」時の元気な駆け寄り速度（m/s）
  const APPROACH_SPEED = 0.056;           // 覗き込み・ベッド・植物へのアプローチ速度（m/s）
  const AUTO_WHEEL_COOLDOWN_MS = 35000;   // 回し車への自発ダッシュのクールダウン
  const SAY_COOLDOWN_MS = 7800;           // 自律セリフの間隔（連発防止）
  const COME_SAY_COOLDOWN_MS = 2600;      // タップ呼び出し到着セリフの短めクールダウン
  const STEP_SOUND_INTERVAL_MS = 225;     // 通常トコトコ足音の間隔
  const COME_STEP_INTERVAL_MS = 140;      // 駆け寄り時の小刻み足音間隔
  const ZOOMIES_STEP_INTERVAL_MS = 95;    // ズーミーズ爆走時の高速足音間隔

  let initialized = false;
  let lastLocation = 'room';
  let lastBaseX = 0;
  let lastBaseY = 0.003;
  let lastBaseZ = 0;

  let curX = 0;
  let curZ = 0;
  let targetX = 0;
  let targetZ = 0;
  let curRotY = 0;
  let targetRotY = 0;

  // 現在の自律行動ステート
  let behavior = 'stand';
  let lastPickedBehavior = 'stand';
  let behaviorStartMs = 0;
  let behaviorEndMs = 0;
  let nextDecisionMs = 0;

  // 外部API呼び出し（forceWalkNow / walkToPoint / triggerBehavior / resetToCenter）用の遅延タイムスタンプ制御
  let pendingStartStamp = false;
  let pendingTriggerName = null;
  let behaviorForced = false;
  let triggeredManually = false;

  // マルチフェーズ演出用の内部状態
  let subPhase = 0;
  let phaseStartMs = 0;
  let phaseFlagA = false;
  let phaseFlagB = false;
  let lastBounceIdx = -1;
  let hopCount = 2;
  let hopSparkleFired = false;

  // 飛び乗り・ズーミーズ開始時の滑らかな連続補間用座標
  let leapStartX = 0;
  let leapStartZ = 0;
  let zoomStartX = 0;
  let zoomStartZ = 0;
  let zoomAngle0 = 0;
  let zoomDir = 1;
  let zoomFigure8 = false;
  let lastZoomFxMs = 0;

  // 音声・セリフ・エフェクトのクールダウン管理
  let lastTickMs = 0;
  let lastStepSoundMs = 0;
  let lastSayMs = -SAY_COOLDOWN_MS;
  let lastComeSayMs = -COME_SAY_COOLDOWN_MS;
  let lastAutoWheelMs = 0;

  // ポーズ切り替えを滑らかにするスムージング状態（全27チャンネル相当）
  const smooth = {
    rotX: 0,
    rotZ: 0,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
    armRX: 0,
    armRY: 0,
    armRZ: 0,
    armLX: 0,
    armLY: 0,
    armLZ: 0,
    footRX: 0,
    footLX: 0,
    mouthOpen: 0.22,
    squint: 0,
    noseTwitch: 0,
    yOffset: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    headRoundCompY: 1,
    targetPuff: 0,
    hug: 0,
  };

  /** 自律セリフまたは手動トリガーセリフを安全に発話するヘルパー */
  function speakLine(msg, nowMs, { force = false, shortCooldown = false } = {}) {
    if (!msg) return;
    if (shortCooldown) {
      if (force || nowMs - lastComeSayMs > COME_SAY_COOLDOWN_MS) {
        lastComeSayMs = nowMs;
        lastSayMs = nowMs;
        cb.onSay?.(msg);
      }
      return;
    }
    if (force || triggeredManually || nowMs - lastSayMs > SAY_COOLDOWN_MS) {
      lastSayMs = nowMs;
      cb.onSay?.(msg);
    }
  }

  /** 行動終了後、自然な立ち姿へ戻る共通ヘルパー */
  function finishToStand(nowMs, minWait = 2100, maxWait = 3800) {
    behavior = 'stand';
    behaviorForced = false;
    triggeredManually = false;
    subPhase = 0;
    phaseFlagA = false;
    phaseFlagB = false;
    targetRotY = randRange(-0.16, 0.16);
    behaviorStartMs = nowMs;
    behaviorEndMs = nowMs + randRange(minWait, maxWait);
    nextDecisionMs = behaviorEndMs;
  }

  /**
   * 目標地点へ向かって一歩移動する（障害物回避スライド＆可愛いトコトコ歩行ポーズ付き）
   * @returns {boolean} 目標へ到達したか
   */
  function stepWalkToward(
    loc,
    destX,
    destZ,
    speed,
    safeDt,
    safeNow,
    stepIntervalMs,
    ignoreObstacleIds = null,
    arrivalDist = 0.004
  ) {
    const dx = destX - curX;
    const dz = destZ - curZ;
    const dist = Math.hypot(dx, dz);
    if (dist <= arrivalDist) {
      curX = destX;
      curZ = destZ;
      return true;
    }

    targetRotY = Math.atan2(dx, dz);
    const yawDelta = angleDiff(curRotY, targetRotY);
    const turnAlpha = 1 - Math.exp(-10.5 * safeDt);
    curRotY += yawDelta * turnAlpha;

    // 大きく旋回中は速度を落として自然なカーブ歩きに
    const alignFactor = Math.max(0.32, Math.cos(yawDelta));
    const step = Math.min(dist, speed * alignFactor * safeDt);
    const rawNextX = curX + (dx / dist) * step;
    const rawNextZ = curZ + (dz / dist) * step;

    if (ignoreObstacleIds === 'none') {
      // 家具手前のスクリプト誘導など完全自由移動が必要な場合
      const b = getBoundsForLocation(loc);
      curX = clamp(rawNextX, b.minX, b.maxX);
      curZ = clamp(rawNextZ, b.minZ, b.maxZ);
    } else {
      // 障害物にめり込まないよう優しく押し出しつつ、引っかかり時は横スライド
      const clamped = clampToSafePoint(loc, rawNextX, rawNextZ, ignoreObstacleIds);
      const moved = Math.hypot(clamped.x - curX, clamped.z - curZ);
      if (moved < step * 0.25 && dist > 0.012) {
        // 障害物正面に突き当たった場合は接線方向へ滑らかに迂回
        const perpX = -dz / dist;
        const perpZ = dx / dist;
        const sideSign = (curX * perpX + (curZ - 0.015) * perpZ) <= 0 ? 1 : -1;
        const slide = clampToSafePoint(
          loc,
          curX + perpX * sideSign * step * 0.85,
          curZ + perpZ * sideSign * step * 0.85,
          ignoreObstacleIds
        );
        curX = slide.x;
        curZ = slide.z;
      } else {
        curX = clamped.x;
        curZ = clamped.z;
      }
    }

    if (safeNow - lastStepSoundMs > stepIntervalMs) {
      lastStepSoundMs = safeNow;
      cb.onStepSound?.();
    }
    return false;
  }

  /**
   * 各行動の初期セットアップを実行
   */
  function startBehavior(nextType, nowMs, loc, energy, isManual = false) {
    // 部屋専用アクションが別ロケーションで呼ばれた場合は安全な代替行動へフォールバック
    let resolved = nextType;
    if (resolved === 'bed_bounce' && loc !== 'room') resolved = 'happy_hop';
    if (resolved === 'plant_sniff' && loc !== 'room') resolved = 'sniff';

    behavior = resolved;
    behaviorStartMs = nowMs;
    phaseStartMs = nowMs;
    pendingStartStamp = false;
    pendingTriggerName = null;
    behaviorForced = isManual;
    triggeredManually = isManual;
    subPhase = 0;
    phaseFlagA = false;
    phaseFlagB = false;
    lastBounceIdx = -1;

    if (resolved === 'walk') {
      const dest = pickSafeWalkTarget(loc, curX, curZ, 0.034);
      targetX = dest.x;
      targetZ = dest.z;
      behaviorEndMs = nowMs + 6500; // 余裕のある到着上限タイムアウト
      nextDecisionMs = nowMs + randRange(3800, 5600);
    } else if (resolved === 'come_here') {
      const clamped = clampToSafePoint(loc, targetX, targetZ);
      targetX = clamped.x;
      targetZ = clamped.z;
      behaviorForced = true;
      behaviorEndMs = nowMs + 5200;
      nextDecisionMs = behaviorEndMs;
      cb.onFX?.('🐾', 47 + Math.random() * 6, 46);
    } else if (resolved === 'sniff') {
      const dur = randRange(2400, 3200);
      behaviorEndMs = nowMs + dur;
      nextDecisionMs = nowMs + randRange(3400, 5000);
      targetRotY = randRange(-0.26, 0.26);

      if (isManual || Math.random() < 0.62) {
        const pool = SNIFF_LINES[loc] || SNIFF_LINES.room;
        const line = pool[Math.floor(Math.random() * pool.length)];
        speakLine(line, nowMs);
      }
    } else if (resolved === 'happy_hop') {
      hopCount = Math.random() < 0.5 ? 2 : 3;
      hopSparkleFired = false;
      const dur = hopCount * 420 + 480;
      behaviorEndMs = nowMs + dur;
      nextDecisionMs = nowMs + randRange(3200, 4800);
      targetRotY = randRange(-0.14, 0.14);

      const emoji = Math.random() < 0.5 ? '🎵' : '✨';
      cb.onFX?.(emoji, 45 + Math.random() * 10, 35 + Math.random() * 8);
    } else if (resolved === 'yawn') {
      behaviorEndMs = nowMs + 2700;
      nextDecisionMs = nowMs + randRange(3600, 5200);
      targetRotY = randRange(-0.12, 0.12);
      if (isManual || Math.random() < 0.65) {
        cb.onFX?.('💤', 50 + Math.random() * 8, 34);
      }
    } else if (resolved === 'camera_peek') {
      // カメラ手前の中央寄りスポットへトコトコ歩み寄ってからドアップ覗き込み！
      const b = getBoundsForLocation(loc);
      targetX = clamp(curX, -0.025, 0.025);
      targetZ = Math.min(0.084, b.maxZ);
      behaviorEndMs = nowMs + 7200; // 移動＋覗き込み全体の安全上限
      nextDecisionMs = behaviorEndMs;
    } else if (resolved === 'bed_bounce') {
      // クッションベッド手前へ移動 → 飛び乗り → 3回ボヨンボヨン → 安全フロアへ着地
      targetX = BED_APPROACH_SPOT.x;
      targetZ = BED_APPROACH_SPOT.z;
      behaviorEndMs = nowMs + 7500;
      nextDecisionMs = behaviorEndMs;
    } else if (resolved === 'plant_sniff') {
      // ロフトを迂回しつつ観葉植物の前 (-0.068, -0.064) へ移動して葉っぱくんくん
      const needsDetour = curX > -0.048 && curZ < -0.036;
      subPhase = needsDetour ? 0 : 1; // 0: ロフト迂回中継点, 1: 植物前へアプローチ, 2: 葉っぱくんくん
      targetX = PLANT_SNIFF_SPOT.x;
      targetZ = PLANT_SNIFF_SPOT.z;
      behaviorEndMs = nowMs + 7600;
      nextDecisionMs = behaviorEndMs;
    } else if (resolved === 'zoomies') {
      // 突然の全力爆走ズーミーズ！現在位置から滑らかに楕円／8の字コースへ合流
      zoomStartX = curX;
      zoomStartZ = curZ;
      zoomDir = Math.random() < 0.5 ? 1 : -1;
      zoomFigure8 = Math.random() < 0.35;
      if (zoomFigure8) {
        zoomAngle0 = Math.asin(clamp(curX / ZOOMIES_RX, -0.95, 0.95));
      } else {
        zoomAngle0 = Math.atan2((curZ - ZOOMIES_CENTER_Z) / ZOOMIES_RZ, curX / ZOOMIES_RX);
      }
      lastZoomFxMs = nowMs;
      behaviorEndMs = nowMs + ZOOMIES_DURATION_SEC * 1000;
      nextDecisionMs = behaviorEndMs + randRange(2000, 3400);
      cb.onFX?.('⚡', 48 + Math.random() * 8, 34 + Math.random() * 6);
      speakLine('⚡ うわーーーっ！全力ズーミーズ！！', nowMs);
    } else if (resolved === 'groom') {
      // 小さく丸まって両手で顔くしゅくしゅ毛づくろい
      targetRotY = randRange(-0.22, 0.22);
      behaviorEndMs = nowMs + 3400;
      nextDecisionMs = behaviorEndMs + randRange(2000, 3500);
      cb.onFX?.('🧼', 46 + Math.random() * 8, 35 + Math.random() * 6);
      speakLine('🧼 おかおくしゅくしゅ…身だしなみ♪', nowMs);
    } else if (resolved === 'tumble') {
      // コテン転び＆ジタバタ起き上がり（約2.95秒の3段アニメーション）
      targetRotY = randRange(-0.20, 0.20);
      behaviorEndMs = nowMs + 2950;
      nextDecisionMs = behaviorEndMs + randRange(2000, 3400);
      cb.onFX?.('💦', 52 + Math.random() * 6, 36);
      speakLine('💦 わわっ！ころんじゃった〜！', nowMs);
    } else if (resolved === 'belly_flop') {
      // 仰向けごろーん＆手足ぷるぷるリラックス（約4.2秒）
      targetRotY = randRange(-0.18, 0.18);
      behaviorEndMs = nowMs + 4200;
      nextDecisionMs = behaviorEndMs + randRange(2200, 3600);
      cb.onFX?.('☁️', 46 + Math.random() * 8, 35 + Math.random() * 6);
      speakLine('☁️ ごろ〜ん…おなか出してリラックス♪', nowMs);
    } else {
      // 'stand': のんびり呼吸＆キョロキョロ待機
      behaviorEndMs = nowMs + randRange(2600, 4400);
      nextDecisionMs = behaviorEndMs;
      targetRotY = randRange(-0.16, 0.16);
      if (energy < 35 && Math.random() < 0.30) {
        speakLine('💤 ふわぁ…そろそろおひるねしたいかも…', nowMs);
      }
    }
  }

  /**
   * 次の自律行動を重み付き確率で自然に選ぶ
   * 元気時（部屋）: walk 26%, sniff 10%, happy_hop 10%, camera_peek 11%, groom 11%,
   *                 belly_flop 9%, tumble 7%, zoomies 8% (energy>35),
   *                 bed_bounce 5% (room), plant_sniff 3% (room)
   * お疲れ時 (energy <= 35): yawn / stand / belly_flop 多めのまったり配分
   */
  function pickNextBehavior(nowMs, loc, energy) {
    // おへや＆元気いっぱいの時は約10%の確率で自発的に回し車ダッシュ
    if (
      loc === 'room' &&
      energy > 42 &&
      nowMs - lastAutoWheelMs > AUTO_WHEEL_COOLDOWN_MS &&
      Math.random() < 0.10
    ) {
      lastAutoWheelMs = nowMs;
      startBehavior('stand', nowMs, loc, energy, false);
      cb.onAutoWheel?.();
      return;
    }

    const isRoom = loc === 'room';
    const pool = [];

    if (energy <= 35) {
      // 眠たい・お疲れ時はあくび・ひと休み・ごろーん中心にのんびり過ごす
      pool.push(['yawn', 22]);
      pool.push(['stand', 14]);
      pool.push(['walk', 18]);
      pool.push(['belly_flop', 14]);
      pool.push(['groom', 12]);
      pool.push(['sniff', 10]);
      pool.push(['camera_peek', 7]);
      if (isRoom) pool.push(['plant_sniff', 3]);
    } else {
      // 通常〜元気時：豊かなペット仕草をバランスよくミックス（部屋内合計 100%）
      pool.push(['walk', 26]);
      pool.push(['sniff', 10]);
      pool.push(['happy_hop', 10]);
      pool.push(['camera_peek', 11]);
      pool.push(['groom', 11]);
      pool.push(['belly_flop', 9]);
      pool.push(['tumble', 7]);
      pool.push(['zoomies', 8]);
      if (isRoom) {
        pool.push(['bed_bounce', 5]);
        pool.push(['plant_sniff', 3]);
      }
    }

    let totalWeight = 0;
    for (let i = 0; i < pool.length; i++) totalWeight += pool[i][1];

    let chosen = 'stand';
    for (let attempt = 0; attempt < 4; attempt++) {
      let r = Math.random() * totalWeight;
      chosen = pool[pool.length - 1][0];
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i][1];
        if (r <= 0) {
          chosen = pool[i][0];
          break;
        }
      }
      // おさんぽ以外の特徴的な仕草は2回連続にならないよう避ける
      if (chosen === 'walk' || chosen !== lastPickedBehavior) break;
    }

    lastPickedBehavior = chosen;
    startBehavior(chosen, nowMs, loc, energy, false);
  }

  /** 今すぐランダムな安全地点へおさんぽ開始（既存API互換） */
  function forceWalkNow(location) {
    const loc = location || lastLocation || 'room';
    lastLocation = loc;
    const dest = pickSafeWalkTarget(loc, curX, curZ, 0.042);
    targetX = dest.x;
    targetZ = dest.z;
    behavior = 'walk';
    lastPickedBehavior = 'walk';
    behaviorForced = true;
    triggeredManually = true;
    pendingTriggerName = null;
    pendingStartStamp = true;
    cb.onFX?.('🐾', 47 + Math.random() * 6, 46);
  }

  /**
   * タップした床の座標 (x, z) へ「はーい！」と全力で駆け寄る（Tap-to-come）
   */
  function walkToPoint(x, z, location) {
    const loc = location || lastLocation || 'room';
    lastLocation = loc;
    const safe = clampToSafePoint(loc, x, z);
    targetX = safe.x;
    targetZ = safe.z;
    behavior = 'come_here';
    lastPickedBehavior = 'come_here';
    subPhase = 0; // 0: 駆け寄り中, 1: 到着ミニジャンプ
    phaseFlagA = false;
    phaseFlagB = false;
    behaviorForced = true;
    triggeredManually = true;
    pendingTriggerName = null;
    pendingStartStamp = true;
    return { x: safe.x, z: safe.z };
  }

  /**
   * 指定した可愛い仕草を即座にトリガーする（UIボタン・インタラクション連携用）
   */
  function triggerBehavior(name, location) {
    if (!name || !VALID_BEHAVIORS.has(name)) return false;
    const loc = location || lastLocation || 'room';
    lastLocation = loc;

    let resolved = name;
    if (resolved === 'bed_bounce' && loc !== 'room') resolved = 'happy_hop';
    if (resolved === 'plant_sniff' && loc !== 'room') resolved = 'sniff';

    if (resolved === 'come_here') {
      walkToPoint(clamp(curX, -0.02, 0.02), 0.055, loc);
      return true;
    }

    behavior = resolved;
    lastPickedBehavior = resolved;
    behaviorForced = true;
    triggeredManually = true;
    pendingTriggerName = resolved;
    pendingStartStamp = true;
    return true;
  }

  /** 現在の3D座標・向き・実行中ビヘイビアを取得 */
  function getPosition() {
    return {
      x: curX,
      y: lastBaseY + smooth.yOffset,
      z: curZ,
      rotY: curRotY,
      behavior,
    };
  }

  /** 中央基準位置へリセット（食事・睡眠・撮影モード切替時など） */
  function resetToCenter(basePos) {
    const bx = basePos && Number.isFinite(basePos.x) ? basePos.x : lastBaseX;
    const by = basePos && Number.isFinite(basePos.y) ? basePos.y : lastBaseY;
    const bz = basePos && Number.isFinite(basePos.z) ? basePos.z : lastBaseZ;

    lastBaseX = bx;
    lastBaseY = by;
    lastBaseZ = bz;
    curX = bx;
    curZ = bz;
    targetX = bx;
    targetZ = bz;
    targetRotY = 0;
    behavior = 'stand';
    subPhase = 0;
    phaseFlagA = false;
    phaseFlagB = false;
    behaviorForced = false;
    triggeredManually = false;
    pendingTriggerName = null;
    pendingStartStamp = true;
    initialized = true;

    // 転び・ごろーん・ベッド飛び乗り直後の姿勢残りを綺麗に初期姿勢へ戻す
    smooth.yOffset = 0;
    smooth.rotX = 0;
    smooth.rotZ = 0;
    smooth.scaleX = 1;
    smooth.scaleY = 1;
    smooth.scaleZ = 1;
    smooth.headRoundCompY = 1;
    smooth.targetPuff = 0;
    smooth.hug = 0;
  }

  function tick(nowMs, dt, ctx = {}) {
    const safeNow = Number.isFinite(nowMs) ? nowMs : 0;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.08);
    const t = safeNow * 0.001;

    const loc = ctx.location || lastLocation || 'room';
    const energy = Number.isFinite(ctx.energy) ? ctx.energy : 80;
    const hunger = Number.isFinite(ctx.hunger) ? ctx.hunger : 80;
    const bp = ctx.basePos;
    const baseX = bp && Number.isFinite(bp.x) ? bp.x : lastBaseX;
    const baseY = bp && Number.isFinite(bp.y) ? bp.y : lastBaseY;
    const baseZ = bp && Number.isFinite(bp.z) ? bp.z : lastBaseZ;

    lastBaseX = baseX;
    lastBaseY = baseY;
    lastBaseZ = baseZ;

    if (!initialized) {
      initialized = true;
      curX = baseX;
      curZ = baseZ;
      targetX = baseX;
      targetZ = baseZ;
      lastLocation = loc;
      lastTickMs = safeNow;
      lastAutoWheelMs = safeNow - 12000; // 開始後しばらくまったりしてから自発回し車を許可
      behaviorStartMs = safeNow;
      phaseStartMs = safeNow;
      behaviorEndMs = safeNow + randRange(2200, 3600);
      nextDecisionMs = behaviorEndMs;
    }

    // forceWalkNow / walkToPoint / triggerBehavior / resetToCenter からの遅延開始処理
    if (pendingStartStamp) {
      pendingStartStamp = false;
      if (pendingTriggerName) {
        const trig = pendingTriggerName;
        pendingTriggerName = null;
        startBehavior(trig, safeNow, loc, energy, true);
      } else if (behavior === 'come_here') {
        startBehavior('come_here', safeNow, loc, energy, true);
      } else if (behavior === 'walk') {
        behaviorStartMs = safeNow;
        phaseStartMs = safeNow;
        behaviorEndMs = safeNow + 6500;
        nextDecisionMs = safeNow + randRange(3600, 5500);
      } else {
        behaviorStartMs = safeNow;
        phaseStartMs = safeNow;
        behaviorEndMs = safeNow + randRange(2200, 3600);
        nextDecisionMs = behaviorEndMs;
      }
    }

    // 他のアクティビティ（食事・睡眠等）から長時間ぶりに復帰した場合はタイマーを自然リセット
    if (safeNow - lastTickMs > 1500 && !behaviorForced) {
      behaviorStartMs = safeNow;
      phaseStartMs = safeNow;
      if (behavior !== 'walk' && behavior !== 'come_here') {
        finishToStand(safeNow, 1800, 3000);
      } else {
        behaviorEndMs = safeNow + 5500;
      }
    }
    lastTickMs = safeNow;

    // おでかけ先（room / cafe / meadow）が切り替わった場合は安全範囲へクランプ
    if (loc !== lastLocation) {
      lastLocation = loc;
      const safeCur = clampToSafePoint(loc, curX, curZ);
      curX = safeCur.x;
      curZ = safeCur.z;

      // 部屋専用アクション中に別ロケーションへ移動した場合は安全に立ち姿へ戻す
      if ((behavior === 'bed_bounce' || behavior === 'plant_sniff') && loc !== 'room') {
        finishToStand(safeNow, 1800, 3000);
      } else if (!behaviorForced) {
        targetX = curX;
        targetZ = curZ;
        if (behavior === 'walk' || behavior === 'camera_peek') {
          finishToStand(safeNow, 1800, 3000);
        }
      } else if (behavior === 'walk' || behavior === 'come_here') {
        const safeDst = clampToSafePoint(loc, targetX, targetZ);
        targetX = safeDst.x;
        targetZ = safeDst.z;
      }
    }

    // 待機中の次の自律行動決定・単発行動の終了判定
    if (behavior === 'stand' && safeNow >= nextDecisionMs) {
      pickNextBehavior(safeNow, loc, energy);
    } else if (
      (behavior === 'sniff' ||
        behavior === 'happy_hop' ||
        behavior === 'yawn' ||
        behavior === 'groom' ||
        behavior === 'tumble' ||
        behavior === 'belly_flop') &&
      safeNow >= behaviorEndMs
    ) {
      finishToStand(safeNow, 2000, 3600);
    }

    // 今フレームの目標ポーズ初期値（すべて自然なデフォルトへ）
    let yOffset = 0;
    let rotX = 0;
    let rotZ = 0;
    let headPitch = 0;
    let headYaw = 0;
    let headRoll = 0;
    let armRX = -0.04;
    let armRY = 0;
    let armRZ = -0.04;
    let armLX = -0.04;
    let armLY = 0;
    let armLZ = 0.04;
    let footRX = 0;
    let footLX = 0;
    let mouthOpen = hunger < 35 ? 0.42 : 0.22;
    let squint = energy < 30 ? 0.30 : 0;
    let noseTwitch = 0.14 * Math.sin(t * 6.5);
    let walking = false;
    let scaleX = 1;
    let scaleY = 1;
    let scaleZ = 1;
    let headRoundCompY = 1;
    let targetPuff = 0;
    let hug = 0;

    const elapsedSec = Math.max(0, (safeNow - behaviorStartMs) * 0.001);
    const phaseSec = Math.max(0, (safeNow - phaseStartMs) * 0.001);

    // ------------------------------------------------------------------------
    // 各ビヘイビアごとの3Dモーション＆表情生成
    // ------------------------------------------------------------------------
    if (behavior === 'walk') {
      // 通常のおさんぽトコトコ歩き（障害物回避あり）
      const dist = Math.hypot(targetX - curX, targetZ - curZ);
      if (dist > 0.0035 && safeNow < behaviorEndMs) {
        walking = true;
        stepWalkToward(loc, targetX, targetZ, WALK_SPEED, safeDt, safeNow, STEP_SOUND_INTERVAL_MS);

        const wSin = Math.sin(t * 14);
        const wCosAbs = Math.abs(Math.cos(t * 14));

        yOffset = 0.0032 * wCosAbs;
        rotX = 0.065;
        rotZ = 0.09 * wSin;
        headPitch = -0.03 + 0.03 * wCosAbs;
        headYaw = 0.055 * wSin;
        headRoll = -0.05 * wSin;

        footRX = 0.55 * wSin;
        footLX = -0.55 * wSin;
        armRX = -0.42 * wSin;
        armLX = 0.42 * wSin;
        armRZ = -0.10;
        armLZ = 0.10;

        mouthOpen = hunger < 35 ? 0.36 : 0.24;
        squint = 0.12;
        noseTwitch = 0.35 * Math.sin(t * 22);
      } else {
        if (dist <= 0.0035) {
          curX = targetX;
          curZ = targetZ;
        }
        finishToStand(safeNow, 2600, 4600);
      }
    } else if (behavior === 'come_here') {
      // タップした場所へ元気に駆け寄り → 到着時にミニジャンプ＆「はーい！よんだ〜？♪」
      if (subPhase === 0) {
        const dist = Math.hypot(targetX - curX, targetZ - curZ);
        if (dist > 0.004 && safeNow < behaviorEndMs) {
          walking = true;
          stepWalkToward(
            loc,
            targetX,
            targetZ,
            COME_HERE_SPEED,
            safeDt,
            safeNow,
            COME_STEP_INTERVAL_MS
          );

          // 嬉しい高速トコトコ走り
          const rSin = Math.sin(t * 22);
          const rCosAbs = Math.abs(Math.cos(t * 22));
          yOffset = 0.0044 * rCosAbs;
          rotX = 0.12;
          rotZ = 0.11 * rSin;
          scaleX = 0.97 + 0.03 * rCosAbs;
          scaleY = 0.97 + 0.04 * rCosAbs;
          scaleZ = 1.04;

          headPitch = -0.06 + 0.04 * rCosAbs;
          headYaw = 0.06 * rSin;
          headRoll = -0.06 * rSin;

          footRX = 0.72 * rSin;
          footLX = -0.72 * rSin;
          armRX = -0.56 * rSin - 0.12;
          armLX = 0.56 * rSin - 0.12;
          armRZ = -0.14;
          armLZ = 0.14;

          mouthOpen = 0.44 + 0.12 * rCosAbs;
          squint = 0.16;
          noseTwitch = 0.55 * Math.sin(t * 32);
        } else {
          // 到着！カメラのほうを向いて喜びミニホップ開始
          if (dist <= 0.004) {
            curX = targetX;
            curZ = targetZ;
          }
          subPhase = 1;
          phaseStartMs = safeNow;
          targetRotY = randRange(-0.12, 0.12);
          cb.onFX?.('✨', 46 + Math.random() * 8, 34 + Math.random() * 6);
          speakLine('🐾 はーい！よんだ〜？♪', safeNow, { shortCooldown: true });
        }
      } else {
        // 到着時のうれしいミニホップ（0.64秒）
        const turnAlpha = 1 - Math.exp(-8.5 * safeDt);
        curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

        const hopDur = 0.64;
        if (phaseSec < hopDur) {
          const u = phaseSec / hopDur;
          const arc = Math.sin(u * Math.PI);
          yOffset = 0.016 * arc;
          scaleX = 1.0 - 0.08 * arc + 0.06 * (1 - arc);
          scaleY = 1.0 + 0.12 * arc - 0.07 * (1 - arc);
          scaleZ = 1.0 - 0.04 * arc;
          headRoundCompY = 1.0 + 0.04 * (1 - arc);

          rotX = -0.07 * arc;
          rotZ = 0.08 * Math.sin(u * Math.PI * 2);
          headPitch = -0.14 * arc;
          headRoll = 0.12 * Math.sin(u * Math.PI * 2);

          armRX = -0.25 - 0.62 * arc;
          armLX = -0.25 - 0.62 * arc;
          armRZ = -0.16 - 0.42 * arc;
          armLZ = 0.16 + 0.42 * arc;
          footRX = 0.28 * arc;
          footLX = 0.28 * arc;

          mouthOpen = 0.46 + 0.28 * arc;
          squint = 0.30 + 0.46 * arc;
          noseTwitch = 0.40 * Math.sin(t * 24);
        } else {
          finishToStand(safeNow, 2600, 4400);
        }
      }
    } else if (behavior === 'camera_peek') {
      // 👀 ドアップ覗き込み：カメラ手前までトコトコ歩いて画面をジーッと覗き込む！
      if (subPhase === 0) {
        const dist = Math.hypot(targetX - curX, targetZ - curZ);
        if (dist > 0.004 && phaseSec < 3.0) {
          walking = true;
          stepWalkToward(loc, targetX, targetZ, APPROACH_SPEED, safeDt, safeNow, 195);

          const wSin = Math.sin(t * 16);
          const wCosAbs = Math.abs(Math.cos(t * 16));
          yOffset = 0.0034 * wCosAbs;
          rotX = 0.08;
          rotZ = 0.09 * wSin;
          headPitch = -0.05;
          headRoll = -0.05 * wSin;
          footRX = 0.58 * wSin;
          footLX = -0.58 * wSin;
          armRX = -0.44 * wSin;
          armLX = 0.44 * wSin;
          armRZ = -0.10;
          armLZ = 0.10;
          mouthOpen = 0.26;
          noseTwitch = 0.45 * Math.sin(t * 28);
        } else {
          // 画面前へ到着 → ドアップ覗き込みフェーズ開始！
          if (dist <= 0.004) {
            curX = targetX;
            curZ = targetZ;
          }
          subPhase = 1;
          phaseStartMs = safeNow;
          targetRotY = 0; // カメラ正面をまっすぐ向く
          cb.onFX?.('👀', 47 + Math.random() * 6, 32 + Math.random() * 6);
          speakLine('👀 ねえねえ！なにしてるの〜？', safeNow);
        }
      } else {
        // カメラ正面で首を左右に交互に傾げながら鼻ひくひく覗き込み（3.2秒）
        targetRotY = 0;
        const turnAlpha = 1 - Math.exp(-8.5 * safeDt);
        curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

        if (phaseSec < 3.2) {
          yOffset = 0.0020 + 0.0014 * Math.sin(phaseSec * 4.2);
          rotX = 0.14 + 0.02 * Math.sin(phaseSec * 2.6);
          rotZ = 0.03 * Math.sin(phaseSec * 2.1);
          scaleX = 0.98;
          scaleY = 1.03;
          scaleZ = 1.02;

          // 左右に首をコテン・コテンと交互に可愛く傾げる
          headRoll = 0.25 * Math.tanh(2.4 * Math.sin(phaseSec * 2.2));
          headPitch = -0.09 + 0.04 * Math.sin(phaseSec * 3.4);
          headYaw = 0.08 * Math.sin(phaseSec * 1.9);

          // 画面のガラスに両手をぺたっと寄せるような仕草
          armRX = -0.46 + 0.07 * Math.sin(phaseSec * 6.5);
          armRY = 0.26;
          armRZ = -0.14;
          armLX = -0.46 - 0.07 * Math.sin(phaseSec * 6.5);
          armLY = -0.26;
          armLZ = 0.14;
          hug = 0.36;

          mouthOpen = 0.26 + 0.08 * Math.abs(Math.sin(phaseSec * 7.5));
          squint = 0.0; // きらきら真ん丸おめめ！
          noseTwitch = Math.sin(t * 44);
        } else {
          finishToStand(safeNow, 2200, 3800);
        }
      }
    } else if (behavior === 'bed_bounce') {
      // 🛏️ クッションベッド飛び乗り＆トランポリン3連ボヨンボヨン（おへや限定）
      if (subPhase === 0) {
        // Phase 0: ベッド手前 (0.058, -0.016) までワクワク歩み寄り
        const dist = Math.hypot(BED_APPROACH_SPOT.x - curX, BED_APPROACH_SPOT.z - curZ);
        if (dist > 0.004 && phaseSec < 3.2) {
          walking = true;
          const ignoreBed = new Set(['bed']);
          stepWalkToward(
            loc,
            BED_APPROACH_SPOT.x,
            BED_APPROACH_SPOT.z,
            APPROACH_SPEED,
            safeDt,
            safeNow,
            195,
            ignoreBed
          );

          const wSin = Math.sin(t * 16);
          const wCosAbs = Math.abs(Math.cos(t * 16));
          yOffset = 0.0034 * wCosAbs;
          rotX = 0.08;
          rotZ = 0.09 * wSin;
          footRX = 0.58 * wSin;
          footLX = -0.58 * wSin;
          armRX = -0.44 * wSin;
          armLX = 0.44 * wSin;
          armRZ = -0.10;
          armLZ = 0.10;
          mouthOpen = 0.34;
          squint = 0.15;
          noseTwitch = 0.40 * Math.sin(t * 26);
        } else {
          leapStartX = curX;
          leapStartZ = curZ;
          subPhase = 1;
          phaseStartMs = safeNow;
          cb.onStepSound?.();
        }
      } else if (subPhase === 1) {
        // Phase 1: クッションベッド中央 (0.102, baseY + 0.025, -0.018) へ大きくジャンプ！
        const leapDur = 0.48;
        const u = clamp(phaseSec / leapDur, 0, 1);
        const eu = u * u * (3 - 2 * u);
        const arc = Math.sin(u * Math.PI);

        curX = leapStartX + (BED_CENTER_SPOT.x - leapStartX) * eu;
        curZ = leapStartZ + (BED_CENTER_SPOT.z - leapStartZ) * eu;
        targetRotY = Math.atan2(BED_CENTER_SPOT.x - leapStartX, BED_CENTER_SPOT.z - leapStartZ);
        curRotY += angleDiff(curRotY, targetRotY) * (1 - Math.exp(-12 * safeDt));

        yOffset = 0.025 * eu + 0.024 * arc;
        scaleX = 1.0 - 0.09 * arc;
        scaleY = 1.0 + 0.14 * arc;
        scaleZ = 1.0 - 0.06 * arc;
        rotX = -0.12 * arc;
        headPitch = -0.15 * arc;

        armRX = -0.76 * arc;
        armLX = -0.76 * arc;
        armRZ = -0.44 * arc;
        armLZ = 0.44 * arc;
        footRX = 0.38 * arc;
        footLX = 0.38 * arc;
        mouthOpen = 0.52;
        squint = 0.25;

        if (u >= 1) {
          curX = BED_CENTER_SPOT.x;
          curZ = BED_CENTER_SPOT.z;
          subPhase = 2;
          phaseStartMs = safeNow;
          lastBounceIdx = -1;
          cb.onFX?.('🎵', 58 + Math.random() * 6, 32);
          speakLine('🛏️ ふわふわベッドでボヨンボヨン〜♪', safeNow);
        }
      } else if (subPhase === 2) {
        // Phase 2: ベッド上で3回のトランポリン・ボヨンボヨンジャンプ！
        curX = BED_CENTER_SPOT.x;
        curZ = BED_CENTER_SPOT.z;
        targetRotY = -0.28; // ベッドの向きに合わせて少しカメラ側を向く
        curRotY += angleDiff(curRotY, targetRotY) * (1 - Math.exp(-7.5 * safeDt));

        const bounceDur = 0.56;
        const totalBounces = 3;
        const totalDur = bounceDur * totalBounces;

        if (phaseSec < totalDur) {
          const bIdx = Math.min(totalBounces - 1, Math.floor(phaseSec / bounceDur));
          const bp = (phaseSec % bounceDur) / bounceDur;
          const tiltSign = bIdx % 2 === 0 ? 1 : -1;

          if (bIdx !== lastBounceIdx) {
            lastBounceIdx = bIdx;
            cb.onStepSound?.();
            if (bIdx >= 1) {
              cb.onFX?.(bIdx === 1 ? '✨' : '🎵', 56 + Math.random() * 8, 28 + Math.random() * 6);
            }
          }

          if (bp < 0.22) {
            // ふかふかクッションに沈み込む弾力スクイッシュ
            const sq = Math.sin((bp / 0.22) * Math.PI);
            yOffset = 0.025 - 0.004 * sq;
            scaleX = 1.0 + 0.16 * sq;
            scaleY = 1.0 - 0.18 * sq;
            scaleZ = 1.0 + 0.12 * sq;
            headRoundCompY = 1.0 + 0.10 * sq;
            rotX = 0.06 * sq;
            armRX = -0.22;
            armLX = -0.22;
            armRZ = -0.20;
            armLZ = 0.20;
            mouthOpen = 0.44;
            squint = 0.48;
          } else {
            // ふわふわ高く弾むボヨン弧（yOffset = 0.025 + 0.018 * bounceArc）
            const u = (bp - 0.22) / 0.78;
            const bounceArc = Math.sin(u * Math.PI);
            yOffset = 0.025 + 0.018 * bounceArc;
            scaleX = 1.0 - 0.11 * bounceArc;
            scaleY = 1.0 + 0.15 * bounceArc;
            scaleZ = 1.0 - 0.06 * bounceArc;
            headRoundCompY = 1.0 - 0.05 * bounceArc;

            rotX = -0.10 * bounceArc;
            rotZ = 0.12 * tiltSign * bounceArc;
            headPitch = -0.16 * bounceArc;
            headRoll = 0.14 * tiltSign * bounceArc;

            armRX = -0.26 - 0.72 * bounceArc;
            armLX = -0.26 - 0.72 * bounceArc;
            armRZ = -0.18 - 0.48 * bounceArc;
            armLZ = 0.18 + 0.48 * bounceArc;
            footRX = 0.38 * bounceArc;
            footLX = 0.38 * bounceArc;

            mouthOpen = 0.50 + 0.34 * bounceArc;
            squint = 0.35 + 0.55 * bounceArc;
            noseTwitch = 0.35 * Math.sin(t * 22);
          }
        } else {
          // 3回弾み終わったら安全なフロア (0.052, 0.005) へぴょんと降りる
          subPhase = 3;
          phaseStartMs = safeNow;
          cb.onStepSound?.();
        }
      } else {
        // Phase 3: ベッドから安全フロア (0.052, 0.005) へ優しく着地ジャンプ
        const hopOffDur = 0.52;
        const u = clamp(phaseSec / hopOffDur, 0, 1);
        const eu = u * u * (3 - 2 * u);
        const arc = Math.sin(u * Math.PI);

        curX = BED_CENTER_SPOT.x + (BED_DISMOUNT_SPOT.x - BED_CENTER_SPOT.x) * eu;
        curZ = BED_CENTER_SPOT.z + (BED_DISMOUNT_SPOT.z - BED_CENTER_SPOT.z) * eu;
        targetRotY = Math.atan2(
          BED_DISMOUNT_SPOT.x - BED_CENTER_SPOT.x,
          BED_DISMOUNT_SPOT.z - BED_CENTER_SPOT.z
        );
        curRotY += angleDiff(curRotY, targetRotY) * (1 - Math.exp(-10 * safeDt));

        yOffset = 0.025 * (1 - eu) + 0.020 * arc;

        if (u > 0.82) {
          // 着地時のふわっとクッション吸収
          const land = Math.sin(((u - 0.82) / 0.18) * Math.PI);
          scaleX = 1.0 + 0.10 * land;
          scaleY = 1.0 - 0.12 * land;
          scaleZ = 1.0 + 0.08 * land;
          headRoundCompY = 1.0 + 0.06 * land;
        } else {
          scaleX = 1.0 - 0.07 * arc;
          scaleY = 1.0 + 0.10 * arc;
          scaleZ = 1.0 - 0.04 * arc;
        }

        armRX = -0.58 * arc;
        armLX = -0.58 * arc;
        armRZ = -0.34 * arc;
        armLZ = 0.34 * arc;
        footRX = 0.25 * arc;
        footLX = 0.25 * arc;
        mouthOpen = 0.38;
        squint = 0.36;

        if (u >= 1) {
          curX = BED_DISMOUNT_SPOT.x;
          curZ = BED_DISMOUNT_SPOT.z;
          cb.onStepSound?.();
          finishToStand(safeNow, 2200, 3800);
        }
      }
    } else if (behavior === 'plant_sniff') {
      // 🌿 観葉植物くんくん（おへや限定）：植物前へ歩いて葉っぱのにおいをクンクン！
      if (subPhase === 0) {
        // Phase 0: ロフトの手前を通る迂回中継点へ（ロフト横断を防止）
        const distMid = Math.hypot(PLANT_APPROACH_MID.x - curX, PLANT_APPROACH_MID.z - curZ);
        if (distMid > 0.008 && phaseSec < 2.2) {
          walking = true;
          stepWalkToward(
            loc,
            PLANT_APPROACH_MID.x,
            PLANT_APPROACH_MID.z,
            APPROACH_SPEED,
            safeDt,
            safeNow,
            205
          );
          const wSin = Math.sin(t * 15);
          const wCosAbs = Math.abs(Math.cos(t * 15));
          yOffset = 0.003 * wCosAbs;
          rotX = 0.065;
          rotZ = 0.085 * wSin;
          footRX = 0.55 * wSin;
          footLX = -0.55 * wSin;
          armRX = -0.42 * wSin;
          armLX = 0.42 * wSin;
          armRZ = -0.10;
          armLZ = 0.10;
        } else {
          subPhase = 1;
          phaseStartMs = safeNow;
        }
      } else if (subPhase === 1) {
        // Phase 1: 観葉植物前 (-0.068, -0.064) へアプローチ
        const dist = Math.hypot(PLANT_SNIFF_SPOT.x - curX, PLANT_SNIFF_SPOT.z - curZ);
        if (dist > 0.004 && phaseSec < 3.0) {
          walking = true;
          // 植物前の狭いコーナーへ滑らかに入れるよう wheel/loft 干渉を一時緩和
          stepWalkToward(
            loc,
            PLANT_SNIFF_SPOT.x,
            PLANT_SNIFF_SPOT.z,
            APPROACH_SPEED * 0.92,
            safeDt,
            safeNow,
            210,
            'none'
          );
          const wSin = Math.sin(t * 15);
          const wCosAbs = Math.abs(Math.cos(t * 15));
          yOffset = 0.003 * wCosAbs;
          rotX = 0.065;
          rotZ = 0.085 * wSin;
          footRX = 0.55 * wSin;
          footLX = -0.55 * wSin;
          armRX = -0.42 * wSin;
          armLX = 0.42 * wSin;
          armRZ = -0.10;
          armLZ = 0.10;
        } else {
          if (dist <= 0.004) {
            curX = PLANT_SNIFF_SPOT.x;
            curZ = PLANT_SNIFF_SPOT.z;
          }
          subPhase = 2;
          phaseStartMs = safeNow;
          phaseFlagA = false;
          cb.onFX?.('🌿', 34 + Math.random() * 6, 36 + Math.random() * 6);
          speakLine('🌿 葉っぱさん元気かな？くんくん…', safeNow);
        }
      } else {
        // Phase 2: 鉢植え (-0.095, -0.108) のほうを向いて嬉しそうに葉っぱをクンクン（2.9秒）
        targetRotY = Math.atan2(PLANT_POS.x - curX, PLANT_POS.z - curZ);
        const turnAlpha = 1 - Math.exp(-7.0 * safeDt);
        curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

        if (phaseSec < 2.9) {
          if (phaseSec > 1.45 && !phaseFlagA) {
            phaseFlagA = true;
            cb.onFX?.('✨', 36 + Math.random() * 6, 32 + Math.random() * 6);
          }
          yOffset = 0.0018 + 0.0012 * Math.sin(phaseSec * 5.2);
          rotX = 0.16 + 0.03 * Math.sin(phaseSec * 4.4);
          rotZ = 0.03 * Math.sin(phaseSec * 2.8);
          headPitch = -0.04 + 0.075 * Math.sin(phaseSec * 7.6);
          headYaw = 0.22 * Math.sin(phaseSec * 2.8);
          headRoll = 0.10 * Math.sin(phaseSec * 2.2);

          armRX = -0.34;
          armRY = 0.18;
          armRZ = -0.08;
          armLX = -0.34;
          armLY = -0.18;
          armLZ = 0.08;

          mouthOpen = 0.20 + 0.08 * Math.abs(Math.sin(phaseSec * 10));
          squint = 0.26;
          noseTwitch = Math.sin(t * 40);
        } else {
          finishToStand(safeNow, 2100, 3600);
        }
      }
    } else if (behavior === 'zoomies') {
      // ⚡ 突然の全力爆走ズーミーズ！安全な楕円／8の字ループを約4.2秒猛ダッシュ！
      if (elapsedSec < ZOOMIES_DURATION_SEC) {
        walking = true;
        // 走り出しの加速＆終わりのブレーキ減速で生き物らしい緩急を演出
        const rampIn = smoothstep(0, 0.35, elapsedSec);
        const rampOut = 1 - smoothstep(ZOOMIES_DURATION_SEC - 0.45, ZOOMIES_DURATION_SEC, elapsedSec);
        const speedEnv = Math.max(0.25, rampIn * rampOut);
        const mergeAlpha = smoothstep(0, 0.45, elapsedSec);

        const prevX = curX;
        const prevZ = curZ;

        let loopX = 0;
        let loopZ = ZOOMIES_CENTER_Z;
        let vx = 0;
        let vz = 0;
        let ax = 0;
        let az = 0;

        if (zoomFigure8) {
          // 8の字リサージュ曲線（楕円と同じ爆走スピード感に調整）
          const w = ZOOMIES_OMEGA * 0.72 * zoomDir;
          const th = zoomAngle0 + w * elapsedSec;
          const rz8 = ZOOMIES_RZ * 0.85;
          loopX = ZOOMIES_RX * Math.sin(th);
          loopZ = ZOOMIES_CENTER_Z + rz8 * Math.sin(2 * th);
          vx = ZOOMIES_RX * w * Math.cos(th);
          vz = rz8 * 2 * w * Math.cos(2 * th);
          ax = -ZOOMIES_RX * w * w * Math.sin(th);
          az = -rz8 * 4 * w * w * Math.sin(2 * th);
        } else {
          // 安全な楕円周回コース（rx = 0.062, rz = 0.050, centerZ = 0.014, ~3.4 rad/s）
          const w = ZOOMIES_OMEGA * zoomDir;
          const th = zoomAngle0 + w * elapsedSec;
          loopX = ZOOMIES_RX * Math.cos(th);
          loopZ = ZOOMIES_CENTER_Z + ZOOMIES_RZ * Math.sin(th);
          vx = -ZOOMIES_RX * w * Math.sin(th);
          vz = ZOOMIES_RZ * w * Math.cos(th);
          ax = -ZOOMIES_RX * w * w * Math.cos(th);
          az = -ZOOMIES_RZ * w * w * Math.sin(th);
        }

        // 開始地点からコース上へワープ無しで滑らかに合流
        curX = zoomStartX + (loopX - zoomStartX) * mergeAlpha;
        curZ = zoomStartZ + (loopZ - zoomStartZ) * mergeAlpha;

        const moveDx = curX - prevX;
        const moveDz = curZ - prevZ;
        if (Math.hypot(moveDx, moveDz) > 1e-5) {
          targetRotY = Math.atan2(moveDx, moveDz);
        } else {
          targetRotY = Math.atan2(vx, vz);
        }
        curRotY += angleDiff(curRotY, targetRotY) * (1 - Math.exp(-16 * safeDt));

        // 旋回曲率から物理的に自然な内傾きバンク角（rotZ）を計算
        const speedMag = Math.hypot(vx, vz) + 1e-4;
        const signedCurvature = (vx * az - vz * ax) / (speedMag * speedMag * speedMag);
        const bankLean = clamp(signedCurvature * 0.016, -0.28, 0.28) * speedEnv;

        // 超高速パタパタ手足＆弾み（Math.sin(t * 32)）
        const stride = Math.sin(t * 32);
        const bounce = Math.abs(Math.cos(t * 32));

        yOffset = 0.0056 * bounce * speedEnv;
        rotX = 0.24 * speedEnv;
        rotZ = bankLean + 0.07 * stride * speedEnv;
        scaleX = 0.94 + 0.04 * bounce;
        scaleY = 0.94 + 0.05 * bounce;
        scaleZ = 1.07;

        headPitch = -0.14 + 0.05 * bounce;
        headYaw = -bankLean * 0.45;
        headRoll = bankLean * 0.5 + 0.08 * stride;

        armRX = -0.58 + 0.72 * stride;
        armLX = -0.58 - 0.72 * stride;
        armRZ = -0.22;
        armLZ = 0.22;
        footRX = 0.84 * stride;
        footLX = -0.84 * stride;

        mouthOpen = 0.68 + 0.22 * bounce; // 全開キラキラ笑顔！
        squint = 0.16;
        noseTwitch = Math.sin(t * 48);

        // 爆走足音＆定期的な ⚡ / 💨 エフェクト
        if (safeNow - lastStepSoundMs > ZOOMIES_STEP_INTERVAL_MS) {
          lastStepSoundMs = safeNow;
          cb.onStepSound?.();
        }
        if (safeNow - lastZoomFxMs > 460) {
          lastZoomFxMs = safeNow;
          const fx = Math.random() < 0.5 ? '⚡' : '💨';
          cb.onFX?.(fx, 38 + Math.random() * 24, 34 + Math.random() * 14);
        }
      } else {
        finishToStand(safeNow, 2200, 3800);
      }
    } else if (behavior === 'groom') {
      // 🧼 顔くしゅくしゅ毛づくろい：小さく丸まって両手で交互にほっぺを高速こすり！
      const turnAlpha = 1 - Math.exp(-5.5 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      if (elapsedSec > 2.75 && !phaseFlagA) {
        phaseFlagA = true;
        cb.onFX?.('✨', 46 + Math.random() * 8, 33);
      }

      const pulse = Math.sin(t * 14);
      const rubA = Math.sin(t * 28);
      const rubB = Math.cos(t * 28);

      // コンパクトな丸まり姿勢（頭は丸みをキープ）
      scaleX = 0.88 + 0.015 * pulse;
      scaleY = 0.82 - 0.015 * pulse;
      scaleZ = 0.90;
      headRoundCompY = 1.07;

      yOffset = 0.0008 * Math.abs(pulse);
      rotX = 0.14 + 0.02 * pulse;
      rotZ = 0.025 * Math.sin(t * 7);

      // 両手をほっぺ・顔の前までギュッと寄せて高速交互くしゅくしゅ！
      hug = 0.92;
      armRX = -0.68 + 0.24 * rubA;
      armRY = 0.72 + 0.12 * rubB;
      armRZ = -0.38 - 0.08 * rubA;
      armLX = -0.68 - 0.24 * rubA;
      armLY = -0.72 - 0.12 * rubB;
      armLZ = 0.38 + 0.08 * rubA;

      headPitch = 0.12 + 0.06 * pulse;
      headYaw = 0.08 * Math.sin(t * 7);
      headRoll = 0.10 * pulse;

      mouthOpen = 0.14 + 0.06 * Math.abs(Math.sin(t * 18));
      squint = 0.65; // ご満悦うっとり目
      targetPuff = 0.18;
      noseTwitch = 0.55 * Math.sin(t * 32);
    } else if (behavior === 'tumble') {
      // 🌀 コテン転び＆ジタバタ起き上がり
      const turnAlpha = 1 - Math.exp(-5.0 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      if (elapsedSec < 0.42) {
        // Phase 0: つまずいてコテンッと横倒し（rotZ -> 1.38 rad, yOffset -> 0.018）
        const u = clamp(elapsedSec / 0.42, 0, 1);
        const fall = 1 - (1 - u) * (1 - u);
        rotZ = 1.38 * fall;
        yOffset = 0.018 * fall + 0.006 * Math.sin(u * Math.PI);
        rotX = 0.08 * Math.sin(u * Math.PI);
        scaleX = 1.0 + 0.04 * fall;
        scaleY = 1.0 - 0.04 * fall;

        armRX = -0.65 * fall;
        armLX = -0.45 * fall;
        armRZ = -0.48 * fall;
        armLZ = 0.48 * fall;
        footRX = 0.45 * fall;
        footLX = -0.45 * fall;

        headRoll = -0.22 * fall;
        mouthOpen = 0.25 + 0.52 * fall;
        squint = 0.0; // びっくり目
        noseTwitch = Math.sin(t * 38);
      } else if (elapsedSec < 1.98) {
        // Phase 1: 横倒しで手足をバタバタ・ジタバタ（約1.56秒）
        const kick = Math.sin(t * 34);
        rotZ = 1.38 + 0.08 * Math.sin(t * 16);
        yOffset = 0.018 + 0.0016 * Math.abs(Math.sin(t * 22));
        scaleX = 1.04;
        scaleY = 0.96;
        scaleZ = 1.02;

        armRX = -0.56 + 0.66 * kick;
        armRZ = -0.42 + 0.24 * Math.cos(t * 34);
        armLX = -0.56 - 0.66 * kick;
        armLZ = 0.42 - 0.24 * Math.cos(t * 34);
        footRX = 0.86 * kick;
        footLX = -0.86 * kick;

        headRoll = -0.34 + 0.12 * Math.sin(t * 18);
        headPitch = -0.10;
        headYaw = 0.14 * Math.sin(t * 14);
        mouthOpen = 0.56 + 0.18 * Math.abs(kick);
        squint = 0.34;
        noseTwitch = Math.sin(t * 42);

        if (elapsedSec > 1.15 && !phaseFlagA) {
          phaseFlagA = true;
          cb.onFX?.('💦', 54, 34);
        }
        if (safeNow - lastStepSoundMs > 180) {
          lastStepSoundMs = safeNow;
          cb.onStepSound?.();
        }
      } else {
        // Phase 2: ぴょこんと起き上がって照れ隠しむにゅっバウンス！
        const u = clamp((elapsedSec - 1.98) / 0.97, 0, 1);
        const up = clamp(u / 0.42, 0, 1);
        const upEase = up * up * (3 - 2 * up);
        const popArc = up < 1 ? Math.sin(up * Math.PI) : 0;

        rotZ = 1.38 * (1 - upEase);
        yOffset = 0.018 * (1 - upEase) + 0.015 * popArc;

        if (u > 0.34) {
          // 起き上がり着地時の照れくさ可愛いぷにゅん弾性バウンス
          const bu = (u - 0.34) / 0.66;
          const sqBounce = Math.sin(bu * Math.PI * 3) * Math.exp(-bu * 3.8);
          scaleX = 1.0 + 0.16 * sqBounce;
          scaleY = 1.0 - 0.17 * sqBounce;
          scaleZ = 1.0 + 0.11 * sqBounce;
          headRoundCompY = 1.0 + 0.09 * sqBounce;
        }

        headRoll = 0.14 * (1 - u * 0.4);
        headPitch = -0.06 * popArc;
        armRX = -0.24 - 0.35 * popArc;
        armLX = -0.24 - 0.35 * popArc;
        armRZ = -0.20;
        armLZ = 0.20;

        mouthOpen = 0.36;
        squint = 0.58; // えへへ照れ笑い目
        targetPuff = 0.24;

        // 起き上がり直後にキラキラ＋（最初のセリフが消えた頃に）「えへへ、だいじょうぶ！✨」
        if (!phaseFlagB && elapsedSec >= 2.45) {
          phaseFlagB = true;
          cb.onFX?.('✨', 48 + Math.random() * 8, 34);
          speakLine('えへへ、だいじょうぶ！✨', safeNow, { force: true });
        }
      }
    } else if (behavior === 'belly_flop') {
      // ☁️ お腹見せごろーん：ラグの上で仰向けになって手足ゆらゆらリラックス♪
      const turnAlpha = 1 - Math.exp(-5.0 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      if (elapsedSec < 0.65) {
        // Phase 0: ふわっと後ろへ仰向けにごろーん（rotX -> -1.32 rad, yOffset -> 0.018）
        const u = clamp(elapsedSec / 0.65, 0, 1);
        const e = 1 - Math.pow(1 - u, 3);
        rotX = -1.32 * e;
        yOffset = 0.018 * e + 0.004 * Math.sin(u * Math.PI);
        scaleX = 1.0 + 0.06 * e;
        scaleY = 1.0 - 0.05 * e;
        scaleZ = 1.0 + 0.03 * e;
        headRoundCompY = 1.0 + 0.04 * e;
        headPitch = 0.14 * e;
        squint = 0.72 * e;
        armRX = -0.28 * e;
        armLX = -0.28 * e;
        armRZ = -0.32 * e;
        armLZ = 0.32 * e;
      } else if (elapsedSec < 3.55) {
        // Phase 1: お腹を見せてご機嫌に手足もぞもぞリラックス！
        if (elapsedSec > 2.1 && !phaseFlagA) {
          phaseFlagA = true;
          cb.onFX?.('☁️', 50 + Math.random() * 8, 34);
        }

        rotX = -1.32 + 0.03 * Math.sin(t * 2.2);
        rotZ = 0.075 * Math.sin(t * 2.0);
        yOffset = 0.018 + 0.0012 * Math.sin(t * 2.2);
        scaleX = 1.06;
        scaleY = 0.94;
        scaleZ = 1.03;
        headRoundCompY = 1.04;

        // 宙に浮いた手足を幸せそうにぱたぱた揺らす
        armRX = -0.32 + 0.20 * Math.sin(t * 7.5);
        armRY = 0.18;
        armRZ = -0.34 + 0.14 * Math.cos(t * 6.4);
        armLX = -0.32 - 0.20 * Math.sin(t * 7.5);
        armLY = -0.18;
        armLZ = 0.34 - 0.14 * Math.cos(t * 6.4);
        footRX = 0.26 * Math.sin(t * 6.2);
        footLX = -0.26 * Math.sin(t * 6.2);

        headPitch = 0.16 + 0.04 * Math.sin(t * 2.2);
        headRoll = 0.08 * Math.sin(t * 1.8);
        mouthOpen = 0.26 + 0.06 * Math.sin(t * 2.4);
        squint = 0.72; // とろーんリラックス細め目
        noseTwitch = 0.22 * Math.sin(t * 10);
      } else {
        // Phase 2: よいしょっと優しく起き上がる
        const u = clamp((elapsedSec - 3.55) / 0.65, 0, 1);
        const e = u * u * (3 - 2 * u);
        rotX = -1.32 * (1 - e);
        yOffset = 0.018 * (1 - e) + 0.005 * Math.sin(u * Math.PI);
        scaleX = 1.0 + 0.06 * (1 - e);
        scaleY = 1.0 - 0.05 * (1 - e);
        scaleZ = 1.0 + 0.03 * (1 - e);
        headRoundCompY = 1.0 + 0.04 * (1 - e);
        headPitch = 0.16 * (1 - e);
        squint = 0.72 * (1 - e);
      }
    } else if (behavior === 'sniff') {
      // その場でのんびり周囲をくんくん探索
      const turnAlpha = 1 - Math.exp(-5.0 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      yOffset = 0.0008 * Math.sin(t * 3.6);
      rotX = 0.14;
      rotZ = 0.025 * Math.sin(t * 2.5);
      headPitch = 0.11 + 0.045 * Math.sin(t * 6.2);
      headYaw = 0.28 * Math.sin(t * 2.9);
      headRoll = 0.08 * Math.sin(t * 2.2);

      armRX = -0.22;
      armRY = 0.14;
      armRZ = -0.06;
      armLX = -0.22;
      armLY = -0.14;
      armLZ = 0.06;

      mouthOpen = 0.18 + 0.06 * Math.abs(Math.sin(t * 9.5));
      squint = 0.04;
      noseTwitch = Math.sin(t * 36);
    } else if (behavior === 'happy_hop') {
      // ごきげんぴょんぴょん連続ジャンプ
      const turnAlpha = 1 - Math.exp(-6.0 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      const hopDur = 0.42;
      const totalHopSec = hopCount * hopDur;
      if (elapsedSec < totalHopSec) {
        const hopPhase = (elapsedSec % hopDur) / hopDur;
        const hopArc = Math.sin(hopPhase * Math.PI);
        const hopIdx = Math.floor(elapsedSec / hopDur);
        const tiltSign = hopIdx % 2 === 0 ? 1 : -1;

        if (hopIdx >= 1 && !hopSparkleFired) {
          hopSparkleFired = true;
          cb.onFX?.(
            Math.random() < 0.5 ? '✨' : '🎵',
            46 + Math.random() * 10,
            32 + Math.random() * 8
          );
        }

        yOffset = 0.015 * hopArc;
        scaleX = 1.0 - 0.07 * hopArc;
        scaleY = 1.0 + 0.10 * hopArc;
        scaleZ = 1.0 - 0.04 * hopArc;
        rotX = -0.06 * hopArc;
        rotZ = 0.075 * tiltSign * hopArc;
        headPitch = -0.13 * hopArc;
        headYaw = 0.06 * tiltSign * hopArc;
        headRoll = 0.11 * tiltSign * hopArc;

        armRX = -0.20 - 0.58 * hopArc;
        armRY = 0.08;
        armRZ = -0.14 - 0.42 * hopArc;
        armLX = -0.20 - 0.58 * hopArc;
        armLY = -0.08;
        armLZ = 0.14 + 0.42 * hopArc;

        footRX = 0.28 * hopArc;
        footLX = 0.28 * hopArc;

        mouthOpen = 0.44 + 0.30 * hopArc;
        squint = 0.24 + 0.58 * hopArc;
        noseTwitch = 0.30 * Math.sin(t * 16);
      } else {
        // ジャンプ後の余韻ニコニコ着地
        yOffset = 0.0012 * Math.sin(t * 3.0);
        headPitch = -0.05;
        headRoll = 0.06 * Math.sin(t * 2.5);
        armRX = -0.18;
        armRZ = -0.16;
        armLX = -0.18;
        armLZ = 0.16;
        mouthOpen = 0.36;
        squint = 0.45;
      }
    } else if (behavior === 'yawn') {
      // ふわぁ〜っと大きく伸びをする可愛いあくび
      const turnAlpha = 1 - Math.exp(-4.5 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      const p = clamp(elapsedSec / 2.6, 0, 1);
      const env = Math.sin(p * Math.PI);

      yOffset = 0.0018 * env;
      scaleX = 1.0 - 0.04 * env;
      scaleY = 1.0 + 0.06 * env;
      rotX = -0.07 * env;
      rotZ = 0.03 * Math.sin(p * Math.PI * 2);
      headPitch = -0.16 * env;
      headYaw = 0.04 * Math.sin(p * Math.PI * 2);
      headRoll = 0.065 * Math.sin(p * Math.PI * 2);

      armRX = -0.82 * env;
      armRY = -0.10 * env;
      armRZ = -0.48 * env;
      armLX = -0.82 * env;
      armLY = 0.10 * env;
      armLZ = 0.48 * env;

      mouthOpen = 0.15 + 0.70 * env; // 最大 0.85 のおおきなあくび
      squint = 0.90 * env;
      noseTwitch = 0.08 * env;
    } else {
      // 'stand': おだやかな呼吸＆キョロキョロ見回し待機
      const turnAlpha = 1 - Math.exp(-4.2 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      yOffset = 0.0010 * Math.sin(t * 2.1);
      rotZ = 0.015 * Math.sin(t * 1.25);
      headYaw = 0.16 * Math.sin(t * 0.58);
      headRoll = 0.05 * Math.sin(t * 0.86);
      headPitch = 0.032 * Math.sin(t * 1.12);
      armRX = -0.04 + 0.025 * Math.sin(t * 2.1);
      armLX = -0.04 + 0.025 * Math.sin(t * 2.1);
      armRZ = -0.04;
      armLZ = 0.04;
    }

    // 姿勢の切り替わりをバターのように滑らかに補間
    const blend = 1 - Math.exp(-14.0 * safeDt);
    const fastBlend = 1 - Math.exp(-22.0 * safeDt);

    smooth.yOffset        += (yOffset        - smooth.yOffset)        * fastBlend;
    smooth.rotX           += (rotX           - smooth.rotX)           * blend;
    smooth.rotZ           += (rotZ           - smooth.rotZ)           * fastBlend;
    smooth.headPitch      += (headPitch      - smooth.headPitch)      * blend;
    smooth.headYaw        += (headYaw        - smooth.headYaw)        * blend;
    smooth.headRoll       += (headRoll       - smooth.headRoll)       * blend;
    smooth.armRX          += (armRX          - smooth.armRX)          * fastBlend;
    smooth.armRY          += (armRY          - smooth.armRY)          * blend;
    smooth.armRZ          += (armRZ          - smooth.armRZ)          * fastBlend;
    smooth.armLX          += (armLX          - smooth.armLX)          * fastBlend;
    smooth.armLY          += (armLY          - smooth.armLY)          * blend;
    smooth.armLZ          += (armLZ          - smooth.armLZ)          * fastBlend;
    smooth.footRX         += (footRX         - smooth.footRX)         * fastBlend;
    smooth.footLX         += (footLX         - smooth.footLX)         * fastBlend;
    smooth.mouthOpen      += (mouthOpen      - smooth.mouthOpen)      * blend;
    smooth.squint         += (squint         - smooth.squint)         * blend;
    smooth.noseTwitch      = noseTwitch;
    smooth.scaleX         += (scaleX         - smooth.scaleX)         * fastBlend;
    smooth.scaleY         += (scaleY         - smooth.scaleY)         * fastBlend;
    smooth.scaleZ         += (scaleZ         - smooth.scaleZ)         * fastBlend;
    smooth.headRoundCompY += (headRoundCompY - smooth.headRoundCompY) * fastBlend;
    smooth.targetPuff     += (targetPuff     - smooth.targetPuff)     * blend;
    smooth.hug            += (hug            - smooth.hug)            * fastBlend;

    return {
      x: curX,
      y: baseY + smooth.yOffset,
      z: curZ,
      rotX: smooth.rotX,
      rotY: curRotY,
      rotZ: smooth.rotZ,
      headPitch: smooth.headPitch,
      headYaw: smooth.headYaw,
      headRoll: smooth.headRoll,
      armRX: smooth.armRX,
      armRY: smooth.armRY,
      armRZ: smooth.armRZ,
      armLX: smooth.armLX,
      armLY: smooth.armLY,
      armLZ: smooth.armLZ,
      footRX: smooth.footRX,
      footLX: smooth.footLX,
      mouthOpen: smooth.mouthOpen,
      squint: smooth.squint,
      noseTwitch: smooth.noseTwitch,
      walking,
      scaleX: smooth.scaleX,
      scaleY: smooth.scaleY,
      scaleZ: smooth.scaleZ,
      headRoundCompY: smooth.headRoundCompY,
      targetPuff: smooth.targetPuff,
      hug: smooth.hug,
      behavior,
    };
  }

  return {
    tick,
    forceWalkNow,
    walkToPoint,
    triggerBehavior,
    getPosition,
    resetToCenter,
  };
}

