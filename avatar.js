/**
 * Vishal's cartoon figure as a paper puppet. Every outfit is one picture. Its legs are cut out here and
 * swing at the hip and the knee. All numbers are pixels in the picture, which is 760 high.
 */
export const OUTFITS = {
  tee: { file: 'idea', hem: 405, crotch: [162, 455], legs: [[118, 112, 690], [207, 262, 690]] },
  teal: { file: 'thumb', hem: 440, crotch: [180, 488], legs: [[132, 138, 655], [232, 282, 660]] },
  laptop: { file: 'laptop', hem: 425, crotch: [163, 460], legs: [[118, 60, 670], [212, 248, 665]] },
  suit: { file: 'point', hem: 400, crotch: [270, 464], legs: [[228, 200, 690], [312, 384, 665]], keep: [362, 515] },
  rocket: { file: 'rocket', hem: 440, crotch: [214, 494], legs: [[165, 186, 655], [262, 322, 660]] },
  blue: { file: 'walk', hem: 420, crotch: [148, 464], legs: [[113, 122, 672], [190, 238, 680]] },
};
const KNEE = 565;
const EDGE = 7;

function layer(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  return canvas;
}

/** The same shape in white and a little larger, for an edge like a sticker. */
function edgeOf(part) {
  return layer(part.width + 2 * EDGE, part.height + 2 * EDGE, (g) => {
    for (let i = 0; i < 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      g.drawImage(part, EDGE + Math.cos(a) * EDGE, EDGE + Math.sin(a) * EDGE);
    }
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#fff';
    g.fillRect(0, 0, part.width + 2 * EDGE, part.height + 2 * EDGE);
  });
}

function cut(picture, areas) {
  const part = layer(picture.width, picture.height, (g) => {
    g.beginPath();
    for (const [x, y, w, h] of areas) g.rect(x, y, w, h);
    g.clip();
    g.drawImage(picture, 0, 0);
  });
  return { part, edge: edgeOf(part) };
}

async function load(name) {
  const o = OUTFITS[name];
  const picture = new Image();
  picture.src = `avatars/${o.file}.webp`;
  await picture.decode();
  const { width: w, height: h } = picture;
  const [cx, cy] = o.crotch;
  const body = [[0, 0, w, cy]];
  // A hand that hangs lower than the hips.
  if (o.keep) body.push([o.keep[0], 0, w - o.keep[0], o.keep[1]]);
  const top = o.hem - 5;
  const right = o.keep ? o.keep[0] : w;
  const legs = o.legs.map(([hip, foot, ankle], i) => {
    const from = i === 0 ? 0 : cx;
    const wide = i === 0 ? cx : w - cx;
    const thighWide = i === 0 ? cx : (o.keep ? right : w) - cx;
    const along = (KNEE - o.hem) / (ankle - o.hem);
    return {
      hip: [hip, o.hem + 20],
      knee: [hip + (foot - hip) * along, KNEE],
      // How far the leg already leans in the picture.
      lean: Math.atan2(foot - hip, ankle - o.hem - 20),
      thigh: cut(picture, [[from, top, thighWide, KNEE + 22 - top]]),
      shin: cut(picture, [[from, KNEE - 6, wide, h - KNEE + 6]]),
    };
  });
  return { whole: { part: picture, edge: edgeOf(picture) }, body: cut(picture, body), legs, cx };
}

export async function loadAvatar(first) {
  const ready = {};
  const get = async (name) => (ready[name] = await load(name));
  await get(first);
  const rest = Object.keys(OUTFITS).filter((n) => n !== first).reduce((p, n) => p.then(() => get(n)), Promise.resolve());
  rest.catch(() => {});

  /** Draws with the feet at 0, 0 and 760 units high. `step` is the walk in radians, `air` is -1 to 1 in a jump. */
  return function draw(g, outfit, { moving, step, air, facing }) {
    const a = ready[outfit] ?? ready[first];
    g.save();
    // Every picture points or leans to its left, so it is turned around for walking to the right.
    if (facing > 0) g.scale(-1, 1);
    g.translate(-a.cx, -752);
    if (!moving && air === null) {
      g.drawImage(a.whole.edge, -EDGE, -EDGE);
      g.drawImage(a.whole.part, 0, 0);
      g.restore();
      return;
    }
    const bob = air === null ? -Math.abs(Math.sin(step)) * 14 : 0;
    const bones = a.legs.map((leg, i) => {
      const phase = step + i * Math.PI;
      // Facing left in the picture, so a positive turn swings the foot forward.
      const thigh = air === null ? Math.sin(phase) * 0.5 : i === 0 ? 0.75 : -0.35;
      const knee = air === null ? Math.max(0, Math.cos(phase)) * -0.95 : i === 0 ? -1.05 : -0.6;
      return { leg, thigh: thigh + leg.lean, knee };
    });
    const paint = (kind) => {
      const off = kind === 'edge' ? -EDGE : 0;
      for (const { leg, thigh, knee } of [bones[1], bones[0]]) {
        g.save();
        g.translate(leg.hip[0], leg.hip[1] + bob);
        g.rotate(thigh);
        g.translate(-leg.hip[0], -leg.hip[1]);
        g.save();
        g.translate(...leg.knee);
        g.rotate(knee);
        g.translate(-leg.knee[0], -leg.knee[1]);
        g.drawImage(leg.shin[kind], off, off);
        g.restore();
        g.drawImage(leg.thigh[kind], off, off);
        g.restore();
      }
      g.save();
      g.translate(a.cx, 460 + bob);
      g.rotate(air === null ? -0.03 + Math.sin(step * 2) * 0.015 : -0.05);
      g.translate(-a.cx, -460);
      g.drawImage(a.body[kind], off, off);
      g.restore();
    };
    paint('edge');
    paint('part');
    g.restore();
  };
}
