// Embermere — an original one-day fishing game. Canvas only, no assets, no network.
// Aim with mouse or arrow keys, hold Space / mouse to charge, release to cast. When the
// bobber dips, press Space to hook, then hold/release to keep tension in the green band.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720;
let scale = 1, ox = 0, oy = 0;
function resize() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width / W, cv.height / H);
  ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
}
addEventListener('resize', resize); resize();

// Seeded RNG so screenshot scenes are identical every load.
let seed = Number(new URLSearchParams(location.search).get('seed') || 7) >>> 0;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const rr = (a, b) => a + rnd() * (b - a);

const SPECIES = [
  { name: 'Ember Perch', col: '#e8873a', belly: '#f7c873', kg: [0.3, 1.4], price: 9, fight: 0.7 },
  { name: 'Glass Minnow', col: '#9fd8e8', belly: '#e8fbff', kg: [0.1, 0.5], price: 14, fight: 0.5 },
  { name: 'Mossback Carp', col: '#7a9a4e', belly: '#cfe0a0', kg: [1.2, 4.5], price: 7, fight: 1.0 },
  { name: 'Dusk Pike', col: '#4e6e8e', belly: '#b8cfe0', kg: [1.0, 3.8], price: 16, fight: 1.3 },
  { name: 'Lantern Koi', col: '#e8e3d5', belly: '#ffb37a', kg: [0.8, 2.6], price: 34, fight: 1.1 },
  { name: 'Old Embermere', col: '#b8452e', belly: '#f0a868', kg: [5, 9], price: 55, fight: 1.8 },
];
const rodTip = { x: 318, y: 300 };
const S = {
  mode: 'title', t: 0, day: 180, aim: 0.55, charge: 0, charging: false,
  bob: null, phase: 'idle', biteAt: 0, biteWindow: 0, hooked: null,
  tension: 0.4, progress: 0, catches: [], coins: 0, bait: 1, rod: 1,
  msg: '', msgT: 0, splash: [], ripples: [], fish: [],
};
for (let i = 0; i < 9; i++) S.fish.push(newFish());
function newFish() {
  const sp = SPECIES[Math.floor(Math.pow(rnd(), 1.6) * SPECIES.length)];
  return { sp, x: rr(420, 960), y: rr(430, 660), dir: rnd() < 0.5 ? -1 : 1, v: rr(14, 34), ph: rr(0, 6) };
}
function say(m) { S.msg = m; S.msgT = 3.2; document.getElementById('status').textContent = m; }
const dayValue = () => S.catches.reduce((a, c) => a + c.value, 0);

function cast() {
  const dist = 180 + S.charge * 520;
  S.bob = { x: rodTip.x + dist * Math.cos(-0.12 + (S.aim - 0.5) * 0.5), y: 392 + S.charge * 240 + (S.aim - 0.5) * 60, fly: 0, fx: rodTip.x, fy: rodTip.y };
  S.phase = 'flying'; S.charge = 0;
}
function landBobber() {
  S.phase = 'waiting';
  S.biteAt = S.t + rr(2.2, 6) / S.bait;
  for (let i = 0; i < 10; i++) S.splash.push({ x: S.bob.x, y: S.bob.y, vx: rr(-40, 40), vy: rr(-90, -30), life: 0.6 });
  S.ripples.push({ x: S.bob.x, y: S.bob.y, r: 6, life: 2.4 });
  say('Bobber down. Watch for the dip…');
}
function hook() {
  if (S.phase !== 'bite') { say('Too soon — nothing there. Recast.'); S.phase = 'idle'; S.bob = null; return; }
  const sp = SPECIES[Math.floor(Math.pow(rnd(), 1.5) * SPECIES.length)];
  const kg = rr(sp.kg[0], sp.kg[1]);
  S.hooked = { sp, kg, value: Math.round(kg * sp.price), x: S.bob.x, y: S.bob.y + 26 };
  S.phase = 'reeling'; S.progress = 0.15; S.tension = 0.45;
  say('Hooked! Hold to reel, ease off in the red.');
}
function landCatch() {
  const c = S.hooked;
  S.catches.push(c);
  say(`Caught ${c.sp.name} — ${c.kg.toFixed(1)} kg, worth ${c.value} coins. Catch #${S.catches.length}!`);
  for (let i = 0; i < 22; i++) S.splash.push({ x: 360, y: 400, vx: rr(-90, 90), vy: rr(-160, -40), life: 0.8 });
  S.hooked = null; S.bob = null; S.phase = 'idle';
  S.fish.push(newFish());
}
function loseFish(why) { say(why); S.hooked = null; S.bob = null; S.phase = 'idle'; }

