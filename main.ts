// One Image: A Friendly Robot Trying to Bake Bread
// Procedural 1024x1024 PNG, Node standard library only. No embedded image data.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const W = 1024, S = 2, N = W * S; // render at 2x, box-downsample for clean edges
const buf = new Float32Array(N * N * 3);
type C = [number, number, number];
const hex = (h: string): C => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function px(x: number, y: number, c: C, a = 1) {
  if (x < 0 || y < 0 || x >= N || y >= N || a <= 0) return;
  const i = (y * N + x) * 3;
  buf[i] += (c[0] - buf[i]) * a; buf[i + 1] += (c[1] - buf[i + 1]) * a; buf[i + 2] += (c[2] - buf[i + 2]) * a;
}
// background: warm kitchen gradient + soft radial glow behind the hero
const top = hex("#f9e7c8"), bot = hex("#f3c99b"), glow = hex("#fff6dc");
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const t = y / N, i = (y * N + x) * 3;
  for (let k = 0; k < 3; k++) buf[i + k] = top[k] + (bot[k] - top[k]) * t;
  const d = Math.hypot(x / S - 512, y / S - 470) / 620;
  if (d < 1) { const a = (1 - d) * 0.55; for (let k = 0; k < 3; k++) buf[i + k] += (glow[k] - buf[i + k]) * a; }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: C, a = 1, rot = 0) {
  const R = Math.max(rx, ry), cs = Math.cos(rot), sn = Math.sin(rot);
  for (let y = Math.floor((cy - R) * S); y < (cy + R) * S; y++)
    for (let x = Math.floor((cx - R) * S); x < (cx + R) * S; x++) {
      const dx = x / S - cx, dy = y / S - cy, u = (dx * cs + dy * sn) / rx, v = (-dx * sn + dy * cs) / ry;
      if (u * u + v * v <= 1) px(x, y, c, a);
    }
}
function poly(pts: [number, number][], c: C, a = 1) {
  const ys = pts.map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys) * S)), y1 = Math.min(N - 1, Math.ceil(Math.max(...ys) * S));
  for (let y = y0; y <= y1; y++) {
    const yy = y / S, xs: number[] = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > yy) !== (yj > yy)) xs.push(xi + (yy - yi) / (yj - yi) * (xj - xi));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.max(0, Math.ceil(xs[k] * S)); x < Math.min(N, xs[k + 1] * S); x++) px(x, y, c, a);
  }
}
// smooth closed blob through control points (Catmull-Rom -> polygon)
function blob(pts: [number, number][], c: C, a = 1, grow = 0) {
  let p = pts;
  if (grow) {
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    p = pts.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) / d * grow, y + (y - cy) / d * grow] as [number, number]; });
  }
  const out: [number, number][] = [];
  for (let i = 0; i < p.length; i++) {
    const p0 = p[(i - 1 + p.length) % p.length], p1 = p[i], p2 = p[(i + 1) % p.length], p3 = p[(i + 2) % p.length];
    for (let t = 0; t < 1; t += 1 / 14) {
      const t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(k => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)) as [number, number]);
    }
  }
  poly(out, c, a);
}
function capsule(x1: number, y1: number, x2: number, y2: number, r: number, c: C, a = 1) {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 3);
  for (let i = 0; i <= steps; i++) ellipse(x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, r, r, c, a);
}
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, r: number, c: C, a = 1) {
  const steps = 40; let prev: [number, number] | null = null;
  for (let i = 0; i <= steps; i++) {
    const t = a0 + (a1 - a0) * i / steps, p: [number, number] = [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry];
    if (prev) capsule(prev[0], prev[1], p[0], p[1], r, c, a);
    prev = p;
  }
}
function rrect(cx: number, cy: number, w: number, h: number, r: number, c: C, a = 1, rot = 0) {
  const R = Math.hypot(w, h) / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  for (let y = Math.floor((cy - R) * S); y < (cy + R) * S; y++)
    for (let x = Math.floor((cx - R) * S); x < (cx + R) * S; x++) {
      const dx = x / S - cx, dy = y / S - cy, u = Math.abs(dx * cs + dy * sn), v = Math.abs(-dx * sn + dy * cs);
      const qx = u - (w / 2 - r), qy = v - (h / 2 - r);
      if (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) <= r) px(x, y, c, a);
    }
}
const INK = hex("#5b3423"), WHITE = hex("#ffffff");

