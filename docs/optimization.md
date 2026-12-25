# Code and drawing optimization

The baseline is functional SUPER-CHIP milestone `9e02b05`. Measurements use the independently vendored Octo emulator, seed 731, the same fixed microbenchmarks, 5,000 completed colony cycles, and a separate deterministic large collapse. Intentional delay-timer polling is excluded from **processing instruction** counts. These are instruction/sprite counts, not claims about Android frame rate or physical interpreter timing.

## Changes

1. **Draw the ant-body difference.** The logical terrain does not depend on screen pixels, so the old ant overlay can remain while a worker updates. A stationary body needs no drawing. For a legal adjacent move, the new tail equals the old head; only the old tail and new head need XOR updates. Reversals that occupy the same two cells draw nothing. Retirement removes the old worker while leaving the compacted last worker visible. Births still draw the new body. Same-head tail changes are also handled.
2. **Use direct SUPER-CHIP terrain pages.** Choose among four 256-byte terrain-page labels instead of repeatedly adding 128 to I. Each memory load/store still reconstructs I explicitly, preserving both classic postincrement and modern unchanged-I behavior.
3. **Batch bounded collapse work.** Poll controls once per group of up to eight collapse-step calls instead of once per source cell. Empty aligned source bytes retain their skip path. Each batch remains bounded; it does not scan the entire field. Ant updates and random decisions remain unchanged.
4. **Batch falling pixels.** A source and destination in neighboring rows fit in one 2-row sprite. Vertical and both diagonal falls use compact masks. A horizontal-wrap fall uses two individual points, so both wrapping and clipping renderers remain correct. Terrain changes remain bit-packed memory writes, separate from drawing.

5. **Cache CHIP-8 collapse bytes and combine their drawing.** Process up to eight source cells with the source byte and three lower bytes in registers. Skip empty or provably blocked bits, preserve random calls, and draw the resulting byte differences. See [the collapse algorithm and direct comparison with the prior build](collapse.md).

## Results

| Workload | CHIP-8 | SUPER-CHIP |
| --- | ---: | ---: |
| Processing instructions, 5,000 colony cycles | 9,581,672 → 5,331,473 (−44.36%) | 4,314,573 → 3,835,943 (−11.09%) |
| Sprite calls, same colony run | 46,004 → 10,377 (−77.44%) | 22,256 → 5,410 (−75.69%) |
| Processing instructions, large collapse | 1,516,976 → 458,562 (−69.77%) | 13,790,625 → 12,142,403 (−11.95%) |
| Sprite calls, same large collapse | 5,300 → 685 (−87.08%) | 41,920 → 20,960 (−50.00%) |
| 4,096 terrain reads | 94,208 → 94,208 | 161,792 → 134,144 (−17.09%) |
| 2,048 terrain flips | 83,968 → 88,064 (+4.88%) | 151,552 → 128,000 (−15.54%) |
| ROM size | 2,341 → 3,172 bytes | 3,375 → 3,520 bytes |

The drawing helpers trade a small ROM increase for fewer sprite calls. Both targets remain within the 4 KiB address space; their last occupied addresses are `$e63` and `$fbf`. The old-body snapshot needs three working bytes, and the CHIP-8 collapse renderer has a separate four-byte scratch buffer. CHIP-8 has 412 bytes of address-space headroom; SUPER-CHIP has 64. The machine-readable report is [performance.json](performance.json). Shared address calculation now costs two extra instructions per terrain flip on CHIP-8, freeing ROM space for startup; the complete colony workload still uses fewer instructions overall. See [splash startup](startup.md) for startup memory lifetimes and measured native-core timings.

The final terrain, live ant records, tick and population match the baseline exactly after both the colony benchmark and large collapse. This verifies the fixed seed/workloads, not every possible random history or input sequence. The reduction in draw instructions can particularly help interpreters that synchronize drawing to vblank, but that timing benefit has not been measured on a specific device.

## Reproduce

    ./tools/benchmark.sh

This rebuilds the baseline commit in a temporary directory, builds the current two completed targets, runs both benchmarks and asserts identical logical states. Reports go to `build/`. Node.js, Git, tar and a POSIX shell are sufficient; no downloads are required.

Additional correctness checks:

    node tests/phase1.js chip8
    node tests/phase1.js schip
    node tests/render.js chip8
    node tests/render.js schip
    node tests/falls.js chip8
    node tests/falls.js schip
    node tests/endurance.js chip8
    node tests/endurance.js schip

The body-render tests cover 5,440 cases per target, including stationary workers, reversals, same-head turns, retirement, horizontal seams, clipping and wrapping. Falling-sprite tests cover 1,536 CHIP-8 and 3,072 SUPER-CHIP cases. The simulation suite checks terrain bits, memory bounds, both shift/load-store quirk profiles, occupancy, births, deaths, trapped excavation and 25 collapse cases per quirk profile. Endurance runs check soil conservation, body bounds, overlap, progress and exact monochrome display pixels over 100,000 scheduler iterations per target. Scheduler granularity differs between versions, so endurance iteration totals are not a speed metric; performance comparisons use fixed completed colony cycles or complete collapses.

## Scope

XO-CHIP now extends the cached-byte collapse kernel and incremental ant drawing with two-plane color caches; see [the XO milestone](xo.md). `./build.sh all` builds the three completed targets. Mega-Chip remains pending, and the build rejects that unfinished target. The VMU source repository is unchanged.


## Current logical-resolution milestone

The tables above describe the earlier 128×64 SUPER-CHIP simulation. Both
SUPER-CHIP and XO now simulate 64×32 and use 2× pixel scaling on a 128×64 display.
Their maps are 256 bytes and both use the shared byte-collapse kernel. Current
ROM sizes, population observations and renderer costs are in [scaling.md](scaling.md).
