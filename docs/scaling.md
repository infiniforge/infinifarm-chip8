# Logical resolution and display scaling

CHIP-8 simulates and displays 64×32 cells. SUPER-CHIP and XO now simulate the same
64×32 grid and draw it at 128×64: each cell becomes an exact 2×2 pixel block.
Their worker record capacities are 12 and 48 slots. This replaces the earlier
128×64 simulation, whose fixed-size excavation rooms occupied a much smaller
fraction of the world and produced sparse colony growth.

Room excavation stays 3×2 logical cells, birth eligibility stays 3×3, and a 4×4
empty region can initiate collapse. On the larger display those shapes occupy
6×4, 6×6 and 8×8 physical pixels. Birth probability, aging, excavation cadence,
collision, targets and soil conservation were unchanged in the original
resolution-scaling milestone. Shared simulation changes update ant behavior and
ROM bytes on all targets.

## Smoothing experiment and decision

A ROM-side prototype examined cardinal neighbors and rounded pixel corners
without changing the terrain map. It maintained a separate logical display cache
and recomputed affected neighboring shapes when terrain changed. It rendered
correctly in the pixel oracle and a 20,000-iteration XO run, but cost too much
emulated CPU time. It also exceeded SUPER-CHIP's 4 KiB memory limit.

| Fixture | XO smoothing prototype | XO pixel scaler | SUPER-CHIP pixel scaler |
| --- | ---: | ---: | ---: |
| Room collapse | 749,205 instructions / 14.98 s | 78,927 / 1.58 s | 72,861 / 1.46 s |
| Large collapse | 11,917,506 / 238.35 s | 566,025 / 11.32 s | 517,210 / 10.34 s |

Times are instruction counts divided by 50,000 instructions/second. They are
emulated workload times, not Android wall-clock measurements. The fixtures use
the same seed, terrain, cone and logical work; both paths conserve soil and take
the same 248/1,395 scheduler iterations. The slower prototype was removed from
the production build. The shipping renderer uses nearest-neighbor pixel scaling;
it does **not** claim smoothed edges. The full 128×64 display is still used.

The user's fallback decision also guides Mega-Chip: use pixel scaling and require
new performance evidence before adding CPU-side terrain smoothing. That target
is now implemented separately; see [the Mega milestone](megachip.md).

## Drawing and bounds

The packed map is 256 bytes on every current target. SUPER-CHIP and XO share the
cached-byte collapse kernel, bounded to eight source cells per scheduler step.
Changed logical bytes expand through a 16-entry nibble table into two 8×2 XOR
sprites. Ant body cells become 2×2 sprites; stationary ants need no redraw.

XO retains a 256-byte logical ant mask. Soil/tunnel changes beneath an ant do not
alter its white body. When it leaves, the renderer derives the underlying solid
shade from terrain. Full-resolution color caches, texture tables and startup tile
buffers are no longer needed. No display state feeds collision or stability.

| Target | Logical grid | Display | Worker slots | Packed terrain |
| --- | --- | --- | ---: | ---: |
| CHIP-8 | 64×32 | 64×32 | 12 | 256 B |
| SUPER-CHIP | 64×32 | 128×64 | 12 | 256 B |
| XO | 64×32 | 128×64 | 48 | 256 B |

The slot counts reflect the current shared record arena. ROM sizes change as
shared behavior is added; each build prints the compiled size and checks the
target's address limit.

The build prints exact code end and mutable-memory use for each target. CHIP-8
and SUPER-CHIP remain within the original 4 KiB address space. XO uses standard
long-I addressing and needs an XO emulator. Mutable program state includes
scalar scratch, worker records, terrain and XO's ant mask; it excludes the
emulator's framebuffer, stack and interpreter storage.

All targets still show the original splash for at least five seconds while
preparing the colony. The scaled targets use 41 initial drawing calls. At 50,000
instructions/second native JAXE shows the completed field at about 5.03 seconds.

## Population measurements

Build 100 was run for 100,000 scheduler iterations with seed 731 on each target.
Birth and retirement counts are fixed-seed observations; completed colony cycles
and emulated duration vary with population and collapse work.

| Target | Build 100 births | Peak population | Retirements |
| --- | ---: | ---: | ---: |
| SUPER-CHIP | 15 | 3 | 15 |
| XO | 9 | 4 | 9 |

The build-100 runs show births, aging and ongoing progress while conserving all
1,393 soil cells. These fixed-seed observations do not guarantee a birth rate.
Color/monochrome pixels are independently compared against the logical map and
scaled body records during the runs. A full 48-worker fixture additionally checks
all record slots, overlap, bounds and colors. Both quirk profiles pass terrain,
occupancy, trapped excavation and 25 collapse fixtures each.

Native JAXE tests compare actual 128×64 output with independently scaled terrain
and workers; XO tests also capture waveform PCM and verify mute. Opening a ROM
alone does not establish device performance or listening quality.

## Reproduce

    ./build.sh all
    node tests/scaling-performance.js schip
    node tests/scaling-performance.js xo
    node tests/endurance.js schip 100000
    node tests/endurance.js xo 100000
    node tests/render.js schip
    node tests/xo.js
    node tests/xo-capacity.js
    node tests/startup.js schip
    node tests/startup.js xo
    node tests/preview.js
    python3 tests/jaxe-startup.py /path/to/libjaxe.so
    python3 tests/jaxe-startup.py /path/to/libjaxe.so --xo

The production commands measure the selected pixel path. Smoothing numbers above
come from the discarded prototype. The machine-readable report is
[scaling-performance.json](scaling-performance.json).
