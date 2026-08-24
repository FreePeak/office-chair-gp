/* Office Chair GP - obstacles (water coolers, potted plants, printers),
   printer-triggered paper storm, and coffee steam particles */
window.OCGP = window.OCGP || {};
OCGP.obstacles = (() => {
  const T = () => OCGP.T;
  const TYPES = ['cooler', 'plant', 'printer'];

  function build(type) {
    const TT = T();
    const g = new TT.Group();
    if (type === 'cooler') {
      const base = new TT.Mesh(new TT.BoxGeometry(.55, 1.0, .55),
        new TT.MeshStandardMaterial({ color: 0xe8eaee }));
      base.position.y = .5; g.add(base);
      const bottleMat = new TT.MeshStandardMaterial({
        color: 0x69b8ff, transparent: true, opacity: .75, roughness: .2 });
      const bottle = new TT.Mesh(new TT.CylinderGeometry(.24, .28, .55, 12), bottleMat);
      bottle.position.y = 1.28; g.add(bottle);
      const cap = new TT.Mesh(
        new TT.SphereGeometry(.24, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bottleMat);
      cap.position.y = 1.55; g.add(cap);
    } else if (type === 'plant') {
      const pot = new TT.Mesh(new TT.CylinderGeometry(.3, .22, .42, 10),
        new TT.MeshStandardMaterial({ color: 0xb0623a }));
      pot.position.y = .21; g.add(pot);
      const leafMat = new TT.MeshStandardMaterial({ color: 0x3f8f3f, roughness: .9 });
      for (let i = 0; i < 4; i++) {
        const blob = new TT.Mesh(new TT.IcosahedronGeometry(.26 + Math.random() * .12, 0), leafMat);
        blob.position.set((Math.random() - .5) * .3, .62 + i * .18, (Math.random() - .5) * .3);
        g.add(blob);
      }
    } else { // printer
      const shell = new TT.Mesh(new TT.BoxGeometry(.8, .55, .65),
        new TT.MeshStandardMaterial({ color: 0xb9bec7 }));
      shell.position.y = .28; g.add(shell);
      const lid = new TT.Mesh(new TT.BoxGeometry(.7, .1, .5),
        new TT.MeshStandardMaterial({ color: 0x59606d }));
      lid.position.y = .6; g.add(lid);
      const tray = new TT.Mesh(new TT.BoxGeometry(.5, .06, .3),
        new TT.MeshStandardMaterial({ color: 0xffffff }));
      tray.position.set(0, .68, -.12); g.add(tray);
      const slot = new TT.Mesh(new TT.BoxGeometry(.55, .08, .02),
        new TT.MeshStandardMaterial({ color: 0x22242a }));
      slot.position.set(0, .42, .33); g.add(slot);
    }
    return g;
  }

  /* pool of obstacles spread ahead of the start line */
  function create(scene, count, driveHalf) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const type = TYPES[i % TYPES.length];
      const grp = build(type);
      grp.position.z = -(40 + i * 14);
      scene.add(grp);
      list.push({ grp, type, x: 0 });
    }
    return list;
  }

  function respawn(o, furthestZ, driveHalf) {
    o.grp.position.z = furthestZ - (22 + Math.random() * 26);
    o.x = (Math.random() * 2 - 1) * (driveHalf - 1.2);
    o.grp.position.x = o.x;
    o.grp.rotation.y = Math.random() * Math.PI * 2;
  }

  function furthestZ(list) {
    let z = Infinity;
    for (const q of list) z = Math.min(z, q.grp.position.z);
    return z;
  }

  /* ---- paper storm ---- */
  function createPapers(scene, n) {
    const TT = T();
    const geo = new TT.PlaneGeometry(.26, .38);
    const mat = new TT.MeshBasicMaterial({ color: 0xffffff, side: TT.DoubleSide });
    const papers = [];
    for (let i = 0; i < n; i++) {
      const m = new TT.Mesh(geo, mat);
      m.visible = false;
      scene.add(m);
      papers.push({ m, vy: 0, sway: 0, rest: 0 });
    }
    return papers;
  }

  function triggerPapers(papers, px, pz) {
    for (const p of papers) {
      p.m.visible = true;
      p.m.position.set(px + (Math.random() - .5) * 9,
        1.5 + Math.random() * 4.5,
        pz - 1 - Math.random() * 22);
      p.m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.vy = 1.1 + Math.random() * 1.6;
      p.sway = Math.random() * 10;
      p.rest = 1.4 + Math.random();
    }
  }

  function updatePapers(papers, dt, t) {
    for (const p of papers) {
      if (!p.m.visible) continue;
      if (p.rest > 0 && p.m.position.y <= .03) {
        p.m.rotation.set(-Math.PI / 2, 0, p.m.rotation.z);
        p.rest -= dt;
        continue;
      }
      if (p.m.position.y > .03) {
        p.m.position.y -= p.vy * dt;
        p.m.position.x += Math.sin(t * 4 + p.sway) * dt * 1.2;
        p.m.rotation.x += dt * 3;
        p.m.rotation.z += dt * 2.2;
      } else {
        p.m.visible = false;
      }
    }
  }

  function clearPapers(papers) { papers.forEach(p => { p.m.visible = false; }); }

  /* ---- coffee steam (Points cloud parked at y=-50 when idle) ---- */
  function createSteam(scene, n) {
    const TT = T();
    const geo = new TT.BufferGeometry();
    geo.setAttribute('position', new TT.BufferAttribute(new Float32Array(n * 3).fill(-50), 3));
    const mat = new TT.PointsMaterial({
      color: 0xf2ead9, size: .22, transparent: true, opacity: 0, depthWrite: false });
    const pts = new TT.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    const life = new Float32Array(n);
    return {
      mat,
      emit(px, py, pz) {
        const pos = geo.attributes.position.array;
        for (let k = 0; k < 3; k++) {
          const i = (Math.random() * n) | 0;
          life[i] = .5 + Math.random() * .5;
          pos[i * 3] = px + (Math.random() - .5) * .5;
          pos[i * 3 + 1] = py + .8 + Math.random() * .4;
          pos[i * 3 + 2] = pz + .3;
        }
      },
      update(dt) {
        const pos = geo.attributes.position.array;
        const now = performance.now() * .004;
        for (let i = 0; i < n; i++) {
          if (life[i] > 0) {
            life[i] -= dt;
            pos[i * 3 + 1] += dt * 1.6;
            pos[i * 3] += Math.sin(now + i) * dt * .4;
            pos[i * 3 + 2] += dt * 1.2;
          } else if (mat.opacity > .01) {
            pos[i * 3 + 1] = -50;
          }
        }
        geo.attributes.position.needsUpdate = true;
      },
      reset() { life.fill(0); mat.opacity = 0; }
    };
  }

  return { TYPES, create, respawn, furthestZ,
           createPapers, triggerPapers, updatePapers, clearPapers, createSteam };
})();
