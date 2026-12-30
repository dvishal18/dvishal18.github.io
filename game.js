import { loadAvatar, OUTFITS } from './avatar.js';
import { drawLetters, drawStreet, drawToken, drawTraffic, FONT } from './street.js';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const canvas = $('.world canvas');
const ctx = canvas.getContext('2d');
const bubble = $('.bubble');
const enter = $('.enter');
const room = $('.room');

const SPACE = 1000;
/** What Vishal wears and says at each place, the color of the room behind the door, and where he stops beside it. */
const PLACES = [
  ['college', 'tee', '#12908f', 'This is where phones became my subject.', 150],
  ['eatlab', 'tee', '#12a39a', 'My first job. The food was a bonus.', 238],
  ['reckonsys', 'teal', '#3f7be8', 'Four apps, all the way to production.', -10],
  ['paynearby', 'laptop', '#2fbf95', 'People booked their trains and flights here.', 60],
  ['nec', 'suit', '#4f62d8', 'My team builds maps for people who come to help.', 236],
  ['agents', 'rocket', '#ff7a63', 'They do the typing. I ask the questions.', 222],
  ['wakesquad', 'rocket', '#2fbf95', 'My own app. It wakes the whole team.', -30],
  ['garage', 'teal', '#12908f', 'What I build when nobody asks me to.', 232],
  ['library', 'blue', '#c2406b', 'Everything I got wrong first, written down.', 236],
  ['letterbox', 'blue', '#ff5a4a', 'You made it. Now tell me about you.', 150],
].map(([id, outfit, color, line, beside], i) => {
  const section = document.getElementById(id);
  return { id, outfit, picture: OUTFITS[outfit].file, color, line, x: 1000 + i * SPACE, stand: 1000 + i * SPACE + beside, title: section.querySelector('h2').textContent, short: section.dataset.short, section };
});
const START = 40;
const END = PLACES.at(-1).x + 270;

/** Name, place on the street, height. The high ones need a jump. */
const tokens = [
  ['Java', 640, 110], ['Android', 1500, 330], ['TypeScript', 2560, 120], ['Ionic', 3420, 340],
  ['Angular', 3640, 120], ['Capacitor', 4520, 335], ['MapLibre', 5400, 330], ['OpenLayers', 5660, 120],
  ['MCP', 6500, 335], ['React Native', 7520, 120], ['Firebase', 8480, 335], ['Python', 9500, 120],
].map(([name, x, up]) => ({ name, x, y: -up, taken: false }));

const letters = [['Vishal', 1, 40], ['Darekar', 0, 0]].flatMap(([word, row, shift]) => {
  ctx.font = `900 150px ${FONT}`;
  return [...word].map((char, i) => ({ char, row, shift, i, word, x: 0, y: 0, v: 0, turn: 0 }));
});
function placeLetters() {
  ctx.font = `900 150px ${FONT}`;
  for (const l of letters) {
    const before = ctx.measureText(l.word.slice(0, l.i)).width;
    l.x = 130 + l.shift + before + ctx.measureText(l.char).width / 2;
  }
}

const me = { x: START, y: 0, vx: 0, vy: 0, step: 0, facing: 1 };
let camera = 0;
let target = null; // Where a tap, the wheel or a stop sends him.
let openAt = null; // The place to go into on arrival.
let near = null;
let said = '';
let started = false;
let seconds = 0;
let confetti = [];
const held = new Set();
const seen = new Set();
const coarse = matchMedia('(pointer: coarse)');

let view = { left: 0, top: 0, width: 0, bottom: 0, scale: 1 };
function resize() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  const { clientWidth: w, clientHeight: h } = canvas;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  const under = h < 480 ? 130 : coarse.matches ? 218 : 168;
  const scale = Math.max(0.35, Math.min((h - under) / 700, w / 520, 1.35));
  view = { ...view, w, h, ratio, under, scale, width: w / scale, top: -(h - under) / scale, bottom: under / scale };
}

function hop() {
  if (me.y === 0) me.vy = -960;
}
function goTo(x, open = null) {
  target = Math.min(END, Math.max(-160, x));
  openAt = open;
}

