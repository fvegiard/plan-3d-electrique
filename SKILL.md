---
name: plan-3d-electrique
description: Use when Frank gives a construction plan (PDF, image or dimensions) and wants it as the interactive 3D plan page with the electrical take-off (luminaires, receptacles, switches, wiring lengths).
---

# Plan 3D électrique

Turns a construction plan into one web page: walls raised in 3D from the plan, luminaires, receptacles,
switches, wiring back to the panel, and a take-off that recalculates live. The page is fixed; the only
thing written per plan is its data file, `plan-data.js`.

The page draws the plan as a real building, and that is the standard for every plan: floor finish per room
kind, cladding outside and drywall inside, door and window frames, curtain walls, panel front, one luminaire
model per type on the sheet, exit, emergency and fire-alarm devices, the furniture drawn on the sheet or a
generic fit-out per room kind, and a generic site (asphalt, sidewalk, parking stalls, dock apron, bollards).
Only what the data file holds is counted: furniture, fit-out and site are context and never enter the take-off.

## Files

- `assets/index.html`, `assets/plan.js`, `assets/three.min.js`: the page. Copy them as they are; never edit them for one plan.
- `assets/plan-data.exemple.js`: a complete data file (invented 540 m² building). Use it as the model.
- `scripts/verifier.py`: checks a data file. Exit 0 = usable.
- `scripts/rendu.py`: opens the built page headless, clicks every view, saves a PNG per view, prints the take-off.
- `tests/essai.py`: runs both scripts on two test plans and compares the take-off with `tests/attendu.json`.
  Run it after any change to the page or the scripts; `Containerfile` runs the same thing in a container
  (`podman build -t plan3d . && podman run --rm plan3d`).

## Steps

1. **Read the plan.** Open every sheet given (PDF pages as images). Write down, per sheet: its number, title,
   revision and scale, and read the legend sheet before any symbol: never guess what a symbol or a tag
   (EC, ED, ER...) means. Find one written dimension per axis and use it to convert drawing units to metres.
   Check: two written dimensions on the same axis agree with your scale within 2 %. If they do not, stop and
   say which two disagree. A sheet with no written dimension: use its printed scale, cross-check it on a known
   module (ceiling grid, column bay) and list "scale read from the title block, no written dimension" as
   assumed in the report. Device tags are text in a vector PDF: `pdftotext -bbox` gives their exact positions.
2. **Write `plan-data.js`** in a new work folder, following the format below. Coordinates in metres,
   x to the east, z to the south (north is the top of the sheet unless the north arrow says otherwise).
   Give every room the `kind` that matches its name on the sheet: the kind picks its floor finish and its
   fit-out, so a wrong kind draws the wrong room.
   Check: `python3 scripts/verifier.py <folder>/plan-data.js` exits 0.
3. **Devices.** When an electrical sheet exists, copy each luminaire, receptacle and switch position into the
   room's `lum`, `prises` and `sw` lists, each luminaire with the type its tag has in the legend, and each
   exit sign, emergency unit and fire-alarm device into `autres`. When it does not, leave `lum` and `prises`
   out: the page then lays them out by spacing and labels them "générés par espacement". Count only devices
   with work on them (new, relocated, replaced); existing devices that stay are left out, and the report says so.
   A symbol the legend does not define is not counted: report it with its count as a question on the sheets.
   The panel goes where the sheets show it; when it is outside the drawn zone, put `panel` at the point where
   the circuits enter the zone with `"arrivee": true`.
   Check: after step 4, each `ROOM` line printed by `rendu.py` shows the same counts, type by type, as the sheet.
4. **Build.** Copy `index.html`, `plan.js` and `three.min.js` from `assets/` next to `plan-data.js`.
   Check: `python3 scripts/rendu.py <folder> <folder>/png` exits 0. Exit 3 means no browser here: say the
   visual check could not be run; never report it as done.
5. **Compare.** Look at the `02-plan-2d.png` render next to the source sheet: every room, door and window in
   the right place, overall dimensions equal to the sheet. Fix `plan-data.js` and rerun steps 2 and 4 until
   they match. Then look at `01-ensemble.png`: no furniture across a doorway or in front of the panel. When the
   sheets draw the furniture, set `"fitout": false` and copy the main pieces into `mobilier`; when a room is
   empty on site, set `"fitout": false` alone. When the sheets do not show the surroundings (an interior fit-up),
   set `"site": false`; when they do not name the exterior cladding, set `"cladding": "neutre"`. Rerun step 4.
6. **Publish** the folder's four files as one artifact (`index.html`, `plan.js`, `plan-data.js`,
   `three.min.js`), title = the plan's name. It stays private to Frank.
7. **Report** in his format: the totals from `rendu.py`, which lists were read from the plan and which were
   generated, every value you assumed, and what the page cannot show (see Limits). Say in one line that the
   fit-out and the site are generic context, not read from the sheets (or that the furniture was copied from
   the sheet). One decision question at most.

## Data format

`plan-data.js` is exactly `window.PLAN_DATA = { ... };` with strict JSON between `=` and `;`.

