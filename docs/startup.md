# Splash-first startup and emulator speed

CHIP-8, SUPER-CHIP and XO show the original 48×32 InfiniFarm splash centered in the
64×32 low-resolution display. The SUPER-CHIP and XO-CHIP targets change to 128×64 only when
it is ready to draw the farm. Terrain preparation makes no display writes.

The 60 Hz delay timer is eight bits wide. Two countdown stages keep the splash
visible for at least five seconds, allowing for timer-write phase. Preparation
polls that clock as it works. If preparation takes longer, startup proceeds
immediately when preparation completes; it does not wait another five seconds.
Key 0 resets the farm directly and does not replay the cold-boot splash.

## Startup memory lifetimes

The splash bitmap occupies the terrain's initial ROM-backed storage. It is read
before preparation replaces it with the logical terrain map. All executable
startup routines remain in ordinary immutable code, separate from ant records
and terrain. Resets leave startup zero and rebuild the field without rereading
the overwritten splash bitmap.

The build checks exact terrain and ant allocation sizes, the scalar clear range,
the skipped timing marker, immutable startup routine placement and the 4 KiB
limit for monochrome targets and the 64 KiB limit for XO. CHIP-8 also has a separate four-byte collapse drawing buffer immediately
after the ant records, initialized before each use; the build checks its bounds. Emulator tests reject reentry into cold startup after simulation starts.
Explicitly parenthesized allocation expressions avoid Octo's right-to-left
arithmetic changing the intended terrain size.

## Initial drawing

Terrain is initialized sixteen bytes at a time while the splash stays visible.
At transition, the ground is drawn in tall strips (8×15 on CHIP-8, 16×16 on SUPER-CHIP) and its shaft/chamber
holes are XORed out. CHIP-8 uses 33 farm-transition draw calls instead of 193;
The earlier 128×64 simulation used 49 SUPER-CHIP calls; the current 64×32 simulation with 2× display scaling uses 41 SUPER-CHIP/XO calls. The splash itself uses 18 standard sprites.
CHIP-8 stays within its original drawing instructions; SUPER-CHIP uses its standard 16×16 sprite opcode. The bottom tile reads its zero padding from the freshly prepared sky row, before any simulation update can add soil there.

## Configurable speed

CHIP-8 does not specify a universal instruction rate. The bundled JAXE core
normally selects 1,000 instructions/second. A simulation with many terrain
reads can be slow at that deliberately limited rate even on fast hardware.
Octo's speed menu includes 1,000 cycles per 60 Hz frame (60,000 instructions per
second), and C-Octo supports the same setting. This is separate from the timer
frequency and does not change the 60 Hz minimum splash duration.

Use [Octo options](../config/octo.json) or the [C-Octo preset](../config/c-octo.rc):

    octo-run infinifarm.ch8 -c config/c-octo.rc

Sources: [Octo speed menu](https://github.com/JohnEarnest/Octo/blob/76f816c8e36891478e1caf5209d85a95d16a38dc/index.html#L37),
[C-Octo options](https://github.com/JohnEarnest/c-octo/blob/main/src/octo_emulator.h),
and [C-Octo per-program configuration](https://github.com/JohnEarnest/c-octo#running-programs).

### InfiniPlay integration

The ROM entry jump skips an eight-byte marker at file offset 2: ASCII `IFARM8`,
version byte 1, and architecture byte 0 (CHIP-8), 1 (SUPER-CHIP), or 2 (XO-CHIP).
This is ordinary skipped data, not a CPU extension. It permits a frontend to
select timing independently of the filename.

The app-owned InfiniPlay source change recognizes that marker only for its JAXE
profiles and supplies the existing `jaxe_cpu_requency=50000` option, preserving
other games' default timing and quirks. The native core's option spelling is
intentional. The local InfiniPlay debug APK was rebuilt with the matching
graphics-library revision while retaining its additional local fixes. Java policy
tests and an Android runtime probe of the packaged APK verify that these ROM
headers select 50,000 instructions/second and ordinary programs retain their
defaults. Install the rebuilt APK to apply this frontend policy; ROM files do not
change an existing frontend's clock themselves. These checks do not establish
Activity-level performance or confirm that the APK has been installed.

## Verification

The historical table below measures the earlier 128×64 SUPER-CHIP simulation.
Current scaled-build results follow it and are also in [scaling.md](scaling.md).

    node tests/startup.js chip8
    node tests/startup.js schip
    python3 tests/jaxe-startup.py /path/to/libjaxe.so

The first suite checks the exact splash pixels, absence of preparation-time
screen writes, minimum duration, immediate continuation after slow preparation,
reset safety after arbitrary previous ant-record contents, and both load/store/shift
quirk profiles at 200, 1,000, 12,000, 50,000 and 60,000 instructions/second.
The native test uses a supplied existing Libretro core, renders real frames,
compares a complete farm against logical terrain and ants, and observes worker
movement. It does not install an app or claim on-device UI validation.

Measured with `libjaxe.so` extracted from the local InfiniPlay 0.7.3 APK:

| Target | Instructions/second | Preparation ready | First complete farm |
| --- | ---: | ---: | ---: |
| CHIP-8 | 1,000 | 1.98 s | 5.55 s |
| CHIP-8 | 50,000 | 0.03 s | 5.03 s |
| SUPER-CHIP | 1,000 | 5.87 s | 6.40 s |
| SUPER-CHIP | 50,000 | 0.12 s | 5.03 s |

These are emulated frame times from the core, not Android wall-clock timings.
At the slow rate, the draw transition itself takes about half a second; at the
recommended rate it completes within a frame. Simulation memory, soil, births,
aging, collision and collapse checks remain covered by the existing suites.


## Current scaled startup

SUPER-CHIP and XO initialize a 256-byte 64×32 logical map behind the splash,
then draw the 128×64 field in 41 calls. XO clears its 256-byte logical ant mask;
there are no full-resolution color caches or startup tile buffers. Preparation
is about 0.04 seconds (SUPER-CHIP) and 0.074 seconds (XO) at 50,000 instructions
per second. Native JAXE shows the complete field at about 5.03 seconds for both.
At 1,000 instructions/second the scaled SUPER-CHIP farm completes at 5.65 seconds.
The splash minimum overlaps preparation and is not restarted afterward.

    node tests/startup.js xo
    python3 tests/jaxe-startup.py /path/to/libjaxe.so --xo

See [logical resolution and pixel-scaler verification](scaling.md).


## Mega startup

Mega renders the same source bitmap centered at 192×128 on its 256×192 display.
Its indexed splash storage becomes the persistent terrain image after the first
presentation. Preparation leaves the displayed front buffer untouched, then the
whole farm is presented in one native color sprite plus ant overlays. At the
50 Hz / 500,000-instruction profile the farm is ready around 5.72 seconds; at
250,000 it is about 11.36 seconds, with no fresh wait after preparation. The
older three target binaries remain unchanged. See [Mega verification](megachip.md).


## Current InfiniPlay build verification

The full Android/native build and packaged APK checks have now passed. InfiniPlay
provides a separate Cadmium Mega profile and a pause-menu logarithmic speed
control for all four profiles, with per-game/core preferences and restore default.
JAXE timers remain 60 Hz; Mega timers/PCM use their independent 50 Hz clock.
The earlier build limitations above record historical attempts. See
[the build-16 manifest](../releases/b16.json) for the source revisions and native
verification scope; device appearance, audible sound and UI acceptance remain
separate from a successful build or installer dispatch.