// ---- kitchen backdrop: arched window, shelf hints, counter ----
blob([[212, 880], [212, 330], [330, 120], [512, 70], [694, 120], [812, 330], [812, 880]], hex("#fbeed3"), 0.8);
blob([[212, 880], [212, 330], [330, 120], [512, 70], [694, 120], [812, 330], [812, 880]], hex("#e8b98a"), 0.35, 0);
// window mullions (very low contrast so the hero pops)
capsule(512, 84, 512, 300, 7, hex("#eec493"), 0.7);
capsule(240, 300, 784, 300, 7, hex("#eec493"), 0.55);
// hanging pans / jars at the edges, muted
for (const [x, y, r, col] of [[112, 262, 52, "#d98f5f"], [912, 246, 58, "#c97b52"]] as const) {
  capsule(x, y - r - 86, x, y - r + 10, 9, hex("#8a5a38"), 0.9); // pan handle
  ellipse(x, y, r, r, hex(col), 0.9); ellipse(x, y, r * 0.72, r * 0.72, hex("#a35f39"), 0.55);
  ellipse(x - r * 0.3, y - r * 0.35, r * 0.22, r * 0.14, WHITE, 0.35, -0.6);
}
// little wall shelf with jam jars, right side
capsule(826, 478, 972, 478, 8, hex("#b98a63"));
for (const [x, col] of [[856, "#c94f42"], [906, "#f2b544"], [950, "#7fb3a8"]] as const) {
  rrect(x, 448, 38, 52, 9, hex(col), 0.9); rrect(x, 420, 40, 12, 5, hex("#8a5a38"), 0.9);
  ellipse(x - 8, 440, 6, 12, WHITE, 0.4);
}
// counter
poly([[0, 852], [1024, 852], [1024, 1024], [0, 1024]], hex("#b96f45"));
poly([[0, 852], [1024, 852], [1024, 892], [0, 892]], hex("#d98f5f"));
for (let i = 0; i < 5; i++) capsule(60 + i * 210, 940 + (i % 2) * 34, 190 + i * 210, 940 + (i % 2) * 34, 4, hex("#a35f39"), 0.6);
// flour sack (left) + rolling pin (right): small storytelling props
blob([[96, 852], [104, 748], [150, 716], [204, 722], [228, 770], [224, 852]], hex("#e8dcc4"));
blob([[96, 852], [104, 748], [150, 716], [204, 722], [228, 770], [224, 852]], INK, 0, 0);
ellipse(163, 724, 52, 20, WHITE); ellipse(140, 712, 30, 16, WHITE); ellipse(188, 714, 26, 14, WHITE);
rrect(163, 792, 76, 56, 10, hex("#c96f4a")); // sack label with wheat grains
capsule(163, 814, 163, 778, 3.5, hex("#fbe3b8"));
for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
  ellipse(163 + s * 11, 800 - i * 12, 7, 11, hex("#fbe3b8"), 1, s * 0.6);
// mixing bowl with dough, right of the hero (clear of the kicked foot)
blob([[766, 782], [950, 782], [924, 842], [888, 854], [828, 854], [792, 842]], INK, 1, 5);
blob([[766, 782], [950, 782], [924, 842], [888, 854], [828, 854], [792, 842]], hex("#57a79c"));
ellipse(858, 782, 92, 19, hex("#3e7d78")); ellipse(858, 776, 68, 21, hex("#f7e3c2")); ellipse(838, 764, 30, 14, hex("#fdf3e0"));
capsule(806, 820, 910, 820, 5, hex("#7fc4b8"), 0.8);
rrect(858, 852, 74, 12, 5, hex("#3e7d78"));

