# InfiniFarm — CHIP-8 family

A living ant colony ported from [InfiniFarm VMU](https://github.com/infiniforge/infinifarm-vmu), using one shared Octo assembly simulation.

For the simulation loop, worker behavior, soil settling and collapse ground
tracking, see [the engine behavior guide](docs/engine.md).

## Downloads

[Build 16 release](https://github.com/infiniforge/infinifarm-chip8/releases/tag/b16) includes all four numbered ROMs, checksums and a target manifest.

## Build

Requires Node.js (18+) and a POSIX shell. The Octo compiler is vendored, so builds need no package downloads. In Termux: `pkg install nodejs git`.

    ./build.sh all   # targets: chip8, schip, xo and megachip
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).ch8"

Each successful build advances `BUILD_NUMBER` once and prints immutable filenames
such as `infinifarm-bN.ch8`, `infinifarm-bN.schip.ch8` and
`infinifarm-bN.xo.ch8`, and `infinifarm-bN.megachip.ch8`. An `all` build shares one number across its four targets.
Open the numbered ROM to avoid suspected same-name emulator caching. Existing
numbered ROMs are never overwritten, and failed compilation does not advance the
counter. Canonical filenames remain available for tests and packaging.
`build/latest.json` records the most recent build's numbered paths.

Cold launches display the InfiniFarm splash while preparing the farm. Simulation
starts once preparation and the five-second minimum are both complete. Initial
terrain is drawn in tall strips rather than row by row. For practical CHIP-8/SUPER-CHIP/XO simulation
speed, use 50,000–60,000 instructions/second; Octo/C-Octo presets are in `config/`.
Each ROM stays within its target instruction set and memory limits. See [startup, timing and the
InfiniPlay APK build limitation](docs/startup.md).

Controls: CHIP-8 key **5** pauses/resumes, **0** resets, and **F** toggles sound on XO-CHIP (initially muted) and Mega-Chip (initially enabled). This port concentrates on the autonomous simulation; workers are not directly steered.

## Phase 1 milestone

The original 64×32 monochrome ROM uses only original CHIP-8 instructions and fits within the 4 KiB address space. It has packed terrain, 12 worker record slots, individual targets, tunnel following, room excavation, aging, births, displaced soil, sparse-column instability, progressive cone collapses and trapped-worker excavation.

    node tests/phase1.js chip8
    node tests/runner.js chip8

The independent vendored Octo emulator tests memory accesses, both shift/load-store quirk profiles, terrain indexing, collisions, births, aging, trapped excavation and cascading collapses. A successful `xdg-open` dispatch is not evidence of correct rendering in a particular Android app. See [the source audit](docs/vmu-source-audit.md) for the simulation contract and platform adaptations.

SUPER-CHIP, XO-CHIP and Mega-Chip are functional below.

## SUPER-CHIP milestone

    ./build.sh schip
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).schip.ch8"
    node tests/phase1.js schip
    node tests/endurance.js schip

SUPER-CHIP now runs a 64×32 logical colony with 12 worker record slots and draws each cell as a 2×2 block on its 128×64 display. Its packed terrain is 256 bytes. See [resolution, spawning and scaling measurements](docs/scaling.md).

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
with 2×2 pixel scaling and capacity for 48 worker records. There is no texture. It shares
the simulation and cached-byte collapse kernel with the monochrome builds, adds
brief programmable noise effects, and starts sound muted. Native JAXE displays
the completed field at about 5.03 seconds including the splash. The current
ROM is 8,504 bytes and uses standard XO extended memory. SUPER-CHIP uses the
same reduced simulation grid.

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


## Mega-Chip milestone

    ./build.sh megachip
    xdg-open "$PWD/build/infinifarm-b$(cat BUILD_NUMBER).megachip.html"

Mega adds a 128×96 logical colony on a 256×192 color display, depth-shaded soil,
animated red ant sprites, falling-soil highlights and 63 worker slots.
It uses the tested 2× pixel-scaler approach and the shared simulation. Spawn and
despawn play short rising/falling PCM cues adapted from the VMU; F mutes them.

Use InfiniPlay's **Cadmium · Mega-Chip** profile (introduced in [commit f1cc52f](https://github.com/infiniforge/infiniplay/commit/f1cc52fe80c5967476109e83f5bc47dbe809b48e)), Cadmium's generic Mega preset,
or the self-contained local preview above. InfiniPlay's JAXE profiles cannot run Mega-Chip. Mega loads its RGB palette through
ROM instructions. Its recommended profile is 500,000 instructions/second with
50 Hz timers; the field appears at about 5.72 emulated seconds including splash.

See [Mega architecture, controls, compatibility and verification](docs/megachip.md).
The 65,024-byte ROM passed long simulation, native Cadmium RGB/PCM checks and
browser-preview harness tests. Device viewing/listening remains user-verifiable.

## Surface settling

Every successfully deposited grain starts a local collapse at its landing
column, including underground landings. Unsupported neighboring surface grains continue downhill,
producing supported slopes instead of tall vertical piles. A deposit alone
leaves the ground reference unchanged. See [the algorithm and validation](docs/surface.md).

In addition, the background surface scan checks one logical X column per
normal colony cycle. It completes one width-wide scan every 64 ticks on the
original CHIP-8 target and every 128 ticks on Mega-Chip. An unsupported topmost
soil cell starts the existing local settling path, which continues until the
affected area settles before the scan advances. SUPER-CHIP and XO-CHIP keep
their per-grain local settling path without the additional scan.

Ants' tunnel and room targets begin two cells below the first dirt in their
target column, with the shared ground value as a fallback for empty columns.
They can excavate surface dirt but do not dig open sky.

Build 24 completes each grain's vertical and diagonal fall, then triggers local
settling regardless of its depth. See [build 24 verification](docs/deposits-verification.json).

After each completed collapse row iteration that moved soil, ground is refreshed
from the first occupied terrain cell in the collapse center column, scanning
from sky downward. It does not use the collapse starting row or a deeper block
below a cavity. Deposits and rows with no soil movement leave ground unchanged;
empty columns and bottom-only shafts retain their previous value. Ant targets
and Mega's sky boundary share it.
