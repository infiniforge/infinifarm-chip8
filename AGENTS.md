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

# Phase 4 — Mega-Chip

Extend the existing "infinifarm-chip8" repository with a fourth architecture target: Mega-Chip (MEGACHIP-8).

Continue using the shared simulation codebase. Implement architecture-specific rendering, audio and extended memory addressing as necessary. Do not regress compatibility with the existing three targets.

## Simulation and rendering

Use the native 256×192 resolution with a logical simulation grid of 128×96. Each logical terrain cell should occupy 2×2 physical pixels.

Keep the logical terrain representation compact and independent of rendering.

Implement a neighborhood-aware terrain meshing algorithm:

- Examine adjacent and diagonal terrain cells.
- Round exposed corners by selectively removing or recoloring physical pixels.
- Smooth transitions between soil and excavated areas.
- Introduce organic curves and irregularities along tunnel walls.
- Avoid making tunnels look like rigid, rectangular pixel grids.
- Update affected neighboring cells whenever terrain changes.

These visual enhancements must not affect collision detection, excavation or structural stability.

## Color and texture

Take advantage of Mega-Chip's 256-color palette.

- Light blue sky.
- Medium brown soil with procedurally generated tonal variations.
- Black tunnel interiors with subtle shading along their edges.
- Darker soil at greater depths.
- Red ants with sufficient contrast against the environment.
- Animated loose soil and falling debris during collapses.

Use deterministic coordinate-based texture generation where practical to avoid storing unnecessary texture data.

## Ant sprites

Replace single-pixel ant representations with small, recognizable sprites.

- Represent the head, thorax and abdomen where resolution permits.
- Orient sprites according to movement direction.
- Consider 4×4 or 6×6 pixel sprites.
- Animate movement and excavation where practical.
- Keep sprite dimensions independent of logical collision dimensions.
- Ensure ants remain visually distinguishable when passing one another.

## Audio

Utilize Mega-Chip's PCM audio capabilities for subtle procedural or compact sampled sound effects. Include a mute option.

## Performance

Take advantage of the expanded address space while respecting practical emulator execution speeds.

- Scale the population appropriately for the logical simulation area.
- Use dirty-region tracking and batched rendering where supported.
- Avoid repeatedly processing unchanged terrain.
- Preserve the emergent behavior and long-term sustainability of the original simulation.

## Build and verification

Identify a suitable assembler and emulator supporting Mega-Chip extensions. Extend the existing build system rather than creating an independent project.

Produce "infinifarm.megachip.ch8".

Build, test and launch using "xdg-open". Verify actual simulation behavior, terrain meshing, sprite rendering, audio and long-term stability.

Update the repository documentation and AGENTS.md. Commit and push the completed implementation.

## Startup and practical speed

All completed ROM targets must show the existing InfiniFarm splash image first.
Prepare terrain and other required state while the splash remains visible.
Begin the simulation as soon as preparation is complete and the splash has been
visible for at least five seconds, using the architecture timer (60 Hz for the
first three targets, 50 Hz for Mega); do not add a fresh
five-second wait after preparation. Batch the initial field drawing so it does
not visibly crawl row by row. Keep emulator speeds within ranges supported by
established CHIP-8 emulators, and test the slow default rate as well as the
recommended rate. Do not introduce an InfiniPlay-only instruction or memory
extension to improve speed.


## Implemented milestones and compatibility constraints

CHIP-8, SUPER-CHIP, XO-CHIP and Mega-Chip are implemented in `src/farm.8o` and built by
`./build.sh all`. Preserve the monochrome ROM bytes
when a change affects only XO. See `docs/xo.md` for tested behavior, memory layout,
palette presets and the native JAXE sprite/audio compatibility sequences.
XO uses independent logical terrain and a packed logical ant mask;
texture and sound must not consume simulation randomness. Sound starts muted,
with F toggling and preserving its preference across in-ROM resets. Test exact
colors, full population, long simulations and actual native-core behavior before
claiming compatibility. `build/infinifarm.xo.html` is regenerated by XO builds
and provides an exact-palette local preview of the actual ROM.