// gingham runner on the counter under the hero
poly([[252, 852], [772, 852], [816, 928], [208, 928]], hex("#fdf3e0"));
for (let i = 0; i < 9; i++) {
  const tx = 252 + i * (520 / 9), bx = 208 + i * (608 / 9);
  poly([[tx, 852], [tx + 520 / 18, 852], [bx + 608 / 18, 928], [bx, 928]], hex("#e06a58"), 0.4);
}
poly([[240, 884], [784, 884], [800, 910], [224, 910]], hex("#e06a58"), 0.35);
// hero shadow + flour footprints
ellipse(512, 884, 250, 34, hex("#8a4f2c"), 0.3);
for (const [x, y, r] of [[330, 902, -0.4], [392, 926, 0.3], [636, 918, 0.5], [700, 896, -0.3]] as const)
  ellipse(x, y, 26, 12, WHITE, 0.5, r);

// ---- THE LOPSIDED LOAF, held overhead like a trophy ----
// pinched little left end, enormous drooping right bulge, tilted: one clean gag
const loaf: [number, number][] = [
  [252, 330], [282, 252], [368, 198], [492, 178], [624, 176], [744, 212],
  [832, 292], [848, 392], [796, 486], [688, 520], [566, 492], [452, 462], [348, 430], [274, 392],
];
blob(loaf, INK, 1, 9);                       // outline
blob(loaf, hex("#d98a3d"));                  // crust
blob([[288, 322], [330, 238], [446, 192], [602, 186], [724, 220], [806, 302], [758, 332], [616, 298], [466, 288], [354, 306]], hex("#eda94f"), 0.9);
blob([[320, 414], [466, 452], [640, 496], [782, 472], [806, 410], [682, 448], [502, 420], [376, 392]], hex("#b96a28"), 0.7); // toasted sagging base
ellipse(552, 240, 205, 50, hex("#f7c877"), 0.55, -0.06); // top sheen
// pinched twist at the small end + dough "ear" bubble on the big side
arc(272, 348, 30, 24, Math.PI * 0.4, Math.PI * 1.7, 8, hex("#b96a28"), 0.85);
ellipse(846, 330, 42, 37, INK); ellipse(846, 330, 34, 29, hex("#eda94f")); ellipse(834, 318, 12, 9, hex("#f7c877"), 0.9, -0.5);
// sourdough scoring: long curved slashes that follow the tilt
for (const [x, y, rx, rot] of [[392, 282, 74, -0.46], [548, 258, 92, -0.38], [700, 286, 80, -0.24]] as const) {
  ellipse(x, y, rx, 15, hex("#c97b2e"), 0.9, rot);
  ellipse(x, y - 4, rx * 0.92, 11, hex("#fbe3b8"), 1, rot);
  ellipse(x, y - 6, rx * 0.7, 5.5, hex("#fff3d9"), 1, rot);
}
// flour dusting on the crust
for (const [x, y, rx, ry] of [[356, 330, 44, 16], [612, 340, 58, 18], [742, 368, 40, 15], [486, 372, 36, 13]] as const)
  ellipse(x, y, rx, ry, WHITE, 0.5, -0.15);
// steam curls + sparkles of triumph
for (const [x, y] of [[420, 158], [580, 140], [724, 160]] as const) {
  // soft S-curve steam wisps (thin, translucent: never letter-like)
  let prev: [number, number] = [x, y];
  for (let i = 1; i <= 24; i++) {
    const t = i / 24, p: [number, number] = [x + Math.sin(t * Math.PI * 1.7) * 17, y - t * 92];
    capsule(prev[0], prev[1], p[0], p[1], 6.5 - t * 2.5, WHITE, 0.5 - t * 0.22);
    prev = p;
  }
}
for (const [x, y, r] of [[214, 196, 26], [884, 176, 30], [150, 360, 18], [916, 520, 20]] as const) {
  poly([[x, y - r], [x + r * 0.28, y - r * 0.28], [x + r, y], [x + r * 0.28, y + r * 0.28], [x, y + r], [x - r * 0.28, y + r * 0.28], [x - r, y], [x - r * 0.28, y - r * 0.28]], hex("#f2b544"));
}

