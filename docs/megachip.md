# Mega-Chip

Mega runs the shared simulation at 128×96 logical cells and displays it at
256×192 using the measured 2× pixel-scaler approach. There is no CPU-side terrain
meshing. It adds program-selected RGB colors, depth shading, red ant sprites,
animated collapse highlights and VMU-style spawn/despawn PCM cues.

## Build and launch

    ./build.sh megachip
    xdg-open "$PWD/build/infinifarm-b$(cat BUILD_NUMBER).megachip.html"

The canonical ROM is `infinifarm.megachip.ch8`; the build also writes an immutable
`infinifarm-bN.megachip.ch8` and a self-contained numbered HTML preview.
`./build.sh all` builds all four architectures. Node.js 18+ and the vendored Octo
compiler work offline in Termux. Standard Mega native-opcode macros extend the
same assembly source; no separate simulation implementation is used.

InfiniPlay's **Cadmium · Mega-Chip** profile provides Mega color and PCM, with the
new logarithmic instruction-rate control in the pause menu. It was introduced
in [commit f1cc52f](https://github.com/infiniforge/infiniplay/commit/f1cc52fe80c5967476109e83f5bc47dbe809b48e). Its JAXE profiles do not support Mega.
Cadmium's generic Mega preset is another option; select it explicitly:

    cadmium --preset megachip --frame-rate 50 --instructions-per-frame 10000 infinifarm.megachip.ch8

The original-interpreter preset is available for short RGB/PCM checks:

    cadmium --preset rs-megachip --no-vip-mode infinifarm.megachip.ch8

Cadmium's original VIP mode deliberately includes double shifts; leave it off
for Mega. This is separate from normal CHIP-8 shift/load-store quirk testing.
The command syntax and presets come from
[Cadmium's documentation](https://github.com/gulrak/cadmium#command-line).

The local HTML preview executes the actual ROM through the vendored Octo CPU
plus an adapter for the Mega instructions this program uses. It needs no network
or emulator installation and selects 500,000 instructions/second with 50 Hz
frames/timers. Its audio button unlocks browser playback. It is a preview for
this ROM, not a general-purpose replacement for Cadmium. Android browser behavior
and speaker quality still need user confirmation.

## Controls and sound

- CHIP-8 **5** pauses/resumes.
- **0** resets without replaying the splash minimum.
- **F** toggles sound, preserving its setting through an in-ROM reset.

Mega starts with sound enabled, matching the VMU. Browser autoplay policy may
require tapping **Enable audio** first. Physical keyboard mappings in the preview
are 5, 0 and F; Cadmium also supports its configured CHIP-8 keypad mapping.

Only spawn and despawn request PCM playback. The cues adapt the VMU's existing
Timer 1 patterns: ascending reload values `$c0,$c8,$d0` for spawn, descending
`$d8,$d0,$c8` for despawn. The nominal VeMUlator clock gives approximately
2,290/2,617/3,053 Hz and 3,663/3,053/2,617 Hz. Their quarter-period duty shape,
quiet amplitude and short attacks/releases are rendered at build time as 16 kHz
unsigned 8-bit PCM. Three 56.25 ms notes make each cue about 169 ms long. These
are approximations of the VMU emulator's timing, not measured physical-VMU audio.

The ROM uses Mega's one-shot command. Mute and reset stop playback; a newer
event replaces an older voice. Audio and visual variation consume no simulation
random values.

## Simulation and drawing

The compact terrain bitmap is 1,536 bytes. Four-byte records retain targets,
age/phase and tail heading, with capacity for 63 workers: 252 record bytes fit
the shared eight-bit population/cursor scheme. Mega excavates all 15 cells in
5×3 logical rooms
to suit the larger world. The existing 3×3 birth check, 4×4 collapse trigger,
birth probability, aging, last-worker protection, soil conservation, wrapped X,
trapped excavation and progressive cone kernel remain shared. Vertical target
spacing scales by three from the original 32-row world and clamps to row 95.

Each changed logical cell updates just its four indexed framebuffer bytes.
Coordinate-derived brown shades darken with depth. Sky is light blue, tunnels
are dark brown (#3B2416), and the ROM loads its RGB palette directly; it does not depend on a
frontend's fixed themes. Ants use eight orientations and two 6×6 sprite frames
with red bodies, darker legs and brighter heads. Sprites are visual overlays;
collision still uses the original logical two-cell body. Sprite origins clamp
at the physical screen boundary. A small animated highlight marks recent falling
soil during a collapse without changing the terrain map.

Mega's clear instruction presents and clears its drawing buffer. Therefore the
ROM maintains a persistent indexed terrain image in RAM, blits it in one native
sprite, overlays ants/highlights, then presents. It presents after colony cycles
and periodically during collapse; it does not rerun terrain simulation or
recompute unchanged terrain for every output frame. This full-image native blit
is required by the target's presentation model, rather than a frontend extension.

The existing splash image is centered and scaled to 192×128 while preparation
runs invisibly. At 500,000 instructions/second the field is ready at about
5.72 emulated seconds; at 250,000 it takes about 11.36 seconds. Startup continues
as soon as preparation and the five-second minimum are complete. The entire
field appears in one native blit, rather than crawling down the display.

## Memory and compatibility

| Allocation | Bytes |
| --- | ---: |
| ROM loaded at `$0200`–`$ffff` | 65,024 |
| Low scalar state and rendering/collapse scratch | 52 |
| 63 ant records | 252 |
| Logical terrain | 1,536 |
| Persistent indexed image, reused from splash storage | 49,152 |
| Total mutable program state | 50,992 |
| Two read-only PCM payloads | 5,400 + two 6-byte headers |

Program code remains below 4 KiB for standard call/jump reach. Palette, PCM,
sprites, records and terrain follow; the indexed image starts at `$4000`. The
asset end is checked against that boundary. The current ROM uses the first
64 KiB of Mega's address space and its native 24-bit I-load format; it does not
require assets above 64 KiB. Interpreter framebuffer, stack and host PCM mixing
are additional emulator-owned memory.

Mega is neither SUPER-CHIP nor XO bytecode. It uses `0011`, `01NN`, `02NN`,
`03NN`, `04NN`, `0601`, `0700` and Mega sprite/presentation semantics. The older
three target ROMs remained byte-identical to milestone `a0fb18d` during the
Mega-only milestone. Later shared simulation changes intentionally update all
four targets.

## Verification

    node tests/mega-startup.js
    node tests/mega.js
    node tests/mega-capacity.js
    node tests/phase1.js megachip
    node tests/endurance.js megachip 100000
    node tests/mega-performance.js
    node tests/mega-preview.js
    tools/test-mega-native.sh /path/to/cadmium/source

The simulation tests exercise both normal shift/load-store quirk profiles,
terrain addressing across all six pages, population growth/decline, trapped
excavation, sparse/full-top fallback and 25 collapse fixtures per profile. The
100,000-iteration run has continuing births, aging and collapses with conserved
soil. A 63-worker fixture checks every packed record offset. Independent oracles
check all physical terrain pixels, sprite orientations/clipping and VMU cue
pitches; the preview harness also checks canvas RGB and controls.

The native test compiles Cadmium's unmodified RS-M8001 interpreter and tables
at commit `77fe529471d704bda7f9947b7619aba44719ff02`. It runs 300 scheduler
iterations, verifies conserved soil and all 49,152 RGB pixels, executes actual
spawn/despawn PCM requests and checks F mute behavior. It is independent of the
JavaScript adapter. Native tests inspect the PCM payload and playback calls;
they do not establish how speakers sound on a device.

The machine-readable [Mega report](megachip-verification.json) records ROM hashes,
startup, endurance and work counts. Long unattended tests may fast-forward only
intentional idle timer polling; simulation and drawing instructions still run,
and the report identifies those skipped polls. Build success and `xdg-open`
dispatch alone are not treated as simulation validation.

A native negative compatibility probe is available as
`python3 tests/jaxe-mega-probe.py /absolute/path/to/libjaxe.so`: the tested
InfiniPlay JAXE produced only black at 128×64 after 120 frames of this ROM.
Adding a palette to JAXE cannot supply Mega CPU/video instructions. The separate
Cadmium-backed InfiniPlay profile is implemented and passed native/packaged APK
checks. Older installed JAXE-only builds still require an app update or
the numbered HTML preview.

The recommended 500,000-instruction rate is a configurable execution ceiling,
not a claim of a single historical Mega hardware clock. RS-M8001's outer loop
counts additional ticks and yields at CLS; its tick budget is not an instruction
count. Native verification here drives the unchanged instruction engine with
counted calls and checks actual RGB/PCM output. Cadmium's complete GUI/original
outer-loop pacing has not been validated by that standalone harness.

A longer native run exposed an RS-M8001-specific limitation: its fixed 256-byte
random table correlates one-worker rejection sampling with the following birth
roll. The accepted 00/03 bytes are followed by 11/BA, neither of which passes
`&3 == 0`, so natural population growth stays locked at one ant. The 300-iteration
native RGB/PCM smoke test does not validate long-term growth in that preset.
Use Cadmium's generic `megachip` preset or the local preview for unattended
colonies. The new InfiniPlay frontend supplies standard CxNN random-byte-and-mask
semantics from a full-period source instead of that historical table, without
modifying these ROMs or upstream source files.

The build-16 [release manifest](../releases/b16.json) records exact hashes for all
four variants and the new InfiniPlay native run: 900.08 emulated seconds,
population 1–6, 24 observed increases, 21 decreases and 704 nonzero PCM batches.
These are native-core results, not Android Activity screenshots or speaker tests.


## Build 17 surface update

[Local surface settling](surface.md) uses the same compact terrain map. The
background surface scan checks one logical column per colony cycle and makes a
full pass every 128 ticks; each discovered loose surface area settles before
the scan resumes. Executable
code ended at `$0ffc` in build 17. The current build ends at `$0ed6`, leaving
298 bytes below the call/jump boundary. To fit the shared
physics, framebuffer addressing now selects one of six 16-logical-row groups
and adds the remaining row/column offset; framebuffer and asset locations are
unchanged. Rendering checks cover the 15/16 and 79/80 row boundaries.
The older verification report above describes its original milestone, not the
new surface algorithm. Fresh build 17 evidence is in [surface verification](surface-verification.json).


Build 19 historically introduced dynamic ground-relative ant targets and
suppressed local collapse for deposits below ground. That exemption was later
removed: every successful deposit now starts settling. Spawn/despawn PCM now
shares initialization code; current clips use 900 samples per note, so each
three-note cue is about 169 ms. The build 17 verification report remains
historical; see [build 19 results](targets-verification.json).


Build 20 completes [single-grain falls](surface.md) before testing the collapse
threshold. Ordinary terrain access and collapse now share the same page selector
to fit this behavior within 12-bit code reach. Map, assets and framebuffer
locations remain unchanged; the selector preserves the terrain mask and restores
the requested byte offset for cached-byte writes. See [build 20 verification](drops-verification.json).



## Current surface and sky behavior

See [the complete ground/deposition rules](surface.md). After each completed collapse row iteration that moved soil, the shared ground
reference becomes the first dirt cell below sky at the collapse center. Worker
targets follow the first dirt cell in their target column, with the shared
reference plus two as the empty-column fallback. A grain finishes its own
vertical/diagonal fall, then always triggers local settling. Underground landings
are included; the old ground-level exemption is removed. Mega's blue/dark-brown empty-space
boundary follows the same reference, refreshing only the intervening row band.

Unused monochrome overlay and XO scratch fields are omitted on Mega. The low
state is 52 bytes; executable code ends at `$0ed6`, with 298 bytes of headroom.
Framebuffer addressing retains six 16-logical-row groups, adding `255 + 255 + 2`
per row within the group. Reduced texture arithmetic preserves the same low two
color bits. Current preparation/first-farm timing is 5.98/6.02 simulated seconds
at 500,000 instructions/second. Earlier timings above describe older builds.
[Current verification](deposits-verification.json) records the current ROM hashes.
