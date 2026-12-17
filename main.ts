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
for (const [x, y, r, col] of [[118, 250, 46, "#d98f5f"], [906, 230, 52, "#c97b52"], [128, 430, 34, "#7fb3a8"], [898, 420, 38, "#7fb3a8"]] as const) {
  capsule(x, y - r - 70, x, y - r + 6, 5, hex("#b98a63"), 0.8);
  ellipse(x, y, r, r, hex(col), 0.85); ellipse(x, y, r * 0.68, r * 0.68, hex("#f7e3c2"), 0.5);
  ellipse(x - r * 0.3, y - r * 0.35, r * 0.22, r * 0.14, WHITE, 0.35, -0.6);
}
// counter
poly([[0, 852], [1024, 852], [1024, 1024], [0, 1024]], hex("#b96f45"));
poly([[0, 852], [1024, 852], [1024, 892], [0, 892]], hex("#d98f5f"));
for (let i = 0; i < 5; i++) capsule(60 + i * 210, 940 + (i % 2) * 34, 190 + i * 210, 940 + (i % 2) * 34, 4, hex("#a35f39"), 0.6);
// flour sack (left) + rolling pin (right): small storytelling props
blob([[96, 852], [104, 748], [150, 716], [204, 722], [228, 770], [224, 852]], hex("#e8dcc4"));
blob([[96, 852], [104, 748], [150, 716], [204, 722], [228, 770], [224, 852]], INK, 0, 0);
ellipse(163, 724, 52, 20, WHITE); ellipse(140, 712, 30, 16, WHITE); ellipse(188, 714, 26, 14, WHITE);
ellipse(163, 792, 34, 26, hex("#c96f4a")); ellipse(163, 786, 22, 15, hex("#e09a6b")); // wheat badge blob
capsule(742, 830, 922, 800, 21, hex("#e8c39a")); capsule(712, 837, 756, 828, 11, hex("#c96f4a")); capsule(908, 803, 952, 794, 11, hex("#c96f4a"));
ellipse(832, 812, 60, 12, WHITE, 0.55, -0.16);

// hero shadow + flour footprints
ellipse(512, 884, 250, 34, hex("#8a4f2c"), 0.35);
for (const [x, y, r] of [[330, 902, -0.4], [392, 926, 0.3], [636, 918, 0.5], [700, 896, -0.3]] as const)
  ellipse(x, y, 26, 12, WHITE, 0.5, r);

// ---- THE LOPSIDED LOAF, held overhead like a trophy ----
// pinched little left end, enormous drooping right bulge, tilted: one clean gag
const loaf: [number, number][] = [
  [268, 352], [300, 268], [392, 214], [500, 196], [618, 182], [736, 214],
  [824, 286], [842, 378], [788, 452], [676, 478], [548, 452], [428, 440], [330, 420], [278, 398],
];
blob(loaf, INK, 1, 9);                       // outline
blob(loaf, hex("#d98a3d"));                  // crust
blob([[300, 340], [340, 252], [452, 206], [600, 196], [720, 228], [800, 300], [760, 330], [620, 300], [470, 292], [360, 316]], hex("#eda94f"), 0.9);
blob([[330, 420], [470, 448], [640, 472], [780, 442], [800, 396], [680, 420], [500, 408], [380, 396]], hex("#b96a28"), 0.75); // toasted base
ellipse(560, 252, 210, 52, hex("#f7c877"), 0.55, -0.08); // top sheen
// dough "ear" bubble escaping on the big side
ellipse(838, 300, 44, 38, INK); ellipse(838, 300, 36, 30, hex("#eda94f")); ellipse(826, 288, 13, 9, hex("#f7c877"), 0.9, -0.5);
// sourdough scoring slashes (pale, opened)
for (const [x, y, len, rot] of [[400, 286, 92, -0.5], [540, 262, 118, -0.42], [688, 282, 104, -0.3]] as const) {
  ellipse(x, y, len / 2, 17, hex("#fbe3b8"), 1, rot);
  ellipse(x, y, len / 2.6, 8, hex("#fff3d9"), 1, rot);
}
// flour dusting on the crust
for (const [x, y, rx, ry] of [[356, 330, 44, 16], [612, 340, 58, 18], [742, 368, 40, 15], [486, 372, 36, 13]] as const)
  ellipse(x, y, rx, ry, WHITE, 0.5, -0.15);
// steam curls + sparkles of triumph
for (const [x, y] of [[420, 150], [580, 128], [720, 148]] as const) {
  arc(x, y, 26, 34, Math.PI * 0.15, Math.PI * 1.25, 7, WHITE, 0.75);
  arc(x + 8, y - 52, 20, 27, Math.PI * 1.1, Math.PI * 2.1, 6, WHITE, 0.55);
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
ellipse(512, 758, 40, 34, hex("#e06a58")); // heart pocket (two lobes + point)
ellipse(492, 744, 21, 19, hex("#e06a58")); ellipse(532, 744, 21, 19, hex("#e06a58"));
poly([[478, 756], [546, 756], [512, 800]], hex("#e06a58"));
ellipse(462, 706, 34, 15, WHITE, 0.85, -0.4); ellipse(566, 800, 30, 12, WHITE, 0.8, 0.3); // flour smears
ellipse(512, 676, 16, 16, hex("#f2b544")); ellipse(512, 676, 9, 9, hex("#c94f42")); // oven dial button
// arms straining up to the loaf, red oven mitts gripping its underside
capsule(404, 668, 336, 540, 24, hex("#3e7d78")); capsule(336, 540, 348, 448, 24, hex("#3e7d78"));
capsule(620, 668, 700, 548, 24, hex("#3e7d78")); capsule(700, 548, 690, 462, 24, hex("#3e7d78"));
for (const [x, y, rot] of [[350, 428, -0.3], [688, 442, 0.35]] as const) {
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
arc(456, 476, 34, 20, Math.PI * 1.15, Math.PI * 1.85, 7, hex("#fdf6e9")); // raised brows
arc(568, 476, 34, 20, Math.PI * 1.15, Math.PI * 1.85, 7, hex("#fdf6e9"));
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
for (const [x, y, r, a] of [[316, 470, 30, 0.85], [282, 500, 22, 0.7], [716, 486, 26, 0.8], [748, 516, 18, 0.65]] as const)
  ellipse(x, y, r, r * 0.78, WHITE, a);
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
