#!/usr/bin/env python3
"""Opens the built page in headless Chromium, clicks every view, saves one PNG per view and
prints the take-off read from the page. Exit 0 only if the 3D mounted and the console is clean.

Usage: python3 rendu.py /folder/with/index.html /folder/for/pngs
Needs Playwright for Python and a Chromium (software WebGL is enough). If either is missing,
this exits 3: say the visual check could not be run here; never report it as done.
"""
import glob
import json
import os
import sys

ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--no-sandbox", "--allow-file-access-from-files"]


def main():
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    page_dir, out_dir = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print("NO-CHECK playwright is not installed")
        return 3
    os.makedirs(out_dir, exist_ok=True)
    roots = ["/opt/pw-browsers", os.environ.get("PLAYWRIGHT_BROWSERS_PATH", ""), "/ms-playwright"]
    found = sorted(p for root in roots if root for p in glob.glob(root + "/chromium-*/chrome-linux*/chrome"))
    errors = []
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(executable_path=found[-1], args=ARGS) if found else pw.chromium.launch(args=ARGS)
        except Exception as e:
            print("NO-CHECK chromium did not start: %s" % str(e)[:200])
            return 3
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        # font and CDN requests are refused offline; that is the sandbox, not the page
        page.on("console", lambda m: m.type == "error" and "ERR_" not in m.text and errors.append(m.text[:300]))
        page.on("pageerror", lambda e: errors.append("uncaught: " + (e.stack or str(e))[:600]))
        page.goto("file://" + page_dir + "/index.html")
        page.wait_for_timeout(3500)
        if not page.evaluate("() => !!window.__view"):
            print("FAILED the 3D view did not mount (WebGL off, or plan-data.js missing or empty)")
            browser.close()
            return 1
        page.evaluate("() => window.__view.setAuto(false)")
        names = page.evaluate("() => window.__view.views")
        for i, name in enumerate(names):
            page.locator("#nav button").nth(i).click()
            page.wait_for_timeout(200)
            page.evaluate("() => { window.__view.setAuto(false); window.__view.snap(); window.scrollTo(0, 0); }")
            page.wait_for_timeout(1000)
            path = os.path.join(out_dir, "%02d-%s.png" % (i + 1, "".join(c if c.isalnum() else "-" for c in name).lower()))
            page.screenshot(path=path)
            print("PNG    " + path)
        stats = page.evaluate("() => { const s = window.__view.stats(); return { total: s.total, rooms: s.rooms, ms: s.ms, tris: s.tris }; }")
        browser.close()
    print("TOTAL  " + json.dumps(stats["total"], ensure_ascii=False))
    for r in stats["rooms"]:
        print("ROOM   " + json.dumps(r, ensure_ascii=False))
    print("BUILD  %s ms, %s triangles" % (stats["ms"], stats["tris"]))
    if errors:
        for e in errors:
            print("ERROR  " + e)
        print("FAILED %d console error(s)" % len(errors))
        return 1
    print("OK     %d views rendered, console clean" % len(names))
    return 0


if __name__ == "__main__":
    sys.exit(main())
