# Original CHIP-8 collapse optimization

The 64×32 target now processes terrain bytes during collapse. The simulation
rules still come from the VMU port: freeze workers, visit source rows bottom-up
and columns left-to-right inside the fixed wrapped cone, prefer a vertical fall,
then try diagonals in the same random order, and repeat from the deepest changed
row until settled. Each grain moves one row per sweep. Workers can excavate their
buried body after the collapse finishes.

## Processing and drawing

A chunk visits at most eight cells and stops at a terrain-byte boundary or the
end of its cone row. It loads one source byte and the previous/current/next bytes
of the row below into registers. Empty source bytes need no per-cell lookups.
Bitwise alignment identifies source grains whose three destinations are already
occupied. Lower soil only accumulates during a chunk, so an initially blocked
grain remains blocked. Those grains still consume their original random choice;
this preserves the later simulation's random sequence.

Other grains use the cached bytes. Cone-distance checks run only for vacant
candidate destinations. A changed chunk writes its terrain back before yielding
and records the same deepest movement marker as the scalar algorithm.

The renderer XORs the byte differences through a four-byte scratch buffer placed
between the ant array and terrain. Most changed chunks use one standard 8×2
sprite, with additional byte sprites for diagonal spills. Single-grain and
paired boundary cases are combined where possible. Wrapped seams work with both
clipping and wrapping interpreters. The differential suite verifies that draw
calls never exceed the previous per-grain renderer for the tested chunks.

At this optimization milestone, the ROM was 3,172 bytes, ending at address `$e63`, with 412 bytes left in the
4 KiB address space. Mutable terrain, records and scratch occupy that ROM-loaded
RAM image; their sizes are included in the ROM allocation. Terrain remains 256
bytes, and drawing scratch adds four bytes. The current CHIP-8 record arena has
12 live worker slots; SUPER-CHIP uses the same capacity.
No additional interpreter features or higher clock setting are required.

## Results against the previously shipped build

The baseline is commit `6cfdd78`. These workloads use the same terrain, seed and
complete-collapse stopping condition. Unlike scheduler iteration counts, they
represent equivalent simulation work.

| Collapse | Processing instructions, before → after | Sprite calls, before → after |
| --- | ---: | ---: |
| Large random cone | 1,378,009 → 458,688 (−66.71%) | 2,651 → 695 |
| Room cave-in | 142,925 → 39,697 (−72.23%) | 97 → 45 |
| Broad cavity | 455,942 → 129,988 (−71.49%) | 476 → 140 |
| Full-top sparse fallback | 494,123 → 141,138 (−71.44%) | 462 → 146 |

The existing JAXE Libretro core from the local InfiniPlay APK was also exercised
at 50,000 instructions/second. A standard CHIP-8 harness in unused test RAM draws
the fixture, invokes the ROM's normal scheduler and stops before workers resume.
The files delivered to users do not contain that harness. Fixture setup and the
five-second splash are excluded from these timings.

| Collapse | Before | After | Speedup |
| --- | ---: | ---: | ---: |
| Large random cone | 27.75 s | 9.32 s | 2.98× |
| Room cave-in | 2.88 s | 0.82 s | 3.53× |
| Broad cavity | 9.20 s | 2.68 s | 3.43× |
| Full-top sparse fallback | 9.88 s | 2.85 s | 3.47× |

These are emulated 60 Hz frame times, not Android Activity wall-clock timings.
Large cascades remain progressive and can still take several seconds. The native
checks compare identical seeded settled maps, soil totals, independent stability
and pixel oracles. They do not establish on-device UI performance.

## Reproduce

    ./tools/test-collapse.sh
    ./tools/test-collapse.sh /path/to/an/existing/libjaxe.so
    ./tools/benchmark.sh
    node tests/phase1.js chip8
    node tests/startup.js chip8
    node tests/endurance.js chip8

The first command rebuilds the historical baseline offline in a temporary
directory. It checks 33,632 byte/partial-byte cases across both register-shift/
load-store profiles and clipping/wrapping display modes. It also compares 72
complete collapses, including every floor from 1 through 32, cone and horizontal
seams, sparse/dense terrain and sparse-column fallback. Random draws and every
completed row/sweep state match the scalar reference. Independent checks cover
soil conservation, settled destinations, exact display pixels and a buried worker
excavating free. The optional native run checks four fixtures in JAXE.

The ordinary 100,000-iteration endurance run checks births, aging, body bounds,
overlap, progress, soil and the complete display. The 5,000-colony-cycle comparison
also retains the historical logical states exactly. The wider optimization
comparison still uses milestone `9e02b05`; see [optimization](optimization.md).
Reports go to `build/`; a checked copy is [collapse-performance.json](collapse-performance.json).
