---
name: plan-3d-electrique
description: Use when Frank gives a construction plan (PDF, image or dimensions) and wants it as the interactive 3D plan page with the electrical take-off (luminaires, receptacles, switches, wiring lengths).
---

# Plan 3D électrique

Turns a construction plan into one web page: walls raised in 3D from the plan, luminaires, receptacles,
switches, wiring back to the panel, and a take-off that recalculates live. The page is fixed; the only
thing written per plan is its data file, `plan-data.js`.

The page draws the plan as a real building, and that is the standard for every plan: floor finish per room
kind, steel siding outside and drywall inside, door and window frames, panel front, detailed luminaires and
device plates, generic fit-out per room kind (racking, desks, meeting table, counters) and a generic site
(asphalt, sidewalk, parking stalls, dock apron, bollards). Only what the data file holds is counted: fit-out
and site are context and never enter the take-off.

## Files

- `assets/index.html`, `assets/plan.js`, `assets/three.min.js`: the page. Copy them as they are; never edit them for one plan.
- `assets/plan-data.exemple.js`: a complete data file (invented 540 m² building). Use it as the model.
- `scripts/verifier.py`: checks a data file. Exit 0 = usable.
- `scripts/rendu.py`: opens the built page headless, clicks every view, saves a PNG per view, prints the take-off.

## Steps

1. **Read the plan.** Open every sheet given (PDF pages as images). Write down, per sheet: its number, title,
   revision and scale. Find one written dimension per axis and use it to convert drawing units to metres.
   Check: two written dimensions on the same axis agree with your scale within 2 %. If they do not, stop and
   say which two disagree.
2. **Write `plan-data.js`** in a new work folder, following the format below. Coordinates in metres,
   x to the east, z to the south (north is the top of the sheet unless the north arrow says otherwise).
   Give every room the `kind` that matches its name on the sheet: the kind picks its floor finish and its
   fit-out, so a wrong kind draws the wrong room.
   Check: `python3 scripts/verifier.py <folder>/plan-data.js` exits 0.
3. **Devices.** When an electrical sheet exists, copy each luminaire, receptacle and switch position into the
   room's `lum`, `prises` and `sw` lists. When it does not, leave `lum` and `prises` out: the page then lays
   them out by spacing and labels them "générés par espacement".
   Check: after step 4, each `ROOM` line printed by `rendu.py` shows the same luminaire, receptacle and
   switch counts as the sheet.
4. **Build.** Copy `index.html`, `plan.js` and `three.min.js` from `assets/` next to `plan-data.js`.
   Check: `python3 scripts/rendu.py <folder> <folder>/png` exits 0. Exit 3 means no browser here: say the
   visual check could not be run; never report it as done.
5. **Compare.** Look at the `02-plan-2d.png` render next to the source sheet: every room, door and window in
   the right place, overall dimensions equal to the sheet. Fix `plan-data.js` and rerun steps 2 and 4 until
   they match. Then look at `01-ensemble.png`: no furniture across a doorway or in front of the panel. If a
   room's fit-out contradicts the sheet (a furniture layout is drawn, or the room is empty on site), set
   `"fitout": false` and rerun step 4.
6. **Publish** the folder's four files as one artifact (`index.html`, `plan.js`, `plan-data.js`,
   `three.min.js`), title = the plan's name. It stays private to Frank.
7. **Report** in his format: the totals from `rendu.py`, which lists were read from the plan and which were
   generated, every value you assumed, and what the page cannot show (see Limits). Say in one line that the
   fit-out and the site are generic context, not read from the sheets. One decision question at most.

## Data format

`plan-data.js` is exactly `window.PLAN_DATA = { ... };` with strict JSON between `=` and `;`.

