#!/usr/bin/env python3
"""Execute the shipped ROMs in an existing JAXE Libretro core (no Android UI)."""
import argparse, ctypes as C, json, struct
from pathlib import Path

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('core',type=Path)
parser.add_argument('--xo',action='store_true',help='Test XO planes instead of the two monochrome ROMs')
args=parser.parse_args()
class Game(C.Structure):
    _fields_=[('path',C.c_char_p),('data',C.c_void_p),('size',C.c_size_t),('meta',C.c_char_p)]
class Variable(C.Structure):
    _fields_=[('key',C.c_char_p),('value',C.c_char_p)]
class Geometry(C.Structure):
    _fields_=[('w',C.c_uint),('h',C.c_uint),('mw',C.c_uint),('mh',C.c_uint),('aspect',C.c_float)]
class Timing(C.Structure):
    _fields_=[('fps',C.c_double),('rate',C.c_double)]
class AV(C.Structure):
    _fields_=[('geometry',Geometry),('timing',Timing)]
ENV=C.CFUNCTYPE(C.c_bool,C.c_uint,C.c_void_p)
VIDEO=C.CFUNCTYPE(None,C.c_void_p,C.c_uint,C.c_uint,C.c_size_t)
AUDIO=C.CFUNCTYPE(None,C.c_int16,C.c_int16)
BATCH=C.CFUNCTYPE(C.c_size_t,C.c_void_p,C.c_size_t)
POLL=C.CFUNCTYPE(None)
INPUT=C.CFUNCTYPE(C.c_int16,C.c_uint,C.c_uint,C.c_uint,C.c_uint)
lib=C.CDLL(str(args.core.resolve()))
lib.retro_load_game.argtypes=[C.POINTER(Game)];lib.retro_load_game.restype=C.c_bool
lib.retro_get_memory_data.argtypes=[C.c_uint];lib.retro_get_memory_data.restype=C.c_void_p
lib.retro_get_memory_size.argtypes=[C.c_uint];lib.retro_get_memory_size.restype=C.c_size_t
sprite=Path('assets/splash-48x32.bin').read_bytes()
splash=bytearray(128*64)
for y in range(32):
    for x in range(48):
        if sprite[y*6+x//8]&(128>>(x%8)):
            for dy in range(2):
                for dx in range(2):splash[(y*2+dy)*128+(x+8)*2+dx]=1
results=[]
for target,filename in ([('xo','infinifarm.xo.ch8')] if args.xo else [('chip8','infinifarm.ch8'),('schip','infinifarm.schip.ch8')]):
    cfg=json.loads(Path('build',target+'.json').read_text());labels=cfg['labels']
    for speed in ((50000,) if args.xo else (1000,50000)):
        values={b'jaxe_cpu_requency':str(speed).encode()}
        pixel_format=1;frame_bits=None
        @ENV
        def environment(command,data):
            global pixel_format
            if command==15:
                v=C.cast(data,C.POINTER(Variable)).contents
                v.value=values.get(v.key)
                return v.value is not None
            if command==17:C.cast(data,C.POINTER(C.c_bool))[0]=False;return True
            if command==10:pixel_format=C.cast(data,C.POINTER(C.c_int))[0];return True
            if command in (3,16,18,35):return True
            return False
        @VIDEO
        def video(data,w,h,pitch):
            global frame_bits
            if not data:return
            raw=C.string_at(data,pitch*h)
            size=4 if pixel_format==1 else 2
            colors=[0,0xffffff,0xaaaaaa,0x555555] if size==4 else [0,65535,44373,21162]
            frame_bits=bytearray(colors.index(int.from_bytes(raw[y*pitch+x*size:y*pitch+(x+1)*size],'little')) if args.xo else int.from_bytes(raw[y*pitch+x*size:y*pitch+(x+1)*size],'little')!=0 for y in range(h) for x in range(w))
        audio_nonzero=0;muted_nonzero=0;pressed=False;frame=-1;audible_frames=set()
        @AUDIO
        def audio(left,right):
            global audio_nonzero,muted_nonzero
            if left or right:
                audio_nonzero+=1;audible_frames.add(frame)
                if frame<400 or frame>1020:muted_nonzero+=1
        @BATCH
        def batch(data,count):
            samples=(C.c_int16*(count*2)).from_address(data)
            for j in range(count):audio(samples[j*2],samples[j*2+1])
            return count
        callbacks=[environment,video,audio,batch,POLL(lambda:None),INPUT(lambda p,d,i,k:int(args.xo and pressed and k==15))]
        for name,callback in zip(('environment','video_refresh','audio_sample','audio_sample_batch','input_poll','input_state'),callbacks):getattr(lib,'retro_set_'+name)(callback)
        lib.retro_init()
        rom=Path(filename).read_bytes();buffer=C.create_string_buffer(rom)
        game=Game(filename.encode(),C.cast(buffer,C.c_void_p),len(rom),None)
        assert lib.retro_load_game(C.byref(game))
        av=AV();lib.retro_get_system_av_info(C.byref(av));assert av.timing.fps==60
        ram=(C.c_uint8*lib.retro_get_memory_size(2)).from_address(lib.retro_get_memory_data(2))
        first_splash=None;first_farm=None;ready_frame=None;positions=set();best_errors=99999;best_frame=None;complete_indices=set()
        dx=[1,1,0,-1,-1,-1,0,1];dy=[0,1,1,1,0,-1,-1,-1]
        for frame in range(1200):
            pressed=args.xo and (400<=frame<406 or 1000<=frame<1006)
            lib.retro_run()
            if first_splash is None and frame_bits==splash:first_splash=frame
            if ram[labels['population']]==4 and ready_frame is None:ready_frame=frame
            if ram[labels['startup']]==0 and ram[labels['preparing']]==0 and ram[labels['population']]>=4 and first_splash is not None:
                expected=bytearray(cfg['WIDTH']*cfg['HEIGHT'])
                for y in range(cfg['HEIGHT']):
                    for x in range(cfg['WIDTH']):
                        j=y*cfg['WIDTH']//8+x//8;bit=128>>(x%8)
                        soil=bool(ram[labels['terrain']+j]&bit)
                        if args.xo:
                            expected[y*cfg['WIDTH']+x]=2 if soil else 3 if y>=cfg['GROUND'] else 0
                        else:expected[y*cfg['WIDTH']+x]=int(soil)
                for offset in range(0,ram[labels['population']],4):
                    x,y,state=ram[labels['ants']+offset:labels['ants']+offset+3]
                    assert x<cfg['WIDTH'] and y<cfg['HEIGHT']
                    expected[y*cfg['WIDTH']+x]=1 if args.xo else expected[y*cfg['WIDTH']+x]^1
                    tx=(x-dx[state&7])%cfg['WIDTH'];ty=y-dy[state&7]
                    assert 0<=ty<cfg['HEIGHT'];expected[ty*cfg['WIDTH']+tx]=1 if args.xo else expected[ty*cfg['WIDTH']+tx]^1
                    positions.add((x,y))
                physical=bytearray(expected[(y//2)*cfg['WIDTH']+x//2] for y in range(64) for x in range(128)) if cfg['WIDTH']==64 else expected
                errors=sum(a!=b for a,b in zip(physical,frame_bits))
                if errors<best_errors:
                    best_errors=errors;best_frame=frame
                    if args.xo:Path('build/jaxe-xo-screen.json').write_text(json.dumps(dict(frame=frame,errors=errors,expected=list(physical),actual=list(frame_bits),ram=list(ram))))
                if first_farm is None and physical==frame_bits:
                    first_farm=frame;complete_indices=set(frame_bits)
        assert first_splash is not None,'splash did not render in JAXE'
        assert first_farm is not None,f'complete farm never appeared in JAXE: best {best_errors} errors frame {best_frame}, ready {ready_frame}, splash {first_splash}'
        assert first_farm-first_splash>=300,'less than five seconds of splash'
        assert len(positions)>1,'workers did not move'
        if args.xo:
            assert complete_indices=={0,1,2,3},'complete XO frame did not use all four shades'
            assert audio_nonzero>0,'unmuted XO emitted no PCM samples'
            assert muted_nonzero==0,f'PCM played while muted: {muted_nonzero}, audible frames {sorted(audible_frames)}, muted={ram[labels["muted"]]}'
            assert ram[labels['muted']]==1,'F did not mute again'
        result=dict(target=target,ips=speed,firstSplashSeconds=first_splash/60,logicalInitializationSeconds=ready_frame/60,
                    firstCompleteFarmSeconds=first_farm/60,visitedHeadPositions=len(positions),bestPixelErrors=best_errors,completeFrameIndices=sorted(complete_indices),nonzeroAudioSamples=audio_nonzero,mutedNonzeroSamples=muted_nonzero)
        print(result,flush=True);results.append(result)
        lib.retro_unload_game();lib.retro_deinit()
Path('build/jaxe-xo.json' if args.xo else 'build/jaxe-startup.json').write_text(json.dumps(results,indent=2)+'\n')
