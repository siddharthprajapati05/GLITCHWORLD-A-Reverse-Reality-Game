import Phaser from 'phaser';
import { type Campaign, type Port } from './campaign';
import { AudioDesign } from './audio';
import { backdrop, deviceArt, hazard, interactionPrompt, phaseColor, platform, subject } from './art';
import { Recorder, type Pose } from './ghost';
import { type Device, type Rect, type Reality } from './levels';
import { safePosition, type Settings } from './state';

const CAT={player:1,solid:2,phase:4,hazard:8,sensor:16};
const AXES={left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],jump:['Space','KeyW','ArrowUp'],down:['KeyS','ArrowDown']};
const movementKeys=new Set([...Object.values(AXES).flat(),'KeyE','KeyQ','KeyF','KeyR','KeyH']);
const playerWidth=24,playerHeight=42;
type Keys={held:Set<string>;pressed:Set<string>};
type DrawDevice={device:Device;art:ReturnType<typeof deviceArt>};
type Body=ReturnType<Phaser.Physics.Matter.Factory['rectangle']>;
type Spark={x:number;y:number;vx:number;vy:number;life:number;span:number;color:number};

class WorldScene extends Phaser.Scene{
 private keys:Keys={held:new Set(),pressed:new Set()};
 private player?:Body;
 private solids:Body[]=[];
 private ground:Rect[]=[];
 private hazards:Rect[]=[];
 private drawn:DrawDevice[]=[];
 private geo?:Phaser.GameObjects.Graphics;
 private drawPlayer?:Phaser.GameObjects.Graphics;
 private drawGhost?:Phaser.GameObjects.Graphics;
 private drawReflection?:Phaser.GameObjects.Graphics;
 private drawPrompt?:ReturnType<typeof interactionPrompt>;
 private fx?:Phaser.GameObjects.Graphics;
 private phaseFX?:Phaser.GameObjects.Graphics;
 private decorate?:(t:number,s:Settings)=>void;
 private audio?:AudioDesign;
 private recorder=new Recorder();
 private sparks:Spark[]=[];
 private gravity=1;
 private face=1;
 private timeActive=0;
 private coyote=0;
 private jumpBuffer=0;
 private jumping=false;
 private landed=0;
 private action=0;
 private fallSpeed=0;
 private onGround=false;
 private invuln=0;
 private lock=0;
 private death=0;
 private cooldown=0;
 private pulse={amount:0,strength:0};
 private pattern=0;
 private previousPattern:string[]=[];
 private foot=0;
 private autosave=0;
 private viewScroll=0;
 private lastSettings?:Settings;
 private viewportReady=false;
 private port:Port={
  room:()=>this.buildRoom(),
  glitch:(strength=0.65)=>this.glitch(strength),
  sound:(name)=>this.play(name),
  record:()=>this.record(),
  pause:(value)=>this.pauseWorld(value),
  refresh:()=>this.refresh()
 };
 constructor(private campaign:Campaign,private settings:()=>Settings){super('gameplay')}
 create(){
  this.audio=new AudioDesign(this.game);
  this.viewportReady=true;
  this.campaign.attach(this.port);
  if(this.campaign.save&&this.campaign.page!=='menu')this.buildRoom();
  window.addEventListener('keydown',this.keyDown);window.addEventListener('keyup',this.keyUp);
  window.addEventListener('pointerdown',this.activateAudio);window.addEventListener('blur',this.blur);
  document.addEventListener('visibilitychange',this.hidden);
  this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
   window.removeEventListener('keydown',this.keyDown);window.removeEventListener('keyup',this.keyUp);
   window.removeEventListener('pointerdown',this.activateAudio);window.removeEventListener('blur',this.blur);
   document.removeEventListener('visibilitychange',this.hidden);
   this.campaign.detach(this.port);
  });
 }
 private activateAudio=()=>this.audio?.enable();
 private blur=()=>{
  this.keys.held.clear();this.keys.pressed.clear();
  if(this.campaign.page==='play')this.campaign.setPage('pause');
  this.campaign.store();
 };
 private hidden=()=>{if(document.hidden)this.blur()};
 private keyDown=(e:KeyboardEvent)=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  this.activateAudio();
  if(this.campaign.page!=='play'||!movementKeys.has(e.code))return;
  e.preventDefault();
  if(!e.repeat&&!this.keys.held.has(e.code))this.keys.pressed.add(e.code);
  this.keys.held.add(e.code);
 };
 private keyUp=(e:KeyboardEvent)=>{this.keys.held.delete(e.code)};
 private pauseWorld(paused:boolean){
  if(!this.viewportReady)return;
  if(paused){this.keys.held.clear();this.keys.pressed.clear();this.matter.world.pause();this.tweens.pauseAll()}
  else{this.matter.world.resume();this.tweens.resumeAll()}
 }
 private play(name:string){this.audio?.play(name,this.settings())}
 private bodyRect(b:Rect,category:number,mask=CAT.player,sensor=false){
  return this.matter.add.rectangle(b.x+b.w/2,b.y+b.h/2,b.w,b.h,{isStatic:true,isSensor:sensor,friction:0,restitution:0,collisionFilter:{category,mask}});
 }
 private buildRoom(){
  if(!this.viewportReady)return;
  const room=this.campaign.activeRoom;
  this.tweens.killAll();
  this.children.removeAll(true);
  this.matter.world.remove([...this.solids,...(this.player?[this.player]:[])]);
  this.solids=[];
  this.gravity=1;this.face=1;this.lock=155;this.shiftTarget=undefined;this.death=0;this.cooldown=0;this.action=0;this.landed=0;this.coyote=0;this.invuln=600;
  this.onGround=false;this.fallSpeed=0;this.jumpBuffer=0;this.jumping=false;this.foot=0;this.sparks=[];
  this.recorder.clear();this.pattern=0;this.previousPattern=[];this.keys.pressed.clear();
  this.matter.world.setGravity(0,1.24);
  const cam=this.cameras.main;
  cam.setBounds(0,0,room.width,720);
  cam.setZoom(1);
  cam.setScroll(0,0);
  this.viewScroll=0;
  const settings=this.settings();this.lastSettings=settings;
  this.decorate=backdrop(this,this.campaign);
  this.geo=this.add.graphics().setDepth(0);
  this.drawGhost=this.add.graphics().setDepth(4);
  this.drawReflection=this.add.graphics().setDepth(2);
  this.drawPlayer=this.add.graphics().setDepth(5);
  this.fx=this.add.graphics().setDepth(6);
  this.phaseFX=this.add.graphics().setDepth(10).setScrollFactor(0);
  this.drawPrompt=interactionPrompt(this);
  this.drawn=room.devices.map(device=>({device,art:deviceArt(this,device,this.campaign,settings)}));
  this.player=this.matter.add.rectangle(room.spawn.x,room.spawn.y,playerWidth,playerHeight,{
   friction:0,frictionStatic:0,frictionAir:0,restitution:0,
   collisionFilter:{category:CAT.player,mask:CAT.solid|CAT.phase|CAT.hazard|CAT.sensor}
  });
  this.matter.body.setInertia(this.player,Infinity);
  this.refresh();
  this.campaign.updateHud({prompt:'',signal:'',ability:''});
  this.glitch(.22);
 }
 private refresh(){
  if(!this.geo)return;
  const c=this.campaign, area=c.activeRoom, p=c.state.reality, body=this.player;
  this.matter.world.remove(this.solids);this.solids=[];this.geo.clear();
  const geometryPhase=c.inRecovery?'normal':p;
  this.ground=area.solids.filter(b=>!b.reality||b.reality===geometryPhase);
  this.hazards=area.hazards.filter(b=>!b.reality||b.reality===geometryPhase);
  for(const b of this.ground){this.solids.push(this.bodyRect(b,b.reality?CAT.phase:CAT.solid));platform(this.geo,b,phaseColor(c))}
  for(const b of this.hazards){this.solids.push(this.bodyRect(b,CAT.hazard,CAT.player,true));hazard(this.geo,b)}
  this.solids.push(this.bodyRect({x:-24,y:0,w:24,h:720},CAT.solid),this.bodyRect({x:area.width,y:0,w:24,h:720},CAT.solid));
  for(const obj of this.drawn)obj.art.visible(c.visible(obj.device));
  if(body)this.matter.body.setAngle(body,0);
 }
 private record(){
  const body=this.player;
  if(!body)return;
  if(this.recorder.mode!=='idle'){
   this.recorder.clear();this.campaign.inform('Echo discarded','Interact again to record a new path.');
  }else{
   this.recorder.start(this.pose(body));this.campaign.inform('Recording started','Walk to your echo plate and stand on it until the timer ends.');
  }
 }
 private glitch(strength:number){
  if(!this.viewportReady)return;
  const intensity=this.settings().glitch;
  this.pulse.amount=intensity*(this.settings().flashing?.38:1)*(this.settings().motion?.45:1);
  this.pulse.strength=strength;
  this.tweens.killTweensOf(this.pulse);
  this.tweens.add({targets:this.pulse,amount:0,duration:280,ease:'Cubic.Out'});
 }
 private burst(x:number,y:number,color:number,count:number){
  const s=this.settings();
  if(s.motion)return;
  const amount=Math.floor(count*s.particles*(s.quality==='Low'?.55:1));
  for(let i=0;i<amount&&this.sparks.length<96;i++){
   const a=i*2.39996,v=16+i%8*9,span=270+i%6*48;
   this.sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:span,span,color});
  }
 }
 private drawFx(delta:number){
  this.fx?.clear();this.phaseFX?.clear();
  for(const p of this.sparks){
   p.life-=delta;p.x+=p.vx*delta/1000;p.y+=p.vy*delta/1000;
   this.fx?.fillStyle(p.color,Math.max(0,p.life/p.span)*.83).fillRect(p.x,p.y,3,3);
  }
  this.sparks=this.sparks.filter(p=>p.life>0);
  const {amount,strength}=this.pulse,s=this.settings(),g=this.phaseFX;
  if(!g||amount*strength<.015)return;
  for(let i=0;i<(s.quality==='Low'?5:12);i++){
   const x=(i*137+Math.floor(this.timeActive/45)*97)%1280,y=104+(i*71)%490;
   const alpha=amount*strength*(s.flashing?.13:.31);
   g.fillStyle(i%2?0x8465fb:phaseColor(this.campaign),alpha).fillRect(x,y,56+i*22,2+i%4);
   if(s.chroma)g.fillStyle(0xf76aaa,alpha*.55).fillRect(x+8,y+4,56+i*22,2);
  }
 }
 private nearby(b:Body){
  const {x,y}=b.position;
  return this.campaign.activeRoom.devices.filter(d=>d.kind!=='plate'&&this.campaign.visible(d)&&Math.abs(d.x-x)<62&&Math.abs(d.y-(y+this.gravity*20))<94)
   .sort((a,b)=>Math.hypot(a.x-x,(a.y-y)*.47)-Math.hypot(b.x-x,(b.y-y)*.47))[0];
 }
 private inVectorField(){const x=this.player?.position.x??0;return !this.campaign.inRecovery&&this.campaign.level.id===4&&x>=360&&x<=1515}
 private phaseSwitch(b:Body){
  const c=this.campaign;
  if(!c.phase||c.inRecovery||c.state.reality==='corrupt')return;
  const destination:Reality=c.state.reality==='normal'?'shadow':'normal';
  const {x,y}=b.position;
  if(!safePosition(x,y,playerWidth,playerHeight,c.activeRoom.solids,destination)){
   c.inform('Shift rejected','The destination is obstructed. Find an anchor or move away from the structure.','warning');this.play('failure');return;
  }
  this.lock=255;c.pendingChange=true;
  this.drawPrompt?.(undefined,this.viewScroll,false);
  this.matter.body.setVelocity(b,{x:0,y:0});this.matter.body.setStatic(b,true);
  this.shiftTarget=destination;
  this.glitch(.9);this.burst(x,y,phaseColor(c),23);this.play('shift');
 }
 private shiftTarget?:Reality;
 private pose(body:Body):Pose{
  const stance=this.action>0?'interact':this.landed>0?'land':AXES.down.some(k=>this.keys.held.has(k))&&this.onGround?'crouch':
    !this.onGround?body.velocity.y*this.gravity<0?'jump':'fall':undefined;
  return {x:body.position.x,y:body.position.y,face:this.face,gravity:this.gravity,motion:this.onGround?Math.min(1,Math.abs(body.velocity.x)/4.4):0,stance};
 }
 private isGrounded(b:Body){
  const {x,y}=b.position,edge=y+this.gravity*playerHeight/2;
  return b.velocity.y*this.gravity>=-0.4&&this.ground.some(r=>x+playerWidth/2>r.x+3&&x-playerWidth/2<r.x+r.w-3&&Math.abs(edge-(this.gravity===1?r.y:r.y+r.h))<3.9);
 }
 private updateGhost(body:Body,delta:number){
  if(this.campaign.level.id!==7)return;
  const pose=this.pose(body),c=this.campaign;
  if(this.recorder.update(delta,pose)){
   const start=this.recorder.startPose;
   if(start){this.matter.body.setPosition(body,{x:start.x,y:start.y});this.matter.body.setVelocity(body,{x:0,y:0})}
   this.glitch(.55);this.play('shift');c.inform('Echo deployed','Synchronize the live plate with your recorded subject.');
  }
  const ghost=this.recorder.ghost();
  this.drawGhost?.setVisible(!!ghost);
  const ghostOnFloor=!!ghost&&Math.abs(ghost.y-563)<18;
  const plateA=ghostOnFloor&&Math.abs(ghost.x-725)<35;
  const archivePlate=ghostOnFloor&&Math.abs(ghost.x-460)<33;
  const plateB=this.onGround&&Math.abs(body.position.x-1195)<42;
  for(const {device,art} of this.drawn){
   if(device.kind==='plate')art.engaged(device.id==='plate-a'?plateA:device.id==='plate-b'?plateB:archivePlate);
  }
  if(ghost&&this.drawGhost){
   subject(this.drawGhost,ghost,this.recorder.playback,0xbda1ff,true,this.settings().motion);
   if(archivePlate&&!c.save?.memories.includes(7))c.memory('Archive echo','Earlier versions of 017 left signatures in the temporal field.');
   if(plateA&&plateB&&!c.has('paired')){
    c.flag('paired');c.changeCorruption(-15);this.play('solve');c.inform('Plates synchronized','The temporal seal is open.');
   }
  }
  c.updateHud({signal:this.recorder.mode==='record'?'● REC  '+this.recorder.remaining+' s':this.recorder.mode==='play'?'◉ ECHO ACTIVE':''});
 }
 update(_time:number,rawDelta:number){
  const c=this.campaign,s=this.settings(),delta=Math.min(rawDelta,33);
  this.audio?.ambience(c.inRecovery?'corrupt':c.state.reality,c.page==='play',s,delta,c.state.corruption);
  if(c.page!=='play'||!this.player)return;
  this.timeActive+=delta;c.tick(delta);
  this.autosave+=delta;if(this.autosave>5000){this.autosave=0;c.store()}
  const b=this.player;
  this.decorate?.(this.timeActive,s);this.drawFx(delta);
  if(!s.motion)this.drawn.forEach(({art})=>art.animate(this.timeActive,s.contrast));
  this.action=Math.max(0,this.action-delta);this.landed=Math.max(0,this.landed-delta);this.cooldown=Math.max(0,this.cooldown-delta);
  if(this.death>0){
   this.death-=delta;if(this.death<=0){c.die();this.shiftTarget=undefined}
   this.keys.pressed.clear();return;
  }
  if(this.lock>0){
   this.lock-=delta;
   if(this.lock<=0&&this.shiftTarget){const target=this.shiftTarget;this.shiftTarget=undefined;c.pendingChange=false;c.shift(target);this.matter.body.setStatic(b,false);this.matter.body.setInertia(b,Infinity)}
   if(this.drawPlayer)subject(this.drawPlayer,this.pose(b),this.timeActive,phaseColor(c),false,s.motion);
   this.keys.pressed.clear();return;
  }
  this.invuln=Math.max(0,this.invuln-delta);
  const {held,pressed}=this.keys;
  const edge=(keys:string[])=>keys.some(key=>pressed.has(key)), down=(keys:string[])=>keys.some(key=>held.has(key));
  if(pressed.has('KeyR')){c.restart();return}
  if(pressed.has('KeyH')&&s.hints)c.hint();
  if(pressed.has('KeyQ')){this.phaseSwitch(b);if(this.lock>0){pressed.clear();return}}
  if(pressed.has('KeyF')&&this.inVectorField()&&this.cooldown<=0){
   this.gravity*=-1;this.cooldown=520;this.coyote=0;this.jumpBuffer=0;
   this.matter.world.setGravity(0,1.24*this.gravity);this.matter.body.setVelocity(b,{x:b.velocity.x,y:2.7*this.gravity});
   this.burst(b.position.x,b.position.y,0xf6b765,17);this.glitch(.38);this.play('gravity');
  }else if(pressed.has('KeyF')&&c.gravity&&!this.inVectorField())c.inform('Vector override','Gravity reversal requires a marked vector field.');
  const ground=this.isGrounded(b);
  if(ground&&!this.onGround&&this.fallSpeed>6){
   this.landed=110;this.burst(b.position.x,b.position.y+this.gravity*20,phaseColor(c),11);this.play('landing');
   if(s.shake&&!s.motion&&this.fallSpeed>10)this.cameras.main.shake(105,.0014);
  }
  this.onGround=ground;this.fallSpeed=ground?0:Math.max(this.fallSpeed,b.velocity.y*this.gravity);
  this.coyote=ground?100:Math.max(0,this.coyote-delta);
  if(edge(AXES.jump))this.jumpBuffer=120;else this.jumpBuffer=Math.max(0,this.jumpBuffer-delta);
  const direction=Number(down(AXES.right))-Number(down(AXES.left));
  if(direction)this.face=direction;
  const crouched=down(AXES.down)&&ground;
  const target=crouched?direction*1.8:direction*4.48;
  const blend=ground?(direction?.32:.39):.24;
  let vx=b.velocity.x+(target-b.velocity.x)*blend;
  if(Math.abs(vx)<.035)vx=0;
  let vy=b.velocity.y;
  if(this.coyote>0&&this.jumpBuffer>0){vy=-8.75*this.gravity;this.jumpBuffer=0;this.coyote=0;this.jumping=true;this.play('jump')}
  else if(this.jumping&&!down(AXES.jump)&&vy*this.gravity<-3.2){vy=-3.2*this.gravity;this.jumping=false}
  if(vy*this.gravity>=0)this.jumping=false;
  vy=Phaser.Math.Clamp(vy,-15,15);this.matter.body.setVelocity(b,{x:vx,y:vy});
  if(ground&&Math.abs(vx)>1){this.foot+=delta;if(this.foot>235){this.foot=0;this.play('step')}}
  const {x,y}=b.position;
  const hit=this.hazards.some(h=>x+9>h.x&&x-9<h.x+h.w&&y+20>h.y&&y-20<h.y+h.h);
  if((hit||y>733||y<55)&&this.invuln<=0){
   this.death=560;c.pendingChange=true;this.matter.body.setVelocity(b,{x:0,y:0});this.matter.body.setStatic(b,true);
   this.drawPrompt?.(undefined,this.viewScroll,false);
   this.drawPlayer?.clear();this.burst(x,y,0xff7699,35);this.glitch(.78);this.play('death');pressed.clear();return;
  }
  const device=this.nearby(b);
  c.updateHud({prompt:device?device.label:'',ability:c.gravity?(this.inVectorField()?(this.cooldown?'RECHARGING':'VECTOR READY'):'VECTOR OFFLINE'):''});
  if(device&&pressed.has('KeyE')){
   this.action=200;
   this.burst(device.x,device.y+(device.y<230?26:-25),phaseColor(c),9);
   c.interact(device);
   if(this.player!==b||c.page!=='play'){pressed.clear();return}
  }
  this.updateGhost(b,delta);
  if(c.patternSignal!==this.previousPattern){
   this.previousPattern=c.patternSignal;this.pattern=c.patternDuration;
  }
  if(this.pattern>0){
   this.pattern=Math.max(0,this.pattern-delta);
   const index=Math.min(4,Math.floor((1-this.pattern/c.patternDuration)*5));
   c.updateHud({signal:this.pattern>0?'SIGNAL  '+c.patternSignal.slice(0,index+1).join('   '):''});
  }
  const targetScroll=Phaser.Math.Clamp(x-640+vx*14,0,c.activeRoom.width-1280);
  this.viewScroll+= (targetScroll-this.viewScroll)*(s.motion?.32:.105);
  this.cameras.main.setScroll(this.viewScroll,0);
  const focused=device&&c.visible(device)?device:undefined;
  this.drawPrompt?.(focused,this.viewScroll,s.contrast);
  if(this.drawPlayer)subject(this.drawPlayer,this.pose(b),this.timeActive,phaseColor(c),false,s.motion);
  if(c.level.id===3&&!c.inRecovery&&this.drawReflection){
   const reflection=x>280&&x<478;
   const prior=c.save?.memories.includes(3);
   if(reflection||prior){
    const pose=this.pose(b);
    subject(this.drawReflection,{...pose,x:375-Phaser.Math.Clamp((x-375)*.32,-34,34),y:435,face:-pose.face},this.timeActive,0xc4acff,true,s.motion);
    this.drawReflection.setAlpha(reflection ? .42 : .23);
   }else this.drawReflection.clear();
  }
  if(this.lastSettings!==s){
   this.lastSettings=s;
   this.drawn.forEach(({art})=>art.settings(s));
  }
  pressed.clear();
 }
}
export function mountGame(parent:HTMLElement,campaign:Campaign,settings:()=>Settings){
 return new Phaser.Game({
  parent,type:Phaser.AUTO,width:1280,height:720,backgroundColor:'#070910',banner:false,
  scene:[new WorldScene(campaign,settings)],
  scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:1280,height:720},
  render:{antialias:true,powerPreference:'low-power'},
  physics:{default:'matter',matter:{gravity:{x:0,y:1.24},debug:false,positionIterations:8,velocityIterations:6}},
  audio:{disableWebAudio:false}
 });
}
