import { beforeEach, describe, expect, it } from 'vitest';
import { Campaign } from '../game/campaign';
import { Recorder } from '../game/ghost';
import { levels, memoryPattern, mirrorPattern } from '../game/levels';
import { checkpoint, corruption, fresh, hintIndex, loadSave, parseSave, persist, restoreCheckpoint, safePosition, validateLevels } from '../game/state';

function run(level:number){
 const save=fresh();save.unlocked=10;save.checkpoint=checkpoint(level);
 const c=new Campaign(save);c.begin();
 return c;
}
function use(c:Campaign,id:string){
 const device=c.activeRoom.devices.find(d=>d.id===id);
 if(!device)throw new Error('Device missing: '+id);
 c.interact(device);
}
beforeEach(()=>{
 const values=new Map<string,string>();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>values.get(key)??null,
  setItem:(key:string,value:string)=>values.set(key,value)
 }});
});
describe('save and progression',()=>{
 it('round-trips saves and rejects invalid data',()=>{
  const save=fresh();persist(save);expect(loadSave()).toEqual(save);
  expect(parseSave({...save,version:7})).toBeNull();
  expect(parseSave({...save,checkpoint:{...save.checkpoint,room:'missing'}})).toBeNull();
  expect(parseSave({...save,records:{1:{time:-1}}})).toBeNull();
  localStorage.setItem('glitchworld.campaign.v1','{');expect(loadSave()).toBeNull();
 });
 it('unlocks next levels and preserves the latest checkpoint on replay',()=>{
  const c=new Campaign(fresh());c.begin();use(c,'red');
  expect(c.save?.unlocked).toBe(2);
  expect(c.save?.achievements.includes('FIRST AWAKENING')).toBe(true);
  c.begin(1);use(c,'red');
  expect(c.save?.checkpoint.level).toBe(2);
 });
 it('restores checkpoint-local flags and preserves corridor stage',()=>{
  const start={...checkpoint(2),stage:3,lives:1,flags:['temp']};
  expect(restoreCheckpoint(start)).toEqual({...start,flags:[]});
  expect(restoreCheckpoint(start,true).lives).toBe(3);
 });
 it('retains clues through death and allows full retry',()=>{
  const c=run(1);use(c,'report');c.flag('discard');
  c.die();expect(c.state.lives).toBe(2);expect(c.has('discard')).toBe(false);expect(c.save?.clues.length).toBe(1);
  c.die();c.die();expect(c.page).toBe('collapse');c.restart(true);
  expect(c.page).toBe('play');expect(c.state.lives).toBe(3);
 });
});
describe('puzzles',()=>{
 it('loops and visits a maintenance branch without spending a life',()=>{
  const c=run(1);use(c,'green');expect(c.state.stats.loops).toBe(1);
  expect(c.state.lives).toBe(3);use(c,'blue');expect(c.activeRoom.id).toBe('maintenance');
  use(c,'memory');use(c,'return');expect(c.save?.memories).toEqual([1]);use(c,'red');expect(c.page).toBe('complete');
 });
 it('advances through five authored corridor passes',()=>{
  const c=run(2);use(c,'forward');use(c,'forward');expect(c.state.stage).toBe(1);
  for(const choice of ['back','forward','back','forward'])use(c,choice);
  expect(c.page).toBe('complete');
 });
 it('resets the mirror sequence on a bad glyph',()=>{
  const c=run(3);use(c,'tile1');expect(c.sequenceCount).toBe(0);use(c,'exit');expect(c.page).toBe('play');
  for(const n of mirrorPattern)use(c,'tile'+n);
  use(c,'exit');expect(c.page).toBe('complete');
 });
 it('requires both gravity relays',()=>{
  const c=run(4);use(c,'ceiling');use(c,'exit');expect(c.page).toBe('play');
  use(c,'floor');use(c,'exit');expect(c.page).toBe('complete');
 });
 it('supports replayable memory signals and the primary sequence',()=>{
  const c=run(5);use(c,'show');expect(c.patternSignal.length).toBe(5);
  for(const n of memoryPattern)use(c,'tile'+n);
  use(c,'exit');expect(c.save?.achievements.includes('PERFECT MEMORY')).toBe(true);
 });
 it('requires power on both realities',()=>{
  const c=run(6);use(c,'service');expect(c.has('service')).toBe(false);
  use(c,'power');c.shift('shadow');use(c,'service');c.shift('normal');use(c,'exit');expect(c.page).toBe('complete');
 });
 it('keeps the temporal exit locked until both plate signals register',()=>{
  const c=run(7);use(c,'exit');expect(c.page).toBe('play');c.flag('paired');use(c,'exit');expect(c.page).toBe('complete');
 });
 it('honors corruption thresholds and recovers from collapse',()=>{
  const c=run(8);use(c,'power');use(c,'up');use(c,'up');use(c,'anchor');use(c,'core');use(c,'anchor');
  use(c,'up');use(c,'up');expect(c.inRecovery).toBe(true);
  for(const n of mirrorPattern)use(c,'tile'+n);
  use(c,'return');expect(c.state.corruption).toBe(40);expect(c.inRecovery).toBe(false);
  expect(c.save?.achievements.includes('SECOND CHANCE')).toBe(true);
  use(c,'down');use(c,'power');use(c,'up');use(c,'up');use(c,'anchor');use(c,'core');use(c,'anchor');use(c,'down');use(c,'down');use(c,'exit');
  expect(c.page).toBe('complete');expect(corruption(95,10)).toBe(100);expect(corruption(10,-25)).toBe(0);
 });
 it('routes through the three ECHO decisions',()=>{
  const c=run(9);use(c,'next');use(c,'next');use(c,'next');expect(c.activeRoom.id).toBe('c');
  c.shift('shadow');use(c,'next');expect(c.activeRoom.id).toBe('central');use(c,'exit');expect(c.page).toBe('complete');
 });
 it('persists three endings and exposes the false-victory escape',()=>{
  const c=run(10);use(c,'false');expect(c.page).toBe('false');expect(c.save?.endings).toEqual([]);
  c.complete('The Loop');c.begin();use(c,'false');c.exposeFalse();
  expect(c.page).toBe('play');expect(c.state.corruption).toBe(55);use(c,'stabilizer');c.shift('shadow');use(c,'anchor');c.shift('normal');use(c,'real');
  c.begin();c.save!.memories=[1,2,3,4,5,6];c.shift('shadow');use(c,'anchor');c.shift('normal');use(c,'true');
  expect(loadSave()?.endings).toEqual(['The Loop','The Escape','The Awakened']);
 });
});
describe('deterministic utilities',()=>{
 it('clamps hints and stores uses',()=>{
  const c=run(2);c.hint();c.hint();c.hint();c.hint();expect(c.notice?.title).toBe('Hint 3 / 3');expect(c.state.stats.hints).toBe(4);expect(hintIndex(12)).toBe(2);
 });
 it('bounds ghost samples and interpolates replay',()=>{
  const r=new Recorder(),p={x:0,y:0,face:1,motion:0,gravity:1};
  r.start(p);r.update(50,{...p,x:100});r.update(11950,{...p,x:500});r.update(25,p);
  expect(r.count).toBe(241);expect(r.ghost()?.x).toBe(50);
  r.update(60000,p);expect(r.ghost()?.x).toBe(500);r.clear();expect(r.ghost()).toBeUndefined();
 });
 it('rejects reality destinations intersecting active solids',()=>{
  const b={x:60,y:30,w:100,h:40,reality:'shadow' as const};
  expect(safePosition(75,35,20,20,[b],'normal')).toBe(true);
  expect(safePosition(75,35,20,20,[b],'shadow')).toBe(false);
 });
 it('validates the authored levels and rejects malformed data',()=>{
  expect(validateLevels()).toEqual([]);
  const broken=structuredClone(levels);broken[0].rooms[0].spawn.x=-1;
  expect(validateLevels(broken).some(e=>e.includes('Unsafe spawn'))).toBe(true);
 });
});
