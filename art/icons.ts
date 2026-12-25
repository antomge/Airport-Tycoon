import { A, swaps, tone } from './decor.ts';
import { ISO, M, Model, ramp, render, S, table, type Cam } from './engine.ts';
import { person, type Look } from './people.ts';
import { LIVERY } from './hull.ts';
import { HUB_ICONS, strip, takeoff } from './icons-hub.ts';
import { MEGA_ICONS } from './icons-megahub.ts';
import { plane, PLANES, vip } from './planes.ts';
import { png } from './png.ts';
import { C, CAR, mod, P, r, sign, stripes } from './props.ts';

/** Icônes de 32 × 32, dessinées avec les mêmes objets que le jeu. */
const SIZE = 32;
const build = (f: (m: Model) => void) => { const m = new Model(); f(m); return m; };
const MODELS: Record<string, () => Model> = {
  checkin: () => build((m) => P.desk(m, 13)),
  security: () => build(P.arch),
  gate: () => build((m) => { m.box(0, 0, 0, 3, 3, 20, C.coral); m.box(15, 0, 0, 18, 3, 20, C.coral); m.box(0, 0, 20, 18, 3, 26, C.coral); m.box(3, 0, 0, 15, 1, 20, C.glass); m.box(4, 3, 20, 14, 4, 26, C.yellow); }),
  baggage: () => build((m) => { m.at(0, 0, 0, (q) => P.suitcase(q, C.coral)); m.at(6.4, 0, 0, (q) => P.suitcase(q, C.blue)); m.at(3, 0, 5, (q) => P.suitcase(q, C.yellow)); m.at(1, 4, 0, (q) => P.suitcase(q, C.teal)); }),
  carousel: () => build((m) => { P.carousel(m, 22, 20); m.at(6, 17, 4, (q) => P.suitcase(q, C.coral)); }),
  vending: () => build(P.vending),
  coffee: () => build((m) => { m.box(0, 6, 0, 20, 11, 8, C.wood); m.box(-.6, 5.4, 8, 20.6, 11.6, 9.2, C.white); m.box(0, 0, 0, 20, 1.6, 23, C.cream); m.box(5, 1.6, 9.4, 16, 2.6, 20, sign('#35435f', '#ffd89a', 'cup', 5, 9.4, 11, 10.6)); m.ext('x', [[1, 25], [12, 20], [12, 21.6], [1, 27]], -1, 21, stripes('#ff6d57', '#f8f6f1', 3.7)); }),
  press: () => build((m) => { for (const [y, h, c] of [[0, 19, C.blue], [4, 13, C.coral], [8, 7, C.yellow]] as const) { m.box(0, y, 0, 15, y + 3.6, h, C.ink); m.box(1, y + 3.6, h - 6, 7, y + 4.6, h + 1.4, C.white); m.box(8, y + 3.6, h - 6, 14, y + 4.6, h + 1.4, c); } }),
  tourism: () => plane(PLANES.tourism, .4),
  turboprop: () => plane(PLANES.turboprop, .4),
  jet: () => plane(PLANES.jet, 0),
  parking: () => build((m) => {
    m.box(-1, -7, 0, 1, -5, 12, C.dark);
    m.box(-9, -7.4, 7, 9, -5, 27, M('#3f8cf0', { glow: '#3f8cf0', tex: (x, _y, z, _nx, ny) => { const u = Math.floor(x + 5), v = Math.floor(z - 10); return ny > .9 && u >= 0 && u < 10 && v >= 0 && v < 14 && (u < 3 || (v > 4 && u < 9 && (v < 7 || v > 11)) || (u > 6 && v > 5 && v < 13)) ? r.white : undefined; } }));
    for (const p of CAR.car('#ff6d57').p) m.solid(p, 9, 3, 0);
  }),
  cafe: () => build((m) => {
    m.cyl('z', 0, 0, 10.5, 0, 1.4, C.white); m.cyl('z', 0, 0, 5, 1.4, 3, C.white);
    m.cyl('z', 0, 0, 7.4, 3, 13, M('#f8f6f1', { tex: (x, y, z, _nx, _ny, nz) => nz > .9 ? (Math.hypot(x, y) < 6.2 ? (Math.hypot(x + 1, y - 1) < 2.6 ? C.cream.r : ramp('#8a5636')) : undefined) : z > 5.4 && z < 9.6 ? ramp('#3f8cf0') : undefined }));
    m.box(6.6, -4.6, 5, 11, -3, 6.4, C.white); m.box(9.6, -4.6, 5, 11, -3, 11, C.white); m.box(6.6, -4.6, 9.8, 11, -3, 11.2, C.white);
    for (const [x, y] of [[-3, 1], [2, -2]] as const) for (let i = 0; i < 3; i++) m.box(x + i % 2, y - i % 2, 16 + i * 2.4, x + 1.4 + i % 2, y + 1.4 - i % 2, 18.4 + i * 2.4, M('#dbe6f2', { o: 0, ns: 1 }));
  }),
  souvenirs: () => build((m) => {
    m.cyl('z', 0, 0, 7.4, 0, 3, C.woodD); m.cyl('z', 0, 0, 6.4, 3, 4.4, C.yellow);
    m.ell(0, 0, 11, 8.6, 8.6, 8.2, M('#a9def4', { tex: (x, y, z) => {
      const u = x - y, v = z - (x + y) / 2; // ce qu'on voit à travers le verre : neige, sapin et petite tour
      if (v < 2) return r.white;
      if (Math.abs(u - 4) < 1.6 && v < 9) return v > 7 ? r.coral : r.steel;
      if (Math.abs(u - 4) < 2.8 && v >= 9 && v < 12) return r.dglass;
      if (Math.abs(u - 4) < 2 && v >= 12 && v < 13.4) return r.coral;
      if (v < 11 && Math.abs(u + 4.4) < (11 - v) * .5) return C.leafD.r;
      const s = Math.floor(u / 2) * 7 + Math.floor(v / 2) * 13;
      return s % 11 === 0 || (u < -7 && v > 8 && v < 13) ? r.white : undefined;
    } }));
  }),
  'event-vip': vip,
  'event-rush': CAR.coach,
  'event-bag': () => build((m) => { m.box(-6, -3, 1, 6, 3, 14, M('#ff6d57', { tex: (x, _y, z, _nx, ny) => ny > .9 && (Math.abs(x) > 3.4 && Math.abs(x) < 4.8) ? r.yellow : ny > .9 && Math.hypot(x, z - 7.6) < 2 ? r.white : undefined })); m.box(-2.6, -.8, 14, -1.4, .8, 17.6, C.dark); m.box(1.4, -.8, 14, 2.6, .8, 17.6, C.dark); m.box(-2.6, -.8, 17, 2.6, .8, 18.4, C.dark); for (const x of [-4.4, 4.4]) m.cyl('y', x, 1, 1, -2.4, 2.4, C.rubber); }),
  widebody: () => plane({ ...PLANES.widebody, L: 92, span: 88, R: 9 }, 0),
  // guérite de douane, sa vitre et sa barrière
  customs: () => build((m) => {
    m.box(0, 0, 0, 11, 10, 19, M('#f8f6f1', { tex: (x, y, z, nx, ny) => { const u = ny > .9 ? x : y, w = ny > .9 ? 11 : 10; return nx < .9 && ny < .9 ? undefined : z < 7 ? ramp('#7a5cf0') : z > 8 && z < 16 && u > 1 && u < w - 1 ? r.glass : undefined; } }));
    m.box(-1.4, -1.4, 19, 12.4, 11.4, 21.4, M('#7a5cf0')); m.box(1, 10, 21.4, 10, 11, 28, sign('#ffc93a', '#35435f', 'plane', 1, 21.4, 9, 6.6));
    m.box(12, 7, 0, 14, 9, 9, C.dark); m.box(14, 7.4, 7, 27, 8.6, 9, M('#f8f6f1', { tex: (x) => mod(x - 14, 5) < 2.5 ? r.coral : undefined }));
  }),
  // flacon doré, sac et paquet
  dutyfree: () => build((m) => {
    m.box(-9, -4, 0, 2, 3, 15, M('#7a5cf0', { tex: (x, _y, z, _nx, ny, nz) => nz > .9 ? r.ink : ny > .9 && Math.hypot(x + 3.5, z - 7) < 2.8 ? r.white : undefined }));
    for (const x of [-7, -1]) m.box(x, -1, 15, x + 1, 0, 19, C.white); m.box(-7, -1, 19, 0, 0, 20, C.white);
    m.box(3, 3, 0, 11, 8, 10, M('#ffcf5a', { tex: (x, _y, z, nx, ny) => ny > .9 && z > 3 && z < 7 && x > 4.4 && x < 9.6 ? r.white : nx > .9 ? undefined : z > 8.6 ? r.amber : undefined })); m.box(5, 4, 10, 9, 7, 12, C.steel); m.box(5.4, 4.4, 12, 8.6, 6.6, 16, C.ink);
    m.box(-6, 6, 0, 1, 12, 6, M('#ff7fa8', { tex: (x, y) => Math.abs(x + 2.5) < 1 || Math.abs(y - 9) < 1 ? r.white : undefined }));
  }),
  // cloche d'argent sur son assiette
  restaurant: () => build((m) => {
    m.cyl('z', 0, 0, 13, 0, 1.4, C.white); m.cyl('z', 0, 0, 10.6, 1.4, 2.4, M('#ffc93a'));
    m.ell(0, 0, 2.4, 9.4, 9.4, 11, M('#c9d3e0', { tex: (x, y, z) => { const u = x - y, v = z - (x + y) / 2; return u < -3 && u > -7 && v > 3 && v < 9 ? r.white : z < 4 ? S(C.steel.r, 0) : undefined; } })); m.ell(0, 0, 14.4, 1.9, 1.9, 1.9, C.yellow);
  }),
  gift: () => build((m) => {
    const ribbon = M('#ffd257');
    m.box(-8, -8, 0, 8, 8, 11, M('#ff5f8f', { tex: (x, y, _z, nx, ny) => (ny > .9 && Math.abs(x) < 2) || (nx > .9 && Math.abs(y) < 2) ? ribbon.r : undefined }));
    m.box(-9, -9, 11, 9, 9, 15, M('#ff7fa8', { tex: (x, y, _z, nx, ny, nz) => (nz > .9 ? Math.abs(x) < 2 || Math.abs(y) < 2 : ny > .9 ? Math.abs(x) < 2 : nx > .9 && Math.abs(y) < 2) ? ribbon.r : undefined }));
    m.ell(-4, 2.4, 17.6, 4, 2.6, 3, ribbon); m.ell(2.4, -4, 17.6, 2.6, 4, 3, ribbon); m.ell(0, 0, 17, 2, 2, 2.2, C.yellow);
  }),
  // échoppe à auvent rayé
  market: () => build((m) => {
    m.box(0, 4, 0, 20, 11, 8, M('#8b5cf6', { tex: (x, _y, z, _nx, ny) => ny > .9 && z < 6.4 && mod(x, 4) < 1 ? ramp('#5b34c4') : undefined })); m.box(-.6, 3.4, 8, 20.6, 11.6, 9.4, C.white);
    m.box(0, 0, 0, 20, 1.6, 22, C.cream); for (const x of [0, 18.6]) m.box(x, 10, 9.4, x + 1.4, 11.4, 18, C.woodD);
    m.ext('x', [[-1, 26], [14, 18], [14, 20], [-1, 28]], -1.4, 21.4, stripes('#8b5cf6', '#f8f6f1', 4)); m.box(3, 6, 9.4, 7, 9, 13, C.yellow); m.ell(11, 7.4, 11.4, 2.2, 2.2, 2.2, C.coral); m.box(14, 6, 9.4, 17, 9, 14, C.teal);
  }),
  flight: () => build((m) => { m.box(-7, -7, 0, 7, 7, 4, C.white); m.cyl('z', 0, 0, 4, 4, 18, C.white); m.cyl('z', 0, 0, 7, 18, 20, C.steel); m.cyl('z', 0, 0, 6.4, 20, 26, C.glass); m.cyl('z', 0, 0, 7.4, 26, 28, C.coral); }),
};
/** petit avion rebondi : assez de carlingue pour bien montrer la livrée */
const chubby = () => plane({ L: 40, R: 5.4, span: 38, g: 3.4, chord: 12, eng: 9, low: true }, 0);
/** un bout de terminal : socle, vitrage, bandeau, enseigne, tapis et siège */
const corner = () => build((m) => {
  const wall = (u: number, z: number, w: number) => z < 3 ? tone('deep', '#4b34ab') : z > 4.4 && z < 17 && u > 1.4 && u < w - 1.4 ? (mod(u - 1.4, 7) < 1 ? r.white : mod(u + z, 13) < 3 ? tone('tintL', '#ece8ff', '#d9c8ff') : tone('tint', '#cfc9fb', '#a78bf5')) : undefined;
  m.box(0, 0, 0, 24, 3, 20, M('#f8f6f1', { tex: (x, _y, z, _nx, ny) => ny > .9 ? wall(x, z, 24) : undefined })); m.box(0, 3, 0, 3, 20, 20, M('#f8f6f1', { tex: (_x, y, z, nx) => nx > .9 ? wall(y, z, 20) : undefined }));
  m.box(-1.4, -1.4, 20, 25.4, 5, 23.4, A('main', '#7a5cf0')); m.box(-1.4, 5, 20, 5, 21.4, 23.4, A('main', '#7a5cf0'));
  m.box(3, 3, 0, 24, 20, 1, M('#f4f1fb', { tex: (x, y, _z, _nx, _ny, nz) => nz > .9 && x > 11 && x < 19 ? tone('soft', '#cfc2fb') : (Math.floor(x / 4) + Math.floor(y / 4)) & 1 ? r.white : undefined }));
  m.box(6, 5, 23.4, 20, 7, 33, sign('#ffffff', '#35435f', 'plane', 6, 23.4, 14, 9.6));
  m.box(12.4, 9, 1, 17.6, 13, 5, A('seat', '#ffb14a')); m.box(12.4, 7.6, 5, 17.6, 9, 11, A('seat', '#ffb14a'));
});
const ALIAS: Record<string, string> = { services: 'checkin', shops: 'vending', planes: 'turboprop' };

