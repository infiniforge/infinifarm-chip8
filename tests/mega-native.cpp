#include "chip8rsm8k1detail.hpp"
#include <algorithm>
#include <fstream>
#include <iostream>
#include <iterator>
#include <vector>
using namespace emu::rsm8k1detail;
struct Host:Platform {
 uint64_t instructions=0; uint32_t frames=0; std::vector<uint32_t> front=std::vector<uint32_t>(49152);std::vector<uint8_t> bytes=std::vector<uint8_t>(16777216);uint32_t audio=0,stops=0;uint32_t keys=0;
 uint32_t millis()override{return instructions/500;}
 HostInput pollInput()override{HostInput input;input.chipKeys=keys;return input;}
 uint32_t pollKeycode()override{return 0;}
 void setDisplaySize(int,int)override{}
 void drawPixel(int x,int y,uint32_t c)override{if(x>=0&&x<256&&y>=0&&y<192)front[y*256+x]=c;}
 void present()override{frames++;}
 void playMegaChipSound(uint16_t hz,uint32_t n,std::span<const uint8_t> data)override{if(hz!=16000||n!=4752||data.size()!=n)throw std::runtime_error("Unexpected PCM payload");audio++;}
 void stopMegaChipSound()override{stops++;}
};
int main(int argc,char**argv){
 if(argc!=9&&argc!=10){std::cerr<<"usage: native ROM terrain-address iteration-address output-prefix spawn-address despawn-address muted-address controls-address\n";return 2;}
 Host host;Interpreter cpu(host);cpu.state().memory=host.bytes;
 std::ifstream input(argv[1],std::ios::binary);std::vector<uint8_t> rom((std::istreambuf_iterator<char>(input)),{});cpu.loadRom(rom);cpu.state().emulationMode=argc==10?std::stoul(argv[9]):0;
 const unsigned terrain=std::stoul(argv[2]),iteration=std::stoul(argv[3]);uint32_t visits=0;unsigned initialSoil=0;bool started=false;
 for(;host.instructions<20000000;host.instructions++){
  if(cpu.state().programCounter==iteration-512){
   auto count=[&](){unsigned n=0;for(unsigned j=0;j<1536;j++)n+=__builtin_popcount(host.bytes[terrain-512+j]);return n;};
   if(!started){initialSoil=count();started=true;}if(count()!=initialSoil)throw std::runtime_error("Native soil changed");if(++visits==300)break;
  }
  cpu.runCpu(1.f);
 }
 std::cerr<<"native started="<<started<<" visits="<<visits<<" soil="<<initialSoil<<" frames="<<host.frames<<" pc="<<cpu.state().programCounter<<"\n";
 if(!started||visits<300||initialSoil!=8417||host.frames<3)throw std::runtime_error("Native colony failed to progress");
 auto previous=host.frames;while(host.frames==previous&&host.instructions<30000000){cpu.runCpu(1.f);++host.instructions;}
 auto call=[&](unsigned address){auto& st=cpu.state();auto pc=st.programCounter,sp=st.currentStack;auto saved=st.stack;st.stack.at(st.currentStack++)=0xfe;st.stack.at(st.currentStack++)=0xff;st.programCounter=address-512;unsigned steps=0;while(st.programCounter!=65536&&++steps<1000){cpu.runCpu(1.f);++host.instructions;}if(steps>=1000)throw std::runtime_error("Native call timed out");st.programCounter=pc;st.currentStack=sp;st.stack=saved;};
 const unsigned spawn=std::stoul(argv[5]),despawn=std::stoul(argv[6]),muted=std::stoul(argv[7])-512,controls=std::stoul(argv[8]);
 auto events=host.audio;host.bytes[muted]=0;call(spawn);call(despawn);if(host.audio!=events+2)throw std::runtime_error("Spawn/despawn PCM missing");host.bytes[muted]=1;call(spawn);call(despawn);if(host.audio!=events+2)throw std::runtime_error("Muted PCM played");host.bytes[muted]=0;
 host.keys=1<<15;call(controls);if(host.bytes[muted]!=1)throw std::runtime_error("F mute did not latch");call(controls);if(host.bytes[muted]!=1)throw std::runtime_error("Held F toggled twice");host.keys=0;call(controls);host.keys=1<<15;call(controls);host.keys=0;if(host.bytes[muted]!=0)throw std::runtime_error("F unmute failed");
 std::string prefix=argv[4];std::ofstream ram(prefix+"-ram.bin",std::ios::binary);ram.write(reinterpret_cast<char*>(host.bytes.data()),65536-512);std::ofstream screen(prefix+"-screen.bin",std::ios::binary);screen.write(reinterpret_cast<char*>(host.front.data()),host.front.size()*4);
 std::cout<<"{\"instructions\":"<<host.instructions<<",\"frames\":"<<host.frames<<",\"iterations\":"<<visits<<",\"soil\":"<<initialSoil<<",\"pcmEvents\":"<<host.audio<<",\"stopEvents\":"<<host.stops<<"}\n";
}
