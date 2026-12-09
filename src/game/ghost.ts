export type Pose={x:number;y:number;face:number;motion:number;gravity:number;stance?:string;interaction?:string};
export const recordDuration=12000;
export const interval=50;
export class Recorder{
 private frames:Pose[]=[];
 private elapsed=0;
 private next=0;
 playback=0;
 mode:'idle'|'record'|'play'='idle';
 start(pose:Pose){this.frames=[pose];this.elapsed=0;this.next=interval;this.playback=0;this.mode='record'}
 clear(){this.frames=[];this.mode='idle';this.playback=0}
 get count(){return this.frames.length}
 get remaining(){return Math.ceil((recordDuration-this.elapsed)/1000)}
 get startPose(){return this.frames[0]}
 update(delta:number,pose:Pose){
  if(this.mode==='record'){
   this.elapsed=Math.min(recordDuration,this.elapsed+delta);
   while(this.next<=this.elapsed){this.frames.push({...pose});this.next+=interval}
   if(this.elapsed===recordDuration){this.mode='play';return true}
  }else if(this.mode==='play'){this.playback=Math.min(recordDuration,this.playback+delta)}
  return false;
 }
 ghost():Pose|undefined{
  if(this.mode!=='play')return;
  const sample=this.playback/interval,index=Math.floor(sample),a=this.frames[index],b=this.frames[index+1]??a,t=sample-index;
  return {...a,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
 }
}
