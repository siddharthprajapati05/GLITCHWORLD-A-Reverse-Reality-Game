import type Phaser from 'phaser';
import type { Reality } from './levels';
import type { Settings } from './state';
const cues:Record<string,[number,number,number]>={
 menu:[390,480,.09],jump:[170,290,.14],step:[67,40,.074],landing:[92,40,.14],
 terminal:[550,720,.13],door:[90,175,.38],failure:[190,90,.25],solve:[328,660,.44],
 secret:[410,850,.52],shift:[120,590,.3],gravity:[360,68,.4],loop:[235,60,.47],
 death:[130,29,.45],respawn:[160,430,.26],achievement:[540,880,.36],ending:[180,400,.95]
};
export class AudioDesign{
 private manager:Phaser.Sound.WebAudioSoundManager|null;
 private tracks:Partial<Record<Reality,Phaser.Sound.BaseSound>>={};
 private level={normal:0,shadow:0,corrupt:0};
 private unlocked=false;
 constructor(private game:Phaser.Game){
  this.manager='context' in game.sound?game.sound as Phaser.Sound.WebAudioSoundManager:null;
  const ctx=this.manager?.context;
  if(!ctx)return;
  for(const [key,[start,end,duration]] of Object.entries(cues)){
   const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*duration),ctx.sampleRate), data=buffer.getChannelData(0);
   let phase=0;
   for(let i=0;i<data.length;i++){
    const t=i/data.length;
    phase+=2*Math.PI*(start+(end-start)*t)/ctx.sampleRate;
    const noise=key==='step'||key==='death'||key==='landing'?Math.sin(i*13.127)*.14:0;
    data[i]=(Math.sin(phase)*.49+Math.sin(phase*2.01)*.11+noise)*Math.min(1,t*45)*Math.pow(1-t,2)*.34;
   }
   game.cache.audio.add(key,buffer);
  }
  for(const [index,mode] of (['normal','shadow','corrupt'] as const).entries()){
   const duration=8,buffer=ctx.createBuffer(1,ctx.sampleRate*duration,ctx.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++){
    const p=i*2*Math.PI/data.length;
    data[i]=(Math.sin(p*(264-index*16))*.54+Math.sin(p*(384+index*24))*.2+Math.sin(p*(576+index*8))*.08)*(0.67+Math.sin(p*2)*.18+Math.sin(p*5)*.08)*.15;
   }
   game.cache.audio.add('amb-'+mode,buffer);
  }
 }
 enable(){
  if(!this.manager)return;
  this.unlocked=true;
  void this.manager.context.resume().catch(()=>undefined);
 }
 play(name:string,s:Settings){
  if(!this.manager||!this.unlocked||s.mute||!cues[name])return;
  this.game.sound.play(name,{volume:s.master*s.sfx});
 }
 ambience(mode:Reality,playing:boolean,s:Settings,delta:number,corruption:number){
  if(!this.manager||!this.unlocked||this.manager.context.state!=='running')return;
  for(const key of ['normal','shadow','corrupt'] as const){
   let sound=this.tracks[key];
   if(!sound){sound=this.game.sound.add('amb-'+key,{loop:true,volume:0});this.tracks[key]=sound;sound.play()}
   const target=playing&&!s.mute&&mode===key?s.master*s.music*(.62+corruption*.003):0;
   this.level[key]+=(target-this.level[key])*Math.min(1,delta/190);
   (sound as Phaser.Sound.WebAudioSound).setVolume(this.level[key]);
  }
 }
}
