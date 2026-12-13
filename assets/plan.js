/* Plan de construction 3D : le plan (window.PLAN_DATA : pièces, murs, ouvertures, panneau) est une donnée ;
   les murs, les appareils électriques, le filage et le relevé sont calculés à partir d'elle.
   Unités : mètres. x vers l'est, z vers le sud. Murs parallèles aux axes seulement.
   Rendu « vrai bâtiment » : finis de plancher, parement et gypse, cadres, aménagement type par genre de pièce, site.
   L'aménagement et le site sont du contexte généré : ils ne sont jamais comptés dans le relevé. */
(function () {
  'use strict';
  var DATA = window.PLAN_DATA || null;
  var PALETTE = { entrepot: 0x3a3b42, bureau: 0x2c3850, reunion: 0x33304e, circulation: 0x35333b, technique: 0x45382a, service: 0x2b4243, accueil: 0x40304a, autre: 0x35333b };
  /* fini de plancher par genre de pièce : [motif, mètres par répétition, couleur, rugosité] */
  var FIN = { entrepot: ['concrete', 4, 0x8a8d90, 0.55], technique: ['concrete', 4, 0x7f8386, 0.6], bureau: ['carpet', 1.2, 0x46505f, 0.95], reunion: ['carpet', 1.2, 0x4a4660, 0.95], circulation: ['vct', 0.6, 0xa2a6a8, 0.45],
    service: ['ceramic', 0.6, 0xbfc4c7, 0.3], cuisine: ['ceramic', 0.6, 0xbfc4c7, 0.3], sanitaire: ['ceramic', 0.6, 0xc4c9cc, 0.3], accueil: ['tile', 1.2, 0xb0b2ae, 0.32], vente: ['tile', 1.2, 0xb4b6b2, 0.32], autre: ['vct', 0.6, 0x9a9ea1, 0.5] };
  var FINI = { beton: FIN.entrepot, tapis: FIN.bureau, ceramique: FIN.service, tuile: FIN.accueil, vinyle: FIN.circulation };
  var FIT = true, SITE = true, ARR = false, MOB = [];
  var ROOMS = [], WALLS = [], PANEL = null, TRUNK = null, ST = { columns: [], beams: [], joists: [] }, TRAYS = [], GEAR = [], DIMS = [], VIEWS = [];
  var BX0 = 0, BZ0 = 0, BX1 = 1, BZ1 = 1, W = 1, D = 1, CX = 0, CZ = 0, NX = 0, NZ = 0;

  function hex(c, d) { if (typeof c === 'number') return c; if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) return parseInt(c.slice(1), 16); return d; }
  function load() {
    if (!DATA || !DATA.rooms || !DATA.rooms.length) return false;
    ROOMS = DATA.rooms.map(function (r) {
      return { id: String(r.id), name: r.name || String(r.id), x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, kind: r.kind || 'autre', fin: FINI[r.fini] || FIN[r.kind] || FIN.autre, col: hex(r.color, (FINI[r.fini] || FIN[r.kind] || FIN.autre)[2]), autres: r.autres || [], sw: r.sw || [], lum: r.lum || null, prises: r.prises || null };
    });
    WALLS = (DATA.walls || []).map(function (w) { return { a: w.a, b: w.b, ext: !!w.ext, o: w.o || [] }; });
    BX0 = Math.min.apply(null, ROOMS.map(function (r) { return r.x0; })); BX1 = Math.max.apply(null, ROOMS.map(function (r) { return r.x1; }));
    BZ0 = Math.min.apply(null, ROOMS.map(function (r) { return r.z0; })); BZ1 = Math.max.apply(null, ROOMS.map(function (r) { return r.z1; }));
    W = BX1 - BX0; D = BZ1 - BZ0; CX = (BX0 + BX1) / 2; CZ = (BZ0 + BZ1) / 2;
    var p = DATA.panel || { x: CX, z: CZ, face: 'E' }, f = String(p.face || 'E').toUpperCase();
    NX = f === 'E' ? 1 : (f === 'O' || f === 'W') ? -1 : 0; NZ = f === 'S' ? 1 : f === 'N' ? -1 : 0; if (!NX && !NZ) NX = 1;
    PANEL = { x: p.x, z: p.z };
    TRUNK = DATA.trunk && (DATA.trunk.axis === 'x' || DATA.trunk.axis === 'z') ? { axis: DATA.trunk.axis, at: DATA.trunk.at } : null;
    var s = DATA.structure || {}; ST = { columns: s.columns || [], beams: s.beams || [], joists: s.joists || [] };
    FIT = DATA.fitout !== false; SITE = DATA.site !== false; ARR = !!p.arrivee; MOB = DATA.mobilier || [];
    TRAYS = DATA.trays || []; GEAR = DATA.equipment || []; DIMS = DATA.dims || []; VIEWS = DATA.views || [];
    return true;
  }

  /* ---------- géométrie : des boîtes rangées par matériau ---------- */
  function Geo() { this.b = {}; }
  var QUADS = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
  Geo.prototype.box = function (k, x0, y0, z0, x1, y1, z1) {
    var t; if (x0 > x1) { t = x0; x0 = x1; x1 = t; } if (y0 > y1) { t = y0; y0 = y1; y1 = t; } if (z0 > z1) { t = z0; z0 = z1; z1 = t; }
    var a = this.b[k] || (this.b[k] = []);
    var c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
    for (var f = 0; f < 6; f++) { var q = QUADS[f], T = [q[0], q[1], q[2], q[0], q[2], q[3]]; for (var i = 0; i < 6; i++) { var p = c[T[i]]; a.push(p[0], p[1], p[2]); } }
  };
  /* boîte orientée : origine o, axe unitaire u le long, p = (-uz, ux) en travers */
  Geo.prototype.obox = function (k, o, u, s0, y0, p0, s1, y1, p1) {
    var t; if (s0 > s1) { t = s0; s0 = s1; s1 = t; } if (y0 > y1) { t = y0; y0 = y1; y1 = t; } if (p0 > p1) { t = p0; p0 = p1; p1 = t; }
    var a = this.b[k] || (this.b[k] = []), P = function (q, y, p) { return [o[0] + u[0] * q - u[1] * p, y, o[1] + u[1] * q + u[0] * p]; };
    var c = [P(s0, y0, p0), P(s1, y0, p0), P(s1, y1, p0), P(s0, y1, p0), P(s0, y0, p1), P(s1, y0, p1), P(s1, y1, p1), P(s0, y1, p1)];
    for (var f = 0; f < 6; f++) { var q4 = QUADS[f], T = [q4[0], q4[1], q4[2], q4[0], q4[2], q4[3]]; for (var i = 0; i < 6; i++) { var v = c[T[i]]; a.push(v[0], v[1], v[2]); } }
  };
  /* un parcours en segments droits ; rend sa longueur */
  Geo.prototype.run = function (k, pts, th) {
    var L = 0, h = th / 2;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], l = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
      if (l < 1e-6) continue; L += l;
      this.box(k, Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.min(a[2], b[2]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h, Math.max(a[2], b[2]) + h);
    }
    return L;
  };
  /* avance à plat jusqu'à (x,z), un axe à la fois */
  function go(pts, x, z, xFirst) {
    var l = pts[pts.length - 1];
    if (xFirst) { if (l[0] !== x) pts.push([x, l[1], l[2]]); if (l[2] !== z) pts.push([x, l[1], z]); }
    else { if (l[2] !== z) pts.push([l[0], l[1], z]); if (l[0] !== x) pts.push([x, l[1], z]); }
  }
  /* du panneau jusqu'au premier appareil d'un circuit : montée, puis le tronc s'il y en a un */
  function home(y, k, lane, fx, fz, direct) {
    var side = lane ? 0.1 : -0.1, px = PANEL.x + (NZ ? side : 0), pz = PANEL.z + (NX ? side : 0), pts = ARR ? [[px, y, pz]] : [[px, 2.0, pz], [px, y, pz]];
    if (direct || !TRUNK) { go(pts, fx, fz, !!NX); return pts; }
    var lead = 0.22 + (lane ? 0.18 : 0) + k * 0.012, at = TRUNK.at - 0.1 + (lane ? 0.24 : 0) + k * 0.016;
    if (TRUNK.axis === 'x') { var lx = NX ? px + NX * lead : px + k * 0.012; go(pts, lx, pz, true); go(pts, lx, at, false); go(pts, fx, at, true); go(pts, fx, fz, false); }
    else { var lz = NZ ? pz + NZ * lead : pz + k * 0.012; go(pts, px, lz, false); go(pts, at, lz, true); go(pts, at, fz, false); go(pts, fx, fz, true); }
    return pts;
  }
  /* ordre de parcours au plus proche voisin, en partant du point le plus près de l'entrée */
  function chain(list, ex, ez) {
    var left = list.slice(), out = [], cx = ex, cz = ez;
    while (left.length) { var bi = 0, bd = 1e18; for (var i = 0; i < left.length; i++) { var d = Math.abs(left[i][0] - cx) + Math.abs(left[i][1] - cz); if (d < bd) { bd = d; bi = i; } } var p = left.splice(bi, 1)[0]; out.push(p); cx = p[0]; cz = p[1]; }
    return out;
  }

  function openings() {
    var out = [];
    WALLS.forEach(function (w) {
      var dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], len = Math.sqrt(dx * dx + dz * dz) || 1, ax = Math.abs(dx) >= Math.abs(dz) ? 'x' : 'z';
      w.o.forEach(function (o) { if (o.t === 'win' || o.t === 'vitrage') return; out.push({ ax: ax, x: w.a[0] + dx / len * o.c, z: w.a[1] + dz / len * o.c, w: o.w }); });
    });
    return out;
  }

  function wall(G, w, H) {
    var dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], len = Math.sqrt(dx * dx + dz * dz); if (len < 1e-6) return;
    /* repère du mur : u le long, p = (-uz, ux) en travers ; un mur oblique se dessine comme un mur droit */
    var u = [dx / len, dz / len], t = w.ext ? 0.3 : 0.14, key = w.ext ? 'wallE' : 'wallI', e = w.ext ? t / 2 : 0;
    var out = (-u[1] * ((w.a[0] + w.b[0]) / 2 - CX) + u[0] * ((w.a[1] + w.b[1]) / 2 - CZ)) >= 0 ? 1 : -1;
    function slab(k, s0, s1, y0, y1, p0, p1) { G.obox(k, w.a, u, s0, y0, p0, s1, y1, p1); }
    function seg(s0, s1, y0, y1, k, tt) {
      if (s1 - s0 < 1e-4 || y1 - y0 < 1e-4) return;
      /* mur extérieur : parement dehors, gypse dedans */
      if (k === 'wallE' && !tt) { slab('wallE', s0, s1, y0, y1, out * (t / 2 - 0.1), out * t / 2); slab('wallI', s0, s1, y0, y1, -out * t / 2, out * (t / 2 - 0.1)); return; }
      tt = tt || t; slab(k, s0, s1, y0, y1, -tt / 2, tt / 2);
    }
    /* pied de mur : fondation de béton dehors, plinthe dedans */
    function foot(s0, s1) { if (w.ext) seg(s0, s1, 0, 0.2, 'conc', t + 0.06); else seg(s0, s1, 0, 0.1, 'base', t + 0.02); }
    function mullions(s0, s1, y0, y1, step) { var n = Math.max(1, Math.round((s1 - s0) / step)); for (var i = 1; i < n; i++) seg(s0 + i * (s1 - s0) / n - 0.02, s0 + i * (s1 - s0) / n + 0.02, y0, y1, 'alu', 0.08); }
    var s = -e;
    w.o.slice().sort(function (p, q) { return p.c - q.c; }).forEach(function (o) {
      var s0 = o.c - o.w / 2, s1 = o.c + o.w / 2, head = Math.min(o.t === 'garage' ? 3.0 : o.t === 'vitrage' ? 2.7 : 2.1, H - 0.25);
      seg(s, s0, 0, H, key); foot(s, s0); seg(s0, s1, head, H, key);
      if (o.t === 'win') {
        seg(s0, s1, 0, 0.9, key); foot(s0, s1); seg(s0, s1, 0.9, head, 'glass', 0.04); seg(s0, s1, 0.9, 0.96, 'frame', t + 0.06);
        seg(s0, s1, head - 0.05, head, 'alu', 0.1); seg(s0, s0 + 0.05, 0.96, head, 'alu', 0.1); seg(s1 - 0.05, s1, 0.96, head, 'alu', 0.1);
        mullions(s0, s1, 0.96, head - 0.05, 1.2);
      }
      else if (o.t === 'vitrage') { /* mur-rideau : vitré du plancher à la tête, meneaux aux 1,5 m */
        seg(s0, s1, 0.1, head, 'glass', 0.05); seg(s0, s1, 0, 0.1, 'alu', 0.12); seg(s0, s1, head - 0.06, head, 'alu', 0.12);
        seg(s0, s0 + 0.05, 0.1, head, 'alu', 0.12); seg(s1 - 0.05, s1, 0.1, head, 'alu', 0.12); mullions(s0, s1, 0.1, head - 0.06, 1.5);
      }
      else if (o.t === 'gdoor') {
        seg(s0, s1, 0, head, 'glass', 0.05); seg(o.c - 0.03, o.c + 0.03, 0, head, 'frame', 0.08);
        seg(s0, s1, head - 0.06, head, 'alu', 0.1); seg(s0, s0 + 0.05, 0, head, 'alu', 0.1); seg(s1 - 0.05, s1, 0, head, 'alu', 0.1); seg(s0, s1, 0, 0.08, 'alu', 0.1);
      }
      else if (o.t === 'garage') {
        seg(s0, s1, 0, head, 'garage', 0.07); for (var y = 0.6; y < head; y += 0.6) seg(s0, s1, y, y + 0.03, 'frame', 0.1);
        seg(s0 - 0.07, s0, 0, head + 0.07, 'frame', t + 0.06); seg(s1, s1 + 0.07, 0, head + 0.07, 'frame', t + 0.06); seg(s0, s1, head, head + 0.07, 'frame', t + 0.06);
      }
      else if (o.t === 'door') {
        var d = (Math.abs(u[1]) > Math.abs(u[0]) ? -1 : 1) * (o.d || 1);
        slab('door', s0, s0 + 0.045, 0, head - 0.04, 0, d * o.w);
        seg(s0 - 0.04, s0, 0, head, 'frame', t + 0.05); seg(s1, s1 + 0.04, 0, head, 'frame', t + 0.05); seg(s0 - 0.04, s1 + 0.04, head, head + 0.04, 'frame', t + 0.05);
      }
      s = s1;
    });
    seg(s, len + e, 0, H, key); foot(s, len + e);
  }

  /* point du pourtour d'une pièce, à l'abscisse s, collé à la face intérieure des murs */
  function insets(r) { return { N: r.z0 === BZ0 ? 0.19 : 0.11, S: r.z1 === BZ1 ? 0.19 : 0.11, W: r.x0 === BX0 ? 0.19 : 0.11, E: r.x1 === BX1 ? 0.19 : 0.11 }; }
  function perim(r, s) {
    var I = insets(r), xa = r.x0 + I.W, xb = r.x1 - I.E, za = r.z0 + I.N, zb = r.z1 - I.S, w = xb - xa, d = zb - za, P = 2 * (w + d);
    s = ((s % P) + P) % P;
    if (s < w) return { x: xa + s, z: za, side: 'N', P: P, w: w, d: d };
    if (s < w + d) return { x: xb, z: za + (s - w), side: 'E', P: P, w: w, d: d };
    if (s < 2 * w + d) return { x: xb - (s - w - d), z: zb, side: 'S', P: P, w: w, d: d };
    return { x: xa, z: zb - (s - 2 * w - d), side: 'W', P: P, w: w, d: d };
  }
  function nearSide(r, x, z) { var d = [['N', z - r.z0], ['S', r.z1 - z], ['W', x - r.x0], ['E', r.x1 - x]]; d.sort(function (a, b) { return a[1] - b[1]; }); return d[0][0]; }

  /* ---------- aménagement type par genre de pièce et site extérieur : du contexte, jamais dans le relevé ---------- */
  function rnd(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function fitout(G, H, ops) {
    /* zones à garder libres : portes, panneau, appareillage, poteaux */
    var keep = ops.map(function (o) { return [o.x, o.z, o.w > 2.5 ? o.w / 2 + 3 : o.w / 2 + 0.9]; });
    keep.push([PANEL.x, PANEL.z, 1.4]);
    GEAR.forEach(function (g) { keep.push([(g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2, 1.2]); });
    ST.columns.forEach(function (c) { keep.push([c[0], c[1], 0.35]); });
    function free(x0, z0, x1, z1) { for (var i = 0; i < keep.length; i++) { var k = keep[i]; if (k[0] > x0 - k[2] && k[0] < x1 + k[2] && k[1] > z0 - k[2] && k[1] < z1 + k[2]) return false; } return true; }
    function chair(x, z, dx, dz) {
      if (!free(x - 0.25, z - 0.25, x + 0.25, z + 0.25)) return;
      G.box('dark', x - 0.22, 0.42, z - 0.22, x + 0.22, 0.48, z + 0.22); G.box('dark', x - 0.03, 0.03, z - 0.03, x + 0.03, 0.42, z + 0.03); G.box('dark', x - 0.24, 0, z - 0.24, x + 0.24, 0.03, z + 0.24);
      G.box('dark', x + dx * 0.2 - (dz ? 0.21 : 0.025), 0.48, z + dz * 0.2 - (dx ? 0.21 : 0.025), x + dx * 0.2 + (dz ? 0.21 : 0.025), 0.95, z + dz * 0.2 + (dx ? 0.21 : 0.025));
    }
    ROOMS.forEach(function (r, ri) {
      var w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, R = rnd(ri * 977 + 31), i, x, z;
      if (r.kind === 'entrepot') { /* palettiers, en rangées dans le sens long */
        var alongZ = d >= w, lo = alongZ ? r.x0 : r.z0, hi = alongZ ? r.x1 : r.z1, b0 = alongZ ? r.z0 : r.x0, b1 = alongZ ? r.z1 : r.x1, top = Math.min(H - 0.35, 4.4);
        var bx = function (k, a0, y0, c0, a1, y1, c1) { if (alongZ) G.box(k, a0, y0, c0, a1, y1, c1); else G.box(k, c0, y0, a0, c1, y1, a1); };
        for (var a = lo + 2.4; a <= hi - 1.6; a += 3.6) for (var b = b0 + 1.6; b + 2.7 <= b1 - 1.6; b += 2.7) {
          var bc = b + 1.35; if ((b1 - b0 > 14 && Math.abs(bc - (b0 + b1) / 2) < 1.5) || !(alongZ ? free(a - 0.55, b, a + 0.55, b + 2.7) : free(b, a - 0.55, b + 2.7, a + 0.55))) continue;
          [b, b + 2.7].forEach(function (q) { [-0.5, 0.5].forEach(function (da) { bx('rackUp', a + da - 0.04, 0, q - 0.035, a + da + 0.04, top, q + 0.035); }); bx('rackUp', a - 0.5, top - 0.3, q - 0.02, a + 0.5, top - 0.26, q + 0.02); bx('rackUp', a - 0.5, 0.3, q - 0.02, a + 0.5, 0.34, q + 0.02); });
          for (var y = 0; y + 0.9 < top; y += 1.45) {
            if (y > 0) [-0.5, 0.5].forEach(function (da) { bx('rackBeam', a + da - 0.025, y - 0.11, b + 0.04, a + da + 0.025, y, b + 2.66); });
            [-0.66, 0.66].forEach(function (dz) {
              if (R() > 0.84) return; var h = Math.min(0.5 + R() * 0.55, top - y - 0.25, 1.2);
              bx('pallet', a - 0.5, y, bc + dz - 0.59, a + 0.5, y + 0.13, bc + dz + 0.59);
              bx(R() < 0.72 ? 'card' : 'wrap', a - 0.46, y + 0.13, bc + dz - 0.54, a + 0.46, y + 0.13 + h, bc + dz + 0.54);
            });
          }
        }
      } else if (r.kind === 'vente') { /* gondoles et caisse */
        for (x = r.x0 + 2.4; x <= r.x1 - 2.4; x += 3) {
          var z0 = r.z0 + 3.2, z1 = r.z1 - 2.2; if (z1 - z0 < 1.5 || !free(x - 0.5, z0, x + 0.5, z1)) continue;
          G.box('dark', x - 0.46, 0, z0, x + 0.46, 0.14, z1); G.box('shelf', x - 0.02, 0.14, z0, x + 0.02, 1.6, z1);
          for (i = 0; i < 4; i++) [-1, 1].forEach(function (sd) {
            var sy = 0.3 + i * 0.34; G.box('shelf', x + sd * 0.02, sy, z0, x + sd * 0.46, sy + 0.025, z1);
            for (z = z0 + 0.08; z + 0.5 < z1; z += 0.6) { if (R() > 0.88) continue; var gh = 0.16 + R() * 0.12; G.box(['gA', 'gB', 'gC', 'card'][Math.floor(R() * 4)], x + sd * 0.1, sy + 0.025, z, x + sd * 0.4, sy + 0.025 + gh, z + 0.5); }
          });
        }
        if (free(cx - 0.4, r.z0 + 1.2, cx + 0.4, r.z0 + 2.6)) { G.box('wood', cx - 0.4, 0, r.z0 + 1.2, cx + 0.4, 0.88, r.z0 + 2.6); G.box('dark', cx - 0.43, 0.88, r.z0 + 1.17, cx + 0.43, 0.92, r.z0 + 2.63); }
      } else if (r.kind === 'bureau') {
        var dz2 = cz + Math.min(0.8, d * 0.1);
        if (free(cx - 0.8, dz2 - 0.4, cx + 0.8, dz2 + 0.4)) {
          G.box('wood', cx - 0.8, 0.72, dz2 - 0.4, cx + 0.8, 0.75, dz2 + 0.4); G.box('shelf', cx - 0.78, 0, dz2 - 0.38, cx - 0.75, 0.72, dz2 + 0.38); G.box('shelf', cx + 0.75, 0, dz2 - 0.38, cx + 0.78, 0.72, dz2 + 0.38); G.box('shelf', cx - 0.75, 0.3, dz2 + 0.34, cx + 0.75, 0.7, dz2 + 0.36);
          G.box('dark', cx - 0.28, 0.85, dz2 + 0.18, cx + 0.28, 1.19, dz2 + 0.21); G.box('dark', cx - 0.1, 0.75, dz2 + 0.12, cx + 0.1, 0.85, dz2 + 0.26); chair(cx, dz2 - 0.75, 0, -1);
        }
        if (free(r.x0 + 0.2, r.z0 + 0.2, r.x0 + 0.7, r.z0 + 0.85)) G.box('shelf', r.x0 + 0.2, 0, r.z0 + 0.2, r.x0 + 0.68, 1.32, r.z0 + 0.82);
        if (free(r.x1 - 1.2, r.z1 - 0.6, r.x1 - 0.25, r.z1 - 0.2)) G.box('shelf', r.x1 - 1.15, 0, r.z1 - 0.55, r.x1 - 0.25, Math.min(1.9, H - 0.3), r.z1 - 0.2);
      } else if (r.kind === 'reunion') {
        var lx = w >= d, tl = Math.min(4.4, (lx ? w : d) - 2.6), hw = lx ? tl / 2 : 0.65, hd = lx ? 0.65 : tl / 2;
        if (tl > 1.2 && free(cx - hw, cz - hd, cx + hw, cz + hd)) {
          G.box('wood', cx - hw, 0.72, cz - hd, cx + hw, 0.76, cz + hd); G.box('dark', cx - (lx ? hw * 0.6 : 0.2), 0, cz - (lx ? 0.2 : hd * 0.6), cx + (lx ? hw * 0.6 : 0.2), 0.72, cz + (lx ? 0.2 : hd * 0.6));
          var nc = Math.max(2, Math.round(tl / 0.9));
          for (i = 0; i < nc; i++) { var q = -tl / 2 + 0.45 + i * (tl - 0.9) / Math.max(1, nc - 1); if (lx) { chair(cx + q, cz - 1.0, 0, -1); chair(cx + q, cz + 1.0, 0, 1); } else { chair(cx - 1.0, cz + q, -1, 0); chair(cx + 1.0, cz + q, 1, 0); } }
        }
      } else if (r.kind === 'accueil') { /* comptoir d'accueil et sièges d'attente */
        if (free(cx - 1.2, cz - 0.4, cx + 1.2, cz + 0.4)) { G.box('wood', cx - 1.2, 0, cz - 0.35, cx + 1.2, 1.05, cz + 0.35); G.box('dark', cx - 1.25, 1.05, cz - 0.4, cx + 1.25, 1.09, cz + 0.4); chair(cx, cz - 0.9, 0, -1); }
        for (i = 0; i < 3; i++) chair(r.x1 - 0.7, cz - 0.7 + i * 0.7, 1, 0);
      } else if (r.kind === 'service' || r.kind === 'cuisine') { /* comptoir avec armoires hautes et réfrigérateur */
        var z0c = r.z0 + 0.3, z1c = r.z1 - 0.3;
        if (free(r.x1 - 0.85, z0c, r.x1 - 0.2, z1c)) { G.box('white', r.x1 - 0.82, 0, z0c + 0.8, r.x1 - 0.2, 0.88, z1c); G.box('dark', r.x1 - 0.85, 0.88, z0c + 0.78, r.x1 - 0.2, 0.92, z1c); if (H > 2.5) G.box('white', r.x1 - 0.56, 1.5, z0c + 0.8, r.x1 - 0.2, 2.2, z1c); G.box('steel', r.x1 - 0.92, 0, z0c, r.x1 - 0.2, 1.8, z0c + 0.72); }
      } else if (r.kind === 'sanitaire') {
        for (i = 0; i < 3; i++) { z = r.z1 - 0.6 - i * 1.0; if (z < cz - 0.4 || !free(r.x1 - 1.5, z - 0.4, r.x1 - 0.2, z + 0.4)) break;
          G.box('white', r.x1 - 0.83, 0, z - 0.19, r.x1 - 0.27, 0.4, z + 0.19); G.box('white', r.x1 - 0.34, 0.4, z - 0.2, r.x1 - 0.14, 0.78, z + 0.2); G.box('shelf', r.x1 - 1.58, 0.15, z - 0.52, r.x1 - 0.14, 1.95, z - 0.49); }
        if (free(r.x0 + 0.15, cz - 0.4, r.x0 + 0.65, cz + 1.2)) G.box('white', r.x0 + 0.13, 0.78, cz - 0.4, r.x0 + 0.63, 0.9, cz + 1.2);
      }
    });
  }
  function site(G) {
    var m = 16.9, y0 = -0.345, y1 = -0.33, best = null;
    G.box('asphalt', BX0 - m, y0, BZ0 - m, BX1 + m, y1, BZ0 - 0.9); G.box('asphalt', BX0 - m, y0, BZ1 + 0.9, BX1 + m, y1, BZ1 + m);
    G.box('asphalt', BX0 - m, y0, BZ0 - 0.9, BX0 - 0.9, y1, BZ1 + 0.9); G.box('asphalt', BX1 + 0.9, y0, BZ0 - 0.9, BX1 + m, y1, BZ1 + 0.9);
    WALLS.forEach(function (w) {
      if (!w.ext || (w.a[0] !== w.b[0] && w.a[1] !== w.b[1])) return; var ax = w.a[1] === w.b[1] ? 'x' : 'z', at = ax === 'x' ? w.a[1] : w.a[0], out = at <= (ax === 'x' ? CZ : CX) ? -1 : 1, gl = 0;
      function ob(s0, s1, d0, d1, ya, yb, k) { var p0 = at + out * d0, p1 = at + out * d1; if (ax === 'x') G.box(k, w.a[0] + s0, ya, p0, w.a[0] + s1, yb, p1); else G.box(k, p0, ya, w.a[1] + s0, p1, yb, w.a[1] + s1); }
      w.o.forEach(function (o) {
        if (o.t === 'gdoor') gl += o.w;
        if (o.t === 'garage') { /* dalle de quai et bollards */
          ob(o.c - o.w / 2 - 1.2, o.c + o.w / 2 + 1.2, 0.9, 7, -0.34, -0.318, 'slab');
          [-1, 1].forEach(function (sd) { var c = o.c + sd * (o.w / 2 + 0.45); ob(c - 0.08, c + 0.08, 1.2, 1.36, -0.34, 0.75, 'yellow'); });
        }
      });
      if (gl > 0 && (!best || gl > best.gl)) best = { gl: gl, ob: ob, len: ax === 'x' ? w.b[0] - w.a[0] : w.b[1] - w.a[1] };
    });
    /* cases de stationnement devant l'entrée vitrée */
    if (best) for (var c = 0.6; c <= best.len - 0.5; c += 2.7) { best.ob(c - 0.05, c + 0.05, 7.4, 12.6, -0.33, -0.324, 'line'); if (c + 2.7 <= best.len - 0.5) best.ob(c + 0.45, c + 2.25, 7.6, 7.76, -0.33, -0.23, 'slab'); }
  }

  /* ---------- appareils lus du plan : un type par symbole, un compte par appareil ---------- */
  function fixture(G, c, H, isE) {
    var x = c[0], z = c[1], ty = c[2] || (isE ? 'haut' : '2x4');
    if (ty === 'haut') { G.box('lumDark', x - 0.25, H - 0.3, z - 0.25, x + 0.25, H - 0.2, z + 0.25); G.box('lum', x - 0.22, H - 0.325, z - 0.22, x + 0.22, H - 0.3, z + 0.22); G.box('struct', x - 0.015, H - 0.2, z - 0.015, x + 0.015, H + 0.05, z + 0.015); }
    else if (ty === '2x2') { G.box('lumBody', x - 0.31, H - 0.09, z - 0.31, x + 0.31, H - 0.02, z + 0.31); G.box('lum', x - 0.26, H - 0.1, z - 0.26, x + 0.26, H - 0.09, z + 0.26); }
    else if (ty === 'rond') { G.box('lumBody', x - 0.1, H - 0.05, z - 0.1, x + 0.1, H - 0.01, z + 0.1); G.box('lum', x - 0.07, H - 0.06, z - 0.07, x + 0.07, H - 0.05, z + 0.07); }
    else if (ty === 'susp') { G.box('struct', x - 0.008, H - 0.9, z - 0.008, x + 0.008, H, z + 0.008); G.box('lumDark', x - 0.18, H - 1.0, z - 0.18, x + 0.18, H - 0.9, z + 0.18); G.box('lum', x - 0.15, H - 1.02, z - 0.15, x + 0.15, H - 1.0, z + 0.15); }
    else if (ty === 'rail') { /* rail d'éclairage : un seul appareil, des têtes aux 0,6 m */
      var L = c[3] || 2.4, ax = c[4] === 'z', hx = ax ? 0.025 : L / 2, hz = ax ? L / 2 : 0.025, n = Math.max(2, Math.round(L / 0.6));
      G.box('lumDark', x - hx, H - 0.12, z - hz, x + hx, H - 0.07, z + hz);
      for (var i = 0; i < n; i++) { var q = -L / 2 + (i + 0.5) * L / n, px = ax ? x : x + q, pz = ax ? z + q : z; G.box('lumBody', px - 0.05, H - 0.24, pz - 0.05, px + 0.05, H - 0.12, pz + 0.05); G.box('lum', px - 0.04, H - 0.26, pz - 0.04, px + 0.04, H - 0.24, pz + 0.04); }
    }
    else { ty = '2x4'; G.box('lumBody', x - 0.61, H - 0.09, z - 0.31, x + 0.61, H - 0.02, z + 0.31); G.box('lum', x - 0.56, H - 0.1, z - 0.26, x + 0.56, H - 0.09, z - 0.02); G.box('lum', x - 0.56, H - 0.1, z + 0.02, x + 0.56, H - 0.09, z + 0.26); }
    G.box('jbox', x - 0.05, H - 0.02, z - 0.05, x + 0.05, H + 0.07, z + 0.05);
    return ty;
  }
  /* sortie, urgence et alarme incendie : comptés, sans filage */
  function safety(G, a, H) {
    var x = a[0], z = a[1], ty = a[2], k = ty === 'sortie' ? 'secVert' : ty === 'urgence' ? 'secViolet' : 'secRouge', yh = Math.min(2.3, H - 0.6);
    G.box(k, x - 0.13, 0.004, z - 0.13, x + 0.13, 0.012, z + 0.13);
    if (ty === 'sortie') G.box('secVert', x - 0.18, H - 0.55, z - 0.03, x + 0.18, H - 0.35, z + 0.03);
    else if (ty === 'urgence') { G.box('secBody', x - 0.18, H - 0.62, z - 0.05, x + 0.18, H - 0.46, z + 0.05); G.box('secViolet', x - 0.16, H - 0.46, z - 0.04, x - 0.06, H - 0.38, z + 0.04); G.box('secViolet', x + 0.06, H - 0.46, z - 0.04, x + 0.16, H - 0.38, z + 0.04); }
    else if (ty === 'fumee' || ty === 'chaleur') { G.box('secBody', x - 0.08, H - 0.05, z - 0.08, x + 0.08, H, z + 0.08); G.box('secRouge', x - 0.025, H - 0.07, z - 0.025, x + 0.025, H - 0.05, z + 0.025); }
    else if (ty === 'manuel') G.box('secRouge', x - 0.06, 1.1, z - 0.04, x + 0.06, 1.28, z + 0.04);
    else G.box('secRouge', x - 0.075, yh, z - 0.05, x + 0.075, yh + 0.16, z + 0.05);
  }
  /* mobilier et équipement dessinés sur le plan */
  function furn(G, m) {
    var k = m.k || 'autre', h = m.h || (k === 'table' ? 0.75 : k === 'comptoir' ? 0.9 : k === 'frigo' ? 1.9 : k === 'siege' ? 0.45 : k === 'rayon' ? 1.6 : 0.9);
    if (k === 'table') { G.box('wood', m.x0, h - 0.04, m.z0, m.x1, h, m.z1); var ix = Math.min(0.25, (m.x1 - m.x0) / 3), iz = Math.min(0.25, (m.z1 - m.z0) / 3); G.box('dark', m.x0 + ix, 0, m.z0 + iz, m.x1 - ix, h - 0.04, m.z1 - iz); }
    else if (k === 'comptoir') { G.box('white', m.x0, 0, m.z0, m.x1, h - 0.04, m.z1); G.box('dark', m.x0 - 0.02, h - 0.04, m.z0 - 0.02, m.x1 + 0.02, h, m.z1 + 0.02); }
    else G.box(k === 'frigo' ? 'steel' : k === 'siege' ? 'dark' : 'shelf', m.x0, 0, m.z0, m.x1, h, m.z1);
  }

  /* ---------- tout le bâtiment pour un jeu de paramètres ---------- */
  function build(p) {
    var H = p.H, yL = H + 0.05, yP = H + 0.14, G = new Geo(), ops = openings(), rooms = [], nL = 0, nP = 0, gen = 0;
    var entryX = PANEL.x, entryZ = TRUNK && TRUNK.axis === 'x' ? TRUNK.at : PANEL.z;

    ROOMS.forEach(function (r) { G.box('slab', r.x0 - 0.9, -0.34, r.z0 - 0.9, r.x1 + 0.9, -0.03, r.z1 + 0.9); });
    WALLS.forEach(function (w) { wall(G, w, H); });
    if (SITE) site(G);
    if (FIT) fitout(G, H, ops);
    MOB.forEach(function (m) { furn(G, m); });

    /* structure : poteaux, poutres, poutrelles */
    ST.columns.forEach(function (c) { G.box('struct', c[0] - 0.1, 0, c[1] - 0.1, c[0] + 0.1, H + 0.1, c[1] + 0.1); G.box('struct', c[0] - 0.2, 0, c[1] - 0.2, c[0] + 0.2, 0.02, c[1] + 0.2); });
    ST.beams.forEach(function (b) { G.box('struct', Math.min(b.a[0], b.b[0]) - 0.1, H + 0.1, Math.min(b.a[1], b.b[1]) - 0.1, Math.max(b.a[0], b.b[0]) + 0.1, H + 0.42, Math.max(b.a[1], b.b[1]) + 0.1); });
    ST.joists.forEach(function (j) {
      for (var z = j.z0 + j.step; z < j.z1 - 0.01; z += j.step) {
        G.box('struct', j.x0 + 0.2, H + 0.42, z - 0.03, j.x1 - 0.1, H + 0.47, z + 0.03); G.box('struct', j.x0 + 0.2, H + 0.72, z - 0.03, j.x1 - 0.1, H + 0.77, z + 0.03);
        for (var x = j.x0 + 0.6; x < j.x1 - 0.4; x += 1.2) G.box('struct', x - 0.02, H + 0.47, z - 0.02, x + 0.02, H + 0.72, z + 0.02);
      }
    });

    /* panneau, appareillage, chemins de câbles */
    if (ARR) G.box('jbox', PANEL.x - 0.15, H - 0.2, PANEL.z - 0.15, PANEL.x + 0.15, H + 0.1, PANEL.z + 0.15); /* point d'arrivée des circuits, pas un panneau */
    else {
  
    }
    GEAR.forEach(function (g) {
      var gy0 = g.y0 || 0, gy1 = g.y1 || 1.6; G.box('panel', g.x0, gy0, g.z0, g.x1, gy1, g.z1); G.box('panelDk', g.x0 - 0.008, gy1 - 0.07, g.z0 - 0.008, g.x1 + 0.008, gy1 - 0.03, g.z1 + 0.008);
      if (gy0 < 0.05) G.box('conc', g.x0 - 0.15, 0, g.z0 - 0.15, g.x1 + 0.15, 0.1, g.z1 + 0.15);
    });
    TRAYS.forEach(function (t) { G.box('tray', t.x0, H, t.z0, t.x1, H + 0.02, t.z1); });

    ROOMS.forEach(function (r) {
      var isE = r.kind === 'entrepot', w = r.x1 - r.x0, d = r.z1 - r.z0, i, j;
      var R = { id: r.id, name: r.name, area: w * d, lum: 0, prises: 0, sw: r.sw.length, circ: 0, cl: 0, cp: 0, autres: 0, types: {}, lumPlan: !!r.lum, prisesPlan: !!r.prises };
      var direct = PANEL.x >= r.x0 - 0.01 && PANEL.x <= r.x1 + 0.01 && PANEL.z >= r.z0 - 0.01 && PANEL.z <= r.z1 + 0.01;
      G.box('f_' + r.id, r.x0, -0.03, r.z0, r.x1, 0, r.z1);

      /* luminaires : ceux du plan, sinon une trame serrée par l'espacement demandé */
      var groups = [];
      if (r.lum) groups = [chain(r.lum.map(function (c) { return c.slice(); }), entryX, entryZ)];
      else {
        gen++;
        var S = isE ? p.S * 1.5 : p.S, nx = Math.max(1, Math.round(w / S)), nz = Math.max(1, Math.round(d / S)), rows = [];
        for (j = 0; j < nz; j++) { var row = []; for (i = 0; i < nx; i++) row.push([r.x0 + (i + 0.5) * w / nx, r.z0 + (j + 0.5) * d / nz]); rows.push(row); }
        [rows.filter(function (q) { return q[0][1] < entryZ; }).reverse(), rows.filter(function (q) { return q[0][1] >= entryZ; })].forEach(function (g) {
          if (!g.length) return; var order = [], asc = (r.x0 + r.x1) / 2 >= entryX;
          g.forEach(function (q) { q = q.slice(); if (!asc) q.reverse(); order = order.concat(q); asc = !asc; }); groups.push(order);
        });
      }
      var all = [];
      groups.forEach(function (order) {
        if (!order.length) return;
        order.forEach(function (c) { var ty = fixture(G, c, H, isE); R.types[ty] = (R.types[ty] || 0) + 1; });
        var pts = home(yL, nL++, 0, order[0][0], order[0][1], direct);
        for (i = 1; i < order.length; i++) go(pts, order[i][0], order[i][1], true);
        R.cl += G.run('cl_' + r.id, pts, 0.04); R.circ++; R.lum += order.length; all = all.concat(order);
      });
      /* interrupteurs : une montée, puis jusqu'au luminaire le plus proche */
      r.sw.forEach(function (s) {
        var sx = s[2] === 'z' ? 0.03 : 0.016, sz = s[2] === 'z' ? 0.016 : 0.03, qx = s[2] === 'z' ? 0.02 : 0.04, qz = s[2] === 'z' ? 0.04 : 0.02;
        G.box('plateS', s[0] - qx, 1.14, s[1] - qz, s[0] + qx, 1.26, s[1] + qz); G.box('sw', s[0] - sx, 1.17, s[1] - sz, s[0] + sx, 1.23, s[1] + sz); G.box('sw', s[0] - 0.13, 0.004, s[1] - 0.13, s[0] + 0.13, 0.012, s[1] + 0.13);
        if (!all.length) return;
        var best = all[0], bd = 1e9; all.forEach(function (c) { var q = Math.abs(c[0] - s[0]) + Math.abs(c[1] - s[1]); if (q < bd) { bd = q; best = c; } });
        var pts = [[s[0], 1.2, s[1]], [s[0], yL, s[1]]]; go(pts, best[0], best[1], s[2] !== 'z');
        R.cl += G.run('cl_' + r.id, pts, 0.03);
      });

      /* prises : celles du plan, sinon réparties sur le pourtour, jamais devant une porte */
      var kept = [], follow = !r.prises;
      if (r.prises) kept = chain(r.prises.map(function (c) { return [c[0], c[1], c[2]]; }), entryX, entryZ).map(function (c) { return { x: c[0], z: c[1], side: c[2] || nearSide(r, c[0], c[1]) }; });
      else {
        gen++;
        var P = perim(r, 0).P, n = Math.max(1, Math.round(P / p.P));
        for (i = 0; i < n; i++) {
          var s = (i + 0.5) * P / n, q = perim(r, s), free = true;
          ops.forEach(function (o) {
            var along = (q.side === 'N' || q.side === 'S') ? 'x' : 'z'; if (o.ax !== along) return;
            var da = along === 'x' ? Math.abs(q.x - o.x) : Math.abs(q.z - o.z), dp = along === 'x' ? Math.abs(q.z - o.z) : Math.abs(q.x - o.x);
            if (dp < 0.4 && da < o.w / 2 + 0.3) free = false;
          });
          if (free) { q.s = s; kept.push(q); }
        }
      }
      R.prises = kept.length;
      kept.forEach(function (q) {
        var ns = q.side === 'N' || q.side === 'S', px = ns ? 0.022 : 0.03, pz = ns ? 0.03 : 0.022, ux = ns ? 0.04 : 0.022, uz = ns ? 0.022 : 0.04;
        G.box('plateP', q.x - ux, 0.34, q.z - uz, q.x + ux, 0.46, q.z + uz); G.box('prise', q.x - px, 0.365, q.z - pz, q.x + px, 0.435, q.z + pz); G.box('prise', q.x - 0.16, 0.004, q.z - 0.16, q.x + 0.16, 0.012, q.z + 0.16);
      });
      if (kept.length) {
        var pp = home(yP, nP++, 1, kept[0].x, kept[0].z, direct), c0 = perim(r, 0), cs = [0, c0.w, c0.w + c0.d, 2 * c0.w + c0.d];
        for (i = 1; i < kept.length; i++) {
          if (follow) { cs.forEach(function (c) { if (c > kept[i - 1].s + 1e-6 && c < kept[i].s - 1e-6) { var cq = perim(r, c); pp.push([cq.x, yP, cq.z]); } }); pp.push([kept[i].x, yP, kept[i].z]); }
          else go(pp, kept[i].x, kept[i].z, true);
        }
        R.cp += G.run('cp_' + r.id, pp, 0.04);
        kept.forEach(function (q) { R.cp += G.run('cp_' + r.id, [[q.x, yP, q.z], [q.x, 0.4, q.z]], 0.03); });
        R.circ++;
      }
      r.autres.forEach(function (a) { safety(G, a, H); R.autres++; R.types[a[2]] = (R.types[a[2]] || 0) + 1; });
      rooms.push(R);
    });

    var tot = { id: '', name: 'Tout le bâtiment', area: 0, lum: 0, prises: 0, sw: 0, circ: 0, cl: 0, cp: 0, autres: 0, types: {} };
    rooms.forEach(function (R) { ['area', 'lum', 'prises', 'sw', 'circ', 'cl', 'cp', 'autres'].forEach(function (k) { tot[k] += R[k]; }); Object.keys(R.types).forEach(function (k) { tot.types[k] = (tot.types[k] || 0) + R.types[k]; }); });
    return { G: G, rooms: rooms, total: tot, generated: gen };
  }

  /* ---------- étiquettes posées à plat ---------- */
  function label(lines, wMax, big) {
    var c = document.createElement('canvas'), g = c.getContext('2d');
    var f1 = '600 ' + (big ? 72 : 68) + 'px "Space Grotesk", Inter, system-ui, sans-serif', f2 = '500 50px Inter, system-ui, sans-serif';
    g.font = f1; var tw = g.measureText(lines[0]).width; if (lines[1]) { g.font = f2; tw = Math.max(tw, g.measureText(lines[1]).width); }
    c.width = Math.ceil(tw + 64); c.height = lines[1] ? 176 : 112; g = c.getContext('2d');
    g.fillStyle = 'rgba(10,10,14,0.80)'; var r = 26, w = c.width, h = c.height;
    g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = f1; g.fillStyle = '#f5f5f7'; g.fillText(lines[0], w / 2, lines[1] ? 62 : 58);
    if (lines[1]) { g.font = f2; g.fillStyle = '#b9b9c6'; g.fillText(lines[1], w / 2, 130); }
    var tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding;
    var ph = lines[1] ? 1.25 : 0.8, pw = ph * w / h; if (pw > wMax) { ph *= wMax / pw; pw = wMax; } if (ph < 0.5) { pw *= 0.5 / ph; ph = 0.5; }
    var m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 4; return m;
  }
  var fr = function (v, n) { return v.toFixed(n).replace('.', ','); };

  /* ---------- visionneuse ---------- */
  function mount(canvas, api) {
    api = api || {};
    if (!window.THREE || !load()) return null;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;

    var SM = Math.max(W, D * 1.6), K = SM / 30;
    var scene = new THREE.Scene(), bg = new THREE.Color(0x0a0a0e); scene.background = bg;
    var pcam = new THREE.PerspectiveCamera(34, 1, 0.3, 600 * Math.max(1, K)), ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), active = pcam;
    var lin = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
    function std(h, o) { o = o || {}; o.color = lin(h); if (o.roughness == null) o.roughness = 0.85; return new THREE.MeshStandardMaterial(o); }
    var M = {
      slab: std(0x9a9c9b, { roughness: 0.9 }), wallE: std(0x77828e, { metalness: 0.3, roughness: 0.5 }), wallI: std(0xe6e3dc, { roughness: 0.92 }),
      conc: std(0x8f9294, { roughness: 0.9 }), base: std(0x262a30), alu: std(0xaab2ba, { metalness: 0.85, roughness: 0.35 }),
      lumBody: std(0xe6e9ec, { roughness: 0.5, emissive: lin(0xfff1d6), emissiveIntensity: 0.05 }), lumDark: std(0x22262c, { roughness: 0.55, metalness: 0.3 }), jbox: std(0xb4bcc4, { metalness: 0.8, roughness: 0.4 }),
      plateP: std(0xe9ecee, { roughness: 0.5 }), plateS: std(0xe9ecee, { roughness: 0.5 }), panelDk: std(0x1d2229, { metalness: 0.4, roughness: 0.55 }), panelLt: std(0xc3cad1, { metalness: 0.8, roughness: 0.35 }),
      rackUp: std(0x2a57a0, { metalness: 0.45, roughness: 0.5 }), rackBeam: std(0xe2681c, { metalness: 0.35, roughness: 0.5 }), pallet: std(0xa07d50, { roughness: 0.9 }), card: std(0xb89265, { roughness: 0.9 }), wrap: std(0xc9d2d8, { roughness: 0.3 }),
      shelf: std(0xd2d6da, { metalness: 0.3, roughness: 0.5 }), wood: std(0xb08a5e, { roughness: 0.6 }), dark: std(0x2a2f37, { roughness: 0.7 }), white: std(0xe1e4e6, { roughness: 0.35 }), steel: std(0xb4bbc2, { metalness: 0.85, roughness: 0.3 }),
      gA: std(0xa34646), gB: std(0x3f7896), gC: std(0xc9a646), asphalt: std(0x2c2f34, { roughness: 0.95 }), line: std(0xd5d8dc), yellow: std(0xe0b000, { roughness: 0.5 }), frame: std(0x30333a, { metalness: 0.4, roughness: 0.5 }),
      glass: std(0x8cc4e6, { transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.3, depthWrite: false }),
      door: std(0x9a7650), garage: std(0xa9afb8, { metalness: 0.5, roughness: 0.45 }), struct: std(0x6f7a88, { metalness: 0.6, roughness: 0.45 }),
      panel: std(0x4a4f5a, { metalness: 0.5, roughness: 0.5 }), accent: std(0xd8244c, { emissive: lin(0xd8244c), emissiveIntensity: 0.9 }),
      tray: std(0x4b5058, { metalness: 0.6, roughness: 0.5 }),
      lum: std(0xffffff, { emissive: lin(0xfff1d6), emissiveIntensity: 0.25 }),
      secBody: std(0xe9ecee, { roughness: 0.5 }), secVert: std(0x35d07f, { emissive: lin(0x35d07f), emissiveIntensity: 0.9 }), secRouge: std(0xff4d5e, { emissive: lin(0xff4d5e), emissiveIntensity: 0.8 }), secViolet: std(0xb07cff, { emissive: lin(0xb07cff), emissiveIntensity: 0.8 }),
      prise: std(0x4aa3ff, { emissive: lin(0x4aa3ff), emissiveIntensity: 0.8 }), sw: std(0x5fd38a, { emissive: lin(0x5fd38a), emissiveIntensity: 0.8 })
    };
    var LAYER = { wallE: 'murs', wallI: 'murs', frame: 'murs', glass: 'murs', door: 'murs', garage: 'murs', conc: 'murs', base: 'murs', alu: 'murs', struct: 'structure', lum: 'eclairage', lumBody: 'eclairage', lumDark: 'eclairage', jbox: 'eclairage', sw: 'eclairage', plateS: 'eclairage', prise: 'prises', plateP: 'prises', tray: 'filage', asphalt: 'site', line: 'site', yellow: 'site', secBody: 'securite', secVert: 'securite', secRouge: 'securite', secViolet: 'securite' };
    var FITK = ['rackUp', 'rackBeam', 'pallet', 'card', 'wrap', 'shelf', 'wood', 'dark', 'white', 'steel', 'gA', 'gB', 'gC']; FITK.forEach(function (k) { LAYER[k] = 'mobilier'; });
    var CAST = { wallE: 1, wallI: 1, door: 1, garage: 1, struct: 1, panel: 1, conc: 1, yellow: 1 }; FITK.forEach(function (k) { CAST[k] = 1; });

    /* motifs de surface dessinés une fois, répétés en coordonnées du monde */
    var PAT = {
      concrete: [22, function (g, w, r) { for (var i = 0; i < 50; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.05)'; g.beginPath(); g.arc(r() * w, r() * w, 12 + r() * 50, 0, 6.3); g.fill(); } g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, w); }],
      carpet: [44, function (g, w) { g.fillStyle = 'rgba(0,0,0,0.28)'; [0, w / 2].forEach(function (p) { g.fillRect(p, 0, 1, w); g.fillRect(0, p, w, 1); }); }],
      tile: [8, function (g, w) { g.fillStyle = 'rgba(0,0,0,0.3)'; [0, w / 2].forEach(function (p) { g.fillRect(p, 0, 2, w); g.fillRect(0, p, w, 2); }); }],
      ceramic: [6, function (g, w) { g.fillStyle = 'rgba(0,0,0,0.34)'; [0, w / 2].forEach(function (p) { g.fillRect(p, 0, 3, w); g.fillRect(0, p, w, 3); }); }],
      vct: [10, function (g, w) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); g.fillStyle = 'rgba(0,0,0,0.22)'; [0, w / 2].forEach(function (p) { g.fillRect(p, 0, 1, w); g.fillRect(0, p, w, 1); }); }],
      siding: [6, function (g, w) { for (var i = 0; i < 4; i++) { var x = i * w / 4; g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, 0, 3, w); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 3, 0, 2, w); g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(x + w / 8 - 4, 0, 8, w); } g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, w, 2); }],
      asphalt: [60, function (g, w, r) { for (var i = 0; i < 500; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.2 + r() * 0.5) + ')'; g.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2); } }],
      walk: [16, function (g, w) { g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, w); }]
    }, patC = {};
    function pat(kind) {
      if (patC[kind]) return patC[kind];
      var c = document.createElement('canvas'), w = c.width = c.height = 256, g = c.getContext('2d'), r = rnd(kind.length * 7919 + kind.charCodeAt(0));
      g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, w);
      var id = g.getImageData(0, 0, w, w), px = id.data; for (var i = 0; i < px.length; i += 4) { var n = (r() - 0.5) * PAT[kind][0]; px[i] += n; px[i + 1] += n; px[i + 2] += n; }
      g.putImageData(id, 0, 0); PAT[kind][1](g, w, r);
      var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (patC[kind] = t);
    }
    /* parement d'acier par défaut ; « neutre » quand les feuilles ne nomment pas le revêtement */
    if (DATA.cladding === 'neutre') { M.wallE.color = lin(0xd9d6ce); M.wallE.metalness = 0; M.wallE.roughness = 0.9; } else M.wallE.map = pat('siding');
    M.slab.map = pat('walk'); M.asphalt.map = pat('asphalt');
    var UV = { wallE: DATA.cladding === 'neutre' ? null : ['xy', 1.2], slab: ['xz', 1.5], asphalt: ['xz', 4] };
    ROOMS.forEach(function (r) { UV['f_' + r.id] = ['xz', r.fin[1]]; });
    /* reflets : une petite boîte à lumière, sans fichier externe */
    try {
      var pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
      es.add(new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x0c1017, side: THREE.BackSide })));
      var sky = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdbe6f5).multiplyScalar(0.7), side: THREE.DoubleSide })); sky.rotation.x = Math.PI / 2; sky.position.y = 9.5; es.add(sky);
      scene.environment = pm.fromScene(es, 0.04).texture; pm.dispose();
    } catch (e) { /* sans reflets, la page reste complète */ }

    var hemi = new THREE.HemisphereLight(0xffffff, 0x1c1a20, 0.5); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff2df, 2.2); sun.position.set(-26 * K, 44 * K, 30 * K); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    var sc = sun.shadow.camera, ex = Math.max(W, D) * 0.87; sc.left = -ex; sc.right = ex; sc.top = ex; sc.bottom = -ex; sc.near = 5; sc.far = 140 * Math.max(1, K);
    scene.add(sun); scene.add(sun.target);
    var fill = new THREE.DirectionalLight(0x8fa6c8, 0.3); fill.position.set(30, 20, -30); scene.add(fill);

    var ground = new THREE.Mesh(new THREE.CircleGeometry(Math.max(260, SM * 8), 64), new THREE.MeshStandardMaterial({ color: lin(0x0e0e13), roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.34; ground.receiveShadow = true; scene.add(ground);

    var model = new THREE.Group(); model.position.set(-CX, 0, -CZ); scene.add(model);
    var layers = {}; ['base', 'site', 'murs', 'mobilier', 'structure', 'eclairage', 'prises', 'securite', 'filage', 'cotes'].forEach(function (k) { layers[k] = new THREE.Group(); model.add(layers[k]); });

    /* éclairage des pièces, allumé avec « Sous tension » */
    var roomLights = [];
    ROOMS.forEach(function (r) {
      var w = r.x1 - r.x0, d = r.z1 - r.z0, big = w * d > 120, cool = r.kind === 'entrepot';
      var spots = big ? [[r.x0 + w / 4, r.z0 + d / 4], [r.x0 + 3 * w / 4, r.z0 + d / 4], [r.x0 + w / 4, r.z0 + 3 * d / 4], [r.x0 + 3 * w / 4, r.z0 + 3 * d / 4]] : [[(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2]];
      spots.forEach(function (s) { var l = new THREE.PointLight(cool ? 0xe6eeff : 0xffe4bd, 0, big ? Math.max(w, d) * 0.6 + 5 : Math.max(w, d) * 1.5 + 2, 1.4); l.userData.s = s; model.add(l); roomLights.push(l); });
    });

    /* étiquettes des pièces et cotes : elles ne dépendent pas des paramètres */
    var roomLabels = [];
    ROOMS.forEach(function (r) {
      var w = r.x1 - r.x0, d = r.z1 - r.z0, tall = d > w * 1.6, m = label([r.name, fr(w * d, w * d < 10 ? 1 : 0) + ' m²'], (tall ? d : w) - 0.6); if (tall) m.rotation.z = Math.PI / 2; /* pièce étroite : l'étiquette suit le long côté */
      /* avec l'aménagement, l'étiquette se range près du mur sud pour rester lisible */
      var lz = FIT && (r.kind === 'bureau' || r.kind === 'reunion' || r.kind === 'accueil') ? Math.max((r.z0 + r.z1) / 2, r.z1 - 0.95) : (r.z0 + r.z1) / 2;
      m.position.set((r.x0 + r.x1) / 2, 0.03, lz); layers.cotes.add(m); roomLabels.push(m);
    });
    (function () {
      var G = new Geo(), y0 = 0.0, y1 = 0.02;
      function dimX(xa, xb, z) { G.box('d', xa, y0, z - 0.02, xb, y1, z + 0.02); G.box('d', xa - 0.02, y0, z - 0.35, xa + 0.02, y1, z + 0.35); G.box('d', xb - 0.02, y0, z - 0.35, xb + 0.02, y1, z + 0.35); var m = label([fr(xb - xa, 2) + ' m'], 5, true); m.position.set((xa + xb) / 2, 0.03, z - 0.75); layers.cotes.add(m); }
      function dimZ(za, zb, x) { G.box('d', x - 0.02, y0, za, x + 0.02, y1, zb); G.box('d', x - 0.35, y0, za - 0.02, x + 0.35, y1, za + 0.02); G.box('d', x - 0.35, y0, zb - 0.02, x + 0.35, y1, zb + 0.02); var m = label([fr(zb - za, 2) + ' m'], 5, true); m.rotation.z = Math.PI / 2; m.position.set(x - 0.75, 0.03, (za + zb) / 2); layers.cotes.add(m); }
      dimX(BX0, BX1, BZ0 - 2.0); dimZ(BZ0, BZ1, BX0 - 2.0);
      DIMS.forEach(function (d) { if (d.axis === 'z') dimZ(d.a, d.b, d.at); else dimX(d.a, d.b, d.at); });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(G.b.d), 3));
      layers.cotes.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x9c9cab, fog: false })));
    })();

    var def = DATA.defaults || {}, params = { H: def.H || 3.0, S: def.S || 2.4, P: def.P || 3.6 }, info = null, dyn = [], floors = [], floorMat = {}, selected = '', power = true;
    ROOMS.forEach(function (r) { floorMat[r.id] = new THREE.MeshStandardMaterial({ color: lin(r.col), map: pat(r.fin[0]), roughness: r.fin[3] }); });
    function cableMat(h) { return new THREE.MeshBasicMaterial({ color: h, transparent: true, opacity: 1, fog: false }); }
    var cMat = {}; ROOMS.forEach(function (r) { cMat['cl_' + r.id] = cableMat(0xffb44a); cMat['cp_' + r.id] = cableMat(0x4aa3ff); });

    function rebuild() {
      var t0 = performance.now(), tris = 0;
      dyn.forEach(function (m) { m.parent.remove(m); m.geometry.dispose(); }); dyn = []; floors = [];
      var B = build(params);
      Object.keys(B.G.b).forEach(function (k) {
        var arr = B.G.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); g.computeVertexNormals();
        var um = UV[k];
        if (um) { var nv = arr.length / 3, uv = new Float32Array(nv * 2), flat = um[0] === 'xz'; for (var q = 0; q < nv; q++) { uv[2 * q] = (flat ? arr[3 * q] : arr[3 * q] + arr[3 * q + 2]) / um[1]; uv[2 * q + 1] = (flat ? arr[3 * q + 2] : arr[3 * q + 1]) / um[1]; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
        var mesh, lay = 'base';
        if (k.indexOf('f_') === 0) { mesh = new THREE.Mesh(g, floorMat[k.slice(2)]); mesh.userData.room = k.slice(2); mesh.receiveShadow = true; floors.push(mesh); }
        else if (k.indexOf('cl_') === 0 || k.indexOf('cp_') === 0) { mesh = new THREE.Mesh(g, cMat[k]); lay = 'filage'; mesh.renderOrder = 2; }
        else { mesh = new THREE.Mesh(g, M[k]); lay = LAYER[k] || 'base'; mesh.receiveShadow = k !== 'glass' && k !== 'lum'; mesh.castShadow = !!CAST[k]; if (k === 'glass') mesh.renderOrder = 3; }
        layers[lay].add(mesh); dyn.push(mesh); tris += arr.length / 9;
      });
      roomLights.forEach(function (l) { l.position.set(l.userData.s[0], params.H - 0.5, l.userData.s[1]); });
      info = { rooms: B.rooms, total: B.total, generated: B.generated, fitout: FIT, site: SITE, arrivee: ARR, mobilier: MOB.length, tris: Math.round(tris), ms: Math.round(performance.now() - t0) };
      renderer.shadowMap.needsUpdate = true;
      if (api.onStats) api.onStats(info);
    }

    function applyPower() {
      hemi.intensity = power ? 0.2 : 0.55; sun.intensity = power ? 0.3 : 2.3; sun.color.set(power ? 0x8fa8ff : 0xfff2df); fill.intensity = power ? 0.05 : 0.3;
      M.lum.emissiveIntensity = power ? 2.6 : 0.2; M.lumBody.emissiveIntensity = power ? 0.55 : 0.05;
      roomLights.forEach(function (l) { l.intensity = power ? 1.15 : 0; }); renderer.toneMappingExposure = power ? 0.8 : 1;
      renderer.shadowMap.needsUpdate = true;
    }
    function applySelect() {
      ROOMS.forEach(function (r) {
        var on = !selected || selected === r.id; floorMat[r.id].color.copy(lin(r.col)).multiplyScalar(on ? (selected ? 1.5 : 1) : 0.42);
        cMat['cl_' + r.id].opacity = on ? 1 : 0.1; cMat['cp_' + r.id].opacity = on ? 1 : 0.1;
      });
    }

    /* caméra : des vues 3D et une vue en plan (orthographique) */
    var TAN = Math.tan(17 * Math.PI / 180);
    var PRE = [{ name: 'Ensemble', az: 1.02, pol: 0.92, r: 64 * K, t: [0.05 * W, 0.5, 0.5] }, { name: 'Plan 2D', ortho: true }];
    VIEWS.forEach(function (v) {
      var x = CX, z = CZ, r = 36 * K;
      if (v.room) { ROOMS.forEach(function (q) { if (q.id === v.room) { x = (q.x0 + q.x1) / 2; z = (q.z0 + q.z1) / 2; r = Math.max(q.x1 - q.x0, q.z1 - q.z0) * 2.2 + 14; } }); }
      if (v.at) { x = v.at[0]; z = v.at[1]; }
      PRE.push({ name: v.name || 'Vue', az: v.az != null ? v.az : 1.1, pol: v.pol != null ? v.pol : 0.72, r: v.r || r, t: [x - CX, 1.1, z - CZ] });
    });
    PRE.push({ name: 'Filage', az: 1.57, pol: 0.52, r: 56 * K, t: [0.5, 2.5, -0.5] });
    function size() { return { w: canvas.clientWidth || 800, h: canvas.clientHeight || 600 }; }
    function pre(i) {
      var p = PRE[i], s = size();
      if (!p.ortho) return { ortho: false, az: p.az, pol: p.pol, r: p.r * Math.max(1, 1.08 * s.h / s.w), tx: p.t[0], ty: p.t[1], tz: p.t[2] };
      var wide = s.w > 820, over = wide ? 316 : 0, top = wide ? 222 : 96, bot = wide ? 90 : 12, extra = DIMS.length ? 2.6 : 0.9;
      var u = Math.max((D + 2.9 + extra) / (s.h - top - bot), (W + 4.6) / (s.w - over - 36)), hh = u * s.h / 2;
      return { ortho: true, az: 0, pol: 0, r: hh / TAN, tx: -1.15 + (s.w / 2 - (s.w - over) / 2) * u, ty: 0, tz: (extra - 2.9) / 2 + (s.h / 2 - (top + (s.h - top - bot) / 2)) * u };
    }
    var RMAX = Math.max(220, SM * 6);
    var cam = pre(0), goal = pre(0), auto = true, lastTouch = -1e9;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var lifted = null;
    function liftLabels(up) { if (lifted === up) return; lifted = up; roomLabels.forEach(function (m) { m.position.y = up ? 9 : 0.03; m.material.depthTest = !up; }); }
    function applyCamera() {
      var s = size();
      if (cam.ortho) {
        var hh = cam.r * TAN, asp = s.w / s.h; ocam.left = -hh * asp; ocam.right = hh * asp; ocam.top = hh; ocam.bottom = -hh;
        ocam.position.set(cam.tx, 150, cam.tz); ocam.up.set(0, 0, -1); ocam.lookAt(cam.tx, 0, cam.tz); ocam.updateProjectionMatrix(); active = ocam; liftLabels(true);
      } else {
        var sp = Math.sin(cam.pol);
        pcam.position.set(cam.tx + cam.r * sp * Math.cos(cam.az), Math.max(0.6, cam.ty + cam.r * Math.cos(cam.pol)), cam.tz + cam.r * sp * Math.sin(cam.az));
        pcam.lookAt(cam.tx, cam.ty, cam.tz); active = pcam; liftLabels(false);
      }
    }
    function resize() { var s = size(); renderer.setSize(s.w, s.h, false); pcam.aspect = s.w / s.h; if (s.w > 820) pcam.setViewOffset(s.w, s.h, 140, -12, s.w, s.h); else pcam.clearViewOffset(); pcam.updateProjectionMatrix(); }

    var ptrs = {}, pinch0 = 0, down = null, ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
    function onDown(e) { ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, b: e.button }; down = { x: e.clientX, y: e.clientY, t: performance.now() }; lastTouch = performance.now(); try { canvas.setPointerCapture(e.pointerId); } catch (x) {} canvas.style.cursor = 'grabbing'; }
    function onMove(e) {
      var p = ptrs[e.pointerId]; if (!p) return;
      var ids = Object.keys(ptrs), dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; lastTouch = performance.now();
      if (ids.length === 2) { var a = ptrs[ids[0]], b = ptrs[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) goal.r = Math.min(RMAX, Math.max(6, goal.r * pinch0 / d)); pinch0 = d; return; }
      if (goal.ortho) { var u = 2 * goal.r * TAN / size().h; goal.tx -= dx * u; goal.tz -= dy * u; }
      else if (p.b === 2 || e.shiftKey) { var k = goal.r * 0.0011; goal.tx += Math.sin(goal.az) * dx * k; goal.tz += -Math.cos(goal.az) * dx * k; goal.ty = Math.min(8, Math.max(0, goal.ty + dy * k)); }
      else { goal.az += dx * 0.0055; goal.pol = Math.min(1.52, Math.max(0.1, goal.pol - dy * 0.0045)); }
    }
    function pick(e) {
      var r = canvas.getBoundingClientRect(); v2.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v2, active); var hit = ray.intersectObjects(floors, false)[0];
      var id = hit ? hit.object.userData.room : ''; select(id === selected ? '' : id); if (api.onSelect) api.onSelect(selected);
    }
    function onUp(e) { var d = down; delete ptrs[e.pointerId]; pinch0 = 0; canvas.style.cursor = 'grab'; if (d && e.type === 'pointerup' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5 && performance.now() - d.t < 450) pick(e); down = null; }
    function onWheel(e) { e.preventDefault(); goal.r = Math.min(RMAX, Math.max(6, goal.r * (1 + Math.sign(e.deltaY) * 0.1))); lastTouch = performance.now(); }
    function noMenu(e) { e.preventDefault(); }
    canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false }); canvas.addEventListener('contextmenu', noMenu);
    var ro = window.ResizeObserver ? new ResizeObserver(resize) : null; if (ro) ro.observe(canvas);
    window.addEventListener('resize', resize);

    function select(id) { selected = id || ''; applySelect(); }
    function copy(g) { return { ortho: g.ortho, az: g.az, pol: g.pol, r: g.r, tx: g.tx, ty: g.ty, tz: g.tz }; }

    rebuild(); applyPower(); applySelect(); resize(); applyCamera();
    var raf = 0, last = performance.now(), dead = false;
    function frame(now) {
      if (dead) return; raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (auto && !reduce && !goal.ortho && now - lastTouch > 3000 && !Object.keys(ptrs).length) goal.az += dt * 0.05;
      var k = 1 - Math.exp(-dt * 3.6);
      if (cam.ortho !== goal.ortho) cam = copy(goal);
      cam.az += (goal.az - cam.az) * k; cam.pol += (goal.pol - cam.pol) * k; cam.r += (goal.r - cam.r) * k;
      cam.tx += (goal.tx - cam.tx) * k; cam.ty += (goal.ty - cam.ty) * k; cam.tz += (goal.tz - cam.tz) * k;
      applyCamera(); renderer.render(scene, active);
    }
    raf = requestAnimationFrame(frame);

    return {
      views: PRE.map(function (p) { return p.name; }),
      rooms: ROOMS.map(function (r) { return { id: r.id, name: r.name }; }),
      defaults: { H: params.H, S: params.S, P: params.P },
      preset: function (i) { var g = pre(i), two = Math.PI * 2; if (!g.ortho && !goal.ortho) g.az = goal.az + ((((g.az - goal.az) % two) + two + Math.PI) % two - Math.PI); goal = g; lastTouch = performance.now() - 1500; },
      setAuto: function (b) { auto = !!b; },
      setPower: function (b) { power = !!b; applyPower(); },
      setLayer: function (k, b) { if (layers[k]) { layers[k].visible = !!b; renderer.shadowMap.needsUpdate = true; } },
      setParams: function (p) { ['H', 'S', 'P'].forEach(function (k) { if (p[k] != null) params[k] = p[k]; }); rebuild(); },
      select: select,
      stats: function () { return info; },
      snap: function () { cam = copy(goal); applyCamera(); renderer.render(scene, active); },
      dispose: function () {
        dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); window.removeEventListener('resize', resize);
        canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('contextmenu', noMenu);
        scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); renderer.dispose();
      }
    };
  }

  window.Plan3D = { mount: mount };
})();
