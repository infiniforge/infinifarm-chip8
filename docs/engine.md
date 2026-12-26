# InfiniFarm simulation engine

InfiniFarm is an autonomous, discrete ant-colony simulation. The four ROMs use
the same simulation rules and packed terrain map. Build-time sections adapt
memory access, display updates, sound and the logical world size to each CHIP-8
family target.

## World and state

Terrain is a one-bit grid: a set bit is soil and a clear bit is open space.
Horizontal coordinates wrap; vertical coordinates stop at the top and bottom
of the world. The initial map is solid from the configured starting ground row
downward. The engine opens a central shaft and a small starter passage, then
starts one worker in that shaft. Further workers emerge through the habitat
birth check.

Each worker has a four-byte record containing its position, facing and tail
state, age/phase state, and a packed personal target. The arenas have 12 slots
for CHIP-8, 12 for SUPER-CHIP, 48 for XO-CHIP and 63 for Mega-Chip. A worker body occupies two
logical cells. Display sprites can be larger than those collision cells.

| Target | Logical world | Display | Record slots | Terrain storage |
| --- | ---: | ---: | ---: | ---: |
| CHIP-8 | 64×32 | 64×32 monochrome | 12 | 256 bytes |
| SUPER-CHIP | 64×32 | 128×64 monochrome | 12 | 256 bytes |
| XO-CHIP | 64×32 | 128×64, four indexed shades | 48 | 256 bytes |
| Mega-Chip | 128×96 | 256×192, 256-color palette | 63 | 1,536 bytes |

SUPER-CHIP and XO-CHIP draw each logical cell as a 2×2 physical block. Mega
does the same at 256×192 and keeps a persistent indexed terrain image so a
frame can be presented after clearing the native drawing buffer.

## Worker updates

Workers act one at a time in record order. A completed pass over the live
records advances the colony tick. Every fourth colony tick, if no collapse is
running, the habitat check examines a randomly selected worker.

Each worker keeps a target. Its horizontal target is wrapped to the shortest
direction. Its vertical target is two logical cells below the first soil cell
in that target column; an empty column uses the shared ground reference plus
two. Targets are recalculated as workers move, so they follow the local
surface. Movement tries a clear horizontal or vertical route before using the
worker's packed direction phase to choose a diagonal heading. The two body
cells are checked against terrain, the screen bounds and other live workers.

When a worker reaches its target, it chooses another target. If soil blocks a
route, it may excavate after checking that the worker is at or below the first
soil cell in its current column. This prevents ordinary workers from digging
open sky. A chamber sweep checks the complete chamber area, so a partially
dug room is finished on a later visit rather than abandoned after its first
blocked cell.

For a dig, the engine searches horizontally for an open top column. It moves
one soil bit from the worker's source into that column, then lets the grain
fall before settling surrounding terrain. The grain prefers the cell below;
when that is blocked it tries both lower diagonals in randomized order. It
stops at support or the bottom. If the resulting cell overlaps a worker, the
transfer is rejected and the worker's old target is cleared for a new route.

If no open top column exists, a bounded fallback scans one column at a time,
selects the column with the largest open-space count and starts a full-height
collapse there. This spreads work across scheduler iterations instead of
holding the interpreter in a single unbounded scan.

## Population and aging

The habitat pass first checks a 4×4 area around its selected worker. A fully
open area can initiate a cave-in. Otherwise, a 3×3 open area is eligible for a
birth, subject to a random gate and checks that the new worker's body cells are
free. Births start with a fresh target. Mega uses a 5×3 chamber shape for its
larger logical world; the occupancy and collapse checks remain in logical
cells.

On a rare random aging event, a worker advances its compact age state. When
that state wraps, the worker retires and is removed from the live record segment;
the last live worker is protected. A later birth reuses the free record slot.

## Collapse and settling

The engine freezes worker movement while terrain is settling. A collapse
processes a wrapped cone around its center. It scans source rows from lower to
higher screen position and checks each grain's cell below, then randomized
diagonals, subject to the cone boundary. A grain moves at most one row per
sweep. The engine repeats sweeps from the deepest changed area until a sweep
moves no soil. Processing is split into bounded chunks so controls can still
be polled during a large collapse.

Every successful grain transfer starts a local collapse at the landing
column, including underground landings. Once that cone settles, the engine
probes the center column and its two wrapped neighbors for unsupported surface
soil. Loose neighboring grains start further local cones. This produces
downhill slopes while preserving soil; rendering data never participates in
collision or stability checks.

The original CHIP-8 and Mega-Chip additionally scan one exposed logical X
column per normal colony cycle. Their full-width scan intervals therefore match
their logical widths: 64 ticks for CHIP-8 and 128 for Mega-Chip. A loose top
grain starts the same local collapse and neighbor continuation, which runs to
stability before scanning resumes. SUPER-CHIP and XO-CHIP keep their existing
per-grain settling path.

The shared `ground-level` value is updated after each complete collapse row
iteration that moved soil. At that point the engine scans the collapse-center
column from top to bottom and uses the first occupied terrain cell. This is the
top soil directly below sky; deeper soil and underground cavities do not
replace it. The engine does not use the collapse's starting row or the
deepest-landing accumulator as the value. If the column is empty, or its only
soil is on the bottom screen row, the previous reference is retained: a
bottom-only shaft floor is not a stable sky-facing surface. A row iteration
that moved no soil and a deposit alone also leave the reference unchanged.
Mega immediately repaints the affected sky/ground boundary rows when the
reference changes.

## Presentation, sound and controls

The ROM shows the InfiniFarm splash while it initializes terrain, records and
display state. It starts simulation as soon as preparation is complete and the
splash has been visible for at least five seconds. The initial farm is drawn in
a batch; it does not reveal one row at a time.

CHIP-8 and SUPER-CHIP use monochrome terrain and worker graphics. XO uses solid
colors without texture: black sky, dark-gray tunnels, light-gray soil and white
workers in the supported JAXE Default palette mapping. Mega loads its own
palette, shades soil by depth and draws small oriented worker sprites. Its
temporary falling-soil highlight is a display effect only.

Key **5** pauses or resumes, **0** restarts without replaying the cold-start
splash delay, and **F** toggles sound on XO and Mega. XO starts muted and uses
brief programmable sound events. Mega starts enabled and plays only its spawn
and despawn PCM cues. CHIP-8 and SUPER-CHIP do not produce sound.

## Verification map

- `tests/phase1.js TARGET`: core worker, terrain, collision and collapse behavior.
- `tests/ground.js TARGET`: per-row ground updates and Mega sky-boundary pixels.
- `tests/surface.js TARGET`: deposits, local settling and downhill continuation.
- `tests/targets.js TARGET`, `tests/rooms.js TARGET`, `tests/digging.js TARGET`:
  dynamic targets, complete chambers and the open-sky dig guard.
- `tests/endurance.js TARGET 100000`: long-run progress, population changes,
  bounds, soil conservation and display consistency.

These emulator tests verify program behavior against logical and pixel
oracles. They do not prove that every third-party emulator or physical device
uses the same timing, audio output or palette configuration.
