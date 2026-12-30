// SMASHY ROAD 2 - OFFLINE EDITION: Original 3D Voxel / Blocky Model Builders
(function (global) {
  function box(w, h, d, color, opts) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: 0.55,
      metalness: 0.12
    }, opts || {}));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !(opts && opts.noShadow);
    mesh.receiveShadow = true;
    return mesh;
  }

  function createWheel(radius, width) {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.BoxGeometry(width, radius * 2, radius * 2),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.9 })
    );
    tire.castShadow = true;
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, radius * 1.0, radius * 1.0),
      new THREE.MeshStandardMaterial({ color: 0xd9dce0, roughness: 0.3, metalness: 0.6 })
    );
    g.add(tire, rim);
    return g;
  }

  function createVehicleModel(spec, overrideColor) {
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);
    const c = overrideColor !== undefined ? overrideColor : spec.color;
    const a = spec.accent;
    const w = spec.size.w;
    const h = spec.size.h;
    const l = spec.size.l;
    const wheels = [];
    let sirenLeft = null;
    let sirenRight = null;
    let mainRotor = null;
    let tailRotor = null;

    if (spec.terrain === "air") {
      // Sky Chopper voxel helicopter
      const cabin = box(2.1, 1.4, 3.2, c);
      cabin.position.set(0, 1.35, 0.2);
      const glass = box(1.9, 0.75, 1.0, 0x8ecae6, { roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.85 });
      glass.position.set(0, 1.45, 1.5);
      const tail = box(0.6, 0.55, 3.2, a);
      tail.position.set(0, 1.35, -2.5);
      const tailFin = box(0.25, 1.1, 0.8, c);
      tailFin.position.set(0, 1.75, -3.9);
      const skidL = box(0.2, 0.16, 3.6, 0x222222);
      skidL.position.set(-0.95, 0.2, 0.1);
      const skidR = box(0.2, 0.16, 3.6, 0x222222);
      skidR.position.set(0.95, 0.2, 0.1);
      const strutFL = box(0.14, 0.65, 0.14, 0x333333); strutFL.position.set(-0.85, 0.55, 1.0);
      const strutFR = box(0.14, 0.65, 0.14, 0x333333); strutFR.position.set(0.85, 0.55, 1.0);
      const strutBL = box(0.14, 0.65, 0.14, 0x333333); strutBL.position.set(-0.85, 0.55, -0.7);
      const strutBR = box(0.14, 0.65, 0.14, 0x333333); strutBR.position.set(0.85, 0.55, -0.7);
      mainRotor = new THREE.Group();
      mainRotor.position.set(0, 2.35, 0.1);
      const blade1 = box(7.2, 0.08, 0.35, 0x1e1e22);
      const blade2 = box(0.35, 0.08, 7.2, 0x1e1e22);
      mainRotor.add(blade1, blade2);
      const mast = box(0.25, 0.4, 0.25, 0x333333);
      mast.position.set(0, 2.18, 0.1);
      tailRotor = new THREE.Group();
      tailRotor.position.set(0.28, 1.75, -3.95);
      tailRotor.add(box(0.08, 1.4, 0.18, 0x1e1e22));
      bodyGroup.add(cabin, glass, tail, tailFin, skidL, skidR, strutFL, strutFR, strutBL, strutBR, mast, mainRotor, tailRotor);
    } else if (spec.terrain === "water") {
      // Hover Speedboat
      const hull = box(w, 0.75, l, c);
      hull.position.set(0, 0.45, 0);
      const bow = box(w * 0.72, 0.65, 1.2, c);
      bow.position.set(0, 0.5, l * 0.48);
      const deck = box(w * 0.85, 0.2, l * 0.72, a);
      deck.position.set(0, 0.9, -0.2);
      const windshield = box(w * 0.78, 0.5, 0.35, 0x90e0ef, { roughness: 0.15, transparent: true, opacity: 0.8 });
      windshield.position.set(0, 1.15, 0.65);
      const engine = box(0.65, 0.7, 0.55, 0x2b2d42);
      engine.position.set(0, 0.75, -l * 0.5);
      bodyGroup.add(hull, bow, deck, windshield, engine);
    } else {
      // Ground vehicles
      const isTruck = spec.category === "truck";
      const isBanana = spec.id === "banana";
      const isRace = spec.category === "race";
      const isSports = spec.category === "sports";

      const chassisH = isTruck ? 1.15 : (isRace ? 0.55 : h * 0.52);
      const chassis = box(w, chassisH, l, c);
      chassis.position.set(0, 0.42 + chassisH / 2, 0);
      bodyGroup.add(chassis);

      if (isTruck) {
        const cab = box(w * 0.95, 1.35, 2.0, a);
        cab.position.set(0, 1.1 + chassisH * 0.55, l * 0.29);
        const cargo = box(w * 1.02, 1.95, l * 0.63, 0xe9ecef);
        cargo.position.set(0, 1.35 + chassisH * 0.55, -l * 0.18);
        const windshield = box(w * 0.88, 0.62, 0.14, 0x8ecae6, { roughness: 0.15, metalness: 0.3 });
        windshield.position.set(0, 2.0, l * 0.44);
        bodyGroup.add(cab, cargo, windshield);
      } else if (isBanana) {
        const tipF = box(w * 0.6, 0.7, 0.9, a); tipF.position.set(0, 1.15, l * 0.47);
        const tipB = box(w * 0.6, 0.7, 0.9, a); tipB.position.set(0, 1.15, -l * 0.47);
        const seat = box(w * 0.7, 0.5, 1.3, 0x432818); seat.position.set(0, 1.25, -0.2);
        bodyGroup.add(tipF, tipB, seat);
      } else {
        const cabinL = isSports || isRace ? l * 0.46 : l * 0.56;
        const cabinH = isRace ? 0.45 : (isSports ? 0.58 : h * 0.48);
        const cabin = box(w * 0.86, cabinH, cabinL, a);
        cabin.position.set(0, 0.42 + chassisH + cabinH / 2 - 0.05, isSports ? -0.25 : -0.1);
        const wind = box(w * 0.82, cabinH * 0.72, cabinL * 1.02, 0x90e0ef, { roughness: 0.15, metalness: 0.45 });
        wind.position.copy(cabin.position);
        bodyGroup.add(cabin, wind);

        if (isSports || isRace) {
          const spoiler = box(w * 0.98, 0.12, 0.48, a);
          spoiler.position.set(0, 0.42 + chassisH + 0.42, -l * 0.45);
          const sL = box(0.12, 0.42, 0.25, 0x222222); sL.position.set(-w * 0.34, 0.42 + chassisH + 0.2, -l * 0.45);
          const sR = box(0.12, 0.42, 0.25, 0x222222); sR.position.set(w * 0.34, 0.42 + chassisH + 0.2, -l * 0.45);
          bodyGroup.add(spoiler, sL, sR);
        }
        if (spec.id === "taxi") {
          const sign = box(0.75, 0.25, 0.32, 0xffe600, { emissive: 0xffe600, emissiveIntensity: 0.35 });
          sign.position.set(0, 0.42 + chassisH + cabinH + 0.12, -0.1);
          bodyGroup.add(sign);
        }
        if (spec.id === "rover") {
          const dome = box(1.2, 0.5, 1.2, 0x7209b7, { emissive: 0x4cc9f0, emissiveIntensity: 0.25 });
          dome.position.set(0, 0.42 + chassisH + cabinH + 0.2, -0.2);
          bodyGroup.add(dome);
        }
      }

      // Police siren bar
      if (spec.hasSiren) {
        sirenLeft = box(0.55, 0.22, 0.3, 0xff0033, { emissive: 0xff0033, emissiveIntensity: 0.9 });
        sirenLeft.position.set(-0.38, 0.42 + chassisH + h * 0.48 + 0.12, -0.05);
        sirenRight = box(0.55, 0.22, 0.3, 0x0088ff, { emissive: 0x0088ff, emissiveIntensity: 0.9 });
        sirenRight.position.set(0.38, 0.42 + chassisH + h * 0.48 + 0.12, -0.05);
        bodyGroup.add(sirenLeft, sirenRight);
      }

      // Headlights & Taillights
      const hlMat = { emissive: 0xfff3b0, emissiveIntensity: 0.7 };
      const tlMat = { emissive: 0xd90429, emissiveIntensity: 0.7 };
      const hlL = box(0.38, 0.22, 0.12, 0xfff3b0, hlMat); hlL.position.set(-w * 0.32, 0.72, l * 0.5);
      const hlR = box(0.38, 0.22, 0.12, 0xfff3b0, hlMat); hlR.position.set(w * 0.32, 0.72, l * 0.5);
      const tlL = box(0.42, 0.2, 0.12, 0xd90429, tlMat); tlL.position.set(-w * 0.32, 0.72, -l * 0.5);
      const tlR = box(0.42, 0.2, 0.12, 0xd90429, tlMat); tlR.position.set(w * 0.32, 0.72, -l * 0.5);
      bodyGroup.add(hlL, hlR, tlL, tlR);

      // 4 Rotating wheels
      const wr = isTruck ? 0.58 : (spec.category === "suv" ? 0.5 : 0.42);
      const ww = isTruck ? 0.48 : 0.34;
      const wheelOffsets = [
        [-w * 0.5 - 0.05, wr, l * 0.32],
        [w * 0.5 + 0.05, wr, l * 0.32],
        [-w * 0.5 - 0.05, wr, -l * 0.32],
        [w * 0.5 + 0.05, wr, -l * 0.32]
      ];
      for (const [wx, wy, wz] of wheelOffsets) {
        const wh = createWheel(wr, ww);
        wh.position.set(wx, wy, wz);
        group.add(wh);
        wheels.push(wh);
      }
    }

    return {
      root: group,
      body: bodyGroup,
      wheels,
      sirenLeft,
      sirenRight,
      mainRotor,
      tailRotor
    };
  }

  function createCharacterModel(spec) {
    const root = new THREE.Group();
    const skin = spec.skin || 0xf1c27d;
    const shirt = spec.shirt || 0xe63946;
    const pants = spec.pants || 0x1d3557;
    const hatColor = spec.hat || 0x222222;

    const torso = box(0.7, 0.8, 0.42, shirt);
    torso.position.set(0, 1.25, 0);

    const head = box(0.62, 0.62, 0.62, skin);
    head.position.set(0, 1.98, 0);

    const eyeL = box(0.1, 0.1, 0.05, 0x111111, { noShadow: true }); eyeL.position.set(-0.14, 2.02, 0.31);
    const eyeR = box(0.1, 0.1, 0.05, 0x111111, { noShadow: true }); eyeR.position.set(0.14, 2.02, 0.31);

    const hat = box(0.68, 0.22, 0.68, hatColor);
    hat.position.set(0, 2.34, 0);
    const visor = box(0.64, 0.08, 0.32, hatColor);
    visor.position.set(0, 2.26, 0.36);

    const armL = new THREE.Group(); armL.position.set(-0.5, 1.58, 0);
    const armLMesh = box(0.26, 0.72, 0.26, shirt); armLMesh.position.set(0, -0.32, 0);
    armL.add(armLMesh);

    const armR = new THREE.Group(); armR.position.set(0.5, 1.58, 0);
    const armRMesh = box(0.26, 0.72, 0.26, shirt); armRMesh.position.set(0, -0.32, 0);
    armR.add(armRMesh);

    const legL = new THREE.Group(); legL.position.set(-0.2, 0.84, 0);
    const legLMesh = box(0.28, 0.8, 0.28, pants); legLMesh.position.set(0, -0.4, 0);
    legL.add(legLMesh);

    const legR = new THREE.Group(); legR.position.set(0.2, 0.84, 0);
    const legRMesh = box(0.28, 0.8, 0.28, pants); legRMesh.position.set(0, -0.4, 0);
    legR.add(legRMesh);

    root.add(torso, head, eyeL, eyeR, hat, visor, armL, armR, legL, legR);

    return { root, head, torso, armL, armR, legL, legR };
  }

  function createNameSprite(text, bgColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 64;
    const c = canvas.getContext("2d");
    c.fillStyle = bgColor || "rgba(15, 23, 42, 0.82)";
    c.fillRect(10, 10, 236, 44);
    c.strokeStyle = "#38bdf8";
    c.lineWidth = 4;
    c.strokeRect(10, 10, 236, 44);
    c.fillStyle = "#ffffff";
    c.font = "bold 26px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 128, 33);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(4.5, 1.15, 1);
    return sp;
  }

  global.MODELS = {
    box,
    createVehicleModel,
    createCharacterModel,
    createNameSprite
  };
})(window);
