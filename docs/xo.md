# XO-CHIP milestone

The XO ROM runs the shared 64×32 simulation, rendered at 128×64 with two display planes, four
palette indices and capacity for 48 four-byte worker records. Terrain remains a
256-byte collision map. Rendering and sound do not consume simulation
randomness or change terrain rules. Mega-Chip is implemented separately; see [its notes](megachip.md).

## Build and run

    ./build.sh xo
    xdg-open "$PWD/infinifarm-b$(cat BUILD_NUMBER).xo.ch8"

`./build.sh all` builds the original CHIP-8, SUPER-CHIP and XO-CHIP ROMs offline
with the vendored Octo compiler. Node.js 18+ and a POSIX shell work in Termux.
The original CHIP-8 remains 64×32; SUPER-CHIP shares that logical grid and uses
2× display scaling. See [the scaling decision](scaling.md).

Use an XO-CHIP interpreter with 64 KiB memory, long-I addressing, both display
planes, programmable audio and pitch support. Use about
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
request for the current XO build. XO's visual presentation does not alter the
logical terrain map.

XO renders empty cells above the live shared `ground-level` as black and empty
cells at or below it as dark gray. Soil is light gray on either side of the
boundary, and ant pixels are white. Terrain updates choose the changed plane
from the cell's side of `ground-level`; ant overlays choose the plane needed to
keep the visible ant white over either sky or tunnel. This reference changes
only after moved collapse rows and does not alter collision terrain.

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
no dithering, soil flecking or tunnel texture. Each logical cell becomes a 2×2
physical block. The cached-byte collapse kernel handles at most eight source
cells per scheduler iteration; a 16-entry nibble table expands changed bits into
two 8×2 sprites. A logical ant mask suppresses terrain changes beneath a white
body, and the logical terrain supplies its restored shade when the ant moves.
No full-resolution base-color caches or startup tiles are needed.

The original splash remains visible during preparation and for at least five
seconds. The farm transition uses 41 sprite calls: batched ground strips,
scaled shaft/chamber holes and two scaled ant body cells. Drawing each selected
plane independently avoids JAXE's large dual-plane sprite quirk. At 50,000
instructions/second preparation takes about 0.074 emulated seconds, and the
complete native JAXE farm appears at 5.03 seconds. Reset rebuilds the farm without
a fresh splash wait. See [startup details](startup.md).

A tested neighbor-aware smoothing prototype was too slow; the shipping renderer
uses pixel scaling. The measured decision and pending Mega-Chip policy are in
[scaling.md](scaling.md).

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
| ROM loaded at `$0200` through `$2327` | 8,504 |
| Low scalar state, rendering/collapse scratch and alignment | 54 |
| 48 ant records | 192 |
| Logical terrain | 256 |
| Logical ant mask | 256 |
| Total mutable program state | 758 |

Build 100 executable code ends at `$0f12`; calls and jumps remain within 12-bit reach.
The build checks map and ant allocations, executable reach and the 64 KiB limit.
Tests guard writes, reads, instruction compatibility and stack depth. The mutable
state total excludes emulator-owned display, interpreter, font and stack storage.

The fixed room-collapse fixture uses 78,927 instructions (1.58 seconds at 50,000
instructions/second); a broad fixed collapse uses 566,025 (11.32 seconds). These
are workload measurements, not guaranteed frame rates. See the machine-readable
[verification report](xo-verification.json) and [scaling comparison](scaling-performance.json).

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

Both shift/load-store/logic profiles pass terrain, occupancy, births, aging,
trapped excavation and 25 collapse fixtures each. Startup tests cover five rates
and both clipping profiles. An independent oracle compares all 8,192 physical
pixels and the logical ant mask against terrain and body records, including every
batch of a forced seam-crossing collapse. The 100,000-iteration seed-731 run
observed 34 births, 30 retirements and 40 collapses while conserving 1,393 soil
cells. That is historical build-24 data. Build 100's seed-731 run observed 9
births and 9 retirements over 100,000 scheduler iterations. A separate
10,000-iteration 48-worker fixture exercises every record.

Native JAXE testing matches completed physical frames, observes worker movement
and captures nonzero PCM only while unmuted. Native frame callbacks can occur
between an overlay update and record packing, so partial update frames are not
treated as completed-frame failures. Device viewing and listening confirmation
remains necessary.
