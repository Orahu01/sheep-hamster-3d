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
// 5. Autonomous Wandering & Cute Idle Behaviors Controller
// ============================================================================
const LOCATION_BOUNDS = {
  room:   { minX: -0.048, maxX: 0.048, minZ: -0.032, maxZ: 0.048 },
  cafe:   { minX: -0.075, maxX: 0.075, minZ: -0.040, maxZ: 0.055 },
  meadow: { minX: -0.075, maxX: 0.075, minZ: -0.040, maxZ: 0.055 },
};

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

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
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

function isSafePointForLocation(loc, x, z) {
  const b = getBoundsForLocation(loc);
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  if (loc === 'cafe') {
    // Keep gentle clearance around bistro table (0.112, -0.048) & pastry counter (-0.142, -0.092)
    const dTable = Math.hypot(x - 0.112, z - (-0.048));
    const dCounter = Math.hypot(x - (-0.142), z - (-0.092));
    if (dTable < 0.080 || dCounter < 0.088) return false;
  }
  return true;
}

function pickSafeWalkTarget(loc, curX, curZ, minDist = 0.028) {
  const b = getBoundsForLocation(loc);
  let bestX = 0;
  let bestZ = 0;
  let bestDist = -1;

  for (let i = 0; i < 18; i++) {
    const cx = randRange(b.minX, b.maxX);
    const cz = randRange(b.minZ, b.maxZ);
    if (!isSafePointForLocation(loc, cx, cz)) continue;
    const d = Math.hypot(cx - curX, cz - curZ);
    if (d >= minDist) {
      return { x: cx, z: cz };
    }
    if (d > bestDist) {
      bestDist = d;
      bestX = cx;
      bestZ = cz;
    }
  }
  return { x: bestX, z: bestZ };
}

