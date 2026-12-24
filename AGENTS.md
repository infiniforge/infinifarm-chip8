# InfiniFarm — CHIP-8 Family Port

## Repository initialization

- Begin in the existing "infinifarm-vmu" repository.
- Inspect the complete source tree, documentation, simulation algorithms, memory layout and existing agent instructions.
- Create a new public GitHub repository named "infinifarm-chip8" under the "infiniforge" organization.
- Clone the new repository and change the working directory to it.
- Preserve the original VMU repository without modification.
- Maintain this document as "AGENTS.md" in the new repository.

## Architecture

Maintain a single shared codebase targeting:

- CHIP-8: 64×32, monochrome.
- SUPER-CHIP: 128×64, monochrome.
- XO-CHIP: 128×64, four colors.

Use Octo assembly or another suitable assembler supporting all three architectures. Ensure the build toolchain works within Termux.

Share simulation logic wherever possible. Isolate architecture-specific rendering, audio, memory access and initialization. Use build-time configuration for resolution, population limits and architectural capabilities.

## Phase 1 — Original CHIP-8

Implement the original monochrome CHIP-8 version first.

Faithfully port the existing VMU simulation, including:

- Autonomous ants with individual targets.
- Existing tunnel-following and excavation algorithms.
- Room creation.
- Population management and aging.
- Displaced soil accumulation.
- Structural instability and collapse detection.
- Progressive collapse propagation.
- Excavation by trapped ants.
- Long-term emergent colony behavior.

Treat the existing VMU implementation as the authoritative simulation specification.

Optimize for the original CHIP-8 instruction set, memory limits and practical interpreter speeds. Avoid relying on SUPER-CHIP or XO-CHIP extensions.

Use compact bit-packed terrain storage and ant records. Prefer incremental rendering and bounded simulation work per iteration.

Build the ROM and launch it using:

    xdg-open <rom-path>

Verify that the simulation functions correctly and remains interesting over extended periods. Where possible, use automated emulator tests to validate behavior.

Do not proceed to the next phase until the original CHIP-8 implementation is functional.

## Phase 2 — SUPER-CHIP

Extend the shared implementation to support the 128×64 monochrome display.

- Increase the simulation area and population capacity appropriately.
- Preserve the proportions and behavior of the original simulation.
- Optimize terrain scanning and collapse propagation for the larger environment.
- Avoid unnecessary duplication of simulation code.
- Remain within SUPER-CHIP memory constraints.

Build, test and launch the ROM using "xdg-open".

## Phase 3 — XO-CHIP

Extend the implementation to support the two display planes and four-color rendering of XO-CHIP.

### Color palette

| Index | Purpose | Suggested RGB |
| --- | --- | --- |
| 0 | Empty space above ground | "#87CEEB" |
| 1 | Excavated tunnels and underground cavities | "#000000" |
| 2 | Soil | "#96643C" |
| 3 | Ants | "#E53935" |

Configure the palette through supported emulator configuration or ROM metadata. Document the required palette because XO-CHIP ROM instructions cannot directly assign arbitrary RGB values.

### Terrain appearance

Take advantage of the additional visual capabilities:

- Texture soil using procedural dithering and irregular patterns.
- Introduce subtle underground texture without obscuring tunnels.
- Keep ants visually distinguishable from the environment.
- Make falling debris and collapse events visually apparent.
- Avoid unnecessary bitmap assets.
- Keep visual texture independent of the logical terrain map so it cannot interfere with simulation behavior.

### Audio

Use XO-CHIP's programmable waveform buffer and pitch control for procedural sound effects.

Consider subtle excavation sounds, ant activity and collapse effects. Preserve the quiet, ambient nature of the simulation.

Include a mute option.

## Testing and optimization

For every target:

- Verify instruction-set compatibility.
- Verify memory bounds.
- Test extended unattended simulations.
- Test population growth and decline.
- Test large and cascading collapses.
- Verify that ants can excavate themselves out of collapsed areas.
- Avoid permanent simulation deadlocks.
- Measure ROM size, working memory and approximate instruction throughput.
- Build and launch the resulting ROM using "xdg-open".

Do not mistake a successful build or launch for successful simulation testing. Report any functionality that cannot be verified.

## Deliverables

Produce three independently runnable ROMs:

- "infinifarm.ch8"
- "infinifarm.schip.ch8"
- "infinifarm.xo.ch8"

Provide a unified build script supporting individual targets and building all targets together.

Document the architecture, build instructions, controls, memory requirements, emulator compatibility and XO-CHIP palette configuration.

Commit functional milestones individually and push the completed implementation to the public repository.

## Design philosophy

InfiniFarm is a living simulation, not a scripted animation.

Prioritize emergent behavior, computational efficiency, long-term sustainability and visual interest. Respect the constraints of each architecture rather than circumventing them through nonstandard emulator features.

The simulation should remain recognizable as InfiniFarm across every supported architecture.
