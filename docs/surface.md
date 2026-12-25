# Ground, deposited soil and settling — build 24

`ground-level` starts at the initial GROUND constant. After a complete collapse,
use its deepest landed grain only if that grain has a smaller Y than the current
reference. The reference can rise, but never fall. A collapse with no movement
leaves it unchanged; a new deposited grain counts as a landing even if already
supported. This supersedes build 17's focused-column height refresh.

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

## Local and ordinary collapse

The existing cached-byte gravity kernel remains shared by all targets. The
local fixed cone extends two rows below a qualifying grain so diagonal moves
fit its narrowing shape. Local scans stop two rows above the cone floor;
ordinary cave-ins retain their wider scan. Workers pause during settling, and
input is polled between bounded source chunks. Surface continuation probes the
center and its two wrapped neighbors, starting another local cone for unsupported
surface soil. Column probes guide this continuation without replacing ground.

`collapse-bottom` accumulates the maximum destination Y plus one across every
sweep and continuation cone; zero means no landing. Ground is committed only
when the whole operation finishes, so an early shallow move cannot hide a later
deeper landing. Soil is conserved throughout completed excavation operations
and between settling iterations. Logical terrain is independent of drawing.

## Ant targets and the sky boundary

Tunnel/room targets begin at `max(0, ground-level - 2)`. The packed depth nibble
keeps two-cell spacing on the 32-row targets and six-cell spacing on Mega, with
a bottom-row clamp. Existing targets are decoded on every worker update and
therefore follow the same reference. Room dimensions are unchanged.

Mega uses this reference for blue empty sky above it and black empty underground
space at/below it. When the reference rises, only the intervening row band is
repainted; controls are polled during the pass. Terrain bits, soil texture and
collision do not change. Soil can physically extend above the reference.
The renderer caches its last painted boundary separately from simulation state.

## Verification

Run these for chip8, schip, xo and megachip:

    node tests/drops.js TARGET
    node tests/ground.js TARGET
    node tests/surface.js TARGET
    node tests/targets.js TARGET
    node tests/phase1.js TARGET

The drop fixtures check both diagonal directions, byte/page boundaries, wrapping,
shaft-bottom landings, exactly two map changes, soil conservation and successful
underground settling. Ground fixtures check deepest landings across sweeps,
no downward updates, occupied-drop target recovery and Mega framebuffer pixels
on both sides of the sky boundary. The target suite covers 2,040 cases per
quirk profile. Repeated surface deposits, sparse/full-top fallback, ordinary and
cascading collapses, trapped excavation, birth/aging, memory bounds and both
shift/load-store quirk profiles are covered by the combined suites.

Final ROM sizes are 3,508 / 3,559 / 4,414 / 65,024 bytes. Monochrome ROMs remain
within the original 4 KiB address space, and all code remains within 12-bit
call/jump reach. Mega omits unused monochrome/XO scratch and shares its terrain
page selector; its six 16-row framebuffer groups keep addressing fast.
At 500,000 instructions/second, Mega preparation takes about 5.98 simulated
seconds and the first farm appears at 6.02 seconds. The existing splash remains
visible throughout, with the five-second minimum preserved.

[Build 24 evidence](deposits-verification.json) records the current hashes and
verification. [Build 23 evidence](drops-verification.json) describes the prior
below-ground exemption, removed in build 24. [Build 17](surface-verification.json) and
[build 19](targets-verification.json) reports remain historical. Native checks
and an `xdg-open` dispatch do not establish Android viewing or speaker quality.


The build-23 native Mega run completed 45,005 frames (900.1 simulated seconds),
with conserved 8,417 soil cells at completed operation boundaries, 21 population
increases and 19 decreases, 1–6 workers, 45 colors, PCM output and no shutdown.
The first three ROMs pass 100,000-iteration endurance checks with no stagnant
samples. Their tested build-21 bytes were identical to the build-23 numbered files;
subsequent edits only compacted/optimized Mega state and addressing.
