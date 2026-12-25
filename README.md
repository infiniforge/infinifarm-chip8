# InfiniFarm — CHIP-8 family

A living ant colony ported from [InfiniFarm VMU](https://github.com/infiniforge/infinifarm-vmu), using one shared Octo assembly simulation.

## Build

Requires Node.js (18+) and a POSIX shell. The Octo compiler is vendored, so builds need no package downloads. In Termux: `pkg install nodejs git`.

    ./build.sh all   # completed targets: chip8, schip and xo
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).ch8"

Each successful build advances `BUILD_NUMBER` once and prints immutable filenames
such as `infinifarm-bN.ch8`, `infinifarm-bN.schip.ch8` and
`infinifarm-bN.xo.ch8`. An `all` build shares one number across its three targets.
Open the numbered ROM to avoid suspected same-name emulator caching. Existing
numbered ROMs are never overwritten, and failed compilation does not advance the
counter. Canonical filenames remain available for tests and packaging.
`build/latest.json` records the most recent build's numbered paths.

Cold launches display the InfiniFarm splash while preparing the farm. Simulation
starts once preparation and the five-second minimum are both complete. Initial
terrain is drawn in tall strips rather than row by row. For practical simulation
speed, use 50,000–60,000 instructions/second; Octo/C-Octo presets are in `config/`.
This remains standard CHIP-8 bytecode and memory. See [startup, timing and the
InfiniPlay APK build limitation](docs/startup.md).

Controls: CHIP-8 key **5** pauses/resumes, **0** resets, and **F** toggles sound on XO-CHIP (initially muted). This port concentrates on the autonomous simulation; workers are not directly steered.

## Phase 1 milestone

The original 64×32 monochrome ROM uses only original CHIP-8 instructions and fits within the 4 KiB address space. It has packed terrain, up to 16 four-byte ants, individual targets, tunnel following, room excavation, aging, births, displaced soil, sparse-column instability, progressive cone collapses and trapped-worker excavation.

    node tests/phase1.js chip8
    node tests/runner.js chip8

The independent vendored Octo emulator tests memory accesses, both shift/load-store quirk profiles, terrain indexing, collisions, births, aging, trapped excavation and cascading collapses. A successful `xdg-open` dispatch is not evidence of correct rendering in a particular Android app. See [the source audit](docs/vmu-source-audit.md) for the simulation contract and platform adaptations.

SUPER-CHIP and XO-CHIP are functional below. Mega-Chip remains pending.

## SUPER-CHIP milestone

    ./build.sh schip
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).schip.ch8"
    node tests/phase1.js schip
    node tests/endurance.js schip

The 128×64 version increases capacity to 32 workers and uses a 1,024-byte packed terrain map. It remains below 4 KiB total address space. Aligned empty source bytes are skipped during collapse scanning. It passed both quirk profiles and an unattended 100,000-iteration run with births, aging and collapses; exact monochrome display pixels were compared with the logical terrain and body overlays. The ROM was dispatched through `xdg-open`.

## Optimized code and drawing

Ants now draw only changed body pixels; falling grains use one two-row sprite except at horizontal wrap seams. SUPER-CHIP terrain access selects a page directly, and collapse steps run in bounded batches between input polls. Both targets retain original CHIP-8 memory-access compatibility.

Against milestone `9e02b05`, the fixed 5,000-cycle benchmark uses about 44% fewer CHIP-8 processing instructions and 11% fewer SUPER-CHIP instructions, with 77% and 76% fewer sprite calls. Large-collapse sprite calls fall by 87% on CHIP-8 and 50% on SUPER-CHIP. Both ROMs still fit in 4 KiB. See [the measured results and reproduction commands](docs/optimization.md).


## Faster original CHIP-8 collapses

The 64×32 build caches packed terrain bytes, skips blocked source bits and
combines neighboring grain changes into 8×2 sprites. Gravity, cone boundaries,
scan order and random choices are preserved. In JAXE at 50,000 instructions/second,
a room cave-in dropped from 2.88 to 0.82 emulated seconds; a large collapse dropped
from 27.75 to 9.32. SUPER-CHIP's ROM is unchanged by this optimization.
See [collapse measurements and verification](docs/collapse.md).

## XO-CHIP milestone

    ./build.sh xo
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).xo.ch8"
    node tests/xo.js
    node tests/endurance.js xo 100000

The 128×64 four-shade ROM supports 48 workers, solid terrain, white ants
and brief programmable noise effects. There is no texture in this build. It shares the simulation
and cached-byte collapse kernel with the monochrome builds. Color caches prepare
behind the splash; the farm appears at about 5.03 emulated seconds at 50,000
instructions/second in native JAXE. The ROM uses 14,124 bytes and requires XO's
64 KiB address space. The original two ROMs remain byte-for-byte unchanged.

Use InfiniPlay JAXE's **Default** theme: sky is black, tunnels dark gray, soil
light gray and ants white. [XO palette presets](config/xo-octo.json) give the
same shades in configurable emulators. Builds also generate a local preview
of the actual ROM at `build/infinifarm.xo.html`:

    xdg-open "$PWD/build/infinifarm-b$(cat BUILD_NUMBER).xo.html"

See [XO architecture, controls, memory, compatibility and verification](docs/xo.md).
Automated tests cover exact colors, full capacity, long unattended simulation,
collapses, trapped excavation and native JAXE frame/audio output. Device viewing
and listening still need user confirmation.