export function createAutonomyController(callbacks = {}) {
  const cb = callbacks || {};

  const WALK_SPEED = 0.042; // Gentle cute waddle speed (m/s)
  const AUTO_WHEEL_COOLDOWN_MS = 35000;
  const SAY_COOLDOWN_MS = 8500;
  const STEP_SOUND_INTERVAL_MS = 235;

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

  let behavior = 'stand'; // 'stand' | 'walk' | 'sniff' | 'happy_hop' | 'yawn'
  let lastPickedBehavior = 'stand';
  let behaviorStartMs = 0;
  let behaviorEndMs = 0;
  let nextDecisionMs = 0;
  let pendingStartStamp = false;
  let walkForced = false;

  let hopCount = 2;
  let hopSparkleFired = false;

  let lastTickMs = 0;
  let lastStepSoundMs = 0;
  let lastSayMs = -SAY_COOLDOWN_MS;
  let lastAutoWheelMs = 0;

  // Smoothed limb & expression state to eliminate any abrupt transitions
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
  };

  function startBehavior(nextType, nowMs, loc, energy) {
    behavior = nextType;
    behaviorStartMs = nowMs;
    pendingStartStamp = false;
    walkForced = false;

    if (nextType === 'walk') {
      const dest = pickSafeWalkTarget(loc, curX, curZ, 0.030);
      targetX = dest.x;
      targetZ = dest.z;
      behaviorEndMs = nowMs + 6500; // generous arrival safety cap
      nextDecisionMs = nowMs + randRange(3600, 5500);
    } else if (nextType === 'sniff') {
      const dur = randRange(2400, 3200);
      behaviorEndMs = nowMs + dur;
      nextDecisionMs = nowMs + randRange(3400, 5200);
      targetRotY = randRange(-0.26, 0.26);

      if (Math.random() < 0.58 && nowMs - lastSayMs > SAY_COOLDOWN_MS) {
        const pool = SNIFF_LINES[loc] || SNIFF_LINES.room;
        const line = pool[Math.floor(Math.random() * pool.length)];
        lastSayMs = nowMs;
        cb.onSay?.(line);
      }
    } else if (nextType === 'happy_hop') {
      hopCount = Math.random() < 0.5 ? 2 : 3;
      hopSparkleFired = false;
      const dur = hopCount * 420 + 450;
      behaviorEndMs = nowMs + dur;
      nextDecisionMs = nowMs + randRange(3200, 5000);
      targetRotY = randRange(-0.14, 0.14);

      const emoji = Math.random() < 0.5 ? '🎵' : '✨';
      cb.onFX?.(emoji, 45 + Math.random() * 10, 35 + Math.random() * 8);
    } else if (nextType === 'yawn') {
      behaviorEndMs = nowMs + 2700;
      nextDecisionMs = nowMs + randRange(3800, 5500);
      targetRotY = randRange(-0.12, 0.12);
      if (Math.random() < 0.55) {
        cb.onFX?.('💤', 50 + Math.random() * 8, 34);
      }
    } else {
      // 'stand'
      behaviorEndMs = nowMs + randRange(3200, 5500);
      nextDecisionMs = behaviorEndMs;
      targetRotY = randRange(-0.14, 0.14);
      if (energy < 35 && Math.random() < 0.25 && nowMs - lastSayMs > SAY_COOLDOWN_MS) {
        lastSayMs = nowMs;
        cb.onSay?.('💤 ふわぁ…そろそろおひるねしたいかも…');
      }
    }
  }

  function pickNextBehavior(nowMs, loc, energy) {
    // Spontaneous wheel sprint (~10% in room when energetic and off cooldown)
    if (
      loc === 'room' &&
      energy > 42 &&
      nowMs - lastAutoWheelMs > AUTO_WHEEL_COOLDOWN_MS &&
      Math.random() < 0.10
    ) {
      lastAutoWheelMs = nowMs;
      startBehavior('stand', nowMs, loc, energy);
      cb.onAutoWheel?.();
      return;
    }

    // Weighted autonomous choice: walk 45%, sniff 22%, happy_hop 18%, stand/yawn 15%
    let chosen = 'stand';
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = Math.random();
      if (r < 0.45) chosen = 'walk';
      else if (r < 0.67) chosen = 'sniff';
      else if (r < 0.85) chosen = 'happy_hop';
      else chosen = energy < 35 ? 'yawn' : 'stand';

      // Avoid repeating expressive behaviors back-to-back
      if (chosen === 'walk' || chosen !== lastPickedBehavior) break;
    }

    lastPickedBehavior = chosen;
    startBehavior(chosen, nowMs, loc, energy);
  }

  function forceWalkNow(location) {
    const loc = location || lastLocation || 'room';
    lastLocation = loc;
    const dest = pickSafeWalkTarget(loc, curX, curZ, 0.042);
    targetX = dest.x;
    targetZ = dest.z;
    behavior = 'walk';
    lastPickedBehavior = 'walk';
    walkForced = true;
    pendingStartStamp = true;
    cb.onFX?.('🐾', 47 + Math.random() * 6, 46);
  }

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
    walkForced = false;
    pendingStartStamp = true;
    initialized = true;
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
      lastAutoWheelMs = safeNow - 12000; // allow auto-wheel after ~23s+ of initial cozy idle
      behaviorStartMs = safeNow;
      behaviorEndMs = safeNow + randRange(2400, 3800);
      nextDecisionMs = behaviorEndMs;
    }

    // Handle deferred start timestamps from forceWalkNow() or resetToCenter()
    if (pendingStartStamp) {
      pendingStartStamp = false;
      behaviorStartMs = safeNow;
      if (behavior === 'walk') {
        behaviorEndMs = safeNow + 6500;
        nextDecisionMs = safeNow + randRange(3600, 5500);
      } else {
        behaviorEndMs = safeNow + randRange(2400, 3800);
        nextDecisionMs = behaviorEndMs;
      }
    }

    // If returning to idle after another long activity, refresh timers smoothly
    if (safeNow - lastTickMs > 1500 && !walkForced) {
      behaviorStartMs = safeNow;
      if (behavior !== 'walk') {
        behavior = 'stand';
        behaviorEndMs = safeNow + randRange(1800, 3200);
        nextDecisionMs = behaviorEndMs;
      } else {
        behaviorEndMs = safeNow + 5500;
      }
    }
    lastTickMs = safeNow;

    // Keep hamster safely inside bounds if outing location just changed
    if (loc !== lastLocation) {
      lastLocation = loc;
      const b = getBoundsForLocation(loc);
      curX = clamp(curX, b.minX, b.maxX);
      curZ = clamp(curZ, b.minZ, b.maxZ);
      if (!isSafePointForLocation(loc, curX, curZ)) {
        curX = baseX;
        curZ = baseZ;
      }
      if (!walkForced) {
        targetX = curX;
        targetZ = curZ;
        if (behavior === 'walk') {
          startBehavior('stand', safeNow, loc, energy);
        }
      } else if (!isSafePointForLocation(loc, targetX, targetZ)) {
        const dest = pickSafeWalkTarget(loc, curX, curZ, 0.036);
        targetX = dest.x;
        targetZ = dest.z;
      }
    }

    // Evaluate behavior transitions
    if (behavior !== 'walk' && safeNow >= nextDecisionMs) {
      pickNextBehavior(safeNow, loc, energy);
    } else if (behavior !== 'stand' && behavior !== 'walk' && safeNow >= behaviorEndMs) {
      // Gently return to calm stand while waiting for nextDecisionMs
      behavior = 'stand';
      targetRotY = randRange(-0.14, 0.14);
    }

    // Target pose defaults for this frame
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

    const elapsedSec = Math.max(0, (safeNow - behaviorStartMs) * 0.001);

    if (behavior === 'walk') {
      const dx = targetX - curX;
      const dz = targetZ - curZ;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.003 && safeNow < behaviorEndMs) {
        walking = true;
        targetRotY = Math.atan2(dx, dz);
        const yawDelta = angleDiff(curRotY, targetRotY);
        const turnAlpha = 1 - Math.exp(-9.5 * safeDt);
        curRotY += yawDelta * turnAlpha;

        // Move gently along heading, slowing slightly during sharp turns
        const alignFactor = Math.max(0.28, Math.cos(yawDelta));
        const step = Math.min(dist, WALK_SPEED * alignFactor * safeDt);
        curX += (dx / dist) * step;
        curZ += (dz / dist) * step;

        const wSin = Math.sin(t * 14);
        const wCosAbs = Math.abs(Math.cos(t * 14));

        yOffset = 0.003 * wCosAbs;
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

        if (safeNow - lastStepSoundMs > STEP_SOUND_INTERVAL_MS) {
          lastStepSoundMs = safeNow;
          cb.onStepSound?.();
        }
      } else {
        // Arrived! Smoothly settle & face slightly forward
        curX = dist <= 0.003 ? targetX : curX;
        curZ = dist <= 0.003 ? targetZ : curZ;
        walkForced = false;
        behavior = 'stand';
        targetRotY = randRange(-0.14, 0.14);
        nextDecisionMs = safeNow + randRange(3200, 5500);
        behaviorEndMs = nextDecisionMs;
      }
    } else if (behavior === 'sniff') {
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
          cb.onFX?.(Math.random() < 0.5 ? '✨' : '🎵', 46 + Math.random() * 10, 32 + Math.random() * 8);
        }

        yOffset = 0.015 * hopArc;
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
        // Post-hop happy glow settle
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
      const turnAlpha = 1 - Math.exp(-4.5 * safeDt);
      curRotY += angleDiff(curRotY, targetRotY) * turnAlpha;

      const p = clamp(elapsedSec / 2.6, 0, 1);
      // Smooth bell curve peaking cleanly at 1.0 in mid-yawn
      const env = Math.sin(p * Math.PI);

      yOffset = 0.0018 * env;
      rotX = -0.07 * env;
      rotZ = 0.03 * Math.sin(p * Math.PI * 2);
      headPitch = -0.16 * env;
      headYaw = 0.04 * Math.sin(p * Math.PI * 2);
      headRoll = 0.065 * Math.sin(p * Math.PI * 2);

      // Cute sleepy stretch raising both arms up
      armRX = -0.82 * env;
      armRY = -0.10 * env;
      armRZ = -0.48 * env;
      armLX = -0.82 * env;
      armLY = 0.10 * env;
      armLZ = 0.48 * env;

      mouthOpen = 0.15 + 0.70 * env; // reaches 0.85 at peak yawn
      squint = 0.90 * env;
      noseTwitch = 0.08 * env;
    } else {
      // 'stand': peaceful breathing & gentle head curiosity, facing slightly forward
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

    // Smooth pose channels so transitions between idle states are buttery soft
    const blend = 1 - Math.exp(-14.0 * safeDt);
    const fastBlend = 1 - Math.exp(-22.0 * safeDt);

    smooth.yOffset   += (yOffset   - smooth.yOffset)   * fastBlend;
    smooth.rotX      += (rotX      - smooth.rotX)      * blend;
    smooth.rotZ      += (rotZ      - smooth.rotZ)      * fastBlend;
    smooth.headPitch += (headPitch - smooth.headPitch) * blend;
    smooth.headYaw   += (headYaw   - smooth.headYaw)   * blend;
    smooth.headRoll  += (headRoll  - smooth.headRoll)  * blend;
    smooth.armRX     += (armRX     - smooth.armRX)     * fastBlend;
    smooth.armRY     += (armRY     - smooth.armRY)     * blend;
    smooth.armRZ     += (armRZ     - smooth.armRZ)     * fastBlend;
    smooth.armLX     += (armLX     - smooth.armLX)     * fastBlend;
    smooth.armLY     += (armLY     - smooth.armLY)     * blend;
    smooth.armLZ     += (armLZ     - smooth.armLZ)     * fastBlend;
    smooth.footRX    += (footRX    - smooth.footRX)    * fastBlend;
    smooth.footLX    += (footLX    - smooth.footLX)    * fastBlend;
    smooth.mouthOpen += (mouthOpen - smooth.mouthOpen) * blend;
    smooth.squint    += (squint    - smooth.squint)    * blend;
    smooth.noseTwitch = noseTwitch;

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
    };
  }

  return {
    tick,
    forceWalkNow,
    resetToCenter,
  };
}