// ---- TINY ROBOT, leaning back under the weight, beaming ----
// legs: one planted, one kicked up in a proud little ballet pose
capsule(468, 792, 452, 856, 21, hex("#3e7d78")); capsule(452, 856, 452, 862, 21, hex("#356b67"));
ellipse(446, 870, 46, 19, hex("#c94f42")); ellipse(446, 862, 46, 15, hex("#e06a58")); // planted shoe
capsule(552, 788, 636, 828, 21, hex("#3e7d78"));
ellipse(668, 838, 46, 19, hex("#c94f42"), 1, 0.5); ellipse(662, 830, 44, 15, hex("#e06a58"), 1, 0.5); // kicked shoe
// body: round little oven-belly, teal enamel
ellipse(512, 712, 128, 112, INK);
ellipse(512, 712, 119, 103, hex("#57a79c"));
ellipse(470, 656, 62, 40, hex("#7fc4b8"), 0.8, -0.5);
// apron with a heart pocket, dusted in flour
blob([[436, 652], [588, 652], [606, 796], [560, 824], [464, 824], [418, 796]], hex("#fdf3e0"));
blob([[436, 652], [588, 652], [606, 796], [560, 824], [464, 824], [418, 796]], hex("#e8d9bd"), 0.0);
capsule(452, 648, 470, 612, 10, hex("#fdf3e0")); capsule(572, 648, 554, 612, 10, hex("#fdf3e0"));
ellipse(490, 740, 20, 18, hex("#e06a58")); ellipse(534, 740, 20, 18, hex("#e06a58")); // heart pocket
poly([[474, 748], [550, 748], [512, 802]], hex("#e06a58"));
ellipse(492, 734, 7, 5, hex("#f2a08c"), 0.9, -0.5);
ellipse(462, 706, 34, 15, WHITE, 0.85, -0.4); ellipse(566, 800, 30, 12, WHITE, 0.8, 0.3); // flour smears
ellipse(512, 676, 16, 16, hex("#f2b544")); ellipse(512, 676, 9, 9, hex("#c94f42")); // oven dial button
// arms straining up to the loaf, red oven mitts gripping its underside
capsule(404, 668, 332, 540, 24, hex("#3e7d78")); capsule(332, 540, 342, 440, 24, hex("#3e7d78"));
capsule(620, 668, 712, 578, 24, hex("#3e7d78")); capsule(712, 578, 716, 512, 24, hex("#3e7d78"));
for (const [x, y, rot] of [[344, 420, -0.3], [716, 496, 0.35]] as const) {
  ellipse(x, y, 44, 52, INK, 1, rot); ellipse(x, y, 37, 45, hex("#c94f42"), 1, rot);
  ellipse(x - 12, y - 18, 15, 10, hex("#e88a7a"), 0.9, rot - 0.5);
  ellipse(x + 6, y + 16, 24, 12, WHITE, 0.55, rot); // flour on the mitts
}
// head: big, earnest, cream enamel with a dark face screen
ellipse(512, 540, 152, 132, INK);
ellipse(512, 540, 143, 123, hex("#fdf6e9"));
ellipse(452, 462, 66, 34, WHITE, 0.9, -0.45);
ellipse(360, 548, 26, 40, hex("#57a79c")); ellipse(664, 548, 26, 40, hex("#57a79c")); // ear dials
ellipse(360, 548, 13, 22, hex("#f2b544")); ellipse(664, 548, 13, 22, hex("#f2b544"));
rrect(512, 548, 238, 176, 74, hex("#274b4a"));
// eyes gazing UP at the loaf, huge and shining
for (const ex of [456, 568]) {
  ellipse(ex, 532, 37, 46, WHITE);
  ellipse(ex + 4, 518, 21, 27, hex("#1d2b2b"));
  ellipse(ex + 11, 506, 8, 10, WHITE); ellipse(ex - 4, 530, 4.5, 5.5, WHITE, 0.9);
}
arc(456, 490, 32, 18, Math.PI * 1.18, Math.PI * 1.82, 7, hex("#fdf6e9")); // raised brows
arc(568, 490, 32, 18, Math.PI * 1.18, Math.PI * 1.82, 7, hex("#fdf6e9"));
// proud open grin + tongue
arc(512, 578, 44, 34, Math.PI * 0.12, Math.PI * 0.88, 9, WHITE);
blob([[482, 606], [542, 606], [532, 634], [492, 634]], hex("#e88a7a"), 0.95);
ellipse(414, 588, 27, 16, hex("#f2a08c"), 0.95, -0.2); ellipse(610, 588, 27, 16, hex("#f2a08c"), 0.95, 0.2); // cheeks
// flour dusted all over the head: cap splotch, nose dab, cheek smear
ellipse(452, 440, 58, 24, WHITE, 0.95, -0.35); ellipse(590, 452, 40, 17, WHITE, 0.9, 0.3);
ellipse(512, 566, 11, 8, WHITE, 0.95);
ellipse(402, 612, 30, 13, WHITE, 0.8, -0.5);
// crooked chef hat, slipping with effort
blob([[404, 452], [392, 386], [448, 348], [512, 366], [566, 340], [622, 380], [606, 446], [540, 424], [462, 430]], INK, 1, 7);
blob([[404, 452], [392, 386], [448, 348], [512, 366], [566, 340], [622, 380], [606, 446], [540, 424], [462, 430]], WHITE);
ellipse(470, 392, 44, 30, hex("#f1e7d4"), 0.9, -0.3); ellipse(566, 384, 38, 26, hex("#f1e7d4"), 0.9, 0.3);
rrect(504, 438, 196, 40, 18, hex("#f7efdd"), 1, -0.06);
capsule(430, 446, 578, 434, 5, hex("#e3d3b4"), 0.9);
// a single flour puff escaping by the ear + drifting dust motes
for (const [x, y, r, a] of [[300, 486, 24, 0.55], [268, 512, 16, 0.45], [762, 540, 20, 0.5], [788, 564, 13, 0.4]] as const)
  ellipse(x, y, r, r * 0.72, WHITE, a);
