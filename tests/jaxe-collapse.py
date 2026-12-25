#!/usr/bin/env python3
"""Measure collapse in an existing JAXE core using standard CHIP-8 test code.

A harness in unused 4 KiB RAM draws a fixture, invokes the ROM's normal collapse
scheduler, and stops before worker simulation resumes. ROM files are unchanged.
Times are emulated 60 Hz frame counts, not Android Activity wall-clock timings.
"""
import argparse,ctypes as C,json
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('core',type=Path);p.add_argument('baseline',type=Path);args=p.parse_args()
class Game(C.Structure):_fields_=[('path',C.c_char_p),('data',C.c_void_p),('size',C.c_size_t),('meta',C.c_char_p)]
class Variable(C.Structure):_fields_=[('key',C.c_char_p),('value',C.c_char_p)]
ENV=C.CFUNCTYPE(C.c_bool,C.c_uint,C.c_void_p);VIDEO=C.CFUNCTYPE(None,C.c_void_p,C.c_uint,C.c_uint,C.c_size_t)
AUDIO=C.CFUNCTYPE(None,C.c_int16,C.c_int16);BATCH=C.CFUNCTYPE(C.c_size_t,C.c_void_p,C.c_size_t)
POLL=C.CFUNCTYPE(None);INPUT=C.CFUNCTYPE(C.c_int16,C.c_uint,C.c_uint,C.c_uint,C.c_uint)
lib=C.CDLL(str(args.core.resolve()));libc=C.CDLL('libc.so');libc.srand.argtypes=[C.c_uint]
lib.retro_load_game.argtypes=[C.POINTER(Game)];lib.retro_load_game.restype=C.c_bool
lib.retro_get_memory_data.argtypes=[C.c_uint];lib.retro_get_memory_data.restype=C.c_void_p
lib.retro_get_memory_size.argtypes=[C.c_uint];lib.retro_get_memory_size.restype=C.c_size_t
values={b'jaxe_cpu_requency':b'50000'}
scenes=[
 ('large random cone',31,32,False,lambda x,y:((x*37+y*91+(x^y)*13)&255)<160),
 ('room cave-in',19,32,False,lambda x,y:y>=10 and not(30<=x<=34 and 14<=y<=17)),
 ('broad cavity',25,32,False,lambda x,y:y>=10 and not(10<=x<=54 and 14<=y<=20)),
 ('full-top sparse fallback',31,32,True,lambda x,y:not(x==10 and y>10))]

