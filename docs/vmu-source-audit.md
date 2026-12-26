# VMU source audit and port contract

Authoritative source: infiniforge/infinifarm-vmu at commit `a1c7df764b354c0fc0b31d8f5eaaabd86cf1c7ed` (`colony.s`, build 65). The original checkout is read-only throughout this port.

The tree contains one LC8670 assembly program, build counter/script, README/status notes, three focused C++ emulator fixtures with Python assembly wrappers, a legacy full-simulation fixture/runner, font source/binary/instructions, and splash/menu image and bitmap assets. No AGENTS.md was present in the source checkout or its parent hierarchy. The fonts and VMU menu assets are not used by this simulation port; the original splash bitmap is reused at cold startup. The test fixtures establish useful independent invariants; they are not a second simulation implementation.

## Rules retained

- `targetbrain`, `axisroute`, `choose_step`, `advance`: each worker keeps a coarse target; use shortest wrapped X displacement; prefer an open X step, then Y; otherwise dig along a 16-way bearing. Odd bearings use a 2/5 diagonal cadence. Near-target workers clear a 3×2 chamber (5×3 on Mega) before replacing the target.
- `dig_preserve`, `dig_ready`, `dig`: one excavation per worker per four colony ticks, staggered by record. A removed soil cell is deposited in an open top column, falling to the first support. Reject body/source landings. If no top opening exists, request sparse-column collapse rather than destroy soil.
- `habitat`, `room`, `room4`: every fourth colony cycle samples a random worker. An empty wrapped 4×4 region starts collapse. Otherwise an empty 3×3 region may hatch a worker if both cells are free, with a one-in-four probability and a population cap.
- Aging advances two age bits with approximately 1/256 probability per worker update. Retired records are compacted using the last worker. The last worker cannot age out.
- `collapse_sparse`, `sandreset`, `sand`, `landing`: freeze ants, use a fixed inverted cone, scan source rows bottom-up, constrain destinations to the cone, prefer vertical falls over random diagonals, repeat until no movement. Subsequent sweeps start above the deepest changed destination. Never address a destination below the bottom display row.
- Autonomous workers attempt to clear their buried body cells after a collapse. Excavation and collapse conserve soil exactly.

## Requested surface-physics revision (build 17)

New surface deposits now trigger local gravity and downhill continuation using
the same collapse kernel. After any collapse, the focused column's actual ground
height is recomputed from terrain. Build 19 moves ant tunnel/room targets to
that height minus two (clamped to zero) and skips the deposition-triggered
collapse for pixels landing below that reference. These are intentional user-requested changes
to the VMU rules above; they do not alter the VMU repository. Build 20 resolves
each deposited grain's vertical/diagonal fall before applying that threshold,
so it can reach an underground shaft bottom without collapsing other terrain. See
[surface settling](surface.md).

## Platform adaptations

The VMU uses its LCD as terrain, 64 scalar scratch bytes, 84 ant bytes at bank-1 $40–$93, row caches at $94–$a5, and BIOS flash staging at $7c–$ff. CHIP-8 has no framebuffer read instruction or VMU flash BIOS. This port uses an independent packed terrain bitmap and four-byte records `[x,y,age/phase/tail,target]`, with XOR overlays for monochrome displays. Ant rendering updates the body difference: a stationary worker needs no drawing, and an adjacent move changes only its old tail and new head. Falling grains use a two-row sprite, with individual points at the horizontal seam for clipping compatibility. Simulation scratch and terrain never alias executable instructions.

The 64×32 world widens the original 48×32 world. The original three targets simulate 64×32 logical cells. Mega simulates 128×96 and displays 256×192 with 2× scaling; it expands near-target rooms to 5×3 logical cells for the larger world. SUPER-CHIP and XO draw those cells at 128×64 using exact 2×2 blocks, so chamber, ant and birth-room proportions agree across targets. The larger-display targets have their own worker record capacities. See [the resolution and spawning measurements](scaling.md). Original 16-way headings are derived on demand; the stored state retains two age bits, three fractional-phase bits and three tail-direction bits.

Each iteration schedules one worker update, a cached-byte chunk of at most eight source cells. An aligned empty source byte may skip eight cells in one call. Full-top scans process one column per iteration. This bounds expensive terrain work and avoids the VMU's all-workers-per-frame deadline and birth-throttle mechanism. A rejected soil landing defers excavation until the next eligible tick, instead of an unbounded retry loop. Classic CHIP-8 has no equivalent VMU save slots or exit-save BIOS; persistence is left to emulator save states. Direct worker steering and VMU menu/audio assets are outside this autonomous-port UI. The original splash bitmap is reused at cold startup.

The progressive collapse follows the same cone and soil-conservation rules. All targets cache one source byte and three neighboring bytes from the row below. CHIP-8 flushes each chunk before returning to the scheduler and renders byte differences through a separate four-byte scratch area. Its original scan order and random choices are preserved. Exact random paths and settling arrangements need not match the VMU: native CHIP-8 randomness and a wider world change the sequence of random decisions. The logical rules, not VMU addresses or instruction scheduling, are the port specification.


## Splash startup

The VMU splash bitmap is reused without modifying the VMU checkout. Its bitmap storage is reclaimed as terrain data after its final use; all
executable startup routines remain in immutable code; see [startup memory lifetimes](startup.md). The normal
runtime code, active ant records and terrain do not alias. Scalar state is
cleared explicitly, and births initialize all four bytes of each new record.


## XO rendering isolation

XO retains the packed logical terrain and four-byte records, with a 48-worker
limit. A 16-entry byte-expansion table and a 256-byte logical ant overlay mask
supply four-shade 2× rendering without affecting collision
or structural rules. The revised XO presentation has no texture: black sky, dark-gray
tunnels, light-gray soil and white ants using JAXE Default. Color updates restore the exact underlying terrain when
ants move or retire. Waveform/pitch cues do not consume simulation randomness.
See [the XO memory and verification details](xo.md).


## Mega extension

Mega shares packed records, soil conservation and the cached-byte collapse
kernel, adding six terrain pages and a 49,152-byte indexed drawing image.
Native RGB sprites and a palette provide the color output; visual variation
never feeds terrain decisions. Its PCM cues adapt the VMU's existing birth/death
Timer 1 reload sequences. Spawn/despawn are the only Mega sound events. See
[the Mega implementation and independent native checks](megachip.md).


## Current behavior in the CHIP-8 family port

The current port updates ground after each completed collapse row iteration
that moved soil. It scans the collapse-center column from top to bottom and
uses the first occupied cell. Empty columns and bottom-only columns retain the
previous value. Every successfully deposited grain falls to support and starts
local settling, including underground landings; the deposit itself does not
change ground. Worker targets follow the first dirt cell in their own column,
with the shared ground plus two as the empty-column fallback. See
[the engine behavior guide](engine.md) and [surface details](surface.md).

The original VMU checkout remains unchanged.