### Revised XO presentation

The latest user instruction overrides the Phase 3 texture and RGB palette above
for the current XO build: **no texture anywhere**, black sky, solid dark-gray
tunnels, solid light-gray soil and white ants. Match JAXE's existing Default theme
using indices 0 (sky), 1 (ants), 2 (soil), 3 (tunnels). Octo/C-Octo presets and the
local preview must agree. Keep simulation and the two monochrome ROMs unchanged.
Mega color/sprites/PCM are implemented below; meshing was replaced by the user-approved pixel-scaler fallback.


### Numbered build artifacts

Every successful build invocation advances `BUILD_NUMBER` once. All selected
targets share that number and emit immutable `infinifarm-bN[.schip|.xo|.megachip].ch8`
filenames alongside canonical ROMs used by existing tests. Always launch the
numbered artifact; `build/latest.json` records its path. Never overwrite previous
numbered ROMs. Numbering must not change ROM bytes or consume a number on failed
compilation. XO previews also have a numbered filename. Suspected same-name ROM
caching is recorded in InfiniPlay's roadmap; do not implement its fix here.


### Revised logical resolution and scaling

The user requested a 64×32 simulation for **both SUPER-CHIP and XO-CHIP**, rendered
at 128×64. Room geometry and birth/aging probabilities remain in logical cells;
population caps stay 32 and 48. Original CHIP-8 remains unchanged. A ROM-side
neighbor-aware smoother was tested but made a large collapse about 21× slower
than pixel scaling and exceeded SUPER-CHIP's 4 KiB budget. Use the requested fast
2× pixel-scaler fallback; do not claim the shipping renderer smooths edges.
No texture is added. See `docs/scaling.md` and its measured report.

Mega-Chip uses pixel scaling; require fresh performance evidence before
reintroducing terrain smoothing. Its logical/display grids are 128×96/256×192.

The checkout now resides at `~/Projects/infinifarm-chip8`, moved intact from the
Termux temporary directory at the user's request. Continue work from this tree.


### Mega implementation and sound clarification

Mega uses native palette/sprite/PCM instructions, a 1,536-byte logical map,
63 four-byte workers and a persistent indexed 256×192 terrain image. Rooms are
5×3 logical cells for this larger world. Eight sprite directions and two 6×6
frames are separate from the two-cell collision body. Preserve the previous
three ROM bytes for Mega-only changes. Mega starts sound enabled, with F mute
preserved across reset. **Only spawn and despawn cues are requested; no win tone.**
PCM adapts the original VMU's ascending/descending Timer 1 patterns. Explicitly
stop voices for legacy one-shot compatibility, including on pause/mute/reset.

InfiniPlay's JAXE has no Mega support; do not claim a JAXE launch tests Mega.
Use Cadmium generic Mega or the numbered local Mega HTML preview. Bare
RS-M8001 has a correlated 256-byte random table that locks natural births at one
worker; its native harness verifies RGB/PCM/ISA smoke behavior, not long-term
population growth. A frontend with a full-period CxNN source avoids this lock. Target timing
is 50 Hz and a recommended configurable ceiling of 500,000 instructions/second
(10,000 per frame). Do not equate this with one historical hardware clock or
RS-M8001 outer-loop tick counts. Test color pixels, PCM payloads, mute, full record
capacity, page bounds, trapped excavation, collapses and long-term growth/aging.
See `docs/megachip.md` for current memory layout, evidence and limitations.


### Build 16 publication

`releases/b16.json` and `releases/b16.sha256` record the four immutable release
artifacts published for build 16. Keep those files immutable; subsequent changes
advance the build number normally.
InfiniPlay now has a separate Cadmium Mega frontend and a logarithmic speed
control for all four profiles; JAXE itself still has no Mega instructions.
The new frontend supplies a full-period random source, and native tests verify
natural population growth/aging and PCM over 15 emulated minutes. Keep native
checks distinct from on-device acceptance.


