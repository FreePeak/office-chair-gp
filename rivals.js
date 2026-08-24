/* Office Chair GP - rival NPC chairs named after coworker stereotypes,
   with name tags and overtake trash-talk / compliment lines */
window.OCGP = window.OCGP || {};
OCGP.rivals = (() => {
  const NAMES = [
    'GREG FROM FINANCE',
    'REPLY-ALL RANDY',
    'MICROWAVE FISH TERRY',
    'MEETING THAT COULD BE AN EMAIL',
  ];
  const COLORS = [0xd05a5a, 0x5ad08a, 0xd0b45a, 0x9a5ad0];
  const TAUNTS = [
    'MOVE OVER, INTERN.',
    'DID YOU JUST LOSE TO A PRINTER?',
    'MY ERGONOMICS ARE SUPERIOR.',
    'I AM REPLY-ALLING THIS RACE TO HR.',
    'CASTERS CHECKED. THEY ARE COMPANY PROPERTY.',
  ];
  const COMPLIMENTS = [
    'NICE DRIFT, COFFEE BREATH.',
    'TEACH ME YOUR WHEELY WAYS.',
    'HR WILL HEAR ABOUT THIS.',
    'OKAY THAT WAS KIND OF SICK.',
  ];

  /* ---- Rival Taunt Arc: trash talk shifts to grudging respect after >=3 losses ---- */
  const RESPECT_WINS = 3;
  const PRE_TRASH = [
    'HOPE YOUR TPS REPORTS ARE FILED. YOU ARE ABOUT TO LOSE.',
    'THAT CHAIR IS COMPANY PROPERTY. SO IS LAST PLACE.',
    'I SKIPPED LUNCH FOR THIS, INTERN.',
  ];
  const PRE_RESPECT = [
    'YOU AGAIN. FINE. LET US RACE.',
    'I STRETCHED MY CALVES THIS TIME. NO EXCUSES.',
  ];
  const POST_TRASH = [
    'SEE YOU AT STANDUP, LOSER.',
    'THE FAST LANE IS A PRIVILEGE, NOT A RIGHT.',
  ];
  const POST_RESPECT = [
    'FINE. YOUR CASTERS ARE SUPERIOR.',
    'I RESPECT YOU NOW. SLIGHTLY.',
    'OKAY. YOU ARE THE SPEED CHAIR.',
  ];
  const pick = arr => arr[(Math.random() * arr.length) | 0];
  function getWins() {
    try { return JSON.parse(localStorage.getItem('ocgpWins')) || {}; } catch (e) { return {}; }
  }
  function preRace(list) {
    if (!list || !list.length) return null;
    const r = pick(list);
    return { rival: r, text: pick((getWins()[r.name] || 0) >= RESPECT_WINS ? PRE_RESPECT : PRE_TRASH) };
  }
  /* Count a win vs each rival the player beat; post-race line from the runner-up. */
  function settleRace(list, playerDist) {
    const wins = getWins();
    let runner = null;
    for (const r of list) {
      if (r.dist < playerDist) {
        wins[r.name] = (wins[r.name] || 0) + 1;
        if (!runner || r.dist > runner.dist) runner = r;
      }
    }
    try { localStorage.setItem('ocgpWins', JSON.stringify(wins)); } catch (e) { /* ignore */ }
    if (!runner) return null;
    return { name: runner.name,
             text: pick((wins[runner.name] || 0) >= RESPECT_WINS ? POST_RESPECT : POST_TRASH) };
  }

  function create(scene, count, driveHalf) {
    const list = [];
    for (let i = 0; i < count; i++) {
      const grp = OCGP.chair.makeChair(COLORS[i]);
      const z = -(8 + i * 5);
      grp.position.set(-2 + i * 1.4, 0, z);
      scene.add(grp);
      const hex = '#' + new OCGP.T.Color(COLORS[i]).getHexString();
      const tag = new OCGP.T.Sprite(new OCGP.T.SpriteMaterial({
        map: OCGP.chair.tagTexture(NAMES[i], hex),
        depthTest: false, transparent: true }));
      tag.scale.set(2.6, .65, 1);
      tag.position.y = 2.15;
      tag.renderOrder = 5;
      grp.add(tag);
      list.push({
        name: NAMES[i], grp, dist: -z, speed: 12.5 + i * .3,
        baseSpeed: 12.4 + i * .35, phase: Math.random() * 10,
        targetX: -2 + i * 1.4, laneTimer: 2 + Math.random() * 2, wasAhead: true,
      });
    }
    return list;
  }

  /* ctx: { playing, playerDist, driveHalf, obstacles } ; onBubble(r, line, cls) */
  function update(list, ctx, dt, t, onBubble) {
    for (const r of list) {
      if (ctx.playing) {
        r.laneTimer -= dt;
        if (r.laneTimer <= 0) {
          r.laneTimer = 2 + Math.random() * 2.5;
          r.targetX = (Math.random() * 2 - 1) * (ctx.driveHalf - 1.5);
          // crude obstacle avoidance
          for (const o of ctx.obstacles) {
            const dz = o.grp.position.z - r.grp.position.z;
            if (dz < 0 && dz > -18 && Math.abs(o.grp.position.x - r.grp.position.x) < 1.5) {
              r.targetX = o.grp.position.x + (o.grp.position.x > 0 ? -2.6 : 2.6);
              break;
            }
          }
          r.targetX = Math.max(-(ctx.driveHalf - 1), Math.min(ctx.driveHalf - 1, r.targetX));
        }
        // speed noise plus rubber banding toward the player
        let spd = r.baseSpeed + Math.sin(t * .5 + r.phase) * 1.3;
        const gap = ctx.playerDist - r.dist;
        if (gap > 40) spd += 2.4;
        else if (gap < -40) spd -= 1.8;
        // global rubber-band: whole pack catches up when player runs away with it, eases when hopeless
        r.rubber = '';
        if (ctx.rubber === 'boost') { spd += 2.2; r.rubber = 'boost'; }
        else if (ctx.rubber === 'ease') { spd -= 1.2; r.rubber = 'ease'; }
        r.speed += (spd - r.speed) * Math.min(dt * 1.2, 1);
        r.dist += r.speed * dt;
        r.grp.position.z = -r.dist;
        r.grp.position.x += (r.targetX - r.grp.position.x) * Math.min(dt * 1.5, 1);
        r.grp.rotation.y = Math.max(-.3, Math.min(.3, (r.targetX - r.grp.position.x) * .25));

        // overtake events vs the player
        const ahead = r.dist > ctx.playerDist;
        if (ahead && !r.wasAhead) {
          onBubble(r, TAUNTS[(Math.random() * TAUNTS.length) | 0], 'taunt');
        } else if (!ahead && r.wasAhead && Math.random() < .6) {
          onBubble(r, COMPLIMENTS[(Math.random() * COMPLIMENTS.length) | 0], 'compliment');
        }
        r.wasAhead = ahead;
      }
      const rb = r.grp.userData.body;
      rb.rotation.z = Math.sin(t * 6 + r.phase) * .03;
      for (const sp of r.grp.userData.spinners) sp.rotation.x -= (r.speed / .11) * dt;
    }
  }

  return { create, update, preRace, settleRace, COUNT: NAMES.length };
})();
