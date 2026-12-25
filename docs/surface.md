# Surface settling — build 17

Excavation still transfers exactly one soil cell from the worker's source to an
unoccupied surface landing. The landing column is scanned from row zero to its
first solid cell; an empty column returns HEIGHT and accepts a bottom-row grain.
The original GROUND constant remains the initial fill/rendering horizon.
`ground-level` is the current focused column's terrain height, not a global mean.

From build 19, only a deposited pixel at or above the current ground-level
reference triggers this pass. A pixel strictly below it (larger Y) is deposited
normally without changing that reference or starting collapse. This guard applies
to a new deposition; an active surface collapse can still continue downhill.

For a qualifying deposition, workers pause and the existing cached-byte collapse kernel
runs locally at that x-coordinate. Its exclusive floor is two rows below the new
grain, clipped at HEIGHT. This is necessary because the fixed cone narrows
downward: a one-row depth would exclude diagonal destinations. Local sweeps stop
at the triggering surface rather than revisiting all the empty sky above it.

After settling, the focused height is recomputed. A surface-triggered pass also
checks its left/right neighbors, one column per scheduler iteration. If a top
grain can move down or diagonally down, another local cone starts there. This
allows a grain to continue into a lower valley across multiple cones. Horizontal
neighbors wrap; bottom-row grains never read below the map. Each move lowers a
grain, and normal cave-in triggers retain their original wider scan. A newly
queued surface collapse cannot be overwritten by the same tick's habitat check.

This is terrain physics, independent of rendering. It does not change textures,
collision sizes, room sizes, population caps or architecture instruction sets.
The three scalar bytes are cleared with other simulation state on reset.

## Verification

Run `node tests/surface.js TARGET` and `node tests/phase1.js TARGET` for chip8,
schip, xo and megachip. The focused tests use real ROM instructions with both
shift/load-store quirk profiles: terrain-derived height, refresh after ordinary
collapse, 72 repeated deposits, supported one-cell slopes, wraparound edges,
empty/bottom columns, downhill continuation, termination and soil conservation.
The fixtures bypass only random landing-column selection to target each case.

Build 17 ROM sizes are 3,415 / 3,466 / 4,414 / 65,024 bytes respectively. Both
monochrome targets remain within the original 4 KiB address space; all executable
code remains below the 12-bit jump/call boundary. Mega now uses six 16-row
framebuffer base groups to recover instruction space without moving assets.

The first three targets also pass 100,000 scheduler iterations each, with births,
aging, conserved soil, no stagnant samples and exact display checks. Mega passes
RGB/page-seam, sprite-boundary, PCM/mute/reset and 63-worker capacity checks.

The native InfiniPlay Mega run covers 45,004 frames (900.08 simulated seconds) at
a 500,000-instruction ceiling and 50 Hz. Seed 731 reaches 1–7 workers with 22
increases and 21 decreases, conserved 8,417 soil cells at completed operation
boundaries, 45 colors and nonzero PCM. Sampling can interrupt a grain transfer;
the harness allows it to finish before asserting conservation. No core shutdown
occurred. These are actual native-core checks, not confirmation of Android UI
rendering or speaker quality. [Machine-readable evidence](surface-verification.json)
records the tested ROM hashes.


## Dynamic worker targets — build 19

The shallowest tunnel/room target is now `max(0, ground-level - 2)`. The packed
record's depth nibble retains its two-cell spacing on the 32-row targets and
six-cell spacing on Mega; targets are clamped to the last logical row. Targets
are decoded on each update, so existing workers follow the refreshed reference.
Room dimensions and movement rules are unchanged. This uses the shared focused
column reference, not a separate height measurement at each target X coordinate.

`node tests/targets.js TARGET` checks all 255 valid packed target values at eight
ground heights for each quirk profile (2,040 cases per profile), horizontal
wrapping, register preservation and target refresh after an actual collapse.
The surface suite checks landings above, exactly at and below ground level,
including the bottom row, preserving soil and the reference when gravity skips.
Build 19 verification is recorded separately in [targets-verification.json](targets-verification.json);
the build 17 report above remains historical.


Build 19 native Mega validation completed 45,000 frames (15 simulated minutes)
with 8,417 soil cells conserved, 25 population increases and 25 decreases,
1–7 workers, 45 colors, nonzero PCM and no core shutdown. CHIP-8, SUPER-CHIP
and XO each pass 100,000-iteration endurance runs and both quirk profiles of
the 25-collapse simulation suite. These checks do not replace device viewing.
