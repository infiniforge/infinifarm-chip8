# XO-CHIP milestone

The XO ROM runs the shared 128×64 simulation with two display planes, four
palette indices and capacity for 48 four-byte workers. Terrain remains a
1,024-byte collision map. Rendering and sound do not consume simulation
randomness or change terrain rules. Mega-Chip remains the next phase.

## Build and run

    ./build.sh xo
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).xo.ch8"

`./build.sh all` builds the original CHIP-8, SUPER-CHIP and XO-CHIP ROMs offline
with the vendored Octo compiler. Node.js 18+ and a POSIX shell work in Termux.
The two monochrome ROMs retain the same bytes as milestone `043b2f7`.

Use an XO-CHIP interpreter with 64 KiB memory, long-I addressing, both display
planes, range register stores, programmable audio and pitch support. Use about
50,000–60,000 instructions/second, independently of the 60 Hz timers. This is
configurable interpreter throughput; XO-CHIP has no universal native CPU clock.
The supplied C-Octo preset selects 1,000 instructions per frame (60,000/second):

    octo-run infinifarm.xo.ch8 -c config/xo-c-octo.rc

Controls are CHIP-8 **5** pause/resume, **0** reset and **F** toggle sound. Sound
starts muted; its preference survives an in-ROM reset. In Octo's usual keyboard
layout those CHIP-8 keys are W, X and V. The local preview also accepts literal
5, 0 and F and provides touch buttons.

## Palette and local preview

| Plane index | Main use | RGB with JAXE Default |
| --- | --- | --- |
| 0 | Sky | `#000000` (black) |
| 1 | Ants | `#FFFFFF` (white) |
| 2 | Soil | `#AAAAAA` (light gray) |
| 3 | Tunnels | `#555555` (dark gray) |

The user's revised presentation uses solid shades with **no texture anywhere**.
This replaces the original sky-blue/brown/red palette and procedural texture
request for the current XO build. Logical terrain and ant behavior are unchanged.

The index is `plane1 + 2 × plane2`. XO instructions cannot assign RGB values.
InfiniPlay's JAXE **Default** theme already supplies these exact four shades, so
no emulator change is needed. Other fixed themes can change or hide them; retain
Default. Apply [Octo options](../config/xo-octo.json) or the
[C-Octo preset](../config/xo-c-octo.rc) in configurable emulators. The Octo fields
are `backgroundColor`, `fillColor`, `fillColor2` and `blendColor`, respectively.

Each XO build also produces a numbered preview `build/infinifarm-bN.xo.html`
and the canonical `build/infinifarm.xo.html`, embedding
the actual ROM and the vendored Octo emulator, with the exact palette:

    xdg-open "$PWD/build/infinifarm-b$(cat BUILD_NUMBER).xo.html"

It runs locally without downloads at 50,000 instructions/second with 60 Hz timers.
The sound button unlocks browser audio and sends the ROM's F key; waveform and
pitch come from executed ROM instructions. Browser scheduling and audio autoplay
rules can affect playback. The preview's DOM harness checks execution, canvas
RGBA output and controls; actual Android browser presentation and speaker output
still require user testing. Its source is `tools/xo-preview.html`; rebuilding
regenerates the embedded ROM.

## Drawing and startup

Sky, soil, tunnels and ant bodies each use one solid palette index. There is
no dithering, soil flecking or tunnel texture. Base planes are prepared directly
from logical terrain. The retained read-only lookup buffers contain flat masks,
not visual noise. A color-difference table translates changed logical bits into
the required XOR for each plane. Two cached base planes retain the terrain colors
underneath ants. A separate packed ant mask preserves white body pixels when
soil changes beneath them. A moving ant restores the exact underlying shade.

Only changed bytes and body pixels are drawn. XO uses the shared cached-byte
collapse kernel: at most eight source cells per scheduler iteration, then updates
up to four affected display bytes. Falling soil changes are visible through the
same incremental color renderer. Ant sprites remain the simulation's two-cell
head/tail bodies; larger sprites and terrain meshing belong to Mega-Chip.

