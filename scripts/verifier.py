#!/usr/bin/env python3
"""Checks a plan-data.js before the page is built. Exit 0 = usable, exit 1 = fix the listed errors.

Usage: python3 verifier.py /path/to/plan-data.js
The file must be:  window.PLAN_DATA = { strict JSON };
"""
import json
import re
import sys

TYPES = {"win", "vitrage", "door", "gdoor", "garage", "open"}
LUMS = {"2x4", "2x2", "rond", "susp", "rail", "haut"}
AUTRES = {"sortie", "urgence", "fumee", "chaleur", "manuel", "sonore"}
FINIS = {"beton", "tapis", "ceramique", "tuile", "vinyle"}
MOBILIER = {"table", "comptoir", "frigo", "siege", "rayon", "autre"}
KINDS = {"entrepot", "bureau", "reunion", "circulation", "technique", "service", "accueil", "vente", "cuisine", "sanitaire", "autre"}


def load(path):
    text = open(path, encoding="utf-8").read()
    m = re.search(r"window\.PLAN_DATA\s*=\s*", text)
    if not m:
        raise ValueError("no 'window.PLAN_DATA =' assignment found")
    body = text[m.end():].rstrip()
    if body.endswith(";"):
        body = body[:-1]
    return json.loads(body)


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    try:
        d = load(sys.argv[1])
    except Exception as e:  # reported, never hidden
        print("ERROR  cannot read the data: %s" % e)
        return 1
    errors, warns = [], []
    rooms = d.get("rooms") or []
    if not rooms:
        errors.append("rooms: at least one room is required")
    ids = set()
    for r in rooms:
        rid = r.get("id")
        if not rid or rid in ids:
            errors.append("room id missing or duplicated: %r" % rid)
        ids.add(rid)
        if not re.fullmatch(r"[A-Za-z0-9_-]+", str(rid or "")):
            errors.append("room %r: id must use letters, digits, - or _ only" % rid)
        try:
            x0, z0, x1, z1 = (float(r[k]) for k in ("x0", "z0", "x1", "z1"))
        except Exception:
            errors.append("room %r: x0, z0, x1, z1 must be numbers" % rid)
            continue
        if not (x1 > x0 and z1 > z0):
            errors.append("room %r: needs x0 < x1 and z0 < z1" % rid)
        if r.get("kind") and r["kind"] not in KINDS:
            warns.append("room %r: unknown kind %r (drawn as 'autre')" % (rid, r["kind"]))
        if r.get("fini") and r["fini"] not in FINIS:
            errors.append("room %r: fini %r not in %s" % (rid, r["fini"], sorted(FINIS)))
        for p in r.get("lum") or []:
            if len(p) > 2 and p[2] not in LUMS:
                errors.append("room %r: luminaire type %r not in %s" % (rid, p[2], sorted(LUMS)))
            if len(p) > 2 and p[2] == "rail" and not (len(p) >= 5 and isinstance(p[3], (int, float)) and p[3] > 0 and p[4] in ("x", "z")):
                errors.append("room %r: a rail is [x, z, 'rail', length, 'x' or 'z']" % rid)
        for p in r.get("autres") or []:
            if len(p) < 3 or p[2] not in AUTRES:
                errors.append("room %r: each 'autres' entry is [x, z, type], type in %s" % (rid, sorted(AUTRES)))
        for key in ("lum", "prises", "sw", "autres"):
            for p in r.get(key) or []:
                if not (x0 - 0.01 <= p[0] <= x1 + 0.01 and z0 - 0.01 <= p[1] <= z1 + 0.01):
                    errors.append("room %r: %s point %s is outside the room" % (rid, key, p[:2]))
        for p in r.get("sw") or []:
            if len(p) < 3 or p[2] not in ("x", "z"):
                errors.append("room %r: each switch is [x, z, 'x' or 'z'] (axis of its wall)" % rid)
    for i, a in enumerate(rooms):
        for b in rooms[i + 1:]:
            try:
                w = min(a["x1"], b["x1"]) - max(a["x0"], b["x0"])
                h = min(a["z1"], b["z1"]) - max(a["z0"], b["z0"])
            except Exception:
                continue
            if w > 0.01 and h > 0.01:
                errors.append("rooms %r and %r overlap by %.2f m2" % (a.get("id"), b.get("id"), w * h))
    angled = 0
    for n, w in enumerate(d.get("walls") or []):
        try:
            (ax, az), (bx, bz) = w["a"], w["b"]
        except Exception:
            errors.append("wall %d: a and b must be [x, z]" % n)
            continue
        if ax != bx and az != bz:
            length = ((bx - ax) ** 2 + (bz - az) ** 2) ** 0.5  # angled wall: drawn as is, openings measured from a
            angled += 1
        else:
            length = (bx - ax) if az == bz else (bz - az)
            if length <= 0:
                errors.append("wall %d: a must be the west or north end (b - a must be positive)" % n)
                continue
        spans = []
        for o in w.get("o") or []:
            if o.get("t") not in TYPES:
                errors.append("wall %d: opening type %r not in %s" % (n, o.get("t"), sorted(TYPES)))
            s0, s1 = o["c"] - o["w"] / 2, o["c"] + o["w"] / 2
            if s0 < -1e-6 or s1 > length + 1e-6:
                errors.append("wall %d: opening at c=%s w=%s runs past the wall (length %.2f)" % (n, o["c"], o["w"], length))
            spans.append((s0, s1))
        spans.sort()
        for (a0, a1), (b0, b1) in zip(spans, spans[1:]):
            if b0 < a1 - 1e-6:
                errors.append("wall %d: two openings overlap" % n)
    if not d.get("walls"):
        warns.append("no walls: only floors and devices will be drawn")
    p = d.get("panel")
    if not p:
        errors.append("panel: {x, z, face} is required (face = N, E, S or O, the side the panel looks at)")
    else:
        if str(p.get("face", "")).upper() not in ("N", "E", "S", "O", "W"):
            errors.append("panel.face must be N, E, S or O")
        if rooms and not errors:
            bx0, bx1 = min(r["x0"] for r in rooms), max(r["x1"] for r in rooms)
            bz0, bz1 = min(r["z0"] for r in rooms), max(r["z1"] for r in rooms)
            if not (bx0 <= p["x"] <= bx1 and bz0 <= p["z"] <= bz1):
                errors.append("panel is outside the building")
    if d.get("cladding") not in (None, "parement", "neutre"):
        errors.append("cladding must be 'parement' or 'neutre'")
    for i, m in enumerate(d.get("mobilier") or []):
        try:
            ok = m["x1"] > m["x0"] and m["z1"] > m["z0"]
        except Exception:
            ok = False
        if not ok or m.get("k", "autre") not in MOBILIER:
            errors.append("mobilier %d: needs x0 < x1, z0 < z1 and k in %s" % (i, sorted(MOBILIER)))
    if p and "arrivee" in p and not isinstance(p["arrivee"], bool):
        errors.append("panel.arrivee must be true or false")
    for key in ("fitout", "site"):
        if key in d and not isinstance(d[key], bool):
            errors.append("%s must be true or false (false = do not draw that generated context)" % key)
    t = d.get("trunk")
    if t and (t.get("axis") not in ("x", "z") or not isinstance(t.get("at"), (int, float))):
        errors.append("trunk must be {axis: 'x' or 'z', at: number}")
    if not d.get("sample") and not d.get("source"):
        warns.append("real plan without 'source': name the sheets and revision the data was read from")
    for w in warns:
        print("WARN   " + w)
    for e in errors:
        print("ERROR  " + e)
    if errors:
        print("FAILED %d error(s)" % len(errors))
        return 1
    area = sum((r["x1"] - r["x0"]) * (r["z1"] - r["z0"]) for r in rooms)
    lum = sum(1 for r in rooms if r.get("lum"))
    pr = sum(1 for r in rooms if r.get("prises"))
    print("OK     %d rooms, %.1f m2, %d walls (%d angled), luminaires read from plan in %d room(s), receptacles in %d room(s), %d safety device(s), %d furniture item(s)" % (len(rooms), area, len(d.get("walls") or []), angled, lum, pr, sum(len(r.get("autres") or []) for r in rooms), len(d.get("mobilier") or [])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