const PAL: Record<string, string> = { o: '#b8731a', y: '#ffcf4a', w: '#fff3c2', d: '#eaa62c', t: '#1fb3a7', T: '#15878a', i: '#35435f', s: '#b3bece', S: '#8b98b2', W: '#fbfaf6', r: '#ff6d57', R: '#d94f49', v: '#8b5cf6', V: '#4f2bb5', l: '#c4a8ff', D: '#6d3fe0', g: '#4cc26a', G: '#c9d1dd', B: '#4b93e6' };
const BITMAPS: Record<string, string[]> = {
  coin: ['...ooooo...', '..oyyyyyo..', '.oywwyyyyo.', 'oywyyoyyyyo', 'oywyoooyyyo', 'oyyyoyyyyyo', 'oyyyoooyyyo', 'oyyyyyoyydo', 'oyyyoooydyo', '.oyyyoyydo.', '..oydddyo..', '...ooooo...'],
  wing: ['...........', '.......ttt.', '.....tttWt.', '...ttttWtt.', '.tttttWttt.', 'ttttttttt..', '.Tttttttt..', '..TTttttt..', '....TTtt...', '......TT...', '...........'],
  settings: ['....sss....', '.ss.sss.ss.', '.sssssssss.', '..sssssss..', 'ssss...ssss', 'ssss...ssss', 'SSSS...SSSS', '..SSSSSSS..', '.SSSSSSSSS.', '.SS.SSS.SS.', '....SSS....'],
  // un nuage coché : la partie est à l'abri
  account: ['....BBBBB.....', '...BWWWWWB....', '..BWWWWWWWBB..', '..BWWWWWWtWWB.', '.BBWWWWWtTWWB.', 'BWWtWWWtTWWWWB', 'BWWTtWtTWWWWWB', 'BWWWTtTWWWWWGB', 'BGWWWTWWWWWGGB', '.BGGGGGGGGGGB.', '..BBBBBBBBBB..'],
  mail: ['.BBBBBBBBBBB.', 'BBWWWWWWWWWBB', 'BWBWWWWWWWBWB', 'BWWBWWWWWBWWB', 'BWWWBWWWBWWWB', 'BWWWWBBBWWWWB', 'BWWWBWWWBWWWB', 'BWWBWWWWWBWWB', 'BWBGGGGGGGBGB', '.BBBBBBBBBBB.'],
  lock: ['...iiiii...', '..ii...ii..', '..ii...ii..', '..ii...ii..', '.yyyyyyyyy.', '.yyyyyyyyy.', '.yyyyiyyyy.', '.yyyyiyyyy.', '.yyyyiyyyy.', '.ddddddddd.', '...........'],
  // jeton hexagonal violet, avec un avion : ni la pièce d'or, ni l'Aile
  miles: ['....VVVVV....', '..VVlllvvVV..', 'VVllvvWvvvvVV', 'VllvvvWvvvvvV', 'VlvvvWWWvvvvV', 'VlvWWWWWWWvvV', 'VvWWWWWWWWWvV', 'VvvvvWWWvvvDV', 'VvvvvvWvvvvDV', 'VvvvWWWWWvvDV', 'VVvvvvvvvDDVV', '..VVvvvDDVV..', '....VVVVV....'],
  missions: ['....iiiii....', '.iiiisssiiii.', '.iWWisssiWWi.', '.iWWWWWWWWWi.', '.iggWiiiiiWi.', '.iggWWWWWWWi.', '.iWWWWWWWWWi.', '.iggWiiiiWWi.', '.iggWWWWWWWi.', '.iWWWWWWWWWi.', '.iGGWGGGGGWi.', '.iGGWWWWWWWi.', '.iiiiiiiiiii.'],
  awards: ['..ooooooooo..', 'ooowyyyyyooo.', 'o.owyyyyyo.o.', 'o.owyyyydo.o.', 'oo.owyydo.oo.', '.ooowyydooo..', '....owdo.....', '.....oo......', '.....oo......', '...VVVVVV....', '...VvvvvV....', '...VVVVVV....'],
  star: ['......o......', '.....owo.....', '.....owo.....', '....owwyo....', 'ooooowyyooooo', 'owwwwyyyyyydo', '.oywyyyyyydo.', '..oyyyyyydo..', '..oyyyyyydo..', '.oyyydoydddo.', '.oyddo.oodddo', 'oddoo....oodo', 'ooo........oo'],
  'star-empty': ['......G......', '.....G.G.....', '.....G.G.....', '....G...G....', 'GGGGG...GGGGG', 'G...........G', '.G.........G.', '..G.......G..', '..G.......G..', '.G....G....G.', '.G...G.G...G.', 'G..GG...GG..G', 'GGG.......GGG'],
  'boost-double': ['...ooooooo...', '..owwyyyyyo..', '.owyyyyyyyyo.', 'owyyyyiiiyyyo', 'owyyyiyyyiyyo', 'oyiyiyyyyiyyo', 'oyyiyyyyiyydo', 'oyiyiyyiyyydo', 'oyyyyyiyyyydo', '.oyyyiiiiido.', '..odddddddo..', '...ooooooo...'],
  // une pellicule et sa flèche : une pub à regarder
  ad: ['iiiiiiiiiiiii', 'iWiWiWiWiWiWi', 'iiiiiiiiiiiii', 'iWWWtWWWWWWWi', 'iWWWtttWWWWWi', 'iWWWtttttWWWi', 'iWWWttttttWWi', 'iWWWtttttWWWi', 'iWWWtttWWWWWi', 'iWWWtWWWWWWWi', 'iiiiiiiiiiiii', 'iWiWiWiWiWiWi', 'iiiiiiiiiiiii'],
  'boost-warp': ['...ttttttt...', '..tWWWWWWWt..', '.tWWWWWWWWWt.', 'tWWrWWWrWWWWt', 'tWWrrWWrrWWWt', 'tWWrrrWrrrWWt', 'tWWrrrWrrrWWt', 'tWWrrWWrrWWWT', 'tWWrWWWrWWWWT', '.TWWWWWWWWWT.', '..TWWWWWWWT..', '...TTTTTTT...'],
  'boost-vip': ['o.....o.....o', 'oo...oyo...oo', 'oyo.oyyyo.oyo', 'owyoowyyooyyo', 'owyyywyyyyyyo', 'owyyyyyyyyydo', 'oyyyyyyyyyydo', 'oyrryBBByrrdo', 'oyrryBBByrrdo', 'oyyyyyyyyyddo', 'odddddddddddo', 'ooooooooooooo'],
  alert: ['.....r.....', '....rrr....', '....rrr....', '...rrWrr...', '...rrWrr...', '..rrrWrrr..', '..rrrWrrr..', '.rrrrrrrrr.', '.rrrrWrrrr.', 'RRRRRRRRRRR', '...........'],
};

