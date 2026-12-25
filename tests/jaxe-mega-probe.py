#!/usr/bin/env python3
"""Check a supplied JAXE core's actual output for the Mega ROM; this is a negative compatibility test."""
import ctypes as C,json,sys
from pathlib import Path
class Game(C.Structure):_fields_=[('path',C.c_char_p),('data',C.c_void_p),('size',C.c_size_t),('meta',C.c_char_p)]
class Variable(C.Structure):_fields_=[('key',C.c_char_p),('value',C.c_char_p)]
ENV=C.CFUNCTYPE(C.c_bool,C.c_uint,C.c_void_p);VIDEO=C.CFUNCTYPE(None,C.c_void_p,C.c_uint,C.c_uint,C.c_size_t);AUDIO=C.CFUNCTYPE(None,C.c_int16,C.c_int16);BATCH=C.CFUNCTYPE(C.c_size_t,C.c_void_p,C.c_size_t);POLL=C.CFUNCTYPE(None);INPUT=C.CFUNCTYPE(C.c_int16,C.c_uint,C.c_uint,C.c_uint,C.c_uint)
lib=C.CDLL(str(Path(sys.argv[1]).resolve()));lib.retro_load_game.argtypes=[C.POINTER(Game)];lib.retro_load_game.restype=C.c_bool
pixel_format=1;colors=set();dimensions=set()
@ENV
def environment(command,data):
 global pixel_format
 if command==15:
  v=C.cast(data,C.POINTER(Variable)).contents;v.value=b'50000' if v.key==b'jaxe_cpu_requency' else None;return v.value is not None
 if command==17:C.cast(data,C.POINTER(C.c_bool))[0]=False;return True
 if command==10:pixel_format=C.cast(data,C.POINTER(C.c_int))[0];return True
 return command in (3,16,18,35)
@VIDEO
def video(data,w,h,pitch):
 if not data:return
 dimensions.add((w,h));raw=C.string_at(data,pitch*h);size=4 if pixel_format==1 else 2
 for y in range(h):
  for x in range(w):colors.add(int.from_bytes(raw[y*pitch+x*size:y*pitch+(x+1)*size],'little'))
callbacks=[environment,video,AUDIO(lambda l,r:None),BATCH(lambda p,n:n),POLL(lambda:None),INPUT(lambda p,d,i,k:0)]
for name,fn in zip(('environment','video_refresh','audio_sample','audio_sample_batch','input_poll','input_state'),callbacks):getattr(lib,'retro_set_'+name)(fn)
lib.retro_init();rom=Path('infinifarm.megachip.ch8').read_bytes();buffer=C.create_string_buffer(rom);game=Game(b'infinifarm.megachip.ch8',C.cast(buffer,C.c_void_p),len(rom),None);assert lib.retro_load_game(C.byref(game))
for frame in range(120):lib.retro_run()
result=dict(core='InfiniPlay JAXE library supplied to test',rom='Mega-Chip',frames=120,outputDimensions=sorted(dimensions),distinctPixelValues=sorted(colors),allBlack=colors=={0},megaDimensionsPresent=(256,192) in dimensions)
print(json.dumps(result,indent=2));Path('build/jaxe-mega-probe.json').write_text(json.dumps(result,indent=2)+'\n');lib.retro_unload_game();lib.retro_deinit()
