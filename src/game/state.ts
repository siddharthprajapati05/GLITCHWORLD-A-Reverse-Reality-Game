import { levels, recovery, type Level, type Rect, type Reality } from './levels';
export type Ending='The Loop'|'The Escape'|'The Awakened';
export type Stats={time:number;deaths:number;loops:number;hints:number;mistakes:number;clues:number;secrets:number};
export const blankStats=():Stats=>({time:0,deaths:0,loops:0,hints:0,mistakes:0,clues:0,secrets:0});
export type Clue={id:string;level:number;title:string;text:string;kind:'log'|'memory'|'mirror'};
export type Checkpoint={level:number;room:string;stage:number;lives:number;corruption:number;reality:Reality;flags:string[];stats:Stats};
export type Save={version:1;checkpoint:Checkpoint;unlocked:number;completed:number[];clues:Clue[];memories:number[];endings:Ending[];achievements:string[];total:Stats;records:Record<number,Stats>};
export const checkpoint=(level=1):Checkpoint=>({level,room:level===9?'a':'main',stage:0,lives:3,corruption:level===8?20:0,reality:'normal',flags:[],stats:blankStats()});
export const fresh=():Save=>({version:1,checkpoint:checkpoint(),unlocked:1,completed:[],clues:[],memories:[],endings:[],achievements:[],total:blankStats(),records:{}});
const saveKey='glitchworld.campaign.v1';
const settingsKey='glitchworld.settings.v1';
export type Settings={master:number;music:number;sfx:number;mute:boolean;quality:'Low'|'Medium'|'High';particles:number;glitch:number;shake:boolean;chroma:boolean;motion:boolean;contrast:boolean;subtitles:boolean;textSize:number;flashing:boolean;hints:boolean;symbols:boolean};
export const defaultSettings:Settings={master:0.7,music:0.58,sfx:0.65,mute:false,quality:'Medium',particles:0.65,glitch:0.65,shake:true,chroma:true,motion:false,contrast:false,subtitles:true,textSize:1,flashing:false,hints:true,symbols:true};
function read(key:string):unknown {try{return JSON.parse(localStorage.getItem(key)??'null')}catch{return null}}
function write(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value))}catch{/* storage may be unavailable */}}
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const number=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const int=(v:unknown,min:number,max:number):v is number=>number(v,min,max)&&Number.isInteger(v);
const all=(v:unknown,test:(x:unknown)=>boolean)=>Array.isArray(v)&&v.every(test);
const isString=(v:unknown)=>typeof v==='string';
const isStats=(v:unknown):v is Stats=>obj(v)&&Object.keys(blankStats()).every(key=>number(v[key]));
const validLevel=(n:unknown)=>int(n,1,levels.length);
const isReality=(r:unknown)=>r==='normal'||r==='shadow'||r==='corrupt';
const isClue=(x:unknown)=>obj(x)&&isString(x.id)&&validLevel(x.level)&&isString(x.title)&&isString(x.text)&&['log','memory','mirror'].includes(String(x.kind));
export function parseSave(raw:unknown):Save|null {
 if(!obj(raw)||raw.version!==1||!obj(raw.checkpoint)||!validLevel(raw.unlocked))return null;
 const c=raw.checkpoint;
 if(!int(c.level,1,raw.unlocked as number)||!levels[c.level-1].rooms.some(r=>r.id===c.room)||!int(c.stage,0,c.level===2?4:0)||
    !int(c.lives,0,3)||!number(c.corruption,0,99)||!isReality(c.reality)||!all(c.flags,isString)||!isStats(c.stats))return null;
 if(!all(raw.completed,validLevel)||!all(raw.clues,isClue)||!all(raw.memories,validLevel)||!all(raw.endings,x=>['The Loop','The Escape','The Awakened'].includes(String(x)))||
    !all(raw.achievements,isString)||!isStats(raw.total)||!obj(raw.records)||!Object.entries(raw.records).every(([key,value])=>validLevel(Number(key))&&isStats(value)))return null;
 return structuredClone(raw) as unknown as Save;
}
export const loadSave=()=>parseSave(read(saveKey));
export const persist=(save:Save)=>write(saveKey,save);
export function loadSettings():Settings {
 const raw=read(settingsKey);
 if(!obj(raw))return {...defaultSettings};
 const settings={...defaultSettings};
 for(const key of Object.keys(settings) as (keyof Settings)[]){
   const value=raw[key],fallback=settings[key];
   if((typeof fallback==='boolean'&&typeof value==='boolean')||
   (typeof fallback==='number'&&number(value,key==='textSize'?0.85:0,key==='textSize'?1.5:1))||
   (key==='quality'&&(value==='Low'||value==='Medium'||value==='High')))Object.assign(settings,{[key]:value});
 }
 return settings;
}
export const persistSettings=(settings:Settings)=>write(settingsKey,settings);
export const corruption=(current:number,delta:number)=>Math.max(0,Math.min(100,current+delta));
export function safePosition(x:number,y:number,w:number,h:number,solids:Rect[],reality:Reality){
 return !solids.some(b=>(!b.reality||b.reality===reality)&&x+w/2>b.x+0.6&&x-w/2<b.x+b.w-0.6&&y+h/2>b.y+0.6&&y-h/2<b.y+b.h-0.6);
}
export const corridorDirection=(stage:number)=>stage===1||stage===3?'back':'forward';
export function sequence(input:number[],value:number,patterns:number[][]){
 const next=[...input,value];
 if(patterns.some(p=>next.length===p.length&&p.every((n,i)=>n===next[i])))return {next:[],solved:patterns.findIndex(p=>next.length===p.length&&p.every((n,i)=>n===next[i])),wrong:false};
 return patterns.some(p=>next.every((n,i)=>p[i]===n))?{next,solved:-1,wrong:false}:{next:[],solved:-1,wrong:true};
}
export const hintIndex=(uses:number)=>Math.min(2,uses);
export function unlock(save:Save,id:string){
 if(save.achievements.includes(id))return false;
 save.achievements.push(id);return true;
}
export function finish(save:Save,level:number,stats:Stats,ending?:Ending){
 if(!save.completed.includes(level))save.completed.push(level);
 save.unlocked=Math.max(save.unlocked,Math.min(level+1,levels.length));
 if(!save.records[level]||stats.time<save.records[level].time)save.records[level]={...stats};
 if(ending&&!save.endings.includes(ending))save.endings.push(ending);
}
export const restoreCheckpoint=(current:Checkpoint,retry=false):Checkpoint=>({...structuredClone(current),flags:[],reality:'normal',lives:retry?3:current.lives});
export function validateLevels(data:Level[]=levels){
 const errors:string[]=[];
 if(new Set(data.map(l=>l.id)).size!==data.length)errors.push('Duplicate level IDs');
 for(const l of data){
  if(l.id<1||l.id>data.length||!data.some(x=>x.id===l.id+1)&&l.id!==data.length)errors.push('Invalid transition at '+l.id);
  if(!l.rooms.some(r=>r.id===(l.id===9?'a':'main'))||new Set(l.rooms.map(r=>r.id)).size!==l.rooms.length)errors.push('Invalid checkpoint at '+l.id);
  for(const r of l.rooms){
   if(!r.spawn||r.spawn.x<20||r.spawn.x>r.width-20||!safePosition(r.spawn.x,r.spawn.y,24,42,r.solids,'normal'))errors.push('Unsafe spawn at '+r.id);
   if(!r.devices.some(d=>d.kind==='door'||d.id==='exit'))errors.push('Missing exit at '+r.id);
   if(new Set(r.devices.map(d=>d.id)).size!==r.devices.length)errors.push('Duplicate devices at '+r.id);
   if(r.solids.concat(r.hazards).some(b=>b.reality&&!isReality(b.reality)))errors.push('Invalid geometry reality at '+r.id);
   for(const d of r.devices){
    if(d.reality&&!isReality(d.reality))errors.push('Invalid device reality '+d.id);
    if((d.kind==='log'||d.kind==='memory')&&!d.text)errors.push('Missing clue '+d.id);
    if(d.id==='blue'&&!l.rooms.some(x=>x.id==='maintenance')||d.id==='bad'&&!l.rooms.some(x=>x.id==='alternate'))errors.push('Missing branch destination '+d.id);
   }
  }
 }
 if(!recovery.devices.some(d=>d.id==='return'))errors.push('Missing recovery exit');
 return errors;
}
export const formatTime=(ms:number)=>{const sec=Math.floor(ms/1000);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')};