type Dot = [x: number, y: number, code: number];

/** Portrait de face, en buste : des volumes pour les ombres, puis le visage posé à la main. */
const FACE: Cam = { d: [0, 1, .3], o: (x, y) => [x, y / .3], p: (x, y, z) => [x, y * .3 - z] };
interface Bust { skin: string; blush: string; shirt: string; build(m: Model): void }
const BUSTS: Record<string, Bust> = {
  // accueil : veste bleue, foulard jaune, micro-casque
  'team-services': { skin: '#a86d45', blush: '#c9785a', shirt: '#2d5fb4', build(m) {
    const hair = M('#33272b');
    m.ell(0, -2.4, 20.6, 8.2, 6.6, 7.6, hair); m.ell(0, -4, 27.6, 4, 3.6, 3.4, hair); m.ell(-3.4, 2.4, 24.4, 4.8, 3.2, 2.8, hair); m.ell(3.8, 2.4, 24.8, 4, 3, 2.4, hair);
    m.ell(0, 3.4, 8.6, 4.6, 3, 2.6, C.yellow); m.ext('y', [[-1, 7.4], [1.4, 7.4], [3.4, 1.4], [.4, 1.4]], 5.6, 6.6, C.yellow);
    m.ell(-7.6, 0, 18, 1.8, 2.4, 2.8, C.ink); m.ell(7.6, 0, 18, 1.8, 2.4, 2.8, C.ink);
  } },
  // boutiques : tablier turquoise, lunettes rondes, barbe rousse
  'team-shops': { skin: '#f6c79d', blush: '#f29d85', shirt: '#f8f6f1', build(m) {
    const hair = M('#c96a34');
    m.ell(0, -2.4, 21, 7.8, 6.4, 7.2, hair); m.ell(-2.6, 1.6, 26, 5, 4, 3, hair); m.ell(3, 1.4, 25.6, 4.6, 3.8, 2.8, hair); m.ell(0, 3, 12.6, 5.6, 3.9, 3.4, hair);
    m.box(-5.4, 4, 0, 5.4, 6.4, 6.4, C.teal); m.box(-5.4, 3.4, 6, -3.8, 5.4, 9.6, C.teal); m.box(3.8, 3.4, 6, 5.4, 5.4, 9.6, C.teal); m.box(-2, 6.2, 1, 2, 6.8, 3.4, C.white);
  } },
  // piste : casquette, gilet fluo, casque antibruit autour du cou
  'team-runway': { skin: '#e2a878', blush: '#e8876c', shirt: '#ff8a4d', build(m) {
    const hair = M('#4a3240');
    m.ell(0, -3, 19.4, 7.6, 5.6, 7, hair); m.ell(-7.6, -2, 12.4, 2.6, 2.6, 5.4, hair);
    m.ell(0, -1, 24.4, 7.8, 6.8, 4.6, C.yellow); m.ext('z', [[-6.4, 3], [6.4, 3], [4.6, 9.4], [-4.6, 9.4]], 22.4, 23.6, M('#e8a51e')); m.box(-1.6, 5.4, 24.6, 1.6, 6.2, 27.4, C.white);
    for (const s of [-1, 1]) { m.box(s * 5.6 - 1, 4, 0, s * 5.6 + 1, 6.2, 8, M('#fff3b0')); m.cyl('x', 3.4, 9.4, 2.6, s * 5 - 1.4, s * 5 + 1.4, C.coral); }
  } },
};
function bust({ skin, blush, shirt, build: extra }: Bust): Dot[] {
  const m = new Model(), face = M(skin);
  m.ell(0, 0, 1, 12.6, 5.4, 8, M(shirt)); m.cyl('z', 0, 0, 2.8, 5, 12, face); m.ell(0, .6, 18.4, 6.8, 6, 7, face);
  m.at(0, 0, 0, extra);
  const k = render(m, FACE, SIZE, SIZE, 16, 31, { shadow: false }), dots = Array.from(k.code).flatMap((c, i): Dot[] => (c >= 0 ? [[i % SIZE, Math.floor(i / SIZE), c]] : []));
  const put = (x: number, y: number, c: number, tone = 3) => dots.push([x, y, c * 5 + tone]), eye = ramp('#2b2f45'), pink = ramp(blush), mouth = ramp('#a8474c'), white = r.white;
  for (const s of [0, 1]) { const at = (x: number) => (s ? 31 - x : x); for (const y of [15, 16]) put(at(13), y, eye); put(at(12), 18, pink); put(at(11), 18, pink); if (shirt === '#f8f6f1') { for (let a = -2; a < 3; a++) for (const b of [-2, 3]) if (Math.abs(a) < 2) put(at(13 + a), 15 + b, eye); for (const b of [-1, 0, 1, 2]) { put(at(11), 15 + b, eye); put(at(15), 15 + b, eye); } put(at(12), 14, white, 4); } }
  for (const x of [14, 15, 16, 17]) { put(x, 19, white); put(x, 20, mouth, 1); }
  put(13, 19, mouth, 1); put(18, 19, mouth, 1);
  if (shirt === '#2d5fb4') { put(9, 17, eye); put(9, 18, eye); put(10, 19, eye); put(11, 20, eye); put(12, 20, eye); }
  return dots;
}

