#!/usr/bin/env python3
"""Runs the whole chain on the two test plans and compares the take-off with tests/attendu.json.

Usage: python3 tests/essai.py [output folder]     (default: /tmp/plan3d-essai)
Exit 0 only when, for each plan: verifier.py exits 0, rendu.py exits 0 (every view rendered,
console clean) and the totals equal the expected ones. Exit 3 = no browser here, nothing proven.
"""
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PLANS = {"exemple": os.path.join(ROOT, "assets", "plan-data.exemple.js"), "types": os.path.join(HERE, "plan-types.js")}
KEYS = ("area", "lum", "prises", "sw", "circ", "autres")


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def main():
    out = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else "/tmp/plan3d-essai"
    expected = json.load(open(os.path.join(HERE, "attendu.json"), encoding="utf-8"))
    failed = 0
    for name, data in PLANS.items():
        page, png = os.path.join(out, name, "page"), os.path.join(out, name, "png")
        shutil.rmtree(os.path.join(out, name), ignore_errors=True)
        os.makedirs(page)
        for f in ("index.html", "plan.js", "three.min.js"):
            shutil.copy(os.path.join(ROOT, "assets", f), page)
        shutil.copy(data, os.path.join(page, "plan-data.js"))
        code, text = run([sys.executable, os.path.join(ROOT, "scripts", "verifier.py"), os.path.join(page, "plan-data.js")])
        print("[%s] verifier exit %d: %s" % (name, code, text.strip().splitlines()[-1]))
        if code:
            print(text)
            failed += 1
            continue
        code, text = run([sys.executable, os.path.join(ROOT, "scripts", "rendu.py"), page, png])
        if code == 3:
            print(text)
            print("NO-CHECK no browser in this environment: nothing was proven")
            return 3
        print("[%s] rendu exit %d: %s" % (name, code, text.strip().splitlines()[-1]))
        if code:
            print(text)
            failed += 1
            continue
        total = json.loads([l for l in text.splitlines() if l.startswith("TOTAL")][0][5:])
        got = {k: round(total.get(k, 0), 1) for k in KEYS}
        got["cl"], got["cp"], got["types"] = round(total["cl"]), round(total["cp"]), total.get("types", {})
        if got != expected[name]:
            failed += 1
            print("[%s] FAILED take-off differs\n  expected %s\n  got      %s" % (name, json.dumps(expected[name], sort_keys=True), json.dumps(got, sort_keys=True)))
        else:
            print("[%s] take-off equals the expected one: %s" % (name, json.dumps(got, sort_keys=True, ensure_ascii=False)))
    print("FAILED %d plan(s)" % failed if failed else "OK     %d plans green" % len(PLANS))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
