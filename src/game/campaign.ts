import { archivePattern, levels, memoryPattern, mirrorLanes, mirrorPattern, recovery, roomFor, symbols, type Device, type Reality } from './levels';
import { checkpoint, corruption, corridorDirection, finish, hintIndex, persist, restoreCheckpoint, sequence, unlock, type Ending, type Save, type Stats } from './state';

export type Page='menu'|'intro'|'play'|'pause'|'journal'|'collapse'|'false'|'complete'|'ending'|'map'|'settings'|'controls'|'credits';
export type Notice={title:string;text:string;kind:'info'|'warning'|'secret'|'hint'};
export type Hud={prompt:string;ability:string;signal:string};
export type Port={
 room:()=>void; glitch:(strength?:number)=>void; sound:(name:string)=>void;
 record:()=>void; pause:(value:boolean)=>void; refresh:()=>void;
};
const chapters=['FIRST AWAKENING','LOOP BREAKER','EYES OF TRUTH','DEFY GRAVITY','PERFECT MEMORY','REALITY WALKER','NOT ALONE','CORRUPTION MASTER','TRUST NOBODY'];
const echoLines:Record<string,string>={a:'ECHO · Subject 017, the green route is safe.',b:'ECHO · The grounded square route is safe.',c:'ECHO · There is no hidden archive.',central:'ECHO · If you exit, I cannot guarantee your survival.'};
export class Campaign{
 page:Page='menu';
 save:Save|null;
 private working=checkpoint();
 private recovering=false;
 private recoveryReady=false;
 private sequenceInput:number[]=[];
 private failedSequences=0;
 private hintStep=0;
 private pendingEnding:Ending|undefined;
 private hintKey='';
 port?:Port;
 hud:Hud={prompt:'',ability:'',signal:''};
 notice:Notice|null=null;
 message='';
 version=0;
 lastStats?:Stats;
 patternSignal:string[]=[];
 patternDuration=0;
 replay=false;
 pendingChange=false;
 listeners=new Set<()=>void>();
 constructor(save:Save|null){this.save=save}
 get level(){return levels[this.working.level-1]}
 get state(){return this.working}
 get activeRoom(){return this.recovering?recovery:roomFor(this.level,this.state.room)}
 get inRecovery(){return this.recovering}
 get gravity(){return this.level.id>=4||!!this.save&&this.save.unlocked>=4}
 get phase(){return this.level.id>=6||!!this.save&&this.save.unlocked>=6}
 get ending(){return this.pendingEnding}
 get sequenceCount(){return this.sequenceInput.length}
 get shownRoom(){return this.recovering?'Integrity recovery':this.activeRoom.id==='main'?this.level.title:this.activeRoom.id==='maintenance'?'Maintenance branch':this.activeRoom.id==='alternate'?'Phase side branch':this.activeRoom.id==='central'?'Central command':'Decision chamber '+this.activeRoom.id.toUpperCase()}
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return ()=>this.listeners.delete(listener)};
 snapshot=()=>this.version;
 emit(){this.version++;this.listeners.forEach(fn=>fn())}
 setPage(page:Page){
  this.page=page;
  this.port?.pause(page!=='play');
  if(page!=='play')this.store();
  this.emit();
 }
 replace(save:Save){this.save=save;persist(save);this.emit()}
 begin(level?:number,intro=false){
  if(!this.save)return;
  this.replay=level!==undefined&&level!==this.save.checkpoint.level&&(this.save.completed.includes(level)||level<this.save.unlocked);
  const previous=this.save.checkpoint;
  this.working=level===undefined||level===previous.level?structuredClone(previous):checkpoint(level);
  this.recovering=false;this.pendingChange=false;this.resetTransient();this.pendingEnding=undefined;this.lastStats=undefined;
  this.message=echoLines[this.state.room]??this.level.arrival;
  this.setPage(intro?'intro':this.state.lives===0?'collapse':'play');
  this.port?.room();
  if(this.level.id===8&&this.state.stats.time===0)this.port?.glitch(1);
  this.store();
 }
 attach(port:Port){this.port=port;port.pause(this.page!=='play')}
 detach(port:Port){if(this.port===port)this.port=undefined}
 store(){
  if(!this.save)return;
  if(!this.replay&&!this.recovering&&!this.pendingChange&&this.page!=='false'&&this.page!=='complete'&&this.page!=='ending'&&this.page!=='menu')this.save.checkpoint=structuredClone(this.state);
  persist(this.save);
 }
 resetTransient(){
  this.sequenceInput=[];this.failedSequences=0;this.recoveryReady=false;this.notice=null;this.hud={prompt:'',ability:'',signal:''};this.patternSignal=[];this.hintStep=0;this.hintKey='';
 }
 tick(delta:number){
  if(!this.save||this.page!=='play')return;
  this.state.stats.time+=delta;this.save.total.time+=delta;
 }
 count(key:Exclude<keyof Stats,'time'>){
  this.state.stats[key]++;
  if(this.save)this.save.total[key]++;
 }
 updateHud(update:Partial<Hud>){
  const next={...this.hud,...update};
  if(next.prompt!==this.hud.prompt||next.ability!==this.hud.ability||next.signal!==this.hud.signal){this.hud=next;this.emit()}
 }
 inform(title:string,text:string,kind:Notice['kind']='info'){this.notice={title,text,kind};this.emit()}
 flag(id:string){if(!this.state.flags.includes(id))this.state.flags.push(id);this.port?.refresh();this.emit();this.store()}
 has(id:string){return this.state.flags.includes(id)}
 visible(d:Device){
  if(d.reality&&d.reality!==this.state.reality||d.min!==undefined&&this.state.corruption<d.min||d.max!==undefined&&this.state.corruption>d.max)return false;
  if(this.inRecovery)return true;
  if(this.level.id===5&&d.id==='slow'&&this.failedSequences<2)return false;
  if(this.level.id===10){
   if(d.id==='false'&&(this.state.reality==='shadow'||this.has('unmasked')))return false;
   if(d.id==='real'&&!this.has('real'))return false;
   if(d.id==='true'&&(!this.has('real')||(this.save?.memories.length??0)<6))return false;
  }
  return true;
 }
 achieve(id:string){if(this.save&&unlock(this.save,id)){this.port?.sound('achievement');this.inform('Achievement unlocked',id,'secret');this.store()}}
 clue(d:Device,text=d.text??'',type:'log'|'mirror'='log'){
  if(!this.save)return;
  const id=this.level.id+'/'+this.activeRoom.id+'/'+d.id+(d.id==='clock'||d.id==='poster'?'/'+this.state.stage:'');
  if(!this.save.clues.some(c=>c.id===id)){
   this.save.clues.push({id,level:this.level.id,title:d.label,text,kind:type});this.count('clues');this.store();
  }
  this.inform(d.label,text);
 }
 memory(title:string,text:string){
  if(!this.save)return;
  const id=this.level.id+'/memory';
  if(this.save.memories.includes(this.level.id)){this.inform(title,text,'secret');return}
  this.save.memories.push(this.level.id);this.save.clues.push({id,level:this.level.id,title,text,kind:'memory'});this.count('secrets');
  this.port?.sound('secret');this.port?.glitch(0.35);this.inform('Memory recovered · '+title,text,'secret');
  if(this.save.memories.length===9)this.achieve('SECRET HUNTER');
  this.store();
 }
 hint(){
  if(this.page!=='play')return;
  const key=this.inRecovery?'recovery':this.level.id+'/'+this.state.room;
  if(key!==this.hintKey){this.hintStep=0;this.hintKey=key}
  const i=hintIndex(this.hintStep++);
  const hints=this.inRecovery?['Inspect the damaged integrity monitor.','Match the terminal glyphs to the sequence.','Activate ◇, △, ○ and use the return door.']:this.level.hints;
  this.count('hints');this.inform('Hint '+(i+1)+' / 3',hints[i],'hint');this.store();
 }
 changeCorruption(delta:number){
  if(this.recovering)return false;
  const next=corruption(this.state.corruption,delta);
  if(next===100){
   this.store();
   this.recovering=true;this.resetTransient();
   this.port?.room();this.port?.glitch(1);this.port?.sound('loop');
   this.inform('Reality collapse','Read the integrity monitor to restore the checkpoint.','warning');return true;
  }
  this.state.corruption=next;this.port?.refresh();this.store();this.emit();return false;
 }
 shift(reality:Reality){
  if(this.page!=='play'||this.recovering)return;
  this.state.reality=reality;this.port?.refresh();this.store();this.emit();
 }
 loop(delta=10){
  this.count('loops');this.count('mistakes');
  this.state.reality='normal';
  if(this.changeCorruption(delta))return;
  this.port?.room();this.port?.glitch(0.8);this.port?.sound('loop');
  this.inform('Anomaly loop','This checkpoint has repeated. Look for what changed.','warning');this.store();
 }
 moveRoom(room:string){
  this.state.room=room;this.state.reality='normal';this.sequenceInput=[];this.hintStep=0;
  this.message=echoLines[room]??this.level.arrival;
  this.port?.room();this.port?.sound('door');this.store();this.emit();
 }
 restart(retry=false){
  this.recovering=false;this.pendingChange=false;
  this.working=restoreCheckpoint(this.state,retry);
  this.resetTransient();this.setPage(this.state.lives===0?'collapse':'play');this.port?.room();this.store();
 }
 die(){
  if(this.page!=='play'||this.recovering)return;
  this.pendingChange=false;this.state.lives=Math.max(0,this.state.lives-1);this.count('deaths');
  if(this.state.lives===0){this.state.corruption=Math.min(99,this.state.corruption+10);this.setPage('collapse');return}
  if(this.changeCorruption(10))return;
  this.restart();this.port?.sound('respawn');
 }
 complete(ending?:Ending){
  if(!this.save||!['play','false'].includes(this.page))return;
  const id=this.level.id;
  this.lastStats={...this.state.stats};
  this.pendingEnding=ending;
  const eligible=id===5?this.state.stats.mistakes===0:id===9?this.state.stats.loops===0:id<10;
  if(eligible)this.achieve(chapters[id-1]);
  if(this.state.stats.deaths===0&&this.state.stats.hints===0)this.achieve('THE OBSERVER');
  if(ending==='The Escape')this.achieve('THE ESCAPED');
  if(ending==='The Awakened')this.achieve('THE AWAKENED');
  finish(this.save,id,this.lastStats,ending);
  if(!this.replay)this.save.checkpoint=id<10?checkpoint(id+1):checkpoint(10);
  this.setPage(ending?'ending':'complete');this.port?.sound('ending');
 }
 falseVictory(){
  this.store();this.setPage('false');this.port?.sound('ending');
 }
 exposeFalse(){
  if(this.page!=='false')return;
  this.setPage('play');
  this.flag('unmasked');
  this.state.corruption=Math.min(99,Math.max(55,this.state.corruption));
  this.port?.room();this.port?.glitch(0.9);this.inform('Containment loop exposed','Stabilize the chamber, then search Shadow for the dim anchor.','warning');this.store();
 }
 pattern(d:Device){
  const options=this.level.id===5&&!this.inRecovery?[memoryPattern,archivePattern]:[mirrorPattern];
  const result=sequence(this.sequenceInput,Number(d.id.slice(4)),options);
  this.sequenceInput=result.next;
  if(result.wrong){
   this.failedSequences++;if(!this.inRecovery)this.count('mistakes');
   this.port?.sound('failure');this.port?.glitch(.38);this.port?.refresh();this.inform('Sequence cleared','The terminals are ready for another attempt.','warning');
  }else if(result.solved===0){
   if(this.inRecovery)this.recoveryReady=true;
   else if(!this.has('sequence')){this.flag('sequence');this.changeCorruption(-15)}
   this.port?.sound('solve');this.inform('Signal synchronized','The exit seal is ready.');
  }else if(result.solved===1)this.memory('Secondary mnemonic','017 volunteered to preserve memories. Consent did not include indefinite containment.');
  else this.inform('Signal received',this.sequenceInput.map(n=>symbols[n]).join('   '));
 }
 interact(d:Device){
  if(this.page!=='play'||!this.visible(d)) return;
  this.port?.sound(d.kind==='door'?'door':'terminal');
  const id=d.id;
  if(d.kind==='tile'){this.pattern(d);return}
  if(this.inRecovery){
   if(id==='return'){
    if(!this.recoveryReady){this.locked('Synchronize the three terminals.');return}
    this.recovering=false;this.state.corruption=40;this.state.reality='normal';this.state.flags=[];
    this.resetTransient();this.port?.room();this.achieve('SECOND CHANCE');this.store();
   }else if(d.kind==='log')this.clue(d);
   return;
  }
  if(d.kind==='memory'){this.memory(d.label,d.text??'');return}
  if(d.kind==='log'){
   const text=id==='clock'&&this.state.stage===1?'The second hand moves counterclockwise.':id==='poster'&&this.state.stage===3?'The printed emblem is reversed. A change means return through the entrance.':id==='echo'&&this.state.stats.loops>0?'This chamber already ran once. The shield route returns here. Find the warning triangle.':d.text;
   this.clue(d,text);return;
  }
  switch(this.level.id){
   case 1:
    if(id==='red')this.complete();
    if(id==='green')this.loop(15);
    if(id==='blue'){this.count('mistakes');if(!this.changeCorruption(15))this.moveRoom('maintenance')}
    if(id==='return')this.moveRoom('main');
    break;
   case 2:
    if(id==='monitor'){
     if(this.state.stage%2===1||this.state.corruption>=25)this.memory('Subject 016 transmission','Forward is reliable only when nothing changes.');
     else this.inform('Security monitor','One subject detected. Signal normal.');
    }else if(id===corridorDirection(this.state.stage)){
     if(this.state.stage===4){this.changeCorruption(-15);this.complete()}
     else{this.state.stage++;this.port?.room();this.port?.glitch(.28);this.inform('Transit sector','New pass. Check the clock and poster.');this.store()}
    }else this.loop();
    break;
   case 3:
    if(id==='mirror')this.clue(d,mirrorLanes.map(l=>l.unsafe?'▲':'━').join('  ')+'   |   '+mirrorPattern.map(n=>symbols[n]).join('  '),'mirror');
    if(id==='echo-image')this.memory('Prior reflection','The mirror holds an image of 017 from a previous run.');
    if(id==='exit')this.has('sequence')?this.complete():this.locked('Align the three optical terminals.');
    break;
   case 4:
    if(id==='ceiling'||id==='floor'){this.flag(id);this.port?.sound('solve');this.inform('Relay synchronized',id==='ceiling'?'Ceiling relay online.':'Floor relay online.')}
    if(id==='wrong'){this.loop();if(!this.inRecovery)this.inform('Alignment rejected','The stabilized exit is on the floor.','warning')}
    if(id==='exit')this.has('ceiling')&&this.has('floor')?this.complete():this.locked('Both vertical relays must be online.');
    break;
   case 5:
    if(id==='show'||id==='slow'){
     this.sequenceInput=[];this.patternSignal=memoryPattern.map(n=>symbols[n]);this.patternDuration=id==='slow'?9000:5000;
     this.inform('Signal playback',id==='slow'?'Slow demonstration active.':'Watch the five-glyph demonstration.');
    }
    if(id==='exit')this.has('sequence')?this.complete():this.locked('Reconstruct the primary signal.');
    break;
   case 6:
    if(id==='power'||id==='service'){this.flag(id);this.port?.sound('solve');this.inform('Power restored',d.label+' online.')}
    if(id==='pad'||id==='pad2')this.inform('Shared anchor','Press Q to switch realities on this landing.');
    if(id==='bad'){this.count('loops');if(!this.changeCorruption(10))this.moveRoom('alternate')}
    if(id==='return')this.moveRoom('main');
    if(id==='exit')this.has('power')&&this.has('service')?this.complete():this.locked('Restore both phase-specific power relays.');
    break;
   case 7:
    if(id==='record')this.port?.record();
    if(id==='exit')this.has('paired')?this.complete():this.locked('Plates A and B must register together.');
    break;
   case 8:
    if(id==='up'||id==='down'){if(!this.changeCorruption(id==='up'?20:-20))this.inform('Integrity adjusted','Corruption '+this.state.corruption+'%.');break}
    if(id==='anchor'){this.shift(this.state.reality==='corrupt'?'normal':'corrupt');this.port?.glitch();this.port?.sound('shift')}
    if(id==='power'||id==='core'){this.flag(id);this.inform(d.label,id==='core'?'Core secured. Stabilize the gateway.':'Stable power online.')}
    if(id==='exit')this.has('core')&&this.has('power')?this.complete():this.locked('Stable power and gateway core are required.');
    break;
   case 9:
    if(id==='wrong')this.loop(15);
    if(id==='next')this.moveRoom(({a:'b',b:'c',c:'central'} as Record<string,string>)[this.state.room]);
    if(id==='exit')this.complete();
    break;
   case 10:
    if(id==='stabilizer'){this.changeCorruption(-25);this.inform('Gateway stabilized','Corruption '+this.state.corruption+'%.')}
    if(id==='false')this.falseVictory();
    if(id==='anchor'){
     if(this.state.corruption>=40){this.locked('Stability must exceed 60%.');break}
     this.flag('real');this.port?.glitch(.6);this.inform('Origin gate located','Return to Normal. ECHO kept the simulation running to protect you from a surface it could no longer observe.');
    }
    if(id==='real'||id==='true'){
     if(this.state.corruption>=40)this.locked('Stability must exceed 60%.');
     else this.complete(id==='real'?'The Escape':'The Awakened');
    }
    break;
  }
 }
 locked(reason:string){this.port?.sound('failure');this.inform('Access locked',reason,'warning')}
}