function move(dt) {
  const way = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  let speed = 0;
  if (way) {
    target = openAt = null;
    speed = way * 430;
  } else if (target !== null) {
    const rest = target - me.x;
    if (Math.abs(rest) < 8) {
      target = null;
      if (openAt) enterRoom(openAt);
      openAt = null;
    } else speed = Math.sign(rest) * Math.min(Math.max(430, Math.abs(rest) * 1.7), 2200, Math.abs(rest) / dt);
  }
  if (speed) started = true;
  me.vx = target !== null && !way ? speed : me.vx + (speed - me.vx) * Math.min(1, dt * 14);
  if (Math.abs(me.vx) < 4) me.vx = 0;
  me.x = Math.min(END, Math.max(-160, me.x + me.vx * dt));
  if (me.vx) me.facing = Math.sign(me.vx);
  me.step += Math.min(Math.abs(me.vx), 900) * dt * 0.0215;
  const flying = me.y < 0;
  me.vy += 2500 * dt;
  me.y = Math.min(0, me.y + me.vy * dt);
  if (me.y === 0) {
    if (flying) for (const l of letters) if (Math.abs(l.x - me.x) < 260) l.v = -300 + Math.abs(l.x - me.x);
    me.vy = 0;
  }

  for (const l of letters) {
    if (me.vx && l.y === 0 && Math.abs(l.x - me.x) < 26) l.v = -330 - l.row * 60;
    l.v += 1700 * dt;
    l.y = Math.min(0, l.y + l.v * dt);
    if (l.y === 0) l.v = 0;
    l.turn = l.y * 0.0016 * (l.i % 2 ? 1 : -1);
  }
  for (const t of tokens) {
    if (t.taken || Math.abs(t.x - me.x) > 66 || t.y < me.y - 268 || t.y > me.y) continue;
    t.taken = true;
    burst(t.x, t.y, 14);
    const count = tokens.filter((x) => x.taken).length;
    $('.found').textContent = count === tokens.length ? 'All 12 tools found. You have good eyes!' : `${count} of ${tokens.length} tools found`;
    if (count === tokens.length) for (let i = 0; i < 6; i += 1) burst(me.x - 250 + i * 100, -420 - (i % 2) * 90, 30);
  }

  const place = PLACES.find((p) => Math.abs(p.x - me.x) < 285) ?? null;
  if (place !== near) {
    near = place;
    enter.hidden = !place;
    if (place) {
      enter.textContent = place.id === 'letterbox' ? 'Open the letterbox' : `Go in: ${place.short}`;
      seen.add(place.id);
    }
    PLACES.forEach((p) => {
      p.button.classList.toggle('seen', seen.has(p.id));
      if (p === place) p.button.setAttribute('aria-current', 'location');
      else p.button.removeAttribute('aria-current');
    });
  }

  const ahead = Math.min(view.width * 0.16, 200);
  // While he stands beside a building, the building is in the middle.
  const focus = near && !me.vx ? near.x * 0.6 + me.x * 0.4 : me.x + me.facing * ahead * (started ? 1 : 0);
  const wanted = Math.min(Math.max(focus - view.width / 2, homeLeft()), END + 160 - view.width);
  camera += (wanted - camera) * Math.min(1, dt * 4.5);
}
/** The street starts so that the name is in the picture. */
const homeLeft = () => Math.min(-210, 330 - view.width / 2);

function burst(x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * 6.283;
    const v = 160 + Math.random() * 380;
    confetti.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 200, life: 1, turn: a, color: ['#ff7a63', '#55e0c8', '#ffffff', '#3f7be8'][i % 4] });
  }
}

function say() {
  const line = near?.line ?? (started ? '' : `Hi, I'm Vishal. ${coarse.matches ? 'Hold an arrow and walk with me.' : 'Walk with me: use the arrow keys, or scroll.'}`);
  if (line !== said) {
    said = line;
    if (line) bubble.textContent = line;
  }
  bubble.classList.toggle('off', !line || Math.abs(me.vx) > 700);
  if (!line) return;
  const [bw, bh] = [bubble.offsetWidth, bubble.offsetHeight];
  const x = (me.x - camera) * view.scale;
  const left = Math.min(Math.max(x - bw / 2, 12), view.w - bw - 12);
  const y = view.h - view.under + (me.y - 262) * view.scale - bh - 12;
  bubble.style.transform = `translate(${left}px, ${Math.max(y, 72)}px)`;
  bubble.style.setProperty('--tail', `${Math.max(-bw / 2 + 26, Math.min(bw / 2 - 26, x - left - bw / 2))}px`);
}

