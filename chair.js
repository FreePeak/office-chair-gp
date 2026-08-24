/* Office Chair GP - office chair factory (seat, backrest, gas lift, 5 squeaky wheels) */
window.OCGP = window.OCGP || {};
OCGP.chair = (() => {
  const T = () => OCGP.T;

  function tagTexture(name, color) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(15,17,24,.78)';
    g.fillRect(6, 24, 500, 80);
    g.strokeStyle = color; g.lineWidth = 6;
    g.strokeRect(6, 24, 500, 80);
    g.fillStyle = '#ffffff';
    g.font = 'bold 44px Verdana';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, 256, 66, 480);
    const t = new (T().CanvasTexture)(c);
    t.colorSpace = T().SRGBColorSpace;
    return t;
  }

  /* root origin at floor, model faces -Z; userData.body leans/wobbles,
     userData.spinners are wheel holders spun by the caller */
  function makeChair(color) {
    const TT = T();
    const root = new TT.Group();
    const body = new TT.Group();
    root.add(body);

    // five wheel base
    const hub = new TT.Mesh(
      new TT.CylinderGeometry(.09, .09, .12, 10),
      new TT.MeshStandardMaterial({ color: 0x33363d }));
    hub.position.y = .14;
    body.add(hub);
    const armMat = new TT.MeshStandardMaterial({ color: 0x3c4048 });
    const wheelMat = new TT.MeshStandardMaterial({ color: 0x17181c, roughness: .6 });
    const spinners = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const holder = new TT.Group();
      holder.position.set(Math.sin(a) * .48, .11, Math.cos(a) * .48);
      const arm = new TT.Mesh(new TT.BoxGeometry(.06, .05, .5), armMat);
      arm.rotation.y = a + Math.PI / 2;
      arm.position.x = -Math.sin(a) * .22;
      arm.position.z = -Math.cos(a) * .22;
      holder.add(arm);
      const wheel = new TT.Mesh(new TT.CylinderGeometry(.11, .11, .08, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      holder.add(wheel);
      spinners.push(holder);
      body.add(holder);
    }

    // gas lift cylinder
    const lift = new TT.Mesh(
      new TT.CylinderGeometry(.05, .07, .45, 10),
      new TT.MeshStandardMaterial({ color: 0xaeb6c2, metalness: .7, roughness: .3 }));
    lift.position.y = .4;
    body.add(lift);

    // seat + backrest
    const cushion = new TT.MeshStandardMaterial({ color, roughness: .85 });
    const seat = new TT.Mesh(new TT.BoxGeometry(.72, .13, .68), cushion);
    seat.position.y = .68;
    body.add(seat);
    const back = new TT.Mesh(new TT.BoxGeometry(.68, .78, .12), cushion);
    back.position.set(0, 1.1, .3);
    back.rotation.x = -.12;
    body.add(back);

    root.userData = { body, spinners };
    return root;
  }

  return { tagTexture, makeChair };
})();
