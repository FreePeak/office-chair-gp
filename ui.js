/* Office Chair GP - HUD, announcements, speech bubbles, start/end overlays */
window.OCGP = window.OCGP || {};
OCGP.ui = (() => {
  const $ = id => document.getElementById(id);
  const els = {
    spd: $('spd'), dst: $('dst'), tim: $('tim'), place: $('place'),
    fill: $('boostFill'), announce: $('announce'), boostWrap: $('boostWrap'),
    bubbles: $('bubbles'), overlay: $('overlay'), card: $('card'),
    driftBtn: $('driftBtn'), steerL: $('steerL'), steerR: $('steerR'),
  };
  let announceTimer = null;
  const bubbles = [];
  const v3 = () => new OCGP.T.Vector3();

  function ordinal(n) { return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : n + 'TH'; }

  function announce(text, ms) {
    els.announce.textContent = text;
    els.announce.classList.add('show');
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => els.announce.classList.remove('show'), ms || 1100);
  }

  function showBubble(worldPos, text, cls) {
    const el = document.createElement('div');
    el.className = 'bubble ' + cls;
    el.textContent = text;
    els.bubbles.appendChild(el);
    bubbles.push({ el, pos: worldPos.clone(), life: 2.6 });
  }

  function updateBubbles(camera, dt) {
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.life -= dt;
      const v = v3().copy(b.pos).setY(2.5).project(camera);
      if (b.life <= 0 || v.z > 1) {
        b.el.remove();
        bubbles.splice(i, 1);
        continue;
      }
      b.el.style.left = ((v.x * .5 + .5) * innerWidth) + 'px';
      b.el.style.top = ((-v.y * .5 + .5) * innerHeight) + 'px';
      b.el.style.opacity = Math.min(1, b.life);
    }
  }

  function setHud(s) {
    els.spd.textContent = Math.round(s.speed * 8.64); // silly km/h scale
    els.dst.textContent = Math.floor(s.dist);
    els.tim.textContent = Math.ceil(s.time);
    els.place.innerHTML = ordinal(s.place) +
      (s.gapText ? '<span class="gap"> &#183; ' + s.gapText + '</span>' : '');
    els.fill.style.width = s.boostMeter.toFixed(0) + '%';
    els.boostWrap.classList.toggle('full', s.boostMeter >= 100);
  }

  function showStart(onStart) {
    els.card.innerHTML =
      '<h1>OFFICE CHAIR GP</h1>' +
      '<h2>THE QUARTERLY PERFORMANCE REVIEW GRAND PRIX</h2>' +
      '<p>The elevator is broken. The mailroom is 1500 meters away.' +
      ' You have a chair, five squeaky wheels, and a thermos of questionable espresso.</p>' +
      '<div class="keys">' +
      '<span class="key">&larr;</span><span class="key">&rarr;</span> or' +
      ' <span class="key">A</span><span class="key">D</span> steer' +
      ' (or the &#8592;/&#8594; buttons)<br>' +
      'hold <span class="key">SHIFT</span> (or DRIFT button) to drift and fill the COFFEE BOOST meter<br>' +
      'release the drift with meter charge to unleash a caffeine burst</div>' +
      '<p>Do not hit printers. Seriously. Printers fight back.</p>' +
      '<button id="bigBtn" class="bigBtn">CLOCK IN</button>';
    els.overlay.style.display = 'flex';
    $('bigBtn').addEventListener('click', onStart);
  }

  /* RANK_LINES indexed by final place (1..5). extra: {record, best, post:{name,text}} */
  function showEnd(reachedGoal, s, timeLeft, onRestart, extra) {
    extra = extra || {};
    const line = reachedGoal
      ? 'YOU REACHED THE MAILROOM WITH ' + Math.ceil(timeLeft) + 'S LEFT.'
      : 'TIME, EVERYONE. BACK TO YOUR DESKS.';
    els.card.innerHTML =
      '<h1>' + (reachedGoal ? 'DELIVERY COMPLETE' : 'SHIFT OVER') + '</h1>' +
      '<h2>FINAL PLACE: ' + ordinal(s.place) + ' OF 5</h2>' +
      (extra.record
        ? '<div class="record">NEW OFFICE RECORD: ' + extra.best.toFixed(1) + 'S</div>' : '') +
      '<p>' + line + '</p><p>' + RANK_LINES[s.place - 1] + '</p>' +
      (extra.post
        ? '<p class="postline"><b>' + extra.post.name + ':</b> "' + extra.post.text + '"</p>' : '') +
      '<button id="againBtn" class="bigBtn">RACE AGAIN</button>';
    els.overlay.style.display = 'flex';
    $('againBtn').addEventListener('click', onRestart);
  }
  const RANK_LINES = [
    'UNTOUCHABLE. HR HAS SCHEDULED A MEETING ABOUT YOUR SPEED.',
    'SILVER. GREG FROM FINANCE DEMANDS A RECOUNT.',
    'PODIUM. THE PLANT WITNESSED EVERYTHING.',
    'MIDDLE OF THE PACK. LIKE YOUR LAST PERFORMANCE REVIEW.',
    'LAST. EVEN THE PRINTER FINISHED AHEAD OF YOU.',
  ];

  /* ---- sound toggle (persisted in localStorage via OCGP.audio) ---- */
  {
    let muted = false;
    try { muted = localStorage.getItem('ocgpMuted') === '1'; } catch (e) { /* ignore */ }
    const snd = document.createElement('button');
    snd.id = 'sndBtn';
    snd.type = 'button';
    const sync = () => { snd.textContent = 'SOUND: ' + (muted ? 'OFF' : 'ON'); };
    sync();
    snd.addEventListener('click', () => {
      muted = !muted;
      try { localStorage.setItem('ocgpMuted', muted ? '1' : '0'); } catch (err) { /* ignore */ }
      if (OCGP.audio.setMuted) OCGP.audio.setMuted(muted);
      sync();
    });
    $('ui').appendChild(snd);
  }

  return { els, ordinal, announce, showBubble, updateBubbles, setHud,
           hideOverlay: () => { els.overlay.style.display = 'none'; },
           showStart, showEnd };
})();
