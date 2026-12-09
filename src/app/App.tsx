import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { Campaign, type Page } from '../game/campaign';
import { levels, mirrorLanes, mirrorPattern, symbols } from '../game/levels';
import { formatTime, fresh, loadSave, loadSettings, persistSettings, type Settings, type Stats } from '../game/state';

const introLines=['SYSTEM INITIALIZING...','SUBJECT IDENTIFIED: 017','MEMORY STATUS: UNKNOWN','REALITY SYNCHRONIZATION: FAILED','CONTAINMENT STATUS: ACTIVE','OBJECTIVE: FIND THE EXIT'];
const controls=[['A / D or ← / →','Move'],['Space / W / ↑','Jump'],['S / ↓','Crouch'],['E','Interact'],['Q','Shift reality'],['F','Reverse gravity in vector fields'],['R','Restart checkpoint'],['J','Journal'],['H','Progressive hint'],['Esc','Pause / back'],['M','Mute'],['Enter','Confirm']];
const num=(n:number)=>String(n).padStart(2,'0');
const artUrl=import.meta.env.BASE_URL+'assets/portal.jpg';
const navKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS'];

function Mark({size=23}:{size?:number}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 28 28" fill="none"><path d="M14 1.5 26 8.4v11.2L14 26.5 2 19.6V8.4L14 1.5Z" stroke="currentColor"/><path d="m8 11 6-3.5 6 3.5v6l-6 3.5-6-3.5v-6Z" stroke="currentColor"/><path d="m14 9 3 5-3 5-3-5 3-5Z" fill="currentColor"/></svg>}
function FullIcon(){return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none"><path d="M3 7V3h4m6 0h4v4m0 6v4h-4m-6 0H3v-4" stroke="currentColor" strokeWidth="1.5"/></svg>}
function Arrow(){return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none"><path d="M4 10h11m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.4"/></svg>}
function AudioIcon({mute}:{mute:boolean}){
 return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10h4l5-4v12l-5-4H4z"/>{mute?<path d="m17 10 4 4m0-4-4 4"/>:<path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/>}</svg>;
}
function Button({children,onClick,disabled=false,variant='',detail}:{children:ReactNode;onClick:()=>void;disabled?:boolean;variant?:string;detail?:string}){
 return <button className={'action '+variant} onClick={onClick} disabled={disabled}>
  <span className="action-copy"><span>{children}</span>{detail&&<small>{detail}</small>}</span>
  <span className="arrow"><Arrow/></span>
 </button>;
}
function Frame({title,kicker,close,children,wide=false}:{title:string;kicker:string;close?:()=>void;children:ReactNode;wide?:boolean}){
 return <section className={'panel '+(wide?'wide':'')} aria-label={title}>
  <header><div><div className="eyebrow">{kicker}</div><h2>{title}</h2></div>{close&&<button className="text-button" onClick={close}><kbd>ESC</kbd> Back</button>}</header>
  {children}
 </section>;
}
function StatList({stats}:{stats:Stats}){
 const entries=[['Active time',formatTime(stats.time)],['Deaths',stats.deaths],['Loops',stats.loops],['Clues',stats.clues],['Memories',stats.secrets],['Hints',stats.hints]];
 return <div className="stats">{entries.map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>;
}
function Menu({savedLevel,select,fullscreen,mute,onMute,navigate}:{savedLevel?:number;select:(name:string)=>void;fullscreen:()=>void;mute:boolean;onMute:()=>void;navigate:()=>void}){
 const checkpoint=savedLevel?levels[savedLevel-1]:undefined;
 const primary=checkpoint?'Continue':'New Game';
 const secondary=checkpoint?'New Game':'Continue';
 return <div className="title-screen">
  <div className="hero-image" style={{backgroundImage:'url('+artUrl+')'}}/><div className="hero-shade"/><div className="void-fog"/>
  <header className="menu-top">
   <span className="logo-mark"><Mark/><span>SUBJECT <strong>017</strong></span></span>
   <div className="quick"><button onClick={onMute} aria-label={mute?'Unmute':'Mute'} aria-pressed={mute}><AudioIcon mute={mute}/></button><button onClick={fullscreen} aria-label="Fullscreen"><FullIcon/></button></div>
  </header>
  <main className="title-content">
   <div className="subtitle">ESCAPE THE BROKEN REALITY</div>
   <h1 data-title="GLITCHWORLD">GLITCH<span>WORLD</span></h1>
   <p className="tagline">Every mistake changes the world.</p>
   <nav className="title-nav" aria-label="Main menu" onPointerOver={e=>{
    const button=(e.target as Element).closest('button:not(:disabled)');
    if(button&&!button.contains(e.relatedTarget as Node|null))navigate();
   }}>
    <Button variant="primary" detail={checkpoint?num(checkpoint.id)+' / '+checkpoint.title:undefined} onClick={()=>select(primary)}>{primary}</Button>
    <Button variant="secondary" disabled={!checkpoint} onClick={()=>select(secondary)}>{secondary}</Button>
    <div className="menu-tools">
     {['Level Selection','How to Play','Settings','Credits'].map(name=><button key={name} onClick={()=>select(name)}>{name}</button>)}
    </div>
   </nav>
  </main>
  <footer className="menu-footer"><div>V1.0.0</div><div className="footer-quote">TRUST NOTHING. NOTICE EVERYTHING.</div><div><kbd>↑</kbd> <kbd>↓</kbd> NAVIGATE <kbd>ENTER</kbd> SELECT</div></footer>
 </div>;
}
function Hud({c,s}:{c:Campaign;s:Settings}){
 const stability=100-(c.inRecovery?100:c.state.corruption);
 const [dismissed,setDismissed]=useState<typeof c.notice>(null);
 const note=c.notice;
 useEffect(()=>{
  if(!note||c.page!=='play')return;
  const timer=window.setTimeout(()=>setDismissed(note),note.kind==='hint'||note.text.length>120?11500:7600);
  return ()=>clearTimeout(timer);
 },[note,c.page]);
 return <div className={'hud '+(c.state.reality==='shadow'?'shadow':c.state.reality==='corrupt'||c.inRecovery?'corrupt':'')}>
  <div className="hud-top">
   <div className="chapter-id"><span className="chapter-number" aria-label={'Chapter '+c.level.id}>{num(c.level.id)}</span><div><div className="eyebrow">{c.level.sector}</div><strong>{c.shownRoom}</strong></div></div>
   <div className="stability" aria-label={'Reality stability '+stability+' percent'}><div>REALITY STABILITY <b>{stability}%</b></div><div className="meter" role="meter" aria-label="Reality stability" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stability}><span style={{width:stability+'%'}}/></div></div>
   <div className="lives" aria-label={c.state.lives+' stability fragments'}>{[1,2,3].map(i=><span className={i<=c.state.lives?'live':''} key={i}>◆</span>)}<small aria-label={(c.save?.memories.length??0)+' memories'}>✧ {num(c.save?.memories.length??0)}</small></div>
  </div>
   {note&&note!==dismissed&&<aside className={'notice '+note.kind} aria-live="polite">
   <span className="notice-icon" aria-hidden="true">{note.kind==='warning'?'!':note.kind==='secret'?'✧':note.kind==='hint'?'?':'▤'}</span>
   <div><small>{note.title}</small><p>{note.text}</p></div>
  </aside>}
  {c.hud.signal&&<div className="signal" aria-live="polite">{c.hud.signal.startsWith('SIGNAL')?
   <><small>MEMORY SIGNAL</small><div className="signal-glyphs">{Array.from({length:5},(_,i)=><span key={i}>{c.hud.signal.trim().split(/\s+/)[i+1]??'·'}</span>)}</div></>:
   c.hud.signal}</div>}
  <span className="screen-reader-only" aria-live="polite">{c.hud.prompt&&'Press E · '+c.hud.prompt}</span>
  <div className="hud-bottom">
   <div className="objective"><div className="eyebrow">CURRENT OBJECTIVE</div><strong>{c.inRecovery?'Restore stability using the damaged monitor.':c.level.objective}</strong>{s.subtitles&&<p>{c.message}</p>}</div>
   <div className="abilities">{c.phase&&<span><kbd>Q</kbd> {c.state.reality.toUpperCase()}</span>}{c.gravity&&<span><kbd>F</kbd> {c.hud.ability||'VECTOR OFFLINE'}</span>}<span><kbd>J</kbd> JOURNAL</span></div>
  </div>
 </div>;
}
function SettingsPanel({s,update,close,fullscreen,full}:{s:Settings;update:(value:Partial<Settings>)=>void;close:()=>void;fullscreen:()=>void;full:boolean}){
 const toggle=(label:string,key:keyof Settings)=> <label className="setting" key={key}><span>{label}</span><input type="checkbox" role="switch" checked={Boolean(s[key])} onChange={e=>update({[key]:e.target.checked})}/></label>;
 const slider=(label:string,key:keyof Settings,min=0,max=1)=><label className="setting" key={key}><span>{label}</span><input type="range" min={min} max={max} step=".05" value={Number(s[key])} onChange={e=>update({[key]:Number(e.target.value)})}/><output>{Math.round(Number(s[key])*100)}%</output></label>;
 return <Frame title="Settings" kicker="SYSTEM CONFIGURATION" close={close} wide><div className="settings-columns">
  <div><h3>Audio</h3>{slider('Master volume','master')}{slider('Music volume','music')}{slider('Sound effects','sfx')}{toggle('Mute','mute')}</div>
  <div><h3>Graphics</h3><label className="setting">Quality <select value={s.quality} onChange={e=>update({quality:e.target.value as Settings['quality']})}><option>Low</option><option>Medium</option><option>High</option></select></label>
   {slider('Particles','particles')}{slider('Glitch intensity','glitch')}{toggle('Screen shake','shake')}{toggle('Chromatic aberration','chroma')}{toggle('Reduced motion','motion')}
   <button className="text-button fullscreen-setting" onClick={fullscreen}><FullIcon/> {full?'Exit fullscreen':'Enter fullscreen'}</button></div>
  <div><h3>Accessibility</h3>{toggle('High-contrast clues','contrast')}{toggle('Subtitles','subtitles')}{slider('Clue text size','textSize',.85,1.5)}{toggle('Reduced flashing','flashing')}{toggle('Progressive hints','hints')}{toggle('Color symbols','symbols')}</div>
 </div></Frame>;
}
function ChapterMap({c,close,choose}:{c:Campaign;close:()=>void;choose:(level:number)=>void}){
 return <Frame title="Chapter Map" kicker="FACILITY NETWORK" close={close} wide><div className="map"><svg className="map-path" aria-hidden="true" viewBox="0 0 1000 240" preserveAspectRatio="none"><path d="M100 60H900V180H100" vectorEffect="non-scaling-stroke"/></svg>
  {levels.map(l=>{
   const enabled=l.id<=(c.save?.unlocked??0),done=c.save?.completed.includes(l.id),current=c.save?.checkpoint.level===l.id,record=c.save?.records[l.id];
   return <button key={l.id} className={'node '+(current?'current ':'')+(done?'done':'')} disabled={!enabled} onClick={()=>choose(l.id)}>
    <span className="node-number">{num(l.id)}</span><strong>{enabled?l.title:'Undiscovered'}</strong><small>{done?'COMPLETE':enabled?'UNLOCKED':'LOCKED'}{record?' · '+formatTime(record.time):''}{c.save?.memories.includes(l.id)?' · ✧':''}</small>
   </button>;
  })}
 </div></Frame>;
}
function Journal({c,close}:{c:Campaign;close:()=>void}){
 const [tab,setTab]=useState('Current');
 const tabs=['Current','Previous','Memories','Symbols'];
 const entries=c.save?.clues.filter(x=>tab==='Memories'?x.kind==='memory':x.kind!=='memory'&&(tab==='Current'?x.level===c.level.id:x.level!==c.level.id))??[];
 return <Frame title="Clue Journal" kicker="017 / MEMORY ARCHIVE" close={close} wide>
  <nav className="tabs" aria-label="Journal categories">{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}</button>)}</nav>
  {tab==='Symbols'?<div className="symbol-guide"><p>Match the glyphs in records to their corresponding devices.</p><div>{symbols.map(symbol=><span key={symbol}>{symbol}</span>)}</div>{c.save?.clues.some(x=>x.kind==='mirror')&&<p>Optical chamber reflection · {mirrorLanes.map(l=>l.unsafe?'▲':'━').join(' ')} · {mirrorPattern.map(i=>symbols[i]).join(' ')}</p>}</div>:
   <div className="entries">{entries.length?entries.map(e=><article key={e.id}><small>CHAPTER {num(e.level)} · {e.kind.toUpperCase()}</small><h3>{e.title}</h3><p>{e.text}</p></article>):<p>Nothing has been recorded here yet.</p>}</div>}
 </Frame>;
}
export function App(){
 const [campaign]=useState(()=>new Campaign(loadSave()));
 const [settings,setSettings]=useState(loadSettings);
 const [full,setFull]=useState(false);
 const [confirm,setConfirm]=useState(false);
 const [origin,setOrigin]=useState<Page>('menu');
 const [intro,setIntro]=useState(1);
 const [falseReady,setFalseReady]=useState(false);
 const [copy,setCopy]=useState('');
 const [loadError,setLoadError]=useState('');
 const [small,setSmall]=useState(()=>matchMedia('(pointer: coarse) and (max-width: 900px)').matches);
 const root=useRef<HTMLDivElement>(null),host=useRef<HTMLDivElement>(null),settingsRef=useRef(settings);
 const c=campaign;
 useSyncExternalStore(c.subscribe,c.snapshot);
 const page=c.page;
 const update=(value:Partial<Settings>)=>setSettings(s=>({...s,...value}));
 useEffect(()=>{settingsRef.current=settings;persistSettings(settings)},[settings]);
 useEffect(()=>{
  const query=matchMedia('(pointer: coarse) and (max-width: 900px)');
  const change=()=>setSmall(query.matches);
  query.addEventListener('change',change);return ()=>query.removeEventListener('change',change);
 },[]);
 useEffect(()=>{
  const node=host.current;
  if(!node||small)return;
  let alive=true,release:(()=>void)|undefined;
  void import('../game/scene').then(({mountGame})=>{
   if(!alive)return;
   const game=mountGame(node,c,()=>settingsRef.current);release=()=>game.destroy(true);
  }).catch(()=>{if(alive)setLoadError('The game renderer could not start. Reload in a desktop browser with Canvas or WebGL support.')});
  return ()=>{alive=false;release?.()};
 },[c,small]);
 useEffect(()=>{
  const sync=()=>setFull(!!document.fullscreenElement);
  document.addEventListener('fullscreenchange',sync);return ()=>document.removeEventListener('fullscreenchange',sync);
 },[]);
 const fullscreen=()=>{
  if(document.fullscreenElement)void document.exitFullscreen().catch(()=>undefined);
  else void root.current?.requestFullscreen?.().catch(()=>undefined);
 };
 function menu(){c.store();c.setPage('menu');setOrigin('menu')}
 function back(){if(confirm)setConfirm(false);else if(page==='pause'||page==='journal'||page==='intro')c.setPage('play');else if(['map','settings','controls','credits'].includes(page))c.setPage(origin)}
 function open(next:Page){setOrigin(c.page);c.setPage(next)}
 function newGame(){setConfirm(false);c.replace(fresh());setIntro(1);c.begin(1,true)}
 function choose(id:number){if(c.save)c.begin(id)}
 function select(name:string){
  c.port?.sound('menu');
  if(name==='New Game'){if(c.save)setConfirm(true);else newGame()}
  if(name==='Continue')c.begin();
  if(name==='Level Selection')open('map');
  if(name==='How to Play')open('controls');
  if(name==='Settings')open('settings');
  if(name==='Credits')open('credits');
 }
 useEffect(()=>{
  if(page!=='intro')return;
  const timer=setInterval(()=>setIntro(i=>Math.min(6,i+1)),460);
  const finish=setTimeout(()=>c.setPage('play'),3550);
  return ()=>{clearInterval(timer);clearTimeout(finish)};
 },[page,c]);
 useEffect(()=>{
  if(page!=='false'){setFalseReady(false);return}
  const t=setTimeout(()=>setFalseReady(true),2100);return ()=>clearTimeout(t);
 },[page]);
 useEffect(()=>{
  if(page==='play'){if(document.activeElement instanceof HTMLElement)document.activeElement.blur();return}
  const frame=requestAnimationFrame(()=>root.current?.querySelector<HTMLElement>('.focus-zone button.primary:not(:disabled), .focus-zone header button:not(:disabled), .focus-zone nav button:not(:disabled), .focus-zone .action:not(:disabled)')?.focus());
  return ()=>cancelAnimationFrame(frame);
 },[page,confirm,falseReady]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   const modal=['BUTTON','INPUT','SELECT'].includes((e.target as HTMLElement)?.tagName);
   if(e.code==='KeyM'&&!e.repeat){e.preventDefault();setSettings(s=>({...s,mute:!s.mute}));return}
   if(e.code==='Escape'&&!e.repeat){
    if(page==='play'){e.preventDefault();c.setPage('pause')}
    else back();
    return;
   }
   if(e.code==='KeyJ'&&!e.repeat&&(page==='play'||page==='journal')){e.preventDefault();c.setPage(page==='play'?'journal':'play');return}
   if(page==='play')return;
   if(e.code==='Enter'&&page==='intro'){e.preventDefault();c.setPage('play');return}
   if(e.code==='KeyE'&&page==='false'&&falseReady&&!e.repeat){e.preventDefault();c.exposeFalse();return}
   if(e.code==='Enter'&&modal||!navKeys.includes(e.code)||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return;
   const zone=root.current?.querySelector('.focus-zone');
   const buttons=Array.from(zone?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);
   if(!buttons.length)return;
   e.preventDefault();
   const index=buttons.indexOf(document.activeElement as HTMLButtonElement),delta=['ArrowUp','ArrowLeft','KeyW'].includes(e.code)?-1:1;
   buttons[index<0?0:(index+delta+buttons.length)%buttons.length].focus();c.port?.sound('menu');
  };
  window.addEventListener('keydown',key);
  return ()=>window.removeEventListener('keydown',key);
 });
 const chapterComplete=page==='complete'||page==='ending';
 const result=c.lastStats;
 const rating=result?(result.secrets>0&&result.hints===0&&result.deaths===0?'Signal intact':result.clues>0&&result.deaths<=1?'Signal recovered':'Signal restored'):'';

 async function copySummary(){
  const save=c.save;if(!save)return;
  const result='GLITCHWORLD | '+formatTime(save.total.time)+' active · '+save.total.deaths+' deaths · '+save.total.loops+' loops · '+save.endings.length+'/3 endings · '+save.memories.length+' memories · '+save.achievements.length+'/14 achievements';
  try{await navigator.clipboard.writeText(result);setCopy('Copied to clipboard')}catch{setCopy(result)}
 }
 return <div ref={root} className={'shell '+(settings.motion?'reduce-motion ':'')+(settings.flashing?'reduce-flashing ':'')+(settings.contrast?'contrast':'')} style={{'--clue-scale':settings.textSize} as CSSProperties}>
  {small?<div className="device-message"><Mark size={40}/><h2>GLITCHWORLD</h2><p>GlitchWorld requires a desktop or laptop with a keyboard.</p></div>:<div className="viewport">
   <div className="game-host" ref={host} aria-label="GLITCHWORLD game world" />
   {page==='play'&&<Hud key={c.level.id+'/'+c.activeRoom.id} c={c} s={settings}/>}
   {loadError&&page!=='menu'&&<div className="renderer-error" role="alert">{loadError}</div>}
   {page==='menu'&&<div className={confirm?'menu-layer':'menu-layer focus-zone'} ref={node=>{if(node)node.inert=confirm}}><Menu savedLevel={c.save?.checkpoint.level} select={select} fullscreen={fullscreen} mute={settings.mute} onMute={()=>update({mute:!settings.mute})} navigate={()=>c.port?.sound('menu')}/></div>}
   {page==='menu'&&confirm&&<div className="overlay focus-zone"><Frame title="Start a new campaign?" kicker="CONTAINMENT RESET"><p>This will erase the saved campaign, including discovered endings and memories.</p><div className="button-stack"><Button onClick={()=>setConfirm(false)} variant="primary">Keep saved campaign</Button><Button onClick={newGame}>Erase progress and start</Button></div></Frame></div>}
   {page==='intro'&&<div className="overlay terminal focus-zone"><div className="terminal-content"><Mark size={42}/>{introLines.slice(0,intro).map((line,i)=><p key={line} className={i===3?'alarm':''}><span>{num(i+1)} /</span> {line}</p>)}<button className="text-button" onClick={()=>c.setPage('play')}><kbd>ENTER</kbd> Skip sequence</button></div></div>}
   {!['play','menu','intro'].includes(page)&&<div className={'overlay focus-zone '+(page==='false'?'false-overlay':'')} style={origin==='menu'&&['settings','map','controls','credits'].includes(page)?{backgroundImage:'linear-gradient(#090b16e8,#090b16f1),url('+artUrl+')'}:undefined}>
    {page==='pause'&&<Frame title="Paused" kicker={'CHAPTER '+num(c.level.id)+' / '+c.level.title} close={back}><div className="button-stack">
     <Button variant="primary" onClick={()=>c.setPage('play')}>Resume</Button><Button onClick={()=>c.restart()}>Restart Checkpoint</Button><Button onClick={()=>open('controls')}>Controls</Button><Button onClick={()=>open('settings')}>Settings</Button><Button onClick={()=>open('map')}>Level Selection</Button><Button onClick={menu}>Main Menu</Button>
    </div></Frame>}
    {page==='controls'&&<Frame title="How to Play" kicker="SUBJECT ORIENTATION" close={back}><div className="controls">{controls.map(([key,meaning])=><div key={key}><kbd>{key}</kbd><span>{meaning}</span></div>)}</div></Frame>}
    {page==='settings'&&<SettingsPanel s={settings} update={update} close={back} fullscreen={fullscreen} full={full}/>}
    {page==='map'&&<ChapterMap c={c} close={back} choose={choose}/>}
    {page==='journal'&&<Journal c={c} close={back}/>}
    {page==='credits'&&<Frame title="Credits" kicker="GLITCHWORLD / V.1.0.0" close={back}><p>GLITCHWORLD · Escape the Broken Reality</p><p>Original level design, procedural environment art and synthesized sound. Title artwork created with OpenAI image generation.</p><p>Built with React, TypeScript, Vite and Phaser 3.</p></Frame>}
    {page==='collapse'&&<Frame title="Reality Collapse" kicker="STABILITY FRAGMENTS DEPLETED"><p>Restore the checkpoint to reconstitute Subject 017.</p><div className="button-stack"><Button variant="primary" onClick={()=>c.restart(true)}>Retry Checkpoint</Button><Button onClick={menu}>Main Menu</Button></div></Frame>}
    {page==='false'&&<div className="false-content"><div className="eyebrow">EXPERIMENT COMPLETE · 017 / 017 / 017</div><h2>CONGRATULATIONS.<br/>YOU ESCAPED.</h2>
     {falseReady&&<><p>SUBJECT STATUS · STILL CONTAINED<br/>REALITY INTEGRITY · 0%</p><div className="button-stack"><Button variant="primary" onClick={()=>c.exposeFalse()}>Inspect status [E]</Button><Button onClick={()=>c.complete('The Loop')}>Accept completion</Button></div></>}
    </div>}
    {chapterComplete&&<Frame title={page==='ending'?(c.ending??'Campaign Complete'):c.level.title} kicker={page==='ending'?'ENDING DISCOVERED':'CHAPTER '+num(c.level.id)+' COMPLETE'} wide>
     {result&&<StatList stats={page==='ending'&&c.save?c.save.total:result}/>}{page==='complete'&&<p className="rating">Completion rating · {rating}</p>}
     {page==='ending'&&<><p className="ending-counts">{c.save?.endings.length} / 3 endings · {c.save?.memories.length} / 9 memories · {c.save?.achievements.length} / 14 achievements</p><div className="teaser">SUBJECT 017 DISCONNECTED.<br/>SUBJECT 018 CONNECTING...<br/>THE REALITY WAS NEVER YOURS.<strong>GLITCHWORLD WILL CONTINUE.</strong></div></>}
     <div className="result-actions">
      <Button variant="primary" onClick={()=>page==='ending'?c.begin(10):choose(c.level.id+1)}>{page==='ending'?'Final Checkpoint':'Continue'}</Button>
      <Button onClick={()=>choose(c.level.id)}>Replay</Button><Button onClick={()=>open('map')}>Level Selection</Button>
      {page==='ending'&&<Button onClick={()=>void copySummary()}>Copy Results</Button>}
     </div>{copy&&page==='ending'&&<output className="copy">{copy}</output>}
    </Frame>}
   </div>}
  </div>}
 </div>;
}