Cold boot first displays the original splash, then prepares color caches and
32 two-plane tiles while leaving the splash untouched. The transition draws each
plane separately: 64 tile sprites and two ant pixels. This avoids an existing
JAXE dual-plane DXY0 row-offset quirk while remaining valid XO bytecode. It also
avoids drawing the field slowly row by row.

At 50,000 instructions/second preparation takes about 3.34 emulated seconds; the
first complete native JAXE farm appears at 5.03 seconds. At 60,000 preparation
takes about 2.78 seconds. At 1,000 instructions/second preparation takes about
167 seconds; at 200 it takes about 832 seconds. These low rates are compatible
but impractical. The five-second minimum overlaps preparation and never restarts
when preparation finishes. Reset rebuilds caches without a splash wait.

## Audio

Successful excavation, births and collapse starts can trigger sparse, short
noise bursts using the 16-byte XO waveform buffer and pitch opcodes. Excavation
and birth cues are throttled to eligible colony ticks, with at most one cue per
tick. A cue lasts two 60 Hz ticks, allowing JAXE's delayed beep activation to work.
The waveform is generated at build time and uses no runtime random decisions.
There is no soundtrack.

Muting loads a zero waveform for one timer tick. This also lets legacy JAXE clear
its beep latch: setting ST directly to zero during playback can otherwise leave
its PCM output running. Reset starts with the same silence sequence. The ROM
uses standard instructions throughout. Native tests capture PCM samples and
verify silence before unmuting and after muting again; listening quality and
volume on a device have not been verified.

## Memory and measured work

| Allocation | Bytes |
| --- | ---: |
| ROM loaded at `$0200` through `$392b` | 14,124 |
| Low scalar state and collapse scratch, `$020a`–`$022d` | 36 |
| 48 ant records | 192 |
| Logical terrain | 1,024 |
| Ant mask | 1,024 |
| Two mutable base-color planes | 2,048 |
| Startup tile buffer | 2,048 |
| Total mutable program state, including startup tiles | 6,372 |

Executable code ends at `$0f9a`; calls and jumps remain within 12-bit reach.
Read-only flat masks and color-difference tables use long-I addresses above 4 KiB.
The build checks every map boundary and allocation, executable reach and the
64 KiB limit. Tests guard code execution, mutable writes, sprite reads and stack
depth. Emulator-owned display, audio, interpreter stack and font storage are
separate from the mutable program-state total.

A fixed profile measured 134,144 instructions for 4,096 terrain reads and
632,832 for 2,048 flips including color updates. A 5,000-cycle one-worker workload
used about 5.25 million active instructions, excluding intentional timer waits.
A broad forced collapse used about 6.37 million instructions, or 127 emulated
seconds at 50,000/second. Larger collapses and dense populations remain expensive;
these figures are workload measurements, not a guaranteed frame rate. See the
machine-readable [verification report](xo-verification.json).

## Reproduce verification

    ./build.sh all
    node tests/phase1.js xo
    node tests/startup.js xo
    node tests/xo.js
    node tests/xo-capacity.js
    node tests/endurance.js xo 100000
    node tests/preview.js
    node tests/profile.js xo phase3
    python3 tests/jaxe-startup.py /path/to/libjaxe.so --xo

Both shift/load-store/logic quirk profiles passed terrain, occupancy, births,
aging, trapped excavation and 25 collapse fixtures each. Startup tests cover
five rates and both clipping profiles. The color oracle compares both display
planes, base caches and ant masks against terrain and body records. It checks
all 10,264 batches of a forced seam-crossing collapse and periodic snapshots
through a 100,000-iteration unattended run. That run observed growth and decline
and seven collapses while conserving 5,609 soil cells. A separate 10,000-iteration
48-worker fixture exercised every record and retained exact colors and soil.

Native JAXE testing executes the shipped ROM, matches all 8,192 indexed pixels
at a completed frame, observes worker movement and captures nonzero PCM only
while unmuted. Native frame callbacks can occur between an overlay update and
record packing, so transient partial frames are not treated as completed-frame
failures. These automated checks establish simulation behavior beyond assembly
and launch success; on-device visual and listening confirmation remains open.