function paint(draw, dt) {
  const k = view.scale * view.ratio;
  ctx.setTransform(k, 0, 0, k, -camera * k, (view.h - view.under) * view.ratio);
  view.left = camera;
  const progress = Math.min(1, Math.max(0, (camera + view.width / 2 - 300) / (END - 700)));
  drawStreet(ctx, { view, places: PLACES, progress, seconds, near: near?.id, length: END });
  drawLetters(ctx, letters);
  for (const t of tokens) if (!t.taken) drawToken(ctx, t, seconds);

  ctx.save();
  ctx.translate(me.x, 20);
  ctx.fillStyle = '#1b1f4b33';
  ctx.beginPath();
  ctx.ellipse(0, 2, 52 + me.y * 0.1, 8, 0, 0, 7);
  ctx.fill();
  ctx.translate(0, me.y);
  ctx.scale(0.33, 0.33);
  const closest = PLACES.reduce((a, b) => (Math.abs(b.x - me.x) < Math.abs(a.x - me.x) ? b : a));
  draw(ctx, closest.outfit, { moving: Math.abs(me.vx) > 30, step: me.step, air: me.y < 0 ? 1 : null, facing: me.facing });
  ctx.restore();

  drawTraffic(ctx, view, seconds);
  confetti = confetti.filter((c) => (c.life -= dt * 0.75) > 0);
  for (const c of confetti) {
    c.vy += 700 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    ctx.save();
    ctx.globalAlpha = Math.min(1, c.life * 2);
    ctx.translate(c.x, c.y);
    ctx.rotate(c.turn + c.life * 9);
    ctx.fillStyle = c.color;
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  say();
}

function enterRoom(place) {
  if (room.open) return;
  held.clear();
  target = openAt = null;
  const inside = place.section.cloneNode(true);
  inside.removeAttribute('id');
  inside.querySelector('h2').id = 'room-title';
  // Short rooms have space for him too.
  const figure = new Image();
  figure.src = `avatars/${place.picture}.webp`;
  figure.alt = '';
  figure.className = 'figure';
  $('.room-in').replaceChildren(inside, figure);
  room.style.setProperty('--place', place.color);
  const next = PLACES[PLACES.indexOf(place) + 1];
  $('.next').hidden = !next;
  if (next) $('.next').textContent = `Next: ${next.short}`;
  $('.next').onclick = () => {
    room.close();
    goTo(next.stand);
  };
  room.showModal();
  $('.room-in').scrollTop = 0;
}

function controls() {
  const nav = $('.stops');
  for (const p of PLACES) {
    p.button = document.createElement('button');
    p.button.type = 'button';
    const label = document.createElement('span');
    label.textContent = p.short;
    p.button.append(label);
    p.button.addEventListener('click', () => goTo(p.stand));
    nav.append(p.button);
  }
  const keys = { ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
  addEventListener('keydown', (e) => {
    if (room.open || !root.classList.contains('play') || e.metaKey || e.ctrlKey || e.altKey) return;
    const onButton = e.target.closest?.('button, a');
    if (keys[e.key]) held.add(keys[e.key]);
    else if ((e.key === ' ' && !onButton) || e.key === 'ArrowUp' || e.key === 'w') hop();
    else if (e.key === 'Enter' && !onButton && near) enterRoom(near);
    else return;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(keys[e.key]));
  addEventListener('blur', () => held.clear());

  for (const pad of document.querySelectorAll('.pad')) {
    const name = pad.dataset.pad;
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      pad.classList.add('on');
      if (name === 'jump') hop();
      else held.add(name);
    });
    const end = () => {
      pad.classList.remove('on');
      held.delete(name);
    };
    pad.addEventListener('pointerup', end);
    pad.addEventListener('pointercancel', end);
    pad.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // A tap on a building goes there and in. A tap elsewhere walks there. A swipe pulls the street along.
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, last: e.clientX, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x) > 10) drag.moved = true;
    if (drag.moved) goTo((target ?? me.x) - ((e.clientX - drag.last) * 2.2) / view.scale);
    drag.last = e.clientX;
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) {
      const x = camera + e.clientX / view.scale;
      const high = e.clientY < view.h - view.under - 6;
      const place = high && PLACES.find((p) => Math.abs(p.x - x) < 270);
      if (Math.abs(x - me.x) < 60 && high) hop();
      else goTo(place ? place.stand : x, place || null);
    }
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => (drag = null));
  $('.world').addEventListener('wheel', (e) => {
    e.preventDefault();
    const by = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    goTo((target ?? me.x) + by * (e.deltaMode ? 40 : 2.4));
  }, { passive: false });

  enter.addEventListener('click', () => near && enterRoom(near));
  $('.close').addEventListener('click', () => room.close());
  room.addEventListener('click', (e) => e.target === room && room.close());
  room.addEventListener('close', () => canvas.focus({ preventScroll: true }));
  $('.read').addEventListener('click', () => {
    root.classList.replace('play', 'can-play');
    scrollTo(0, 0);
  });
  $('.walk').addEventListener('click', () => {
    root.classList.replace('can-play', 'play');
    resize();
    canvas.focus({ preventScroll: true });
  });
  addEventListener('resize', resize);
}

async function start() {
  controls();
  const [draw] = await Promise.all([loadAvatar('tee'), document.fonts.load(`900 150px ${FONT}`, 'Vishal').catch(() => {})]);
  placeLetters();
  resize();
  const first = PLACES.find((p) => `#${p.id}` === location.hash);
  if (first) {
    me.x = first.stand;
    started = true;
  }
  camera = first ? first.x - view.width / 2 : homeLeft();
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (root.classList.contains('play') && view.w) {
      seconds += dt;
      if (!room.open) move(dt);
      paint(draw, dt);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// Without the street there is still the page.
start().catch((e) => {
  console.error(e);
  root.classList.remove('play', 'can-play');
});
