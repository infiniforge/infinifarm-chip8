# InfiniFarm — CHIP-8 family

A living ant colony ported from [InfiniFarm VMU](https://github.com/infiniforge/infinifarm-vmu), using one shared Octo assembly simulation.

## Build

Requires Node.js (18+) and a POSIX shell. The Octo compiler is vendored, so builds need no package downloads. In Termux: `pkg install nodejs git`.

    ./build.sh chip8
    xdg-open "$PWD/infinifarm.ch8"

Controls: CHIP-8 key **5** pauses/resumes, **0** resets. This port concentrates on the autonomous simulation; workers are not directly steered.

## Phase 1 milestone

The original 64×32 monochrome ROM uses only original CHIP-8 instructions and fits within the 4 KiB address space. It has packed terrain, up to 16 four-byte ants, individual targets, tunnel following, room excavation, aging, births, displaced soil, sparse-column instability, progressive cone collapses and trapped-worker excavation.

    node tests/phase1.js chip8
    node tests/runner.js chip8

The independent vendored Octo emulator tests memory accesses, both shift/load-store quirk profiles, terrain indexing, collisions, births, aging, trapped excavation and cascading collapses. A successful `xdg-open` dispatch is not evidence of correct rendering in a particular Android app. See [the source audit](docs/vmu-source-audit.md) for the simulation contract and platform adaptations.

SUPER-CHIP and XO-CHIP profiles are introduced only after this milestone passes.
