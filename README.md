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
Each ROM stays within its target instruction set and memory limits. See [startup, timing and the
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

SUPER-CHIP now runs a 64×32 logical colony with 32-worker capacity and draws each cell as a 2×2 block on its 128×64 display. Its packed terrain is 256 bytes and its ROM is 3,223 bytes, within 4 KiB. Both quirk profiles and a 100,000-iteration run pass births, aging, collapses, soil conservation and exact scaled display checks. See [resolution, spawning and scaling measurements](docs/scaling.md).

## Optimized code and drawing

Ants draw only changed body cells. All targets share the cached-byte collapse kernel with bounded work between input polls. SUPER-CHIP/XO expand changed terrain bytes into 2×2 physical pixels without scanning the full field. The measurements below describe the earlier optimization milestone; current resolution and renderer measurements are in [scaling.md](docs/scaling.md).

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

The XO ROM uses a 64×32 logical colony, rendered in four solid shades at 128×64
with 2×2 pixel scaling and capacity for 48 workers. There is no texture. It shares
the simulation and cached-byte collapse kernel with the monochrome builds, adds
brief programmable noise effects, and starts sound muted. Native JAXE displays
the completed field at about 5.03 seconds including the splash. The ROM is
4,414 bytes and uses standard XO extended memory. Original CHIP-8 is unchanged;
SUPER-CHIP now uses the same reduced simulation grid.

A smoothing prototype was too expensive, so both larger-display targets use the
requested pixel-scaler fallback. See [the performance and spawning comparison](docs/scaling.md).

Use InfiniPlay JAXE's **Default** theme: sky is black, tunnels dark gray, soil
light gray and ants white. [XO palette presets](config/xo-octo.json) give the
same shades in configurable emulators. Builds also generate a local preview
of the actual ROM at `build/infinifarm.xo.html`:

    xdg-open "$PWD/build/infinifarm-b$(cat BUILD_NUMBER).xo.html"

See [XO architecture, controls, memory, compatibility and verification](docs/xo.md).
Automated tests cover exact colors, full capacity, long unattended simulation,
collapses, trapped excavation and native JAXE frame/audio output. Device viewing
and listening still need user confirmation.