### Settling deposited soil (build 17)

The user requested terrain-derived ground height after collapse and a local
collapse at each newly deposited grain's column. This overrides the original
VMU's unrelaxed top deposition. Keep the shared gravity/conservation kernel.
`ground-level` caches the focused column's first solid cell (HEIGHT if empty),
not a global average or the original GROUND rendering horizon. Refresh it after
every completed collapse. Local cones extend two rows below the new grain so
diagonal falls fit the existing narrowing cone; follow unsupported neighboring
surface grains downhill. Bound work between input polls, handle empty/bottom
columns and horizontal wrapping, and conserve soil. Run `tests/surface.js` for
all targets plus the simulation/rendering suites. The user explicitly requested
opening the numbered Mega ROM with `xdg-open` when this change is complete.


### Dynamic ant targets and below-ground deposits (build 19)

Ants' tunnel/room target depth begins at `max(0, ground-level - 2)` rather than
initial GROUND, preserving the existing depth spacing and bottom clamp. This
uses the same settled focused-column reference described above. Recompute target
coordinates from packed records on every update so existing targets follow it.
The user clarified this applies to ants' tunnels and rooms, not a pile-height cap.
If a deposited pixel lands strictly below the current ground-level reference
(larger Y), transfer the soil normally but do not trigger a collapse or replace
that reference. Equal-height or higher landings still trigger local settling.
Keep downhill continuation of an already active surface collapse intact.
Verify both boundaries with `tests/surface.js` and dynamic targets with
`tests/targets.js` on all four architectures.


### Complete each grain's fall before collapse decisions (build 23)

Device testing found that deposits appeared to stop at ground level. The old
single-grain path stopped at the first vertical support, leaving diagonal
movement to the terrain-collapse pass. Resolve the grain's own gravity first:
prefer empty space below, then try both downward diagonals in random order,
wrap horizontal edges, and stop at support or the bottom. Only then compare its
final Y with ground-level to decide whether to queue a local collapse. An
underground landing must change only the source and final destination cells,
conserve soil and preserve the ground reference. Run `tests/drops.js` on all
four targets; retain the surface/target and simulation suites. Mega shares its
page-address helper between ordinary map access and collapse, preserving V1
and returning the byte offset in V2; verify every terrain page and both I quirks.


### Ground reference and blue-sky boundary (build 23)

The user clarified that ground level is updated from the **lowest landing point
of the completed collapse only if its Y is less than the current ground level**.
This overrides the earlier focused-column height rule. Accumulate the maximum
landing Y across all sweeps and continuation cones, include the deposited grain,
and commit `min(old ground, deepest landing)` only when the operation completes.
An ordinary collapse with no moved grain leaves the reference unchanged. Keep
that reference separate from per-column surface probes and the local scan bound.
Ant targets still start at ground minus two; below-ground final deposits still
skip the collapse trigger. Mega's blue/black empty-space boundary uses this same
reference. Repaint only rows between the previous and new boundary, polling
controls during repaint; do not change logical terrain. `tests/ground.js` covers
multi-sweep depth, monotonic reference, pixels on both sides of the shared sky
boundary and target recovery when an occupied deposit rejects excavation.


Mega now omits unused monochrome overlay state and XO color scratch, allowing
six 16-row framebuffer groups to remain in the final build. Keep controls polled
during the sky row-band refresh. The low Mega state is 52 bytes; code ends at
`$0ffa`. Do not reintroduce unused fields without checking 12-bit code reach.


### Every deposit triggers settling (build 24)

The user removed the below-ground exemption. After every successful completed
grain fall/transfer, queue the local collapse unconditionally, including at
underground landings. This overrides all earlier instructions to suppress that
trigger below ground. Keep the build-23 deepest-landing ground update, ant target
offset, sky boundary and occupied-landing rejection/recovery rules. Test below,
at and above ground; underground settling must conserve soil, terminate and
leave ground unchanged when its deepest landing is below the reference.
