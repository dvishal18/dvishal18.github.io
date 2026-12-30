/** Draws the street: the sky, the hills and one building for each place. The ground is at y = 0, up is negative. */
export const FONT = '"Schibsted Grotesk", system-ui, sans-serif';
const INK = '#1b1f4b';

let g; // Where everything below paints.
let night = 0; // 0 by day, 1 at night.
let lit = false; // True in the second round, which paints only what shines.
let time = 0;

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t)).join()})`;
const shades = new Map();
/** The color as it looks at this time of day. */
function shade(color) {
  if (night === 0 || color.length !== 7) return color;
  const key = color + Math.round(night * 20);
  if (!shades.has(key)) {
    const by = hex('#5a68b0').map((v) => 1 - (1 - v / 255) * (Math.round(night * 20) / 20) * 0.74);
    shades.set(key, `rgb(${hex(color).map((v, i) => Math.round(v * by[i])).join()})`);
  }
  return shades.get(key);
}

function box(x, y, w, h, color, r = 0) {
  if (lit) return;
  g.fillStyle = shade(color);
  g.beginPath();
  if (r) g.roundRect(x, y, w, h, r);
  else g.rect(x, y, w, h);
  g.fill();
}
function poly(points, color) {
  if (lit) return;
  g.fillStyle = shade(color);
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.fill();
}
function disc(x, y, r, color) {
  if (lit) return;
  g.fillStyle = shade(color);
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}
function line(points, color, width) {
  if (lit) return;
  g.strokeStyle = shade(color);
  g.lineWidth = width;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
}
/** Something that shines, also by day when `always` is set. */
function glow(x, y, r, color, always = false) {
  const power = always ? 1 : night;
  if (!lit || power === 0) return;
  g.save();
  g.globalAlpha = power * 0.35;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r * 2.4, 0, 7);
  g.fill();
  g.globalAlpha = power;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.restore();
}
const luck = (n) => Math.abs(Math.sin(n * 127.1) * 43758.5) % 1;
/** A window. At night most of them are lit. */
function pane(x, y, w, h, r = 4, color = '#bfe6f7') {
  box(x, y, w, h, color, r);
  if (!lit || night === 0 || luck(x * 3 + y) < 0.22) return;
  g.globalAlpha = night;
  g.fillStyle = '#ffdf9e';
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  g.globalAlpha = 1;
}
function panes(x, y, columns, rows, w, h, gapX, gapY) {
  for (let i = 0; i < columns; i += 1) for (let j = 0; j < rows; j += 1) pane(x + i * (w + gapX), y + j * (h + gapY), w, h);
}
/** Text on a sign. It is painted in the second round, so that it stays readable at night. */
function sign(text, x, y, size, color = '#ffffff', weight = 800) {
  if (!lit) return;
  g.fillStyle = color;
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, x, y);
}
function door(x, color, w = 84, h = 150) {
  box(x - w / 2 - 8, -h - 8, w + 16, h + 8, '#ffffff', 6);
  box(x - w / 2, -h, w, h, color, 3);
  pane(x - w / 2 + 12, -h + 14, w - 24, 52, 4);
  disc(x + w / 2 - 14, -h / 2 + 8, 5, '#ffffff');
}
function tree(x, size, color = '#1f9d74') {
  box(x - 7 * size, -90 * size, 14 * size, 90 * size, '#7a4a3a', 3);
  const sway = Math.sin(time * 1.2 + x) * 3;
  disc(x + sway, -130 * size, 58 * size, color);
  disc(x - 38 * size + sway, -100 * size, 40 * size, color);
  disc(x + 38 * size + sway, -100 * size, 40 * size, color);
  if (!lit) {
    g.globalAlpha = 0.16;
    disc(x + 16 * size + sway, -150 * size, 30 * size, '#ffffff');
    g.globalAlpha = 1;
  }
}
function palm(x, h) {
  line([[x, 0], [x + 8, -h * 0.5], [x + 22, -h]], '#9a6a4c', 13);
  for (let i = 0; i < 7; i += 1) {
    const a = -Math.PI * (0.02 + i * 0.16) + Math.sin(time + i) * 0.03;
    const [ex, ey] = [x + 22 + Math.cos(a) * 88, -h + Math.sin(a) * 52 + 30];
    if (!lit) {
      g.fillStyle = shade(i % 2 ? '#1f9d74' : '#27b586');
      g.beginPath();
      g.moveTo(x + 22, -h);
      g.quadraticCurveTo((x + 22 + ex) / 2, ey - 62, ex, ey);
      g.quadraticCurveTo((x + 22 + ex) / 2, ey - 30, x + 22, -h);
      g.fill();
    }
  }
}
function lamp(x) {
  line([[x, 0], [x, -230]], '#3a3f78', 8);
  line([[x, -230], [x + 34, -244]], '#3a3f78', 8);
  box(x + 18, -246, 40, 12, '#3a3f78', 5);
  glow(x + 38, -230, 9, '#ffe3a8');
}

/** A small round figure with a face, for everyone who is not Vishal. */
function friend(x, y, shirt, { asleep = false, hop = 0, skin = '#c98a62', hair = '#2a2136' } = {}) {
  const up = -Math.abs(Math.sin(hop)) * 46;
  box(x - 20, y - 34 + up, 13, 34, INK, 5);
  box(x + 7, y - 34 + up, 13, 34, INK, 5);
  box(x - 27, y - 96 + up, 54, 70, shirt, 20);
  if (hop) {
    line([[x - 24, y - 82 + up], [x - 46, y - 122 + up]], shirt, 13);
    line([[x + 24, y - 82 + up], [x + 46, y - 122 + up]], shirt, 13);
  }
  disc(x, y - 122 + up, 30, skin);
  if (lit) return;
  g.fillStyle = shade(hair);
  g.beginPath();
  g.arc(x, y - 126 + up, 31, Math.PI, 0);
  g.fill();
  for (const side of [-11, 11]) {
    if (asleep) line([[x + side - 5, y - 117 + up], [x + side + 5, y - 117 + up]], INK, 3);
    else disc(x + side, y - 118 + up, 4, INK);
  }
  if (asleep) line([[x - 4, y - 105 + up], [x + 4, y - 105 + up]], INK, 3);
  else {
    g.fillStyle = shade(INK);
    g.beginPath();
    g.arc(x, y - 110 + up, 9, 0, Math.PI);
    g.fill();
  }
}

function robot(x, y, color, beat) {
  const arm = Math.sin(time * 3 + beat);
  box(x - 22, y - 60, 44, 46, color, 9);
  box(x - 26, y - 104, 52, 40, '#ffffff', 12);
  box(x - 18, y - 96, 36, 22, INK, 8);
  line([[x, y - 104], [x, y - 116]], '#ffffff', 4);
  line([[x - 20, y - 48], [x - 38, y - 30 + arm * 9]], '#ffffff', 8);
  line([[x + 20, y - 48], [x + 38, y - 30 - arm * 9]], '#ffffff', 8);
  box(x - 16, y - 14, 12, 14, '#ffffff', 3);
  box(x + 4, y - 14, 12, 14, '#ffffff', 3);
  if (lit) {
    g.fillStyle = '#55e0c8';
    const open = Math.sin(time * 1.7 + beat * 5) > -0.96 ? 9 : 2;
    g.fillRect(x - 11, y - 85 - open / 2, 7, open);
    g.fillRect(x + 4, y - 85 - open / 2, 7, open);
  }
  glow(x, y - 118, 4, '#ff7a63', true);
}

const BUILDINGS = {
  college() {
    tree(-300, 1.1);
    tree(305, 0.95, '#27b586');
    box(-230, -250, 460, 250, '#ff7a63');
    box(-242, -270, 484, 24, '#ffffff', 4);
    panes(-206, -218, 3, 2, 34, 62, 14, 34);
    panes(76, -218, 3, 2, 34, 62, 14, 34);
    box(-62, -420, 124, 420, '#f0634b');
    poly([[-82, -416], [0, -530], [82, -416]], '#12908f');
    disc(0, -352, 40, '#ffffff');
    // The clock shows the visitor's own time.
    const now = new Date();
    const hand = (turn, length, width) => line([[0, -352], [Math.sin(turn * 6.283) * length, -352 - Math.cos(turn * 6.283) * length]], INK, width);
    hand((now.getHours() + now.getMinutes() / 60) / 12, 19, 6);
    hand(now.getMinutes() / 60, 29, 4);
    line([[0, -530], [0, -600]], '#ffffff', 5);
    if (!lit) {
      g.fillStyle = shade('#3438c4');
      g.beginPath();
      g.moveTo(2, -598);
      for (let i = 0; i <= 8; i += 1) g.lineTo(2 + i * 9, -598 + Math.sin(time * 5 - i * 0.7) * i * 0.8);
      for (let i = 8; i >= 0; i -= 1) g.lineTo(2 + i * 9, -558 + Math.sin(time * 5 - i * 0.7) * i * 0.8);
      g.fill();
    }
    box(-150, -300, 300, 44, INK, 8);
    sign('Pune, 2015', 0, -277, 27);
    box(-90, -14, 180, 14, '#ffffff', 3);
    door(0, '#12908f', 78, 170);
  },

  eatlab() {
    palm(-310, 330);
    palm(300, 270);
    const roof = (y, w, h, color) => {
      if (lit) return;
      g.fillStyle = shade(color);
      g.beginPath();
      g.moveTo(-w / 2 - 26, y - 14);
      g.quadraticCurveTo(-w / 2 + 10, y + 4, -w * 0.3, y - h * 0.5);
      g.quadraticCurveTo(-30, y - h * 0.8, 0, y - h);
      g.quadraticCurveTo(30, y - h * 0.8, w * 0.3, y - h * 0.5);
      g.quadraticCurveTo(w / 2 - 10, y + 4, w / 2 + 26, y - 14);
      g.lineTo(w / 2, y + 12);
      g.lineTo(-w / 2, y + 12);
      g.fill();
    };
    box(-190, -330, 380, 330, '#12a39a');
    box(-120, -420, 240, 110, '#0f8f88');
    roof(-408, 300, 132, '#e4533c');
    line([[0, -536], [0, -582]], '#ffc27a', 7);
    roof(-318, 460, 96, '#ff7a63');
    panes(-88, -398, 4, 1, 32, 48, 16, 0);
    panes(-160, -262, 2, 1, 52, 70, 14, 0);
    panes(42, -262, 2, 1, 52, 70, 14, 0);
    box(-206, -182, 412, 46, INK, 8);
    sign('Eatlab', 0, -158, 31);
    for (let i = 0; i < 10; i += 1) box(-200 + i * 40, -136, 40, 30, i % 2 ? '#ffffff' : '#ff7a63', 5);
    door(-118, '#ff7a63', 78, 106);
    // The kitchen, open to the street.
    pane(-40, -100, 210, 62, 4);
    box(-50, -44, 232, 44, '#ffffff', 4);
    friend(30, -20, '#3438c4', { skin: '#dba27a' });
    box(-50, -44, 232, 44, '#ffffff', 4);
    box(90, -58, 66, 14, INK, 7);
    if (!lit) {
      for (let i = 0; i < 4; i += 1) {
        const up = (time * 0.35 + i / 4) % 1;
        g.globalAlpha = 0.55 * (1 - up);
        disc(122 + Math.sin(up * 6 + i) * 12, -66 - up * 90, 10 + up * 16, '#ffffff');
      }
      g.globalAlpha = 1;
    }
    for (const x of [-170, -60, 60, 170]) {
      disc(x, -296 + 12, 13, '#ffc27a');
      glow(x, -284, 11, '#ffc27a');
    }
  },

  reckonsys() {
    tree(-320, 1.25, '#27b586');
    box(-60, -540, 270, 540, '#3f7be8');
    box(-60, -540, 40, 540, '#3268cf');
    panes(-2, -504, 4, 8, 38, 34, 12, 18);
    box(-240, -300, 220, 300, '#ffffff');
    panes(-216, -268, 4, 3, 34, 40, 12, 22);
    box(-60, -584, 270, 54, INK, 8);
    sign('Reckonsys', 75, -556, 34);
    box(-256, -312, 236, 18, '#ff7a63', 4);
    door(-130, '#3438c4', 84, 118);
    // A roof garden, as Bangalore has them.
    for (const [x, r] of [[-220, 20], [-186, 27], [-146, 21], [-108, 28], [-70, 20]]) disc(x, -318, r, '#1f9d74');
    box(-256, -318, 236, 18, '#ff7a63', 4);
    tree(290, 1.35);
    tree(-210, 0.42, '#1f9d74');
  },

  paynearby() {
    // The train comes, waits and leaves again.
    const round = (time * 0.09) % 1;
    const ease = (v) => 1 - (1 - v) ** 3;
    const at = round < 0.3 ? -1500 + 1500 * ease(round / 0.3) : round < 0.6 ? 0 : 1700 * ((round - 0.6) / 0.4) ** 2.4;
    g.save();
    g.beginPath();
    g.rect(-430, -420, 860, 420);
    g.clip();
    box(-430, -46, 860, 8, '#7d83b8');
    for (let i = 0; i < 4; i += 1) {
      const x = at - 210 + i * -218;
      box(x, -176, 210, 122, '#ffffff', i === 0 ? 26 : 10);
      box(x, -100, 210, 26, '#3438c4');
      panes(x + 20, -158, 4, 1, 34, 44, 12, 0);
      for (const wheel of [36, 76, 134, 174]) disc(x + wheel, -50, 12, INK);
    }
    g.restore();
    if (!lit) {
      g.strokeStyle = shade('#2fbf95');
      g.lineWidth = 26;
      g.beginPath();
      g.arc(0, -190, 250, Math.PI, 0);
      g.stroke();
      g.globalAlpha = 0.28;
      g.fillStyle = shade('#d6fff2');
      g.beginPath();
      g.arc(0, -190, 238, Math.PI, 0);
      g.fill();
      g.globalAlpha = 1;
    }
    for (const x of [-125, 0, 125]) line([[x, -198], [x, -190 - Math.sqrt(238 ** 2 - x ** 2)]], '#2fbf95', 9);
    line([[-240, -198], [240, -198]], '#2fbf95', 16);
    for (const x of [-250, 250]) box(x - 14, -200, 28, 200, '#1d8f73', 3);
    box(-215, -272, 430, 60, INK, 10);
    sign('PayNearby', 0, -241, 38);
    box(-300, -34, 600, 34, '#c9cdea', 4);
    box(-300, -34, 600, 8, '#ff7a63', 4);
    box(138, -120, 92, 86, '#3438c4', 8);
    pane(152, -108, 64, 32, 4);
    sign('Tickets', 184, -58, 18);
    friend(-150, -34, '#ff7a63');
    // A plane, because flights were booked here too.
    const fly = ((time * 70) % 2200) - 1100;
    if (!lit) {
      g.save();
      g.translate(fly, -590);
      g.globalAlpha = 0.5;
      box(-330, -3, 290, 6, '#ffffff', 3);
      g.globalAlpha = 1;
      box(-60, -15, 130, 30, '#ffffff', 15);
      poly([[-58, -6], [-84, -48], [-58, -48], [-24, -6]], '#ff7a63');
      poly([[4, 4], [-42, 44], [-16, 44], [42, 4]], '#c9cdea');
      g.restore();
    }
  },

  nec() {
    line([[232, 0], [232, -560]], '#3a3f78', 10);
    for (let y = -520; y < -330; y += 60) line([[206, y + 60], [258, y], [206, y]], '#3a3f78', 5);
    glow(232, -566, 9, '#ff5a4a', Math.sin(time * 3) > 0);
    disc(196, -420, 26, '#ffffff');
    box(-270, -330, 460, 330, '#4f62d8');
    box(-290, -352, 500, 30, '#ffffff', 5);
    box(-290, -412, 330, 66, INK, 8);
    sign('NEC Software Solutions', -125, -378, 27);
    // The control room, with a live map on the wall.
    box(-246, -296, 412, 158, INK, 10);
    if (lit) {
      g.save();
      g.beginPath();
      g.roundRect(-238, -288, 396, 142, 6);
      g.clip();
      g.fillStyle = '#123a5c';
      g.fillRect(-238, -288, 396, 142);
      g.strokeStyle = '#2f86a8';
      g.lineWidth = 7;
      g.beginPath();
      for (const y of [-255, -205, -168]) { g.moveTo(-240, y); g.bezierCurveTo(-110, y - 34, 40, y + 34, 160, y - 8); }
      for (const x of [-180, -90, 20, 100]) { g.moveTo(x, -290); g.lineTo(x + 26, -140); }
      g.stroke();
      const along = (v, y) => {
        const t = v % 1, u = 1 - t;
        return [u ** 3 * -240 + 3 * u * u * t * -110 + 3 * u * t * t * 40 + t ** 3 * 160, u ** 3 * y + 3 * u * u * t * (y - 34) + 3 * u * t * t * (y + 34) + t ** 3 * (y - 8)];
      };
      [[0.08, -255, '#55e0c8'], [0.05, -205, '#ff7a63'], [0.065, -168, '#55e0c8'], [0.05, -205, '#ffffff', 0.5]].forEach(([v, y, c, from = 0]) => {
        const [x, py] = along(time * v + from, y);
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, py, 9, 0, 7);
        g.fill();
      });
      g.restore();
    }
    panes(-246, -112, 3, 1, 58, 58, 14, 0);
    door(90, '#ff7a63', 92, 122);
    // A police car, ready to go.
    const y = -6;
    box(-300, y - 50, 190, 38, '#ffffff', 10);
    poly([[-272, y - 48], [-250, y - 84], [-172, y - 84], [-146, y - 48]], '#ffffff');
    pane(-248, y - 78, 34, 26, 3);
    pane(-208, y - 78, 34, 26, 3);
    for (let i = 0; i < 6; i += 1) box(-300 + i * 32 + (i % 2 ? 0 : 0), y - 40, 32, 13, i % 2 ? '#3438c4' : '#ffc27a');
    for (const x of [-262, -148]) { disc(x, y - 10, 17, INK); disc(x, y - 10, 7, '#c9cdea'); }
    box(-228, y - 95, 34, 11, '#3438c4', 4);
    glow(Math.sin(time * 9) > 0 ? -219 : -203, y - 91, 8, '#4aa8ff', true);
  },

  agents() {
    box(-260, -300, 520, 300, '#ff7a63');
    for (let i = 0; i < 4; i += 1) {
      poly([[-260 + i * 130, -298], [-260 + i * 130, -388], [-130 + i * 130, -298]], '#e4533c');
      pane(-248 + i * 130, -354, 24, 50, 3);
    }
    box(150, -470, 48, 110, '#c74734', 4);
    if (!lit) for (let i = 0; i < 4; i += 1) {
      const up = (time * 0.18 + i / 4) % 1;
      g.globalAlpha = 0.5 * (1 - up);
      disc(174 + up * 60, -480 - up * 110, 14 + up * 26, '#ffffff');
      g.globalAlpha = 1;
    }
    box(-240, -286, 300, 54, INK, 8);
    sign('The agent workshop', -90, -258, 27);
    // The open hall: a ticket goes in, a checked pull request comes out.
    box(-240, -212, 370, 212, '#3a2f63', 8);
    box(-232, -204, 354, 204, '#4a3d7d', 6);
    ['#3f7be8', '#12a39a', '#ff7a63', '#3438c4'].forEach((c, i) => robot(-190 + i * 88, -64, c, i * 1.7));
    box(-240, -64, 370, 18, INK, 9);
    if (!lit) {
      g.save();
      g.beginPath();
      g.rect(-240, -130, 370, 90);
      g.clip();
      for (let i = 0; i < 4; i += 1) {
        const x = -270 + ((time * 42 + i * 108) % 432);
        const done = x > 30;
        box(x, -104, 46, 38, done ? '#2fbf95' : '#ffffff', 6);
        if (done) line([[x + 13, -85], [x + 21, -76], [x + 35, -95]], '#ffffff', 5);
        else for (const y of [-94, -85, -76]) line([[x + 10, y], [x + (y === -76 ? 24 : 36), y]], '#8d92c4', 3);
      }
      g.restore();
    }
    for (const x of [-220, 110]) box(x - 5, -48, 10, 48, INK);
    door(196, '#12a39a', 84, 150);
  },

  wakesquad(near) {
    const awake = near > 0;
    for (const x of [-280, 290]) {
      line([[x, 0], [x, -470]], '#3a3f78', 11);
      box(x - 44, -500, 88, 40, '#3a3f78', 6);
      for (const d of [-26, 0, 26]) glow(x + d, -480, 11, '#fff3d0');
    }
    // The court, with its net and a fence behind it.
    if (!lit) {
      g.globalAlpha = 0.45;
      for (let x = -260; x <= 270; x += 26) line([[x, 0], [x, -210]], '#ffffff', 2);
      for (let y = -210; y < 0; y += 26) line([[-260, y], [270, y]], '#ffffff', 2);
      g.globalAlpha = 1;
    }
    box(-280, -8, 570, 8, '#2fbf95');
    // A phone as tall as a house. It rings as soon as Vishal comes near.
    g.save();
    g.translate(-150, 0);
    if (awake) { g.translate(0, -8); g.rotate(Math.sin(time * 38) * 0.028); }
    box(-88, -390, 176, 390, INK, 30);
    box(-78, -380, 156, 370, awake ? '#ff7a63' : '#23285f', 22);
    if (lit) {
      g.globalAlpha = 1;
      g.fillStyle = awake ? '#ff7a63' : '#23285f';
      g.beginPath();
      g.roundRect(-78, -380, 156, 370, 22);
      g.fill();
    }
    sign('5:30', 0, -300, 58, awake ? INK : '#ffffff');
    sign(awake ? 'Wake up!' : 'Alarm is set', 0, -248, 22, awake ? INK : '#b6badb', 700);
    if (lit) {
      g.fillStyle = '#55e0c8';
      g.fillRect(-56, -196, 76, 9);
      g.fillStyle = awake ? '#ffffff' : '#ff7a63';
      g.fillRect(20, -196, 36, 9);
    }
    g.restore();
    door(-150, '#2fbf95', 74, 124);
    if (awake && lit) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 7;
      for (let i = 0; i < 3; i += 1) {
        const r = (time * 1.4 + i / 3) % 1;
        g.globalAlpha = 1 - r;
        g.beginPath();
        g.arc(-150, -210, 220 + r * 110, -2.5, -0.64);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    box(0, -46, 250, 14, '#c98a62', 5);
    for (const x of [22, 218]) box(x, -34, 12, 34, '#8a5a40');
    const lift = awake ? 0 : -14;
    [['#3f7be8', '#c98a62'], ['#ff7a63', '#dba27a'], ['#12a39a', '#a86d49']].forEach(([shirt, skin], i) => {
      friend(46 + i * 80, awake ? 0 : lift - 12, shirt, { asleep: !awake, hop: awake ? time * 7 + i * 1.2 : 0, skin });
      if (!awake && lit) {
        const up = (time * 0.4 + i / 3) % 1;
        g.globalAlpha = Math.sin(up * Math.PI);
        sign('z', 72 + i * 80 + up * 16, -176 - up * 52, 20 + up * 14);
        g.globalAlpha = 1;
      }
    });
    box(20, -262, 220, 54, INK, 8);
    line([[44, -208], [44, -166]], INK, 0.01);
    sign('WakeSquad', 130, -234, 32);
  },

  garage() {
    tree(330, 1.05);
    box(-250, -270, 500, 270, '#12908f');
    poly([[-284, -262], [0, -400], [284, -262]], '#ffffff');
    poly([[-232, -262], [0, -374], [232, -262]], '#0f7d7c');
    sign('Garage', 0, -296, 34);
    box(-222, -238, 330, 238, '#0b4a55', 6);
    for (let i = 0; i < 4; i += 1) box(-222, -238 + i * 11, 330, 8, '#d7f3ee', 2);
    // Nish: a target. Trackboard: a map. Dairy Power: a milk can.
    [['#ffffff', 46], ['#3f7be8', 36], ['#ff7a63', 25], ['#ffffff', 12], [INK, 5]].forEach(([c, r]) => disc(-158, -122, r, c));
    box(-92, -170, 106, 92, '#ffffff', 5);
    box(-85, -163, 92, 78, '#bdebd6', 3);
    line([[-85, -112], [-52, -130], [-24, -104], [7, -122]], '#3f7be8', 7);
    disc(-44, -142, 8, '#ff7a63');
    poly([[-51, -139], [-37, -139], [-44, -124]], '#ff7a63');
    box(-104, -58, 200, 12, '#c98a62', 3);
    for (const x of [-94, 78]) box(x, -46, 9, 46, '#8a5a40');
    box(38, -104, 46, 48, '#d9dcef', 9);
    box(46, -122, 30, 22, '#c3c7e2', 6);
    box(-78, -86, 56, 28, INK, 4);
    if (lit) { g.fillStyle = '#55e0c8'; for (let i = 0; i < 3; i += 1) g.fillRect(-70, -80 + i * 7, 16 + luck(i + Math.floor(time * 2)) * 26, 3); }
    line(Array.from({ length: 13 }, (_, i) => [-250 + i * 42, -238 + Math.sin((i / 12) * Math.PI) * 34]), INK, 3);
    for (let i = 1; i < 12; i += 1) glow(-250 + i * 42, -230 + Math.sin((i / 12) * Math.PI) * 34, 6, i % 2 ? '#ffdf9e' : '#ff9d8a');
    door(180, '#ff7a63', 80, 146);
  },

  library() {
    // A house of books. The door is in the lowest one.
    const book = (x, y, w, h, color, title, size) => {
      box(x + 14, y + 8, w - 14, h - 16, '#fff8f0', 4);
      for (let i = 1; i < 4; i += 1) box(x + 30, y + 8 + ((h - 16) / 4) * i, w - 30, 2, '#d8cfe0');
      box(x, y, w - 10, 12, color, 6);
      box(x, y + h - 12, w - 10, 12, color, 6);
      box(x, y, 46, h, color, 16);
      box(x + 70, y + 12, w - 120, h - 24, color, 8);
      if (title) sign(title, x + 70 + (w - 120) / 2, y + h / 2 + 1, size);
    };
    book(-250, -176, 500, 176, '#3438c4');
    book(-206, -270, 440, 94, '#ff7a63', 'Library', 48);
    book(-236, -352, 420, 82, '#12908f', 'Spec Kit and agents', 28);
    book(-170, -424, 360, 72, '#c2406b', 'Maps', 30);
    book(-196, -494, 330, 70, '#3f7be8', 'Ionic', 30);
    if (!lit) {
      g.save();
      g.translate(-20, -496);
      const flap = Math.sin(time * 1.5) * 5;
      g.fillStyle = shade('#ffffff');
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(s * 50, -44 - flap, s * 116, -34 - flap);
        g.lineTo(s * 116, 2 - flap / 2);
        g.quadraticCurveTo(s * 50, -10, 0, 0);
        g.fill();
      }
      g.restore();
    }
    // Pages that fly off.
    for (let i = 0; i < 5; i += 1) {
      const up = (time * 0.09 + i / 5) % 1;
      if (lit) continue;
      g.save();
      g.globalAlpha = Math.sin(up * Math.PI);
      g.translate(-20 + Math.sin(up * 8 + i * 2) * 130, -520 - up * 190);
      g.rotate(Math.sin(time + i) * 0.6);
      box(-15, -11, 30, 22, '#ffffff', 2);
      g.restore();
    }
    door(-90, '#ff7a63', 80, 140);
    pane(20, -132, 60, 84, 30);
    pane(110, -132, 60, 84, 30);
  },

  letterbox() {
    tree(-300, 1.3, '#1f9d74');
    lamp(-190);
    box(-78, -330, 156, 330, '#ff5a4a', 0);
    if (!lit) {
      g.fillStyle = shade('#ff5a4a');
      g.beginPath();
      g.ellipse(0, -330, 78, 62, 0, Math.PI, 0);
      g.fill();
    }
    box(-92, -340, 184, 20, '#e0402f', 8);
    box(-88, -26, 176, 26, INK, 4);
    box(-54, -290, 108, 18, INK, 8);
    // A letter that goes in and out.
    const out = (Math.sin(time * 1.6) + 1) * 14;
    box(-40, -284 - 34 - out, 80, 40 + out, '#ffffff', 3);
    line([[-38, -316 - out], [0, -296 - out], [38, -316 - out]], '#c9cdea', 4);
    box(-54, -282, 108, 10, INK, 5);
    box(-58, -240, 116, 88, '#ffffff', 6);
    sign('Write', 0, -211, 30, '#e0402f');
    sign('to me', 0, -180, 30, '#e0402f');
    box(120, -56, 170, 14, '#c98a62', 4);
    box(120, -96, 170, 12, '#c98a62', 4);
    for (const x of [134, 266]) box(x, -96, 10, 96, '#8a5a40');
  },
};

const SKY = [
  [0, '#ff9f8c', '#ffe6d8', '#f08a86'],
  [0.05, '#ffbcab', '#fff0e2', '#f0a49c'],
  [0.13, '#8ed2f7', '#ffeadc', '#9cc3e2'],
  [0.3, '#2ea3ee', '#cdf0fb', '#6bbfd6'],
  [0.52, '#2b8fe3', '#c5ecf6', '#5fb3cf'],
  [0.68, '#3e63c4', '#ffb394', '#7d72b4'],
  [0.82, '#1c2a78', '#e8737a', '#4a4590'],
  [1, '#0a1040', '#2f4a9c', '#1f2a68'],
];
function skyAt(p) {
  const i = Math.max(1, SKY.findIndex(([at]) => at >= p));
  const [a, b] = [SKY[i - 1], SKY[i]];
  const t = Math.min(1, Math.max(0, (p - a[0]) / (b[0] - a[0])));
  return [1, 2, 3].map((k) => mix(a[k], b[k], t));
}

/** Paints everything but Vishal. `view` is what the camera sees, in units of the street. */
export function drawStreet(ctx, { view, places, progress, seconds, near, length }) {
  g = ctx;
  time = seconds;
  night = Math.min(1, Math.max(0, (progress - 0.56) / 0.28));
  const { left, top, width, bottom } = view;
  const [high, low, far] = skyAt(progress);

  const sky = g.createLinearGradient(0, top, 0, 0);
  sky.addColorStop(0, high);
  sky.addColorStop(1, low);
  g.fillStyle = sky;
  g.fillRect(left, top, width, -top + 2);

  // Stars, and one light in the sky: the sun goes down, the moon comes up.
  if (night > 0) {
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i += 1) {
      g.globalAlpha = night * (0.45 + 0.55 * Math.abs(Math.sin(time * 0.8 + i)));
      const size = 1.5 + luck(i + 9) * 2.5;
      g.fillRect(left + luck(i) * width, top + luck(i + 50) * -top * 0.72, size, size);
    }
    g.globalAlpha = 1;
  }
  const arc = Math.min(1, progress / 0.72);
  const sunX = left + width * (0.2 + 0.62 * arc);
  const sunY = top * (0.3 + 0.52 * Math.sin(0.35 + arc * 2.75));
  if (progress < 0.8) {
    g.fillStyle = '#ffffff';
    g.globalAlpha = 0.25;
    g.beginPath(); g.arc(sunX, sunY, 92, 0, 7); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = progress > 0.55 ? '#ffd0a8' : '#fff6e4';
    g.beginPath(); g.arc(sunX, sunY, 58, 0, 7); g.fill();
  }
  if (night > 0.4) {
    const rise = (night - 0.4) / 0.6;
    const [mx, my] = [left + width * 0.76, top * (0.3 + 0.42 * rise)];
    g.fillStyle = '#fff6e4';
    g.beginPath(); g.arc(mx, my, 50, -2.2, 1.35); g.quadraticCurveTo(mx + 26, my - 6, mx + Math.cos(-2.2) * 50, my + Math.sin(-2.2) * 50); g.fill();
  }

  // Clouds, hills and roofs far away. They move slower than the street.
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 16; i += 1) {
    const x = i * 420 + luck(i) * 200 + time * 7 + left * 0.86;
    const y = top * (0.42 + luck(i + 3) * 0.45);
    if (x < left - 200 || x > left + width + 200) continue;
    g.globalAlpha = 0.75 - night * 0.62;
    g.beginPath();
    g.roundRect(x - 90, y - 16, 180, 32, 16);
    g.roundRect(x - 44, y - 42, 96, 52, 26);
    g.fill();
  }
  g.globalAlpha = 1;
  const range = (speed, base, size, alpha, seed) => {
    g.globalAlpha = alpha;
    g.fillStyle = far;
    g.beginPath();
    g.moveTo(left, 0);
    for (let x = left; x <= left + width + 24; x += 24) {
      const u = (x - left * speed) / 1000 + seed;
      g.lineTo(x, -base - size * (Math.sin(u * 4.1) * 0.5 + Math.sin(u * 9.7) * 0.28 + Math.abs(Math.sin(u * 2.3)) * 0.6));
    }
    g.lineTo(left + width + 24, 0);
    g.fill();
  };
  range(0.8, 150, 110, 0.4, 1);
  range(0.62, 70, 90, 0.6, 5);
  g.globalAlpha = 0.85;
  g.fillStyle = far;
  for (let i = -2; i < 90; i += 1) {
    const x = i * 96 + left * 0.45;
    if (x < left - 100 || x > left + width + 100) continue;
    const h = 90 + luck(i + 20) * 150;
    const w = 66 + luck(i) * 34;
    // Around Bangkok there are pointed towers among the houses.
    if (i > 7 && i < 24 && i % 3 === 0) {
      g.beginPath();
      g.moveTo(x, 0); g.quadraticCurveTo(x + 30, -h * 0.9, x + 38, -h * 1.7); g.quadraticCurveTo(x + 46, -h * 0.9, x + 76, 0);
      g.fill();
    } else g.fillRect(x, -h, w, h);
  }
  g.globalAlpha = 1;

  // The ground.
  const paint = (y, h, color) => { g.fillStyle = shade(color); g.fillRect(left, y, width, h); };
  paint(0, bottom, '#3b4184');
  paint(0, 34, '#f3e9e6');
  paint(34, 9, '#c9bfd0');
  g.fillStyle = shade('#8d92c4');
  for (let x = Math.floor(left / 130) * 130; x < left + width; x += 130) g.fillRect(x, 100, 66, 7);
  g.fillStyle = shade('#ddd0d3');
  for (let x = Math.floor(left / 90) * 90; x < left + width; x += 90) g.fillRect(x, 0, 3, 34);

  const inView = places.filter((p) => p.x > left - 460 && p.x < left + width + 460);
  for (lit of [false, true]) {
    for (let x = 480; x < length; x += 1000) if (x > left - 80 && x < left + width + 80) lamp(x);
    for (const place of inView) {
      g.save();
      g.translate(place.x, 0);
      BUILDINGS[place.id]?.(place.id === near ? 1 : 0);
      g.restore();
    }
  }
  lit = false;
}

/** The name in letters that stand on the street. They hop when Vishal passes. */
export function drawLetters(ctx, letters) {
  g = ctx;
  g.font = `900 150px ${FONT}`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  for (const l of letters) {
    g.save();
    g.translate(l.x, l.row * -126 + l.y);
    g.rotate(l.turn);
    g.fillStyle = '#d8503c';
    for (let i = 10; i > 0; i -= 1) g.fillText(l.char, i, -4 + i * 0.4);
    g.fillStyle = '#ffffff';
    g.fillText(l.char, 0, -4);
    g.restore();
  }
}

/** Traffic in front of the pavement. */
export function drawTraffic(ctx, view, seconds) {
  g = ctx;
  lit = false;
  const cars = [[170, '#ff7a63', 0], [120, '#12a39a', 2600], [150, '#3f7be8', 5600], [95, '#ffffff', 8200]];
  for (const [speed, color, from] of cars) {
    const x = ((from + seconds * speed) % 13000) - 600;
    if (x < view.left - 200 || x > view.left + view.width + 200) continue;
    const y = 96;
    box(x - 80, y - 46, 160, 34, color, 11);
    poly([[x - 52, y - 44], [x - 34, y - 78], [x + 28, y - 78], [x + 52, y - 44]], color);
    box(x - 32, y - 72, 28, 24, '#d6f0fa', 4);
    box(x + 4, y - 72, 26, 24, '#d6f0fa', 4);
    for (const w of [-46, 46]) { disc(x + w, y - 12, 15, INK); disc(x + w, y - 12, 6, '#c9cdea'); }
    lit = true;
    glow(x + 78, y - 32, 6, '#fff3d0');
    lit = false;
  }
}

/** A tool to pick up. */
export function drawToken(ctx, { x, y, name }, seconds) {
  const bounce = Math.sin(seconds * 2.4 + x) * 7;
  ctx.font = `800 22px ${FONT}`;
  const w = ctx.measureText(name).width + 34;
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(-w / 2 - 4, -25, w + 8, 50, 25); ctx.fill();
  ctx.fillStyle = '#55e0c8';
  ctx.beginPath(); ctx.roundRect(-w / 2, -21, w, 42, 21); ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 0, 1);
  ctx.restore();
}
