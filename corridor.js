/* Office Chair GP - infinite office corridor (tiled floor, cubicle walls,
   ceiling lights, recycled in SEG_COUNT segments of SEG_LEN meters) */
window.OCGP = window.OCGP || {};
OCGP.corridor = (() => {
  const T = () => OCGP.T;

  function carpetTexture(hallHalf, segLen) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#565d68';
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)';
      g.fillRect(Math.random() * 128 | 0, Math.random() * 128 | 0, 2, 2);
    }
    g.strokeStyle = 'rgba(20,22,28,.5)';
    g.lineWidth = 3;
    g.strokeRect(0, 0, 128, 128);
    const t = new (T().CanvasTexture)(c);
    t.wrapS = t.wrapT = T().RepeatWrapping;
    t.colorSpace = T().SRGBColorSpace;
    t.repeat.set(hallHalf, segLen / 2); // integer repeats keep tiles seamless on recycle
    return t;
  }

  /* forward is -Z; each segment group spans [z - SEG_LEN, z] */
  function build(segLen, segCount, hallHalf) {
    const TT = T();
    const root = new TT.Group();
    const floorTex = carpetTexture(hallHalf, segLen);
    const wallMats = [0x6d5a70, 0x5a6d84, 0x7a6a52].map(c =>
      new TT.MeshStandardMaterial({ color: c, roughness: .95 }));
    const trimMat = new TT.MeshStandardMaterial({ color: 0x2c303a });
    const lampMat = new TT.MeshBasicMaterial({ color: 0xfff6df });

    for (let s = 0; s < segCount; s++) {
      const seg = new TT.Group();

      const floor = new TT.Mesh(
        new TT.PlaneGeometry(hallHalf * 2, segLen),
        new TT.MeshStandardMaterial({ map: floorTex, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.z = -segLen / 2;
      seg.add(floor);

      const ceil = new TT.Mesh(
        new TT.PlaneGeometry(hallHalf * 2, segLen),
        new TT.MeshStandardMaterial({ color: 0x3a3f4c }));
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(0, 3.4, -segLen / 2);
      seg.add(ceil);

      const mat = wallMats[s % wallMats.length];
      for (let side = -1; side <= 1; side += 2) {
        const wall = new TT.Mesh(new TT.BoxGeometry(.25, 2.1, segLen), mat);
        wall.position.set(side * (hallHalf - .12), 1.05, -segLen / 2);
        seg.add(wall);
        const rail = new TT.Mesh(new TT.BoxGeometry(.32, .08, segLen), trimMat);
        rail.position.set(side * (hallHalf - .12), 2.14, -segLen / 2);
        seg.add(rail);
        for (let l = 0; l < 4; l++) {
          const lamp = new TT.Mesh(new TT.BoxGeometry(1.4, .08, .5), lampMat);
          lamp.position.set(side * (hallHalf - 1.6) * .5, 3.35, -(l * 10 + 5));
          seg.add(lamp);
        }
      }
      seg.position.z = -s * segLen + 20;
      root.add(seg);
    }
    return { segments: root.children, recycle(playerZ) {
      for (const seg of root.children) {
        if (seg.position.z - segLen > playerZ + 25) seg.position.z -= segCount * segLen;
      }
    } };
  }

  return { build };
})();
