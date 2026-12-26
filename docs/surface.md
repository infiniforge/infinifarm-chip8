# Ground, deposited soil and settling

`ground-level` starts at the initial GROUND constant. A deposit queues
settling and leaves this reference unchanged. After each completed collapse
row iteration that moved soil, the simulation scans the collapse center column
from top to bottom and records the first occupied cell. This is the top soil
under sky, not the collapse starting row or a deeper block below an underground
cavity. It does not wait for all collapse rows and surface continuations to
finish. Rows without moved soil leave the reference unchanged. An empty column
or a column whose only soil is at the bottom screen row retains the previous
reference; a lone bottom-edge cell does not define a stable sky-facing surface.

## Individual grain motion

An excavation selects an open top column. The grain moves through empty space
below, preferring straight down, then trying both downward diagonals in random
order. It can enter another column or an underground shaft. Each move advances
one row, horizontal coordinates wrap, and the bottom bounds the work. The grain
does not pass through solid terrain. Its whole fall finishes before the terrain
collapse decision is made.

Every successful final landing queues local settling, including below-ground
landings. The individual transfer initially changes only source and destination;
the subsequent collapse can move surrounding terrain. Ground level no longer
gates the trigger. Rejected source/occupied landings preserve the map and invalidate
the worker's target, allowing another route instead of repeating a blocked funnel.

The original CHIP-8 and Mega-Chip targets also run a background surface scan.
It probes one logical X column per normal colony cycle, completing a full-width
scan every 64 ticks on the 64-cell CHIP-8 map and every 128 ticks on Mega's
128-cell map. A loose topmost cell starts the same local settling path used by
grain deposits. That local path continues until its affected area is stable
before the scan advances. SUPER-CHIP and XO-CHIP retain per-grain settling
without this additional scan.

## Local and ordinary collapse

The existing cached-byte gravity kernel remains shared by all targets. The
local fixed cone extends two rows below a qualifying grain so diagonal moves
fit its narrowing shape. Local scans stop two rows above the cone floor;
ordinary cave-ins retain their wider scan. Workers pause during settling, and
input is polled between bounded source chunks. Surface continuation probes the
center and its two wrapped neighbors, starting another local cone for unsupported
surface soil. Column probes guide this continuation without replacing ground.

`collapse-bottom` records the deepest landing plus one across all sweeps and
continuation cones; zero means no landing. It determines whether settling has
ever moved soil. Ground itself is refreshed after every completed row iteration
from the first occupied row in the current terrain at the collapse center. Soil is conserved
throughout completed excavation operations and between settling iterations.
Logical terrain is independent of drawing.

## Ant targets and the sky boundary

Tunnel/room targets begin two cells below the first dirt cell in the target
column. An empty target column falls back to the shared ground reference plus
two. The packed depth nibble keeps two-cell spacing on the 32-row targets and
six-cell spacing on Mega, with a bottom-row clamp. Existing targets are decoded
on every worker update and follow the local surface. Room dimensions are unchanged.

Normal workers skip open sky above each column's first dirt cell and finish the
rest of a chamber. The column surface probe controls this dig guard separately
from the shared ground reference, which is refreshed from the first occupied
cell after a moved collapse iteration.
Workers do not dig into open sky.

Mega uses this reference for light-blue empty sky above it and dark-brown empty
underground space at/below it. When the reference changes, only the intervening row band is
repainted; controls are polled during the pass. Terrain bits, soil texture and
collision do not change. Soil can physically extend above the reference.
The renderer caches its last painted boundary separately from simulation state.

## Verification

Run these for chip8, schip, xo and megachip:

    node tests/drops.js TARGET
    node tests/ground.js TARGET
    node tests/surface.js TARGET
    node tests/targets.js TARGET
    node tests/rooms.js TARGET
    node tests/digging.js TARGET
    node tests/phase1.js TARGET

The drop fixtures check both diagonal directions, byte/page boundaries, wrapping,
shaft-bottom landings, exactly two map changes, soil conservation and successful
underground settling. Ground fixtures check rising and falling first-cell
updates, empty-column retention, underground cavities, no update for a deposit
that moves no soil, occupied-drop
recovery and Mega framebuffer pixels on both sides of the sky boundary. The
target suite covers 2,040 cases per
quirk profile. Repeated surface deposits, sparse/full-top fallback, ordinary and
cascading collapses, trapped excavation, birth/aging, memory bounds and both
shift/load-store quirk profiles are covered by the combined suites.

Build 100 ROM sizes are 3,261 / 3,274 / 8,504 / 65,024 bytes. All four ROMs include
the shared worker behavior described in [engine.md](engine.md). Monochrome ROMs remain
within the original 4 KiB address space, and all code remains within 12-bit
call/jump reach. Mega omits unused monochrome/XO scratch and shares its terrain
page selector; its six 16-row framebuffer groups keep addressing fast.
At 500,000 instructions/second, Mega preparation takes about 5.98 simulated
seconds and the first farm appears at 6.02 seconds. The existing splash remains
visible throughout, with the five-second minimum preserved.

[Build 24 evidence](deposits-verification.json) is historical and records the
hashes and checks for that release. [Build 23 evidence](drops-verification.json) describes the prior
below-ground exemption, removed in build 24. [Build 17](surface-verification.json) and
[build 19](targets-verification.json) reports remain historical. Native checks
and an `xdg-open` dispatch do not establish Android viewing or speaker quality.


The build-23 native Mega run completed 45,005 frames (900.1 simulated seconds),
with conserved 8,417 soil cells at completed operation boundaries, 21 population
increases and 19 decreases, 1–6 workers, 45 colors, PCM output and no shutdown.
The first three ROMs pass 100,000-iteration endurance checks with no stagnant
samples. Their tested build-21 bytes were identical to the build-23 numbered files;
subsequent edits only compacted/optimized Mega state and addressing.
