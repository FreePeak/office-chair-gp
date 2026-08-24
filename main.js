/* Office Chair GP - game loop: player physics, collisions, camera, flow */
window.OCGP = window.OCGP || {};
OCGP_BOOT = function (THREE) {
  OCGP.T = THREE;
  const ui = OCGP.ui, audio = OCGP.audio;

  const GOAL_DIST = 1500, TIME_LIMIT = 120;
  const SEG_LEN = 40, SEG_COUNT = 12;
  const HALL_HALF = 6.2, DRIVE_HALF = 5.0;

  /* ---- renderer / scene / camera ---- */
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x272c38);
  scene.fog = new THREE.Fog(0x272c38, 35, 150);
  const camera = new THREE.PerspectiveCamera(72, 1, .1, 300);

  scene.add(new THREE.HemisphereLight(0xcfd6e6, 0x3a3630, 1.05));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.1);
  sun.position.set(4, 10, 6);
  scene.add(sun);

  function onResize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 95 : 72; // widen view in portrait
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', onResize);
  onResize();

  /* ---- world ---- */
  const corridor = OCGP.corridor.build(SEG_LEN, SEG_COUNT, HALL_HALF);
  for (const seg of corridor.segments) scene.add(seg);

  const obstacles = OCGP.obstacles.create(scene, 18, DRIVE_HALF);
  const papers = OCGP.obstacles.createPapers(scene, 70);
  const steam = OCGP.obstacles.createSteam(scene, 60);
  const rivals = OCGP.rivals.create(scene, OCGP.rivals.COUNT, DRIVE_HALF);

  const playerChair = OCGP.chair.makeChair(0x4a7fd0);
  scene.add(playerChair);
  const pBody = playerChair.userData.body;

  /* ---- state ---- */
  const S = {
    screen: 'start', started: false,
    time: TIME_LIMIT, dist: 0, speed: 0,
    steer: 0, boostMeter: 0, boostTime: 0, drifting: false,
    invuln: 0, squash: 1, shake: 0, countT: 0, squeakT: 0, place: 1,
  };

  /* ---- input ---- */
  const keys = {}, touch = { left: false, right: false, drift: false };
  S.coldDone = false; // cold open must be dismissed before keyboard can start the race
  addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
    keys[e.key.toLowerCase()] = true;
    if (!S.started && S.coldDone) startGame();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  const steerAxis = () =>
    (keys['arrowleft'] || keys['a'] || touch.left ? -1 : 0) +
    (keys['arrowright'] || keys['d'] || touch.right ? 1 : 0);
  const isDriftHeld = () => keys['shift'] || keys[' '] || touch.drift;

  /* Touch controls: LEFT/RIGHT steer buttons bottom-left, DRIFT button bottom-right.
     Each button tracks its own pointerIds so multi-touch never cross-releases. */
  function bindHold(el, setState) {
    const ids = new Set();
    el.addEventListener('pointerdown', e => {
      e.stopPropagation();
      ids.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (!S.started) startGame();
      setState(true);
      el.classList.add('on');
    });
    const release = e => {
      ids.delete(e.pointerId);
      if (ids.size) return;
      setState(false);
      el.classList.remove('on');
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }
  bindHold(ui.els.steerL, v => { touch.left = v; });
  bindHold(ui.els.steerR, v => { touch.right = v; });
  bindHold(ui.els.driftBtn, v => { touch.drift = v; });

  /* ---- flow ---- */
  function countdown() {
    S.screen = 'countdown';
    S.countT = 1.6;
    ui.announce('READY...', 900);
    const pre = OCGP.rivals.preRace(rivals);
    if (pre) ui.showBubble(pre.rival.grp.position, pre.text, 'taunt');
    setTimeout(() => { if (S.screen === 'countdown') { ui.announce('GO!', 800); audio.go(); } }, 900);
  }
  function startGame() {
    if (S.started) return;
    S.started = true;
    audio.init();
    ui.hideOverlay();
    audio.ready();
    countdown();
  }
  function resetGame() {
    ui.hideOverlay();
    Object.assign(S, {
      screen: 'countdown', time: TIME_LIMIT, dist: 0, speed: 0, steer: 0,
      boostMeter: 0, boostTime: 0, drifting: false, invuln: 0, squash: 1,
      shake: 0, place: 1, gapText: '', rubber: '',
    });
    playerChair.position.set(0, 0, 0);
    rivals.forEach((r, i) => {
      r.dist = 8 + i * 5; r.speed = r.baseSpeed;
      r.targetX = -2 + i * 1.4; r.wasAhead = true;
    });
    obstacles.forEach((o, i) => { o.grp.position.z = -(40 + i * 14); });
    OCGP.obstacles.clearPapers(papers);
    steam.reset();
    audio.ready();
    countdown();
  }
  function endGame(reachedGoal) {
    S.screen = 'over';
    const extra = {};
    if (reachedGoal) {
      const elapsed = TIME_LIMIT - S.time;
      if (window.FPS_Meta) FPS_Meta.round("office-chair-gp",
        { won: true, score: elapsed, lowerIsBetter: true, durationMs: Math.round(elapsed * 1000) });
      let best = NaN;
      try { best = parseFloat(localStorage.getItem('ocgpBestTime')); } catch (e) { /* ignore */ }
      if (!(best > 0) || elapsed < best) {
        try { localStorage.setItem('ocgpBestTime', elapsed.toFixed(2)); } catch (e) { /* ignore */ }
        extra.record = true; extra.best = elapsed;
      }
      extra.post = OCGP.rivals.settleRace(rivals, S.dist);
      if (extra.record) ui.announce('NEW OFFICE RECORD!', 1800);
    }
    ui.showEnd(reachedGoal, S, S.time, resetGame, extra);
  }

  /* ---- main loop ---- */
  let lastTs = performance.now();
  const camTarget = new THREE.Vector3();

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - lastTs) / 1000, .05);
    lastTs = now;
    const t = now / 1000;
    if (S.screen === 'countdown') {
      S.countT -= dt;
      if (S.countT <= 0) S.screen = 'play';
    }
    const playing = S.screen === 'play';

    updatePlayer(dt, t, playing);
    updateVisuals(dt, t);
    if (playing) {
      // global rubber-band state: player far ahead of every rival -> boost them; far behind -> ease
      let lo = Infinity, hi = -Infinity;
      for (const r of rivals) { if (r.dist < lo) lo = r.dist; if (r.dist > hi) hi = r.dist; }
      S.rubber = S.dist - hi > 200 ? 'boost' : lo - S.dist > 200 ? 'ease' : '';
    }
    OCGP.rivals.update(rivals, {
      playing, playerDist: S.dist, driveHalf: DRIVE_HALF, obstacles, rubber: S.rubber,
    }, dt, t, (r, line, cls) => ui.showBubble(r.grp.position, line, cls));

    if (playing) trackPlace();
    if (playing) recycleObstacles();
    corridor.recycle(playerChair.position.z);

    steam.update(dt);
    OCGP.obstacles.updatePapers(papers, dt, t);
    audio.setHum(S.speed, S.speed / 16, S.screen === 'over');

    updateCamera(dt);
    ui.setHud(S);
    ui.updateBubbles(camera, dt);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);

  /* ---- player physics ---- */
  function updatePlayer(dt, t, playing) {
    if (!playing) return;
    const ramp = Math.min(S.dist / 700, 4);
    let target = 12.5 + ramp;
    if (S.boostTime > 0) {
      S.boostTime -= dt;
      target += 8.5 * Math.max(S.boostTime / 2.2, 0);
      steam.mat.opacity = Math.min(1, steam.mat.opacity + dt * 4);
      steam.emit(playerChair.position.x, 0, playerChair.position.z);
      if (S.boostTime <= 0) steam.mat.opacity = 0;
    } else {
      steam.mat.opacity = Math.max(0, steam.mat.opacity - dt * 3);
    }

    const wantDrift = isDriftHeld();
    if (wantDrift) S.drifting = true;
    else if (S.drifting) {
      if (S.boostMeter >= 40) {
        S.boostMeter -= 40;
        S.boostTime = 2.2;
        ui.announce('AAAH, CAFFEINE', 1300);
        audio.boost();
        S.squash = 1.18; // stretch on launch
      }
      S.drifting = false;
    }
    if (S.drifting) {
      S.boostMeter = Math.min(100, S.boostMeter + 30 * dt);
      S.squeakT -= dt;
      if (S.squeakT <= 0) { audio.squeak(); S.squeakT = .22 + Math.random() * .12; }
    }

    S.speed += (target - S.speed) * Math.min(dt * 1.6, 1);
    S.steer += (steerAxis() - S.steer) * Math.min(dt * 8, 1);
    const latSpeed = S.steer * 6.5 * (S.drifting ? 1.7 : 1) * (S.speed / 14);
    playerChair.position.x += latSpeed * dt;
    if (Math.abs(playerChair.position.x) > DRIVE_HALF) {
      playerChair.position.x = Math.sign(playerChair.position.x) * DRIVE_HALF;
      S.speed *= .995;
    }
    playerChair.position.z -= S.speed * dt;
    S.dist += S.speed * dt;
    S.invuln = Math.max(0, S.invuln - dt);
    S.time -= dt;

    checkCollisions();
    if (S.dist >= GOAL_DIST) { ui.announce('MAILROOM!', 1500); endGame(true); }
    else if (S.time <= 0) { S.time = 0; endGame(false); }
  }

  function checkCollisions() {
    if (S.invuln > 0) return;
    for (const o of obstacles) {
      const dz = o.grp.position.z - playerChair.position.z;
      const dx = o.grp.position.x - playerChair.position.x;
      if (dz * dz + dx * dx < 1.1) {
        S.speed = Math.min(S.speed * .4, 6);
        S.invuln = 1.1;
        S.shake = .55;
        S.squash = .55;
        audio.hit();
        if (o.type === 'printer') {
          OCGP.obstacles.triggerPapers(papers, playerChair.position.x, playerChair.position.z);
          audio.paper();
          ui.announce('PRINTER JAM. PAPER STORM.', 1400);
          S.shake = .9;
        } else if (o.type === 'cooler') {
          ui.announce('HYDRATION HAZARD', 1000);
        } else {
          ui.announce('PLANTICIDE', 1000);
        }
        break;
      }
    }
  }

  /* ---- chair lean / wobble / squash and wheel spin ---- */
  function updateVisuals(dt, t) {
    const spdFac = S.speed / 16;
    S.yawVis = S.yawVis === undefined ? 0 : S.yawVis;
    S.yawVis += (-S.steer * .38 - S.yawVis) * Math.min(dt * 7, 1);
    playerChair.rotation.y = S.yawVis;
    const leanTarget = -S.steer * .22 * (S.drifting ? 1.6 : 1);
    S.lean = S.lean === undefined ? 0 : S.lean;
    S.lean += (leanTarget - S.lean) * Math.min(dt * 6, 1);
    pBody.rotation.z = S.lean + Math.sin(t * (7 + S.speed)) * .025 * spdFac;
    pBody.rotation.x = Math.sin(t * 9) * .015 * spdFac;
    S.squash = Math.max(.45, Math.min(1.25, S.squash));
    S.squash += (1 - S.squash) * Math.min(dt * 6, 1);
    const invSq = 1 / Math.sqrt(S.squash);
    pBody.scale.set(invSq, S.squash, invSq);
    for (const sp of playerChair.userData.spinners) sp.rotation.x -= (S.speed / .11) * dt;
  }

  /* ---- ranking / recycling ---- */
  function trackPlace() {
    let place = 1, nextGap = Infinity;
    for (const r of rivals) {
      if (r.dist > S.dist) {
        place++;
        const g = r.dist - S.dist;
        if (g < nextGap) nextGap = g;
      }
    }
    S.place = place;
    S.gapText = place > 1 && nextGap < Infinity ? 'GAP ' + Math.max(1, Math.round(nextGap)) + 'M' : '';
  }
  function recycleObstacles() {
    for (const o of obstacles) {
      if (o.grp.position.z > playerChair.position.z + 15) {
        OCGP.obstacles.respawn(o, OCGP.obstacles.furthestZ(obstacles), DRIVE_HALF);
      }
    }
  }

  /* ---- chase camera with screenshake and boost FOV kick ---- */
  function updateCamera(dt) {
    const portrait = camera.aspect < 1;
    camTarget.set(playerChair.position.x * .55, 2.6,
      playerChair.position.z + (portrait ? 7.5 : 6));
    camera.position.lerp(camTarget, Math.min(dt * 5, 1));
    if (S.shake > 0) {
      S.shake = Math.max(0, S.shake - dt * 1.6);
      // reduced-motion guard: decay always, apply jitter only when allowed
      if (!(window.FPS_Story && FPS_Story.reducedMotion())) {
        camera.position.x += (Math.random() - .5) * S.shake * .7;
        camera.position.y += (Math.random() - .5) * S.shake * .5;
      }
    }
    camera.lookAt(playerChair.position.x * .8, 1.1, playerChair.position.z - 6);
    camera.fov = (portrait ? 95 : 72) + (S.boostTime > 0 ? 8 : 0);
    camera.updateProjectionMatrix();
  }

  FPS_Story.coldOpen([
    { title: 'Q3 DELIVERY', body: 'The quarterly report is due in 90 seconds. Your chair is fast.' },
    // defer: story.js listens on document (fires before this file's window handler),
    // so a sync flip here would let the dismissing Space keypress also start the race
  ], () => { setTimeout(() => { S.coldDone = true; }, 0); });
  ui.showStart(startGame);
  /* debug/testing hook */
  OCGP.debug = { S, playerChair, rivals };
};
