import Phaser from 'phaser';
import type { Campaign } from './campaign';
import { mirrorLanes, mirrorPattern, symbols, type Device, type Rect } from './levels';
import type { Pose } from './ghost';
import type { Settings } from './state';

const line=(g:Phaser.GameObjects.Graphics,x:number,y:number,a:number,b:number,color:number,alpha=1,width=1)=>{g.lineStyle(width,color,alpha);g.lineBetween(x,y,a,b)};
const fill=(g:Phaser.GameObjects.Graphics,x:number,y:number,w:number,h:number,c:number,a=1)=>{g.fillStyle(c,a);g.fillRect(x,y,w,h)};
const colors={normal:0x73dcea,shadow:0xb28cff,corrupt:0xf35e87};
export const phaseColor=(c:Campaign)=>c.inRecovery?0xf6bc72:colors[c.state.reality];
const textStyle=(color='#a6bacb',size=13):Phaser.Types.GameObjects.Text.TextStyle=>({fontFamily:'ui-monospace, Menlo, monospace',fontSize:size,color,letterSpacing:2});
const hex=(n:number)=>'#'+n.toString(16).padStart(6,'0');
export function backdrop(scene:Phaser.Scene,c:Campaign){
 const room=c.activeRoom, accent=c.inRecovery?0xf6bc72:c.level.color;
 const sky=scene.add.graphics().setScrollFactor(0).setDepth(-9);
 for(let y=0;y<720;y+=8){
  const t=Math.sin(y/720*Math.PI)*0.72;
  fill(sky,0,y,1280,8,Phaser.Display.Color.GetColor(7+t*12,10+t*15,19+t*26));
 }
 const distant=scene.add.graphics().setScrollFactor(.24,1).setDepth(-8);
 for(let x=-100;x<room.width;x+=174){
  const h=115+(x+100)%142;
  fill(distant,x,500-h,103,h,0x141827);
  fill(distant,x+8,500-h+15,87,h-15,0x101625);
  for(let j=0;j<4;j++)fill(distant,x+14+j*18,505-h,10,4,j%2?accent:0x8ca9c2,.22);
  line(distant,x+52,315,x+52,500-h,0x1c2435,1,6);
 }
 for(let i=0;i<18;i++)fill(distant,0,390+i*8,room.width,8,accent,.016+Math.sin(i/18*Math.PI)*.025);
 const architecture=scene.add.graphics().setScrollFactor(.67,1).setDepth(-6);
 fill(architecture,0,130,room.width,18,0x111523);
 fill(architecture,0,170,room.width,9,0x252637,.77);
 for(let x=75;x<room.width+240;x+=254){
  fill(architecture,x+23,210,220,360,0x273149,.46);
  fill(architecture,x+29,216,208,350,0x0c1321,.74);
  for(let y=238;y<554;y+=45){
   fill(architecture,x+38,y,190,42,0x202a3e,.38);
   line(architecture,x+38,y+1,x+228,y+1,0x7085a0,.17);
  }
  fill(architecture,x,155,18,433,0x101521);
  fill(architecture,x+18,174,3,407,0x31354a,.7);
  line(architecture,x+10,175,x+91,123,0x212737,1,9);
  fill(architecture,x+73,200,101,7,0x272c3e);
  fill(architecture,x+81,204,85,2,accent,.8);
  for(let i=0;i<5;i++){
   const edge=i*7;
   architecture.fillStyle(accent,.028);
   architecture.fillPoints([{x:x+81+edge,y:206},{x:x+166-edge,y:206},{x:x+241-edge*2,y:531},{x:x+12+edge*2,y:531}],true);
  }
  for(let j=0;j<3;j++)line(architecture,x+27,453+j*10,x+191,453+j*10,0x211f32,1,4);
 }
 const signage=scene.add.text(100,278,'SECTOR '+String(c.level.id).padStart(2,'0')+'   /   '+c.level.sector.toUpperCase(),textStyle('#596279',15)).setScrollFactor(.67,1).setDepth(-5).setAlpha(.72);
 const props=scene.add.graphics().setDepth(-3);
 for(const y of [474,495]){
  line(props,0,y,room.width,y,0x0b0f19,1,10);
  line(props,0,y-3,room.width,y-3,0x46536b,.66,2);
  for(let x=36;x<room.width;x+=128){
   fill(props,x,y-7,7,14,0x46536b);
   fill(props,x+1,y-5,2,2,accent,.45);
  }
 }
 for(let x=32;x<room.width;x+=193){
  fill(props,x-3,530,116,54,0x0a101a);
  fill(props,x,534,110,50,0x202a3c);
  fill(props,x+6,540,98,35,0x0e1623);
  fill(props,x+2,535,106,2,0x55647d);
  fill(props,x+87,564,12,2,accent,.52);
  for(let j=0;j<7;j++)line(props,x+10+j*13,548,x+4+j*13,570,0x242a3b,.9,3);
 }
 if(c.level.id===1&&room.id==='main'){
  props.fillStyle(0x1b243a,1);props.fillRoundedRect(37,364,117,217,21);
  props.lineStyle(2,accent,.44);props.strokeRoundedRect(37,364,117,217,21);
  props.fillStyle(0x344364,.56);props.fillRoundedRect(48,381,94,169,14);
  line(props,103,383,83,438,accent,.48);line(props,83,438,115,459,accent,.48);line(props,83,438,58,451,accent,.48);
  for(let i=0;i<8;i++)line(props,54,408+i*16,136,408+i*16,accent,.10);
  scene.add.text(65,391,'017',textStyle('#b8b0ee',20)).setDepth(-2);
  scene.add.text(173,509,'A / D  MOVE',textStyle('#8296a8',12)).setDepth(-2);
  scene.add.text(447,475,'SPACE  JUMP',textStyle('#8296a8',12)).setDepth(-2);
 }
 const machinery=scene.add.graphics().setScrollFactor(.82,1).setDepth(-4);
 const dial=scene.add.graphics().setDepth(-1);
 if(!c.inRecovery){
  const center=room.width*.54;
  if(c.level.id===2){
   scene.add.text(415,332,c.state.stage===3?'◀   Ʌ   ◀':'▶   V   ▶',textStyle('#9ca8b2',21)).setDepth(-2);
   for(const x of [355,740,1110]){fill(machinery,x,249,88,6,accent,.6);fill(machinery,x-3,245,94,4,0x364453)}
   fill(machinery,860,261,4,30,0x3a4658);fill(machinery,836,284,41,17,0x252d40);
   fill(machinery,866,289,6,5,0xca6376);
  }
  if(c.level.id===4||c.level.id===6||c.level.id===10){
   const x=c.level.id===10?780:center;
   const y=c.level.id===4?364:395;
   for(let i=0;i<9;i++){
    machinery.lineStyle(i%3===0?5:1,accent,.08+(i%3)*.05);
    machinery.strokeCircle(x,y,92+i*12);
   }
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6, r=199;
    line(machinery,x+Math.cos(a)*r,y+Math.sin(a)*r,x+Math.cos(a)*(r+14),y+Math.sin(a)*(r+14),accent,.43,3);
   }
   fill(machinery,x-139,y-1,278,2,accent,.14);fill(machinery,x-1,y-139,2,278,accent,.14);
  }
  if(c.level.id===5||c.level.id===9){
   const columns=c.level.id===5?6:4;
   for(let i=0;i<columns;i++){
    const x=300+i*134;
    fill(machinery,x,298,94,198,0x212538);fill(machinery,x+6,304,82,186,0x0b1222);
    for(let r=0;r<9;r++){fill(machinery,x+13,319+r*17,68,8,0x293349);fill(machinery,x+70,322+r*17,6,2,accent,(i+r)%3?.33:.9)}
   }
  }
  if(c.level.id===7){
   for(let i=0;i<5;i++){
    const x=350+i*220;machinery.lineStyle(2,accent,.21);
    machinery.strokeRoundedRect(x,222,126,297,57);
    machinery.strokeRoundedRect(x+8,230,110,281,48);
    line(machinery,x+63,200,x+63,222,accent,.28,3);
    fill(machinery,x+31,427,64,3,accent,.33);
   }
  }
 }
 if(c.level.id===3){
  for(const l of mirrorLanes){
   fill(props,l.x+1,563,l.w-2,19,l.unsafe?0x613449:0x254553,.75);
   scene.add.text(l.x+l.w/2,568,['I','II','III','IV','V'][l.id],textStyle(l.unsafe?'#ffc8aa':'#a6c4df',12)).setOrigin(.5).setDepth(-1);
  }
 }
 if(c.level.id===4){
  for(const x of [360,1515]){line(props,x,192,x,580,0xfbbf24,.28,2);scene.add.text(x+14,313,'↕  VECTOR FIELD',textStyle('#caac72')).setDepth(-2)}
 }
 const atmosphere=scene.add.graphics().setDepth(7).setScrollFactor(0);
 const motes=Array.from({length:48},(_,i)=>({x:(i*139.17)%1280,y:125+(i*89.7)%449,s:1+i%3}));
 const cracks=scene.add.graphics().setDepth(-2);
 let previousPhase:string|undefined;
 return (time:number,current:Settings)=>{
  const phase=c.inRecovery?'corrupt':c.state.reality;
  if(phase!==previousPhase){
   signage.setColor(phase==='normal'?'#68728d':hex(phaseColor(c)));
   previousPhase=phase;
  }
  atmosphere.clear();cracks.clear();dial.clear();
  if(c.level.id===2&&!c.inRecovery){
   const x=754,y=401,hand=(time/(current.motion?1e8:690))*(c.state.stage===1?-1:1);
   dial.fillStyle(0x101728);dial.fillCircle(x,y,35);
   dial.lineStyle(2,accent,.63);dial.strokeCircle(x,y,35);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6;line(dial,x+Math.sin(a)*29,y+Math.cos(a)*29,x+Math.sin(a)*24,y+Math.cos(a)*24,accent,.64);
   }
   line(dial,x,y,x+Math.sin(hand)*25,y-Math.cos(hand)*25,accent,.9,2);
   line(dial,x,y,x+10,y+10,0x9aacbf,.76,3);
  }
  const count=Math.floor((current.quality==='Low'?12:current.quality==='High'?48:30)*current.particles);
  const offset=current.motion?0:time/100;
  for(let i=0;i<count;i++){
   const p=motes[i],x=(p.x+offset*(1+i%4))%1280,y=p.y+Math.sin(offset*.045+i)*14;
   fill(atmosphere,x,y,p.s,p.s,phaseColor(c),.1+(i%4)*.055);
  }
  const corrupt=c.inRecovery?80:c.state.corruption;
  if(phase!=='normal'||corrupt>=25)fill(atmosphere,0,105,1280,455,phaseColor(c),phase==='normal'?.028:phase==='shadow'?.08:.12);
  if(corrupt>=50){
   for(let x=390;x<room.width;x+=281){
    line(cracks,x,260,x+44,322,0xf45581,.38,2);line(cracks,x+44,322,x+10,365,0xf45581,.29,2);line(cracks,x+10,365,x+64,422,0xf45581,.22);
   }
  }
  if(current.quality!=='Low')for(let y=95;y<580;y+=6)fill(atmosphere,0,y,1280,1,0x070913,.11);
 };
}
export function platform(g:Phaser.GameObjects.Graphics,b:Rect,tint:number){
 fill(g,b.x,b.y,b.w,b.h,0x111724);
 fill(g,b.x,b.y,b.w,4,0x778ba1);
 fill(g,b.x,b.y+5,b.w,2,tint,.58);
 fill(g,b.x,b.y+9,b.w,Math.min(23,b.h-9),0x293142);
 if(b.h<32)return;
 for(let n=b.x+16;n<b.x+b.w-9;n+=68){
  fill(g,n,b.y+12,3,4,0x708194,.55);
  if(b.h>=60){
   fill(g,n-11,b.y+34,57,41,0x1b2334);
   fill(g,n-9,b.y+36,53,2,0x39475f);
   for(let i=0;i<4;i++)fill(g,n+1,b.y+44+i*5,31,2,0x0c111b);
   fill(g,n+37,b.y+46,2,2,tint,.46);
  }
 }
}
export function hazard(g:Phaser.GameObjects.Graphics,b:Rect){
 fill(g,b.x,b.y,b.w,5,0xf8a277,.86);
 for(let x=b.x;x<b.x+b.w-5;x+=12){g.fillStyle(0xed6881,.85);g.fillTriangle(x,b.y+4,x+5,b.y-6,x+10,b.y+4)}
}
export function deviceArt(scene:Phaser.Scene,d:Device,c:Campaign,settings:Settings){
 const tint=d.tint??(d.kind==='memory'?0xc3a2ff:phaseColor(c));
 const g=scene.add.graphics().setDepth(1);
 const {x,y}=d;
 const activePlate=d.kind==='plate'?scene.add.rectangle(x,y-8,58,3,0xe1faff).setDepth(2).setVisible(false):undefined;
 if(d.kind==='door'){
  for(let i=0;i<7;i++){g.fillStyle(tint,.019);g.fillRoundedRect(x-55-i*4,y-175-i*3,110+i*8,179+i*3,14)}
  g.fillStyle(0x202538,1);g.fillRoundedRect(x-49,y-149,98,149,9);
  g.lineStyle(2,tint,.64);g.strokeRoundedRect(x-48,y-148,96,149,9);
  fill(g,x-34,y-130,68,129,0x080c18);fill(g,x-30,y-126,60,122,tint,d.id==='false'?.27:.095);
  for(let i=0;i<11;i++)line(g,x-28,y-121+i*10,x+28,y-121+i*10,tint,.075);
  fill(g,x-43,y-116,4,52,tint,.75);fill(g,x+39,y-116,4,52,tint,.75);
  fill(g,x-32,y-142,64,4,tint,.88);
  for(const side of [-1,1]){
   const rail=x+side*42;
   fill(g,rail-2,y-58,4,50,0x718197,.67);
   for(let i=0;i<4;i++)fill(g,rail-2,y-56+i*9,4,3,tint,.62);
  }
  fill(g,x-40,y-16,80,15,0x303951);
  fill(g,x-37,y-13,74,2,tint,.44);
 }else if(d.kind==='mirror'){
  g.fillStyle(0x24304e,1);g.fillRoundedRect(x-81,y-254,162,237,72);
  g.lineStyle(2,tint,.66);g.strokeRoundedRect(x-81,y-254,162,237,72);
  g.fillStyle(0x101a2e,1);g.fillRoundedRect(x-70,y-244,140,216,62);
  for(let i=0;i<11;i++)line(g,x-58,y-169+i*9,x+58,y-170+i*9,tint,.12);
  for(const l of mirrorLanes){const x0=x-51+l.id*22;fill(g,x0,y-112,17,7,l.unsafe?0xf08089:0xa3e1fa);if(l.unsafe)line(g,x0,y-108,x0+13,y-119,0xffbea5,.9,2)}
  scene.add.text(x,y-81,mirrorPattern.map(n=>symbols[n]).join(' '),textStyle(hex(tint),17)).setDepth(2).setOrigin(.5);
 }else if(d.kind==='plate'||d.kind==='tile'){
  g.fillStyle(0x1c273a);g.fillRoundedRect(x-31,y-48,62,43,5);
  g.lineStyle(1,tint,.44);g.strokeRoundedRect(x-31,y-48,62,43,5);
  fill(g,x-24,y-43,48,29,0x0b1522);
  fill(g,x-37,y-5,74,6,0x394b63);
  fill(g,x-29,y-8,58,3,tint,.88);
 }else if(d.kind==='memory'||d.kind==='anchor'){
  for(let i=0;i<7;i++){g.fillStyle(tint,.038);g.fillCircle(x,y-30,12+i*5)}
  g.lineStyle(1,tint,.65);g.strokeCircle(x,y-29,25);
  line(g,x-29,y-3,x+29,y-3,tint,.65);
 }else {
  const ceiling=y<230, dir=ceiling?1:-1;
  const top=ceiling?y+4:y-52;
  g.fillStyle(0x323e54);g.fillRoundedRect(x-29,top,58,48,5);
  fill(g,x-24,top+5,48,34,0x081422);
  for(let row=0;row<5;row++)fill(g,x-22,top+7+row*6,44,1,tint,.15);
  fill(g,x-18,top+42,13,2,tint,.8);
  fill(g,x+13,top+42,5,2,0xfbd5a0,.7);
  line(g,x-19,y+dir*43,x+19,y+dir*43,tint,.82,2);
  fill(g,x+17,ceiling?y+5:y-14,3,3,tint);
 }
 const glyph=scene.add.text(x,d.kind==='door'?y-83:d.kind==='mirror'?y-151:d.kind==='plate'||d.kind==='tile'?y-27:y<230?y+25:y-28,d.symbol,textStyle(hex(tint),d.kind==='door'?32:d.kind==='mirror'?27:19)).setOrigin(.5).setDepth(3);
 if(!settings.symbols&&d.kind==='door'&&d.tint)glyph.setAlpha(.35);
 const label=scene.add.text(x,d.kind==='door'?y-172:d.kind==='mirror'?y-265:d.kind==='plate'||d.kind==='tile'?y-54:y<230?y+62:y-61,d.kind==='tile'?'':d.label.toUpperCase(),textStyle(settings.contrast?'#ffffff':'#a4b2c6',settings.contrast?13:10)).setOrigin(.5).setDepth(3).setStroke('#09101e',3);
 return {
  visible:(show:boolean)=>{g.setVisible(show);glyph.setVisible(show);label.setVisible(show)},
  engaged:(active:boolean)=>{activePlate?.setVisible(active&&g.visible)},
  settings:(settings:Settings)=>{glyph.setAlpha(!settings.symbols&&d.kind==='door'&&d.tint ? .35 : 1);label.setColor(settings.contrast?'#ffffff':'#a4b2c6').setFontSize(settings.contrast?13:10)},
  animate:(time:number,highContrast:boolean)=>{if(glyph.visible&&d.kind==='anchor'&&!highContrast)glyph.setAlpha(.76+Math.sin(time*.003+x)*.2)}
 };
}
const verbs: Record<Device['kind'],string> = {
 door:'Enter', log:'Read', memory:'Recover', switch:'Use', tile:'Activate',
 plate:'Inspect', anchor:'Use', mirror:'Inspect'
};
export function interactionPrompt(scene:Phaser.Scene){
 const plate=scene.add.graphics().setDepth(9);
 const key=scene.add.text(0,0,'E',{...textStyle('#181122',14),fontStyle:'bold'}).setOrigin(.5).setDepth(9.1).setVisible(false);
 const caption=scene.add.text(0,0,'',{fontFamily:'system-ui, sans-serif',fontSize:15,color:'#f4efff',fontStyle:'bold'}).setOrigin(0,.5).setDepth(9.1).setVisible(false);
 let current:Device|undefined;
 return (d:Device|undefined, scroll:number, contrast:boolean)=>{
  plate.clear();
  if(!d){key.setVisible(false);caption.setVisible(false);current=undefined;return}
  if(d!==current){
   caption.setText(d.kind==='tile'&&d.label.startsWith('Activate ')?d.label:verbs[d.kind]+' · '+d.label);
   current=d;
  }
  const width=caption.width+54;
  const target=d.kind==='door'?d.y-151:d.kind==='mirror'?d.y-230:d.y<230?d.y+52:d.y-55;
  const y=Phaser.Math.Clamp(target+(d.y<230?46:-35),105,605);
  const x=Phaser.Math.Clamp(d.x-width/2,scroll+14,scroll+1280-width-14);
  const edge=d.y<230?y-17:y+17;
  line(plate,d.x,target,Phaser.Math.Clamp(d.x,x+10,x+width-10),edge,0xcdadff,.9);
  plate.fillStyle(0xc9a6ff);plate.fillCircle(d.x,target,3);
  plate.fillStyle(contrast?0x000000:0x100d20,.97);plate.fillRoundedRect(x,y-17,width,34,6);
  plate.lineStyle(1,contrast?0xffffff:0xbc95ff,.94);plate.strokeRoundedRect(x,y-17,width,34,6);
  plate.fillStyle(0xdfcbff);plate.fillRoundedRect(x+6,y-11,25,22,4);
  key.setPosition(x+18.5,y).setVisible(true);
  caption.setPosition(x+40,y).setVisible(true);
 };
}
const poly=(g:Phaser.GameObjects.Graphics,points:number[][],c:number)=>{g.fillStyle(c);g.fillPoints(points.map(([x,y])=>({x,y})),true)};
export function subject(g:Phaser.GameObjects.Graphics,p:Pose,time:number,accent:number,ghost=false,still=false){
 g.clear().setPosition(p.x,p.y).setScale(p.face,p.gravity).setAlpha(ghost?.46:1);
 const walk=still?0:Math.sin(time*.016)*p.motion*9;
 const squat=p.stance==='crouch'?9:p.stance==='land'?4:0;
 const breath=still?0:Math.sin(time/290)*1.1;
 const flight=p.stance==='jump'?-5:p.stance==='fall'?3:0;
 const arm=p.stance==='interact'?-18:walk*.7;
 if(!ghost){
  g.fillStyle(0x02060e,.6);g.fillEllipse(0,21,37,9);
  g.fillStyle(accent,.1);g.fillEllipse(0,20,34,6);
 }
 const outline=ghost?0x9f8cff:0x879cb6,visor=ghost?0xd9b7ff:accent;
 g.fillStyle(accent,.065);g.fillCircle(0,-7,23);
 line(g,-5,9+squat,-7+walk+flight,21,outline,1,7);line(g,5,9+squat,6-walk+flight,21,0x465369,1,7);
 line(g,-7+walk+flight,21,-1+walk+flight,21,0xb2bfd4,1,3);line(g,6-walk+flight,21,11-walk+flight,21,0x8992af,1,3);
 poly(g,[[-10,-7+squat],[8,-8+squat],[11,4+squat],[6,13+squat],[-8,12+squat],[-11,4+squat]],0x0b1120);
 line(g,-9,-4+squat,-12,7+squat+walk*.5,outline,.85,5);line(g,8,-3+squat,13,7+squat+arm,outline,.85,5);
 line(g,-3,1+squat,4,1+squat,0xb183ff,1,2);
 g.fillStyle(outline);g.fillRoundedRect(-12,-23+squat+breath,24,17,6);
 g.fillStyle(0x10192c);g.fillRoundedRect(-10,-22+squat+breath,21,15,6);
 g.fillStyle(visor,.24);g.fillRoundedRect(-3,-19+squat+breath,16,9,4);
 g.fillStyle(visor);g.fillRoundedRect(0,-17+squat+breath,11,4,2);
 fill(g,4,-17+squat+breath,7,1,0xf1fcff);
}