const keys = {};
addEventListener('keydown', e => {
  if (e.repeat) return; keys[e.code] = true;
  if (S.mode === 'title' && (e.code === 'Space' || e.code === 'Enter')) { S.mode = 'play'; say('Hold Space to charge your cast.'); return; }
  if (S.mode === 'end' && e.code === 'KeyR') location.search = '';
  if (e.code === 'Space') { e.preventDefault(); press(); }
  if (e.code === 'KeyB' && S.coins >= 40 && S.bait < 3) { S.coins -= 40; S.bait++; say('Better bait: bites come faster.'); }
  if (e.code === 'KeyN' && S.coins >= 60 && S.rod < 3) { S.coins -= 60; S.rod++; say('Sturdier rod: tension is kinder.'); }
  if (e.code === 'KeyL') endDay();
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') release(); });
let mouseDown = false;
cv.addEventListener('pointermove', e => {
  const x = (e.clientX * devicePixelRatio - ox) / scale, y = (e.clientY * devicePixelRatio - oy) / scale;
  S.aim = Math.max(0, Math.min(1, (y - 330) / 340));
  S.mouseX = x;
});
cv.addEventListener('pointerdown', () => { mouseDown = true; if (S.mode === 'title') { S.mode = 'play'; return; } press(); });
addEventListener('pointerup', () => { if (mouseDown) { mouseDown = false; release(); } });
function press() {
  if (S.mode !== 'play') return;
  if (S.phase === 'idle') S.charging = true;
  else if (S.phase === 'waiting' || S.phase === 'bite') hook();
}
function release() {
  if (S.mode !== 'play') return;
  if (S.charging) { S.charging = false; cast(); }
}
function endDay() {
  if (S.mode !== 'play') return;
  S.coins += dayValue(); S.mode = 'end';
  say(`Day sold: ${S.catches.length} fish for ${dayValue()} coins.`);
}

function step(dt) {
  S.t += dt; S.msgT = Math.max(0, S.msgT - dt);
  if (keys.ArrowUp) S.aim = Math.max(0, S.aim - dt * 0.7);
  if (keys.ArrowDown) S.aim = Math.min(1, S.aim + dt * 0.7);
  for (const f of S.fish) {
    f.x += f.dir * f.v * dt; f.ph += dt * 3;
    if (f.x < 400) f.dir = 1; if (f.x > 980) f.dir = -1;
    if (S.bob && S.phase === 'waiting' && Math.abs(f.x - S.bob.x) < 120) f.x += Math.sign(S.bob.x - f.x) * 22 * dt;
  }
  S.splash = S.splash.filter(p => (p.life -= dt) > 0);
  for (const p of S.splash) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; }
  S.ripples = S.ripples.filter(r => (r.life -= dt) > 0);
  for (const r of S.ripples) r.r += 26 * dt;
  if (S.mode !== 'play') return;
  S.day -= dt;
  if (S.day <= 0) { endDay(); return; }
  if (S.charging) S.charge = Math.min(1, S.charge + dt * 0.85);
  if (S.phase === 'flying' && S.bob) {
    S.bob.fly += dt * 1.7;
    if (S.bob.fly >= 1) landBobber();
  } else if (S.phase === 'waiting' && S.t >= S.biteAt) {
    S.phase = 'bite'; S.biteWindow = 0.9; say('It dips — NOW! Press Space!');
    S.ripples.push({ x: S.bob.x, y: S.bob.y, r: 4, life: 1.6 });
  } else if (S.phase === 'bite') {
    S.biteWindow -= dt;
    if (S.biteWindow <= 0) { say('It slipped away…'); S.phase = 'idle'; S.bob = null; }
  } else if (S.phase === 'reeling' && S.hooked) {
    const holding = keys.Space || mouseDown;
    const fight = S.hooked.sp.fight * (0.75 + 0.45 * Math.sin(S.t * 2.4));
    S.tension += ((holding ? 0.55 : -0.5) * fight / S.rod) * dt + rr(-0.05, 0.05) * dt;
    S.tension = Math.max(0, Math.min(1.15, S.tension));
    if (holding && S.tension > 0.25 && S.tension < 0.85) S.progress += dt * 0.16 * S.rod;
    else if (!holding) S.progress -= dt * 0.05;
    S.hooked.x += (370 - S.hooked.x) * dt * (0.25 + S.progress);
    S.hooked.y += (415 - S.hooked.y) * dt * 0.5;
    if (S.tension >= 1.1) loseFish('Snap! The line broke in the red.');
    else if (S.progress <= 0) loseFish('Slack line — it shook the hook.');
    else if (S.progress >= 1) landCatch();
  }
}

// ---------- drawing ----------
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, col, align = 'left', bold = false) {
  ctx.fillStyle = col; ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.fillText(s, x, y);
}
function drawFish(x, y, len, sp, dir, flip = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(flip);
  ctx.fillStyle = sp.col;
  ctx.beginPath(); ctx.ellipse(0, 0, len / 2, len / 4.6, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-len / 2, 0); ctx.lineTo(-len / 2 - len / 3.4, -len / 4); ctx.lineTo(-len / 2 - len / 3.4, len / 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = sp.belly;
  ctx.beginPath(); ctx.ellipse(len / 8, len / 9, len / 2.8, len / 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-len / 6 + i * len / 5, -len / 8, 3, len / 7, 0.3, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len / 3.1, -len / 11, len / 14, 0, 7); ctx.fill();
  ctx.fillStyle = '#12222e'; ctx.beginPath(); ctx.arc(len / 3.1, -len / 11, len / 26, 0, 7); ctx.fill();
  ctx.restore();
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0b1c26'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  // dusk sky
  const sky = ctx.createLinearGradient(0, 0, 0, 400);
  sky.addColorStop(0, '#2b3a63'); sky.addColorStop(0.55, '#c96f4a'); sky.addColorStop(1, '#f2b879');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 1000, 400);
  ctx.fillStyle = '#ffe3ae'; ctx.beginPath(); ctx.arc(800, 330, 46, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,227,174,.35)'; ctx.beginPath(); ctx.arc(800, 330, 74, 0, 7); ctx.fill();
  // far hills + pines
  ctx.fillStyle = '#3d4a63'; ctx.beginPath(); ctx.moveTo(0, 400);
  for (let x = 0; x <= 1000; x += 50) ctx.lineTo(x, 330 + 34 * Math.sin(x / 130 + 2));
  ctx.lineTo(1000, 400); ctx.fill();
  ctx.fillStyle = '#22352e';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % 1000, h = 34 + (i * 37) % 40, y = 398;
    ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.fill();
  }
  // water
  const wat = ctx.createLinearGradient(0, 400, 0, 720);
  wat.addColorStop(0, '#e08a52'); wat.addColorStop(0.18, '#38657c'); wat.addColorStop(1, '#12303f');
  ctx.fillStyle = wat; ctx.fillRect(0, 400, 1000, 320);
  ctx.strokeStyle = 'rgba(255,220,170,.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const y = 412 + i * 14, w = 26 + (i * 53) % 90, x = 740 + ((i * 97 + S.t * 14) % 160) - 80;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(190,230,240,.28)';
  for (let i = 0; i < 30; i++) {
    const y = 420 + (i * 41) % 285, x = (i * 211 + S.t * 22) % 1000;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 34, y); ctx.stroke();
  }
  // fish under the surface
  for (const f of S.fish) {
    ctx.globalAlpha = 0.75;
    drawFish(f.x, f.y + Math.sin(f.ph) * 5, 34 + f.sp.kg[1] * 5, f.sp, f.dir, Math.sin(f.ph) * 0.08);
    ctx.globalAlpha = 1;
  }
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(230,250,255,${Math.max(0, r.life / 2.4) * 0.8})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, 7); ctx.stroke();
  }
  // dock + angler
  ctx.fillStyle = '#5a4030'; ctx.fillRect(0, 448, 330, 16);
  ctx.fillStyle = '#6e4f39';
  for (let x = 6; x < 330; x += 42) ctx.fillRect(x, 448, 34, 7);
  ctx.fillStyle = '#46301f'; ctx.fillRect(40, 464, 14, 90); ctx.fillRect(280, 464, 14, 90);
  ctx.fillStyle = '#31435c'; ctx.fillRect(252, 372, 26, 76);           // legs/coat
  ctx.fillStyle = '#c96f4a'; ctx.beginPath(); ctx.arc(265, 352, 17, 0, 7); ctx.fill(); // head
  ctx.fillStyle = '#e8c873'; ctx.beginPath(); ctx.ellipse(265, 340, 30, 8, 0, 0, 7); ctx.fill(); // hat
  ctx.strokeStyle = '#31435c'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(272, 392); ctx.lineTo(306, 356); ctx.stroke();
  // rod + line
  const bend = S.phase === 'reeling' ? S.tension * 46 : S.charging ? S.charge * 30 : 6;
  ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(296, 368);
  ctx.quadraticCurveTo(318, 322, rodTip.x + bend * 0.4, rodTip.y + bend * 0.55); ctx.stroke();
  const tip = { x: rodTip.x + bend * 0.4, y: rodTip.y + bend * 0.55 };
  let lineEnd = null;
  if (S.phase === 'flying' && S.bob) {
    const k = S.bob.fly;
    lineEnd = { x: tip.x + (S.bob.x - tip.x) * k, y: tip.y + (S.bob.y - tip.y) * k - Math.sin(k * Math.PI) * 130 };
  } else if (S.bob && S.phase !== 'reeling') lineEnd = { x: S.bob.x, y: S.bob.y + (S.phase === 'bite' ? 7 : Math.sin(S.t * 2.4) * 2.5) };
  else if (S.hooked) lineEnd = { x: S.hooked.x, y: S.hooked.y - 14 };
  if (lineEnd) {
    ctx.strokeStyle = S.phase === 'reeling' && S.tension > 0.85 ? '#ff5a4a' : 'rgba(245,250,255,.9)';
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + lineEnd.x) / 2, Math.min(tip.y, lineEnd.y) - 26 + bend, lineEnd.x, lineEnd.y); ctx.stroke();
  }
  if (S.bob && S.phase !== 'reeling') {
    const by = lineEnd ? lineEnd.y : S.bob.y;
    ctx.fillStyle = '#e8452e'; ctx.beginPath(); ctx.arc(S.bob.x, by, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff7ea'; ctx.beginPath(); ctx.arc(S.bob.x, by, 8, 0, Math.PI); ctx.fill();
    if (S.phase === 'bite') text('!', S.bob.x, by - 22, 44, '#ffd94a', 'center', true);
  }
  if (S.hooked) {
    const h = S.hooked, thrash = Math.sin(S.t * 11) * 0.35;
    drawFish(h.x, h.y, 60 + h.kg * 13, h.sp, -1, thrash);
    text(`${h.sp.name} · ${h.kg.toFixed(1)} kg`, h.x, h.y - 52, 21, '#fff3d6', 'center', true);
  }
  ctx.fillStyle = '#dff4ff';
  for (const p of S.splash) { ctx.globalAlpha = Math.max(0, p.life); ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  // charge / tension meters
  if (S.charging || S.phase === 'reeling') {
    const v = S.charging ? S.charge : S.tension;
    rr2(360, 640, 520, 26, 13); ctx.fillStyle = 'rgba(8,24,34,.75)'; ctx.fill();
    const grad = ctx.createLinearGradient(360, 0, 880, 0);
    grad.addColorStop(0, '#57c785'); grad.addColorStop(0.7, '#ffd94a'); grad.addColorStop(1, '#ff5a4a');
    rr2(364, 644, 512 * Math.min(1, v), 18, 9); ctx.fillStyle = grad; ctx.fill();
    text(S.charging ? 'CAST POWER — release to throw' : 'LINE TENSION — hold to reel, ease off in the red', 620, 632, 19, '#fff3d6', 'center', true);
    if (S.phase === 'reeling') {
      rr2(360, 676, 520, 14, 7); ctx.fillStyle = 'rgba(8,24,34,.75)'; ctx.fill();
      rr2(362, 678, 516 * S.progress, 10, 5); ctx.fillStyle = '#7ad0e8'; ctx.fill();
    }
  }
  drawPanel();
  if (S.mode === 'title') {
    ctx.fillStyle = 'rgba(10,24,36,.55)'; ctx.fillRect(0, 0, 1000, 720);
    text('EMBERMERE', 500, 240, 92, '#ffe3ae', 'center', true);
    text('one dusk, one rod, one honest day’s catch', 500, 292, 27, '#f7e8cf', 'center');
    text('Aim: mouse / ↑↓    Cast: hold + release Space    Hook: Space on the dip', 500, 400, 24, '#dff4ff', 'center');
    text('Reel: hold Space, keep tension out of the red    L: sell & end day', 500, 438, 24, '#dff4ff', 'center');
    text('Press Space to start fishing', 500, 530, 30, '#ffd94a', 'center', true);
  }
  if (S.mode === 'end') {
    ctx.fillStyle = 'rgba(10,24,36,.62)'; ctx.fillRect(0, 0, 1000, 720);
    text('THE DAY’S WORTH', 500, 210, 64, '#ffe3ae', 'center', true);
    text(`${S.catches.length} fish caught · sold for ${dayValue()} coins`, 500, 276, 32, '#fff3d6', 'center', true);
    const best = [...S.catches].sort((a, b) => b.value - a.value)[0];
    if (best) text(`Best of the day: ${best.sp.name}, ${best.kg.toFixed(1)} kg — ${best.value} coins`, 500, 330, 26, '#dff4ff', 'center');
    text(`Purse: ${S.coins} coins · Bait lv.${S.bait} · Rod lv.${S.rod}`, 500, 384, 25, '#dff4ff', 'center');
    text('Press R to fish another day', 500, 470, 28, '#ffd94a', 'center', true);
  }
  if (S.msgT > 0 && S.mode === 'play') {
    rr2(210, 26, 580, 46, 23); ctx.fillStyle = 'rgba(8,24,34,.72)'; ctx.fill();
    text(S.msg, 500, 57, 23, '#fff3d6', 'center', true);
  }
}
function drawPanel() {
  ctx.fillStyle = '#16282f'; ctx.fillRect(1000, 0, 280, 720);
  ctx.fillStyle = '#c96f4a'; ctx.fillRect(1000, 0, 5, 720);
  text('CATCH LOG', 1140, 52, 30, '#ffe3ae', 'center', true);
  const mm = Math.max(0, Math.floor(S.day / 60)), ss = String(Math.max(0, Math.floor(S.day % 60))).padStart(2, '0');
  text(`Dusk in ${mm}:${ss}`, 1140, 92, 23, '#dff4ff', 'center');
  text(`Caught: ${S.catches.length}`, 1028, 140, 26, '#fff3d6', 'left', true);
  text(`Day value: ${dayValue()} coins`, 1028, 176, 24, '#ffd94a', 'left', true);
  text(`Purse: ${S.coins} coins`, 1028, 208, 21, '#b8cfe0');
  let y = 252;
  for (const c of S.catches.slice(-9)) {
    drawFish(1050, y - 7, 36, c.sp, 1);
    text(`${c.sp.name}`, 1080, y - 2, 17, '#f7e8cf');
    text(`${c.kg.toFixed(1)} kg · ${c.value} coins`, 1080, y + 16, 15, '#ffd94a');
    y += 44;
  }
  if (!S.catches.length) text('No fish yet — cast!', 1140, 280, 20, '#8fb3c4', 'center');
  ctx.strokeStyle = 'rgba(255,227,174,.35)'; ctx.beginPath(); ctx.moveTo(1024, 596); ctx.lineTo(1256, 596); ctx.stroke();
  text('SHOP', 1140, 628, 24, '#ffe3ae', 'center', true);
  text(`[B] Bait lv.${S.bait} — 40c`, 1030, 662, 20, S.coins >= 40 ? '#dff4ff' : '#6d8896');
  text(`[N] Rod lv.${S.rod} — 60c`, 1030, 692, 20, S.coins >= 60 ? '#dff4ff' : '#6d8896');
}

// Screenshot scenes: stage real game state, then freeze one frame.
const shot = new URLSearchParams(location.search).get('shot');
function stage(name) {
  S.mode = 'play'; S.day = 142;
  const demo = [[0, 0.9], [2, 2.8], [3, 1.9], [4, 1.4]];
  S.catches = demo.map(([i, kg]) => ({ sp: SPECIES[i], kg, value: Math.round(kg * SPECIES[i].price) }));
  if (name === 'start') { S.mode = 'title'; S.catches = []; S.day = 180; }
  if (name === 'play') {
    S.bob = { x: 700, y: 520 }; S.phase = 'reeling';
    S.hooked = { sp: SPECIES[3], kg: 2.4, value: 38, x: 700, y: 548 };
    S.tension = 0.62; S.progress = 0.45; say('Hooked! Hold to reel, ease off in the red.');
    for (let i = 0; i < 12; i++) S.splash.push({ x: 700 + rr(-40, 40), y: 530, vx: rr(-50, 50), vy: rr(-120, -40), life: 0.8 });
    S.ripples.push({ x: 700, y: 526, r: 34, life: 2 }, { x: 700, y: 526, r: 62, life: 1.4 });
  }
  if (name === 'end') { S.coins = dayValue(); S.mode = 'end'; S.bait = 2; }
  for (let i = 0; i < 90; i++) step(1 / 60);
  if (name === 'play') {
    S.phase = 'reeling'; S.tension = 0.62; S.progress = 0.45; S.msgT = 3;
    S.hooked.x = 700; S.hooked.y = 548;
  }
  draw();
}
if (shot) stage(shot);
else {
  let last = performance.now();
  const frame = now => { step(Math.min(0.05, (now - last) / 1000)); last = now; draw(); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