| Key | Meaning |
|---|---|
| `title`, `subtitle` | Shown at the top of the page. |
| `sample` | `true` only for invented data. For a real plan set `false` and fill `source`. |
| `source` | Sheets and revision the data was read from, e.g. `"A-101 rév. 2, E-201 rév. 1"`. |
| `defaults` | `{ "H": wall height, "S": luminaire spacing, "P": receptacle spacing }`, metres. |
| `rooms` | One rectangle per room: `id` (letters, digits, `-`, `_`), `name`, `x0`, `z0`, `x1`, `z1`, `kind`, `sw`, and optionally `lum`, `prises`. An L-shaped room is two rectangles. |
| `rooms[].kind` | `entrepot`, `bureau`, `reunion`, `circulation`, `technique`, `service`, `accueil`, `vente`, `cuisine`, `sanitaire` or `autre`. `entrepot` gets high-bay luminaires at 1.5 × the spacing. |
| what a kind draws | Floor: polished concrete (`entrepot`, `technique`), carpet tile (`bureau`, `reunion`), ceramic (`service`, `cuisine`, `sanitaire`), large tile (`accueil`, `vente`), vinyl tile (`circulation`, `autre`). Fit-out: pallet racking (`entrepot`), desk, chair and cabinets (`bureau`), table and chairs (`reunion`), reception counter and seats (`accueil`), counter, upper cabinets and fridge (`service`, `cuisine`), shelving rows and a checkout (`vente`), stalls and vanity (`sanitaire`). `circulation`, `technique` and `autre` stay empty. |
| `fitout`, `site` | Optional booleans, default `true`. `false` removes the generated fit-out, or the generated site, from the page. |
| `rooms[].sw` | Switches: `[x, z, "x" or "z"]`, the letter being the axis of the wall it sits on. |
| `rooms[].lum` | Luminaires read from the plan: `[x, z]` each. Omit to generate by spacing. |
| `rooms[].prises` | Receptacles read from the plan: `[x, z, "N" / "E" / "S" / "W"]` (the wall side). Omit to generate. |
| `walls` | `a` and `b` are `[x, z]`, `a` being the west or north end. `ext: true` for exterior walls. |
| `walls[].o` | Openings: `c` = centre measured from `a`, `w` = width, `t` = `door`, `win`, `gdoor` (glazed door), `garage` or `open`; `d` = `1` or `-1`, the side a door swings to. |
| `panel` | `{ "x", "z", "face" }`, `face` = `N`, `E`, `S` or `O`: the direction the panel looks at. |
| `trunk` | Optional main run every circuit follows first: `{ "axis": "x", "at": z }` or `{ "axis": "z", "at": x }`. |
| `trays`, `equipment` | Optional boxes: `{x0, z0, x1, z1}` cable trays at ceiling level; equipment also takes `y0`, `y1`. |
| `structure` | Optional `columns` `[[x, z]]`, `beams` `[{a, b}]`, `joists` `[{x0, z0, x1, z1, step}]`. |
| `dims` | Optional extra dimension lines: `{ "axis": "x" or "z", "a", "b", "at" }`. Overall width and depth are always drawn. |
| `views` | Optional camera buttons: `{ "name", "room": id }` or `{ "name", "at": [x, z], "r", "az", "pol" }`. |

## Limits (say them in the report when they apply)

- Walls parallel to the axes only. A plan with angled or curved walls cannot be drawn as is: say so and ask
  Frank whether to straighten those walls or leave that zone out. Never straighten silently.
- One storey per page. A multi-storey building is one page per storey.
- Fit-out and site are generated from the room kind and the exterior openings, not read from the plan: racking,
  furniture, parking stalls and the dock apron show what such a room usually holds. They keep clear of doors,
  the panel, equipment and columns, they are on their own layers ("Aménagement type", "Site type"), and they
  are never counted. Exterior walls are drawn with steel siding whatever the real cladding is.
- Wiring lengths are geometric (panel, up, along the ceiling, down to the device): no slack, no waste, no
  conductor count. They are a comparison aid, not a material order.
- Spacing sliders are the user's settings. Do not present generated devices as code-compliant, and do not
  quote a code rule unless it was read today from its official source and cited with its date.

## Rules

- A real plan is DR Électrique work: keep it out of dev conversations and dev folders, and keep its artifact private.
- Never invent a dimension. A value that is not on a sheet is either asked for or listed as assumed in the report.
- Never add a device, a panel or a piece of equipment for realism. Realism comes from the page; the data file
  holds only what the sheets show.
- Report only what `verifier.py` and `rendu.py` printed in this session.