/** la caméra du jeu, à une autre échelle */
const shrunk = (k: number): Cam => ({ d: ISO.d, o: (x, y) => ISO.o(x / k, y / k), p: (x, y, z) => { const [a, b] = ISO.p(x, y, z); return [a * k, b * k]; } });
function icon(m: Model, livery = 0): Dot[] {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const { bb } of m.p) for (let c = 0; c < 8; c++) { const [x, y] = ISO.p(bb[c & 1 ? 3 : 0], bb[c & 2 ? 4 : 1], bb[c & 4 ? 5 : 2]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min(1.25, (SIZE - 2) / Math.max(x1 - x0, y1 - y0)), cam = shrunk(k);
  const r = render(m, cam, SIZE, SIZE, Math.round(SIZE / 2 - (x0 + x1) / 2 * k), Math.round(SIZE / 2 - (y0 + y1) / 2 * k));
  return Array.from(r.code).flatMap((code, i): Dot[] => (code >= 0 ? [[i % SIZE, Math.floor(i / SIZE), [LIVERY.main, LIVERY.band].includes(Math.floor(code / 5)) ? code + livery * 5 : code]] : []));
}
/** agrandit deux fois un dessin de 16 × 16 */
const twice = (dots: Dot[]): Dot[] => dots.flatMap(([x, y, c]) => [0, 1].flatMap((a) => [0, 1].map((b): Dot => [x * 2 + a, y * 2 + b, c])));
const portrait = (look: Look): Dot[] => {
  const { px } = person(3, look).walk[0]![0]![0]!;
  return twice(Array.from({ length: px.length / 4 }, (_, i): Dot => [8 + px[i * 4]!, 14 + px[i * 4 + 1]!, px[i * 4 + 3]!]));
};

export function iconFiles(): Record<string, Buffer> {
  // tout dessiner d'abord : les couleurs se déclarent en dessinant, la palette se lit ensuite
  const drawn: Record<string, Dot[]> = { pax: portrait({}), team: portrait({ bag: false, vest: true, cap: '#ffc93a', top: '#ff8a4d' }) };
  for (const [name, make] of Object.entries({ ...MODELS, ...HUB_ICONS, ...MEGA_ICONS })) drawn[name] = icon(make(), name === 'jet' ? 10 : name === 'widebody' ? 19 : name === 'superjumbo' ? 20 : 0);
  { const up = render(takeoff(), shrunk(.62), SIZE, SIZE, 15, 14, { pitch: 2 / 16 }); drawn['auto-fly'] = [...icon(strip()).map(([x, y, c]): Dot => [x, y + 7, c]), ...Array.from(up.code).flatMap((c, i): Dot[] => (c >= 0 ? [[i % SIZE, Math.floor(i / SIZE), c]] : []))]; }
  { const ink = ramp('#7a3d0c') * 5 + 2, rows = ['.#..###..###', '##..#.#..#.#', '.#..#.#..#.#', '.#..#.#..#.#', '###.###..###'], gold = drawn.complete!.map(([, y]) => y), mid = Math.round((Math.min(...gold) + Math.max(...gold)) / 2); drawn.complete = [...drawn.complete!, ...rows.flatMap((row, y) => [...row].flatMap((c, x): Dot[] => (c === '#' ? [[10 + x, mid - 2 + y, ink]] : [])))]; }
  // les pastilles des décorations : un seul dessin par genre, puis le même échange de rampes que dans le jeu
  const little = icon(chubby()), hall = icon(corner()), worn = swaps();
  const dress = (dots: Dot[], list: number[]) => { const to = new Map<number, number>(); for (let i = 0; i < list.length; i += 2) to.set(list[i]!, list[i + 1]!); return dots.map(([x, y, c]): Dot => [x, y, (to.get(Math.floor(c / 5)) ?? Math.floor(c / 5)) * 5 + c % 5]); };
  for (const [id, list] of Object.entries(worn.livery)) drawn[`decor-${id}`] = dress(little, list);
  for (const [id, list] of Object.entries(worn.style)) drawn[`decor-${id}`] = dress(hall, list);
  for (const [name, b] of Object.entries(BUSTS)) drawn[name] = bust(b);
  const day = table('day').out, out: Record<string, Buffer> = {};
  const save = (name: string, dots: Dot[], color: (code: number) => ArrayLike<number>) => {
    const px = new Uint8Array(SIZE * SIZE * 4);
    for (const [x, y, c] of dots) if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) px.set([...Array.from(color(c)), 255], (y * SIZE + x) * 4);
    out[name] = png(px, SIZE, SIZE, 4);
  };
  for (const [name, dots] of Object.entries(drawn)) save(name, dots, (c) => day.subarray(c * 3, c * 3 + 3));
  for (const [name, rows] of Object.entries(BITMAPS)) save(name, twice(rows.flatMap((row, y) => [...row].flatMap((c, x): Dot[] => (c === '.' ? [] : [[2 + x, 2 + y, parseInt(PAL[c]!.slice(1), 16)]])))), (n) => [n >> 16, n >> 8 & 255, n & 255]);
  for (const [to, from] of Object.entries(ALIAS)) out[to] = out[from]!;
  return out;
}