// one flying sweat drop + wobble arcs: the loaf is HEAVY, the pride is bigger
blob([[252, 560], [272, 596], [262, 618], [240, 616], [234, 592]], hex("#7fc4d8"), 0.95);
ellipse(250, 598, 6, 9, WHITE, 0.8, -0.3);
arc(886, 392, 26, 44, Math.PI * -0.3, Math.PI * 0.3, 6, hex("#c97b52"), 0.65);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 90; i++) ellipse(140 + rnd() * 744, 120 + rnd() * 700, 2 + rnd() * 4, 2 + rnd() * 4, WHITE, 0.35 + rnd() * 0.4);

// ---- downsample + PNG encode ----
const raw = Buffer.alloc(W * (1 + W * 3));
for (let y = 0; y < W; y++) {
  raw[y * (1 + W * 3)] = 0;
  for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) {
    let s = 0;
    for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) s += buf[((y * S + dy) * N + x * S + dx) * 3 + k];
    raw[y * (1 + W * 3) + 1 + x * 3 + k] = Math.max(0, Math.min(255, Math.round(s / (S * S))));
  }
}
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTable[n] = c; }
const crc = (b: Buffer) => { let c = -1; for (const v of b) c = crcTable[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, tail]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 2;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
]);
const outDir = process.env.OUTPUT_DIR || process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