| Key | Meaning |
|---|---|
| `title`, `subtitle` | Shown at the top of the page. |
| `sample` | `true` only for invented data. For a real plan set `false` and fill `source`. |
| `source` | Sheets and revision the data was read from, e.g. `"A-101 rév. 2, E-201 rév. 1"`. |
| `defaults` | `{ "H": wall height, "S": luminaire spacing, "P": receptacle spacing }`, metres. |
| `rooms` | One rectangle per room: `id` (letters, digits, `-`, `_`), `name`, `x0`, `z0`, `x1`, `z1`, `kind`, `sw`, and optionally `lum`, `prises`, `autres`, `fini`. An L-shaped room is two rectangles. |
| `rooms[].kind` | `entrepot`, `bureau`, `reunion`, `circulation`, `technique`, `service`, `accueil`, `vente`, `cuisine`, `sanitaire` or `autre`. `entrepot` gets high-bay luminaires at 1.5 × the spacing. |
| what a kind draws | Floor: polished concrete (`entrepot`, `technique`), carpet tile (`bureau`, `reunion`), ceramic (`service`, `cuisine`, `sanitaire`), large tile (`accueil`, `vente`), vinyl tile (`circulation`, `autre`). Fit-out: pallet racking (`entrepot`), desk, chair and cabinets (`bureau`), table and chairs (`reunion`), reception counter and seats (`accueil`), counter, upper cabinets and fridge (`service`, `cuisine`), shelving rows and a checkout (`vente`), stalls and vanity (`sanitaire`). `circulation`, `technique` and `autre` stay empty. |
| `fitout`, `site` | Optional booleans, default `true`. `false` removes the generated fit-out, or the generated site, from the page. |
| `rooms[].fini` | Optional floor finish read from the sheets, replacing the one of the kind: `beton`, `tapis`, `ceramique`, `tuile` or `vinyle`. |
| `cladding` | Optional: `parement` (steel siding, default) or `neutre` (plain, when the sheets do not name the cladding). |
| `mobilier` | Optional furniture and equipment drawn on the sheets: `{x0, z0, x1, z1, k}` boxes, `k` = `table`, `comptoir`, `frigo`, `siege`, `rayon` or `autre`, optional height `h`. Never counted. |
| `rooms[].sw` | Switches: `[x, z, "x" or "z"]`, the letter being the axis of the wall it sits on. |
| `rooms[].lum` | Luminaires read from the plan: `[x, z]` or `[x, z, type]`, type = `2x4` (default), `2x2`, `rond` (recessed downlight), `susp` (pendant), `haut` (high bay) or `[x, z, "rail", length, "x" or "z"]` (track: one device, heads every 0.6 m). Omit to generate by spacing. |
| `rooms[].autres` | Exit, emergency and fire-alarm devices: `[x, z, type]`, type = `sortie`, `urgence`, `fumee`, `chaleur`, `manuel` or `sonore`. Counted ("Urgence et alarme"), not wired. |
| `rooms[].prises` | Receptacles read from the plan: `[x, z, "N" / "E" / "S" / "W"]` (the wall side). Omit to generate. |
| `walls` | `a` and `b` are `[x, z]`; on a wall parallel to an axis `a` is the west or north end. A wall at an angle is given as it is drawn. `ext: true` for exterior walls. |
| `walls[].o` | Openings: `c` = centre measured from `a` along the wall, `w` = width, `t` = `door`, `win`, `vitrage` (curtain wall, glazed from the floor), `gdoor` (glazed door), `garage` or `open`; `d` = `1` or `-1`, the side a door swings to. |
| `panel` | `{ "x", "z", "face" }`, `face` = `N`, `E`, `S` or `O`: the direction the panel looks at. `"arrivee": true` when the point is where the circuits enter the zone, not a panel: a pull box is drawn and the page says the wiring is counted from there. |
| `trunk` | Optional main run every circuit follows first: `{ "axis": "x", "at": z }` or `{ "axis": "z", "at": x }`. |
| `trays`, `equipment` | Optional boxes: `{x0, z0, x1, z1}` cable trays at ceiling level; equipment also takes `y0`, `y1`. |
| `structure` | Optional `columns` `[[x, z]]`, `beams` `[{a, b}]`, `joists` `[{x0, z0, x1, z1, step}]`. |
| `dims` | Optional extra dimension lines: `{ "axis": "x" or "z", "a", "b", "at" }`. Overall width and depth are always drawn. |
| `views` | Optional camera buttons: `{ "name", "room": id }` or `{ "name", "at": [x, z], "r", "az", "pol" }`. |

## Limits (say them in the report when they apply)

- Straight walls at any angle; no curved wall. A curved wall or counter cannot be drawn as is: say so and ask
  Frank whether to draw it as straight segments or leave it out. Never straighten silently.
- Rooms are rectangles: when an angled wall cuts a corner, the cut area stays with the room's rectangle (the
  building total is unchanged). Say which rooms and how many m².
- One panel per page. When the circuits of a zone come from several panels, the wiring lengths run to the one
  panel given: say which, and which circuits do not really go there.
- Devices carry no status: existing devices that stay are left out of the data, not drawn greyed.
- One storey per page. A multi-storey building is one page per storey.
- Fit-out and site are generated from the room kind and the exterior openings, not read from the plan: racking,
  furniture, parking stalls and the dock apron show what such a room usually holds. They keep clear of doors,
  the panel, equipment and columns, they are on their own layers ("Mobilier", "Site"), and they are never
  counted. `mobilier` boxes follow the axes and show the place and size of a piece, not its shape.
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