def run(folder,scene):
 name,floor,center,sparse,fn=scene;cfg=json.loads((folder/'chip8.json').read_text());labels=cfg['labels']
 assert cfg['end']<0xeff,'Test harness needs unused memory below 4 KiB'
 pixel_format=1;frame_bits=None
 @ENV
 def environment(command,data):
  nonlocal pixel_format
  if command==15:
   v=C.cast(data,C.POINTER(Variable)).contents;v.value=values.get(v.key);return v.value is not None
  if command==17:C.cast(data,C.POINTER(C.c_bool))[0]=False;return True
  if command==10:pixel_format=C.cast(data,C.POINTER(C.c_int))[0];return True
  return command in (3,16,18,35)
 @VIDEO
 def video(data,w,h,pitch):
  nonlocal frame_bits
  if not data:return
  assert (w,h)==(128,64)
  raw=C.string_at(data,pitch*h);size=4 if pixel_format==1 else 2;mask=0xffffff if pixel_format==1 else 0x7fff if pixel_format==0 else 0xffff
  frame_bits=bytearray(bool(int.from_bytes(raw[y*pitch+x*size:y*pitch+(x+1)*size],'little')&mask) for y in range(h) for x in range(w))
 callbacks=[environment,video,AUDIO(lambda l,r:None),BATCH(lambda p,n:n),POLL(lambda:None),INPUT(lambda p,d,i,k:0)]
 for key,callback in zip(('environment','video_refresh','audio_sample','audio_sample_batch','input_poll','input_state'),callbacks):getattr(lib,'retro_set_'+key)(callback)
 lib.retro_init();rom=(folder/'infinifarm.ch8').read_bytes();buffer=C.create_string_buffer(rom)
 assert lib.retro_load_game(C.byref(Game(b'infinifarm.ch8',C.cast(buffer,C.c_void_p),len(rom),None)))
 ram=(C.c_uint8*lib.retro_get_memory_size(2)).from_address(lib.retro_get_memory_data(2));assert len(ram)>=4096
 for j in range(labels['globals'],labels['ants-end']):ram[j]=0
 ram[labels['population']]=4;ram[labels['ants']:labels['ants']+4]=[32,16,0,255]
 ram[labels['mode']]=2 if sparse else 0;ram[0xeff]=0
 initial=bytearray(256)
 for y in range(32):
  for x in range(64):
   if fn(x,y):initial[y*8+x//8]|=128>>(x%8)
 ram[labels['terrain']:labels['terrain']+256]=initial
 # An original-instruction-set harness in free RAM. It preserves the actual
 # iteration's controls call and remaining dispatcher, including input polling.
 code=[];names={};fixups=[]
 def emit(*words):code.extend(words)
 def label(n):names[n]=0xf00+len(code)*2
 def jump(n):fixups.append((len(code),n));emit(0x1000)
 def store(address,value):emit(0x6000|value,0xa000|address,0xf055)
 emit(0x00e0,0x6800,0x6900,0x6a00);label('draw')
 emit(0xa000|labels['terrain'],0xfa1e,0xd891,0x7a01,0x7808,0x3840);jump('draw')
 emit(0x6800,0x7901,0x3920);jump('draw')
 emit(0x6e00,0x2000|labels['unpack'],0x2000|labels['draw-ant'])
 store(labels['center'],center);store(labels['floor'],floor);store(labels['changed'],0);store(0xeff,2)
 if not sparse:emit(0x2000|labels['start-collapse'])
 label('dispatch');emit(0xa000|labels['mode'],0xf065,0x4000);jump('done')
 original=ram[labels['iteration']]<<8|ram[labels['iteration']+1]
 emit(original,0x1000|(labels['iteration']+2))
 label('done');store(0xeff,1);label('halt');jump('halt')
 for index,target in fixups:code[index]|=names[target]
 assert 0xf00+len(code)*2<=0x1000
 for j,word in enumerate(code):ram[0xf00+2*j]=word>>8;ram[0xf01+2*j]=word&255
 ram[0x200:0x202]=[0x1f,0x00]
 target=names['dispatch'];ram[labels['iteration']:labels['iteration']+2]=[0x10|(target>>8),target&255]
 libc.srand(731);started=None;ended=None
 for frame in range(12000):
  lib.retro_run()
  if ram[0xeff]==2 and started is None:started=frame
  if ram[0xeff]==1:ended=frame;break
 assert started is not None and ended is not None,'native collapse timed out'
 final=bytes(ram[labels['terrain']:labels['terrain']+256]);assert sum(b.bit_count() for b in final)==sum(b.bit_count() for b in initial),'soil count changed'
 expected=bytearray(bool(final[y*8+x//8]&(128>>(x%8))) for y in range(32) for x in range(64))
 expected[16*64+32]^=1;expected[16*64+31]^=1
 physical=bytearray(expected[(y//2)*64+x//2] for y in range(64) for x in range(128))
 assert frame_bits==physical,'final native pixels disagree with terrain and frozen ants'
 actual_center=ram[labels['center']];actual_floor=ram[labels['floor']]
 def distance(x):return min((x-actual_center)%64,(actual_center-x)%64)
 def bit(x,y):return bool(final[y*8+x//8]&(128>>(x%8)))
 for y in range(min(actual_floor,31)):
  for x in range(64):
   if bit(x,y) and distance(x)<=actual_floor-y:
    for d in (-1,0,1):
     nx=(x+d)%64
     if distance(nx)<=actual_floor-y-1:assert bit(nx,y+1),'unsettled native grain'
 lib.retro_unload_game();lib.retro_deinit()
 return {'seconds':(ended-started)/60,'frames':ended-started,'terrain':final.hex()}
results=[]
for scene in scenes:
 before=run(args.baseline,scene);after=run(Path('build/native-collapse-current'),scene)
 assert before['terrain']==after['terrain'],'native seeded settled maps differ'
 item={'name':scene[0],'beforeSeconds':before['seconds'],'afterSeconds':after['seconds'],'speedup':round(before['seconds']/after['seconds'],2)}
 results.append(item);print(item,flush=True)
Path('build/jaxe-collapse.json').write_text(json.dumps({'ips':50000,'results':results},indent=2)+'\n')
