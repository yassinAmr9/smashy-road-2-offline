// SMASHY ROAD 2 - OFFLINE EDITION: Connected 8-Region 3D Voxel Open World
(function (global) {
  const { box } = global.MODELS;

  function buildWorld(scene, quality) {
    const colliders = []; // { x, z, hw, hd, h, destructible, mesh, broken }
    const destructibles = [];
    const collectibleMeshes = [];
    const waterZones = []; // { minX, maxX, minZ, maxZ, y }
    const spawnSpots = []; // parked vehicles around world
    const dynamicProps = []; // windmill blades, rotating radar, water mesh
    const roadPaths = []; // loops for traffic AI

    const baseGroup = new THREE.Group();
    scene.add(baseGroup);

    // Base ground (grass/meadow)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(920, 920),
      new THREE.MeshStandardMaterial({ color: 0x6ba353, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    baseGroup.add(ground);

    function addPatch(x, z, w, d, color, yOffset) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.25, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.92 })
      );
      m.position.set(x, (yOffset || 0) + 0.05, z);
      m.receiveShadow = true;
      baseGroup.add(m);
      return m;
    }

    function addColliderBox(x, z, w, h, d, color, opts) {
      const m = box(w, h, d, color, opts);
      m.position.set(x, h / 2, z);
      baseGroup.add(m);
      const col = { x, z, hw: w / 2, hd: d / 2, h, destructible: false, mesh: m, broken: false };
      colliders.push(col);
      return col;
    }

    function addDestructible(x, z, w, h, d, color) {
      const m = box(w, h, d, color);
      m.position.set(x, h / 2, z);
      baseGroup.add(m);
      const col = {
        x, z, hw: w / 2, hd: d / 2, h,
        destructible: true, mesh: m, broken: false,
        vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, resetTimer: 0,
        origX: x, origY: h / 2, origZ: z
      };
      colliders.push(col);
      destructibles.push(col);
      return col;
    }

    function addTree(x, z, style) {
      const g = new THREE.Group();
      const trunkColor = style === "palm" ? 0x8d6346 : 0x6b4423;
      const trunkH = style === "palm" ? 4.2 : 2.6;
      const trunk = box(0.65, trunkH, 0.65, trunkColor);
      trunk.position.set(0, trunkH / 2, 0);
      g.add(trunk);
      if (style === "cactus") {
        trunk.scale.set(1.1, 1.15, 1.1);
        trunk.material.color.setHex(0x4d904b);
        const arm = box(1.8, 0.5, 0.5, 0x4d904b);
        arm.position.set(0, 1.8, 0);
        g.add(arm);
      } else if (style === "palm") {
        const crown = box(3.2, 0.45, 3.2, 0x56ab2f);
        crown.position.set(0, trunkH + 0.15, 0);
        const crown2 = box(1.8, 0.4, 1.8, 0x67b93f);
        crown2.position.set(0, trunkH + 0.5, 0);
        g.add(crown, crown2);
      } else {
        const leaf = box(2.6, 2.2, 2.6, Math.random() > 0.5 ? 0x3b8c3e : 0x4ca64c);
        leaf.position.set(0, trunkH + 0.9, 0);
        g.add(leaf);
      }
      g.position.set(x, 0, z);
      baseGroup.add(g);
      const col = {
        x, z, hw: 0.55, hd: 0.55, h: trunkH + 1,
        destructible: true, mesh: g, broken: false,
        vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, resetTimer: 0,
        origX: x, origY: 0, origZ: z
      };
      colliders.push(col);
      destructibles.push(col);
    }

    function addLamp(x, z) {
      const g = new THREE.Group();
      const pole = box(0.28, 4.8, 0.28, 0x3a4048);
      pole.position.set(0, 2.4, 0);
      const head = box(0.85, 0.28, 0.55, 0xfff3b0, { emissive: 0xffe699, emissiveIntensity: 0.7 });
      head.position.set(0.3, 4.85, 0);
      g.add(pole, head);
      g.position.set(x, 0, z);
      baseGroup.add(g);
      const col = {
        x, z, hw: 0.25, hd: 0.25, h: 4.8,
        destructible: true, mesh: g, broken: false,
        vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, resetTimer: 0,
        origX: x, origY: 0, origZ: z
      };
      colliders.push(col);
      destructibles.push(col);
    }

    function addRoadStripe(x, z, w, d, color) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, 0.14, d),
        new THREE.MeshStandardMaterial({ color: color || 0xf4f4f5, roughness: 0.85 })
      );
      m.position.set(x, 0.16, z);
      m.receiveShadow = true;
      baseGroup.add(m);
    }

    // ─── REGION SURFACES ─────────────────────────────────────
    // 1. Metro City concrete base (center)
    addPatch(0, 0, 240, 220, 0x8b929b, 0.02);
    // 2. Red Dunes Desert (south-west)
    addPatch(-220, 255, 360, 290, 0xd9a760, 0.02);
    // 3. Sun Village (west)
    addPatch(-250, 0, 260, 220, 0x7cb058, 0.02);
    // 4. Ironworks Industrial (east)
    addPatch(255, 0, 270, 220, 0x72706b, 0.02);
    // 5. Skyline Airport (north-east)
    addPatch(225, -250, 330, 280, 0x9aa4ad, 0.02);
    // 6. Harbor & Lakes (south-east)
    addPatch(180, 255, 420, 290, 0x4091b8, 0.0);
    // Harbor dock concrete slab on north edge
    addPatch(180, 148, 380, 76, 0x969aa0, 0.08);
    waterZones.push({ minX: -20, maxX: 390, minZ: 186, maxZ: 398, y: 0.15 });
    // Desert oasis pond
    const oasis = new THREE.Mesh(
      new THREE.BoxGeometry(56, 0.2, 44),
      new THREE.MeshStandardMaterial({ color: 0x2ec4b6, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 })
    );
    oasis.position.set(-240, 0.16, 240);
    baseGroup.add(oasis);
    waterZones.push({ minX: -268, maxX: -212, minZ: 218, maxZ: 262, y: 0.16 });

    // Animated water overlay for Port
    const portWater = new THREE.Mesh(
      new THREE.PlaneGeometry(410, 212),
      new THREE.MeshStandardMaterial({ color: 0x1d8ab8, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.88 })
    );
    portWater.rotation.x = -Math.PI / 2;
    portWater.position.set(185, 0.22, 292);
    baseGroup.add(portWater);
    dynamicProps.push({ type: "water", mesh: portWater });

    // ─── RING HIGHWAY & MAIN ARTERIALS ───────────────────────
    const hwColor = 0x3b4048;
    // Perimeter ring highway
    addPatch(0, -355, 720, 24, hwColor, 0.08); // north
    addPatch(0, 355, 720, 24, hwColor, 0.08);  // south (causeway over lake!)
    addPatch(-355, 0, 24, 720, hwColor, 0.08); // west
    addPatch(355, 0, 24, 720, hwColor, 0.08);  // east
    // Dashed center stripes along highway
    for (let i = -320; i <= 320; i += 28) {
      addRoadStripe(i, -355, 10, 0.9, 0xf9c74f);
      addRoadStripe(i, 355, 10, 0.9, 0xf9c74f);
      addRoadStripe(-355, i, 0.9, 10, 0xf9c74f);
      addRoadStripe(355, i, 0.9, 10, 0xf9c74f);
    }
    // Causeway guardrails over lake
    for (let i = -10; i <= 340; i += 32) {
      addDestructible(i, 343, 6, 1.0, 0.6, 0xe9ecef);
      addDestructible(i, 367, 6, 1.0, 0.6, 0xe9ecef);
    }

    // Cross arterials meeting at Metro City center
    addPatch(0, 0, 710, 20, hwColor, 0.08);
    addPatch(0, 0, 20, 710, hwColor, 0.08);
    // City inner grid roads
    [-70, 70].forEach(pos => {
      addPatch(pos, 0, 16, 220, hwColor, 0.08);
      addPatch(0, pos, 220, 16, hwColor, 0.08);
    });
    for (let i = -320; i <= 320; i += 24) {
      if (Math.abs(i) > 15) {
        addRoadStripe(i, 0, 8, 0.7, 0xffffff);
        addRoadStripe(0, i, 0.7, 8, 0xffffff);
      }
    }

    // Traffic AI loops
    roadPaths.push(
      [{ x: -355, z: -355 }, { x: 355, z: -355 }, { x: 355, z: 355 }, { x: -355, z: 355 }],
      [{ x: -70, z: -70 }, { x: 70, z: -70 }, { x: 70, z: 70 }, { x: -70, z: 70 }],
      [{ x: -280, z: -6 }, { x: 280, z: -6 }, { x: 280, z: 6 }, { x: -280, z: 6 }]
    );

    // ─── 1. METRO CITY BUILDINGS & PROPS ─────────────────────
    const cityPalette = [0x457b9d, 0xe76f51, 0x2a9d8f, 0xf4a261, 0x6c757d, 0x8ecae6, 0xd62828, 0x4361ee];
    const cityBlocks = [
      [-36, -36], [36, -36], [-36, 36], [36, 36],
      [-98, -36], [-98, 36], [98, -36], [98, 36],
      [-36, -98], [36, -98], [-36, 98], [36, 98]
    ];
    cityBlocks.forEach(([bx, bz], idx) => {
      // Leave one block as a central plaza park
      if (idx === 0) {
        addPatch(bx, bz, 36, 36, 0x63a649, 0.1);
        const fountain = addColliderBox(bx, bz, 8, 1.4, 8, 0xced4da);
        const water = box(6, 0.3, 6, 0x4cc9f0, { emissive: 0x0077b6, emissiveIntensity: 0.25 });
        water.position.set(bx, 1.5, bz);
        baseGroup.add(water);
        addTree(bx - 12, bz - 12);
        addTree(bx + 12, bz + 12);
        return;
      }
      const w = 18 + (idx % 3) * 4;
      const d = 18 + ((idx + 1) % 3) * 4;
      const h = 14 + ((idx * 7) % 26);
      const col = cityPalette[idx % cityPalette.length];
      addColliderBox(bx, bz, w, h, d, col);
      // Roof trim & glowing window strips
      const roof = box(w + 0.8, 0.8, d + 0.8, 0x2b2d42);
      roof.position.set(bx, h + 0.4, bz);
      baseGroup.add(roof);
      const winColor = 0xfefae0;
      const rows = Math.min(5, Math.floor(h / 4));
      for (let r = 1; r <= rows; r++) {
        const band = box(w + 0.25, 0.8, d + 0.25, winColor, { emissive: 0xffd166, emissiveIntensity: 0.28, noShadow: true });
        band.position.set(bx, r * 3.8, bz);
        baseGroup.add(band);
      }
    });

    // Street lamps & traffic lights around city intersections
    [-80, -12, 12, 80].forEach(lx => {
      [-12, 12, 82, -82].forEach(lz => {
        if ((Math.abs(lx) + Math.abs(lz)) % 3 === 0 || quality === "high") {
          addLamp(lx, lz);
        }
      });
    });

    // ─── 2. RED DUNES DESERT ─────────────────────────────────
    // Mesas
    addColliderBox(-160, 220, 34, 16, 26, 0xb5651d);
    addColliderBox(-300, 210, 42, 22, 32, 0xa0522d);
    addColliderBox(-180, 315, 28, 12, 28, 0xc27d38);
    // Oasis palms
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      addTree(-240 + Math.cos(ang) * 32, 240 + Math.sin(ang) * 26, "palm");
    }
    // Desert cacti
    for (let i = 0; i < 18; i++) {
      const cx = -340 + ((i * 53) % 270);
      const cz = 140 + ((i * 71) % 200);
      if (Math.hypot(cx + 240, cz - 240) < 42) continue;
      addTree(cx, cz, "cactus");
    }

    // ─── 3. SUN VILLAGE ──────────────────────────────────────
    const houseColors = [0xf4a261, 0xe9c46a, 0x8ab17d, 0x457b9d, 0xf1faee];
    [[-170, -45], [-210, -45], [-170, 45], [-210, 45], [-290, -50], [-290, 50]].forEach(([hx, hz], idx) => {
      addColliderBox(hx, hz, 12, 6, 10, houseColors[idx % houseColors.length]);
      const roof = box(13.5, 2.2, 11.5, 0x9b2226);
      roof.position.set(hx, 7.1, hz);
      baseGroup.add(roof);
      addTree(hx + 9, hz + (idx % 2 ? 7 : -7));
    });
    // Windmill landmark
    addColliderBox(-248, -2, 6, 18, 6, 0xede0d4);
    const bladeHub = new THREE.Group();
    bladeHub.position.set(-248, 15.5, 1.4);
    bladeHub.add(box(12, 1.0, 0.3, 0x6f4e37), box(1.0, 12, 0.3, 0x6f4e37));
    baseGroup.add(bladeHub);
    dynamicProps.push({ type: "spinZ", mesh: bladeHub, speed: 1.2 });

    // ─── 4. IRONWORKS INDUSTRIAL ZONE ────────────────────────
    addColliderBox(175, -50, 34, 14, 24, 0x5c677d);
    addColliderBox(245, -50, 30, 12, 22, 0x6c757d);
    addColliderBox(195, 52, 42, 11, 22, 0x495057);
    // Factory smokestacks
    [165, 245, 295].forEach(sx => {
      addColliderBox(sx, -62, 4.5, 28, 4.5, 0x343a40);
      const stripe = box(4.8, 3, 4.8, 0xd62828);
      stripe.position.set(sx, 24, -62);
      baseGroup.add(stripe);
    });
    // Shipping containers (colorful stacks)
    const cColors = [0xd62828, 0x0077b6, 0xf77f00, 0x2a9d8f];
    for (let i = 0; i < 6; i++) {
      addColliderBox(285 + (i % 2) * 14, 26 + Math.floor(i / 2) * 18, 10, 4.5, 4.8, cColors[i % cColors.length]);
    }

    // ─── 5. SKYLINE AIRPORT ──────────────────────────────────
    // Runway
    addPatch(225, -250, 260, 28, 0x2f343c, 0.08);
    for (let rx = 110; rx <= 340; rx += 22) {
      addRoadStripe(rx, -250, 12, 1.2, 0xffffff);
    }
    // Control tower
    addColliderBox(210, -180, 10, 26, 10, 0xe9ecef);
    const towerTop = box(14, 5, 14, 0x3a86ff, { emissive: 0x0077b6, emissiveIntensity: 0.25 });
    towerTop.position.set(210, 28, -180);
    baseGroup.add(towerTop);
    // Hangars
    addColliderBox(145, -175, 28, 12, 22, 0x6c757d);
    addColliderBox(275, -175, 28, 12, 22, 0x6c757d);
    // Parked voxel jet
    const jet = new THREE.Group();
    jet.add(box(4.5, 3.2, 20, 0xf8f9fa));
    const wing = box(24, 0.6, 5, 0xadb5bd); wing.position.set(0, -0.3, 0);
    const tail = box(0.8, 5, 4, 0xe63946); tail.position.set(0, 3.2, -8);
    jet.add(wing, tail);
    jet.position.set(145, 2.2, -295);
    jet.rotation.y = Math.PI / 2;
    baseGroup.add(jet);
    // Helipad with drivable Sky Chopper
    addPatch(300, -180, 24, 24, 0x3d405b, 0.09);
    addRoadStripe(300, -180, 12, 2, 0xffd60a);
    spawnSpots.push({ vehicleId: "heli", x: 300, z: -180, rot: 0 });

    // ─── 6. HARBOR & LAKES ───────────────────────────────────
    // Piers jutting into water
    [110, 180, 250].forEach(px => {
      addPatch(px, 215, 14, 62, 0x8d6346, 0.14);
    });
    // Lighthouse on east island
    addPatch(318, 285, 26, 26, 0x8a9a5b, 0.18);
    addColliderBox(318, 285, 6, 22, 6, 0xffffff);
    const lhBand = box(6.3, 4, 6.3, 0xd62828); lhBand.position.set(318, 14, 285);
    const lhTop = box(5, 3, 5, 0xfff3b0, { emissive: 0xffd60a, emissiveIntensity: 0.9 }); lhTop.position.set(318, 23.5, 285);
    baseGroup.add(lhBand, lhTop);
    // Boat spawn next to pier
    spawnSpots.push({ vehicleId: "boat", x: 180, z: 256, rot: 0 });
    spawnSpots.push({ vehicleId: "suv", x: 110, z: 162, rot: Math.PI / 2 });
    spawnSpots.push({ vehicleId: "sports", x: 18, z: -18, rot: 0 });
    spawnSpots.push({ vehicleId: "taxi", x: -45, z: 18, rot: Math.PI });
    spawnSpots.push({ vehicleId: "truck", x: 225, z: 18, rot: -Math.PI / 2 });

    // ─── 7. NORTH VALLEY (BRIDGES, TUNNEL, SECRET CABIN) ─────
    // River strip
    const river = new THREE.Mesh(
      new THREE.BoxGeometry(280, 0.2, 26),
      new THREE.MeshStandardMaterial({ color: 0x219ebc, roughness: 0.2 })
    );
    river.position.set(-160, 0.14, -220);
    baseGroup.add(river);
    // Bridge over river
    addPatch(-160, -220, 26, 40, 0x777c82, 0.26);
    addColliderBox(-174, -220, 2, 2.2, 40, 0xadb5bd);
    addColliderBox(-146, -220, 2, 2.2, 40, 0xadb5bd);
    // Highway Tunnel Archway
    addColliderBox(-200, -148, 8, 12, 24, 0x5c677d);
    addColliderBox(-168, -148, 8, 12, 24, 0x5c677d);
    const arch = box(40, 5, 24, 0x4a5759);
    arch.position.set(-184, 13.5, -148);
    baseGroup.add(arch);
    // Secret Cabin
    addColliderBox(-310, -310, 12, 6, 10, 0x6f4e37);
    const cabinRoof = box(13.5, 2.5, 11.5, 0x432818);
    cabinRoof.position.set(-310, 7.2, -310);
    baseGroup.add(cabinRoof);
    for (let i = 0; i < 16; i++) {
      addTree(-330 + ((i * 41) % 290), -320 + ((i * 37) % 190));
    }

    // Extra destructible crates & cones around City
    for (let i = 0; i < 18; i++) {
      const rx = -100 + ((i * 31) % 200);
      const rz = -90 + ((i * 47) % 180);
      if (Math.abs(rx) < 15 || Math.abs(rz) < 15) continue;
      addDestructible(rx, rz, 1.4, 1.4, 1.4, i % 2 === 0 ? 0xf77f00 : 0xd4a373);
    }

    // ─── HIDDEN COLLECTIBLES (16 rotating golden crystals) ────
    global.GAME_DATA.COLLECTIBLES.forEach(c => {
      const g = new THREE.Group();
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd60a, emissive: 0xffb703, emissiveIntensity: 0.65, metalness: 0.6, roughness: 0.2 })
      );
      gem.position.y = 2.0;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.3, 1.7, 16),
        new THREE.MeshBasicMaterial({ color: 0xffe66d, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.35;
      g.add(gem, ring);
      g.position.set(c.x, 0, c.z);
      baseGroup.add(g);
      collectibleMeshes.push({ id: c.id, x: c.x, z: c.z, mesh: g, gem, collected: false });
    });

    // ─── MISSION BEACON ──────────────────────────────────────
    const beacon = new THREE.Group();
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 32, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    pillar.position.y = 16;
    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 4.2, 20),
      new THREE.MeshBasicMaterial({ color: 0x00f5d4, side: THREE.DoubleSide })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = 0.4;
    beacon.add(pillar, baseRing);
    beacon.visible = false;
    baseGroup.add(beacon);

    // ─── RAIN PARTICLE SYSTEM ────────────────────────────────
    const rainCount = quality === "low" ? 200 : (quality === "medium" ? 500 : 850);
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 110;
      rainPos[i * 3 + 1] = Math.random() * 45;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({ color: 0x90e0ef, size: 0.45, transparent: true, opacity: 0.7 });
    const rainSystem = new THREE.Points(rainGeo, rainMat);
    rainSystem.visible = false;
    scene.add(rainSystem);

    function isInWater(x, z) {
      for (const w of waterZones) {
        if (x >= w.minX && x <= w.maxX && z >= w.minZ && z <= w.maxZ) {
          // Causeway bridge at z in [342, 368] is dry road!
          if (z >= 342 && z <= 368) return false;
          // Piers at x in [102..118], [172..188], [242..258] and z <= 246 are dry
          if (z <= 246 && ((x >= 102 && x <= 118) || (x >= 172 && x <= 188) || (x >= 242 && x <= 258))) return false;
          // Lighthouse island
          if (x >= 305 && x <= 331 && z >= 272 && z <= 298) return false;
          return true;
        }
      }
      return false;
    }

    function getRegionAt(x, z) {
      if (Math.abs(x) >= 340 || Math.abs(z) >= 340) return "highway";
      if (x >= -120 && x <= 120 && z >= -110 && z <= 110) return "city";
      if (x < -120 && z >= -110 && z <= 110) return "village";
      if (x > 120 && z >= -110 && z <= 110) return "industrial";
      if (x >= 60 && z < -110) return "airport";
      if (x < 60 && z < -110) return "rural";
      if (x < -40 && z > 110) return "desert";
      return "port";
    }

    function updateWorld(dt, time, playerPos, isRaining) {
      for (const dp of dynamicProps) {
        if (dp.type === "spinZ") dp.mesh.rotation.z += dt * dp.speed;
        else if (dp.type === "water") dp.mesh.position.y = 0.22 + Math.sin(time * 2.1) * 0.08;
      }
      for (const cm of collectibleMeshes) {
        if (!cm.collected) {
          cm.gem.rotation.y += dt * 2.2;
          cm.gem.position.y = 2.0 + Math.sin(time * 3 + cm.x) * 0.35;
        }
      }
      if (beacon.visible) {
        pillar.rotation.y += dt * 1.4;
      }
      // Update knocked-over destructibles
      for (const d of destructibles) {
        if (d.broken) {
          d.resetTimer += dt;
          if (d.vy !== 0 || d.mesh.position.y > 0.4) {
            d.mesh.position.x += d.vx * dt;
            d.mesh.position.z += d.vz * dt;
            d.vy -= 22 * dt;
            d.mesh.position.y = Math.max(0.35, d.mesh.position.y + d.vy * dt);
            d.mesh.rotation.x += d.rx * dt;
            d.mesh.rotation.z += d.rz * dt;
            d.vx *= 0.94;
            d.vz *= 0.94;
          }
          if (d.resetTimer > 28) {
            d.broken = false;
            d.resetTimer = 0;
            d.mesh.position.set(d.origX, d.origY, d.origZ);
            d.mesh.rotation.set(0, 0, 0);
          }
        }
      }
      // Rain update
      rainSystem.visible = !!isRaining;
      if (isRaining && playerPos) {
        rainSystem.position.set(playerPos.x, 0, playerPos.z);
        const pos = rainGeo.attributes.position.array;
        for (let i = 0; i < rainCount; i++) {
          pos[i * 3 + 1] -= dt * 42;
          if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 42;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
    }

    return {
      colliders,
      destructibles,
      collectibleMeshes,
      spawnSpots,
      roadPaths,
      beacon,
      isInWater,
      getRegionAt,
      updateWorld
    };
  }

  global.WORLD = { buildWorld };
})(window);
