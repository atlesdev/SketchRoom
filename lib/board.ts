export type Point=[number,number,number?]
// Anchor position, incoming control and outgoing control, in pairs.
export type Anchor=[number,number,number,number,number,number]
export type Box={x:number,y:number,w:number,h:number}
export type ColorStop={at:number,color:string}
export type Axis=[[number,number],[number,number]]
// a, b and angle keep existing boards and two-color clients compatible.
export type Fill={mode:"solid"|"linear"|"radial",a:string,b:string,angle:number,axis?:Axis,stops?:ColorStop[]}
export const maxStops=64
export type Mask={w:number,h:number,runs:number[]}
export type Item=Box & {id:string,kind:"ink"|"rect"|"ellipse"|"triangle"|"line"|"path"|"arrow"|"text"|"sticky"|"image"|"html"|"wire"|"link"|"label"|"background"|"region",locked?:boolean,lockGroup?:string,highlight?:boolean,textColor?:string,fill?:Fill,mask?:Mask,opacity?:number,color?:string,thick?:number,points?:Point[],anchors?:Anchor[],closed?:boolean,text?:string,asset?:string,html?:string,title?:string,fromAI?:boolean}
export type Scope=Box & {mode:string,ids:string[],asset?:string}
export type Chat={id:string,role:'user'|'assistant',message:string,context?:Scope,target?:string,answered?:number,created:number,replyTo?:string}
export type BoardChange={action:"rename",name:string}|{action:"icon",icon:string|null}|{action:"delete"}
export type Board={id:string,name:string,icon?:string|null,revision:number,updated:number}
export type State={boards:Board[],board:Board,items:Item[],messages:Chat[]}
export const uid=()=>crypto.randomUUID()
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export function bounds(items:Box[]):Box {
  items=items.filter(i=>(i as Item).kind!=="background")
  if(!items.length) return {x:0,y:0,w:800,h:550}
  const x=Math.min(...items.map(i=>i.x)), y=Math.min(...items.map(i=>i.y))
  return {x,y,w:Math.max(1,Math.max(...items.map(i=>i.x+i.w))-x),h:Math.max(1,Math.max(...items.map(i=>i.y+i.h))-y)}
}
export const overlap=(a:Box,b:Box,gap=0)=>a.x<=b.x+b.w+gap&&a.y<=b.y+b.h+gap&&a.x+a.w+gap>=b.x&&a.y+a.h+gap>=b.y
export const isId=(x:unknown):x is string=>typeof x==='string'&&/^[\w-]{1,96}$/.test(x)
export const validBox=(o:Box)=>o&&[o.x,o.y,o.w,o.h].every(x=>Number.isFinite(x)&&Math.abs(x)<10000000)&&o.w>0&&o.h>0
const isColor=(s:string)=>typeof s==="string"&&/^#[\da-f]{6}([\da-f]{2})?$/i.test(s)
function validFill(f:Fill){
  return !!f&&["solid","linear","radial"].includes(f.mode)&&isColor(f.a)&&isColor(f.b)&&Number.isFinite(f.angle)
    && (f.axis===undefined||Array.isArray(f.axis)&&f.axis.length===2&&f.axis.every(p=>
      Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7))
      &&(f.axis[0][0]!==f.axis[1][0]||f.axis[0][1]!==f.axis[1][1]))
    && (f.stops===undefined||Array.isArray(f.stops)&&f.stops.length>=2&&f.stops.length<=maxStops
      &&f.stops.every(s=>!!s&&isColor(s.color)&&Number.isFinite(s.at)&&s.at>=0&&s.at<=1))
}
function validMask({w,h,runs}:Mask){
  return [w,h].every(n=>Number.isInteger(n)&&n>0&&n<=1600)&&Array.isArray(runs)&&runs.length>0&&runs.length%3===0&&runs.length<=33000&&runs.every((n,j)=>Number.isInteger(n)&&n>=0&&(j%3===0?n<h:j%3===1?n<w:n<=w&&n>runs[j-1]))
}
export const canFill=(i:Item)=>["rect","ellipse","triangle","sticky","region"].includes(i.kind)||i.kind==="path"&&i.closed
export function validItem(i:Item) {
  return validBox(i)&&isId(i.id)&&['ink','rect','ellipse','triangle','line','path','arrow','text','sticky','image','html','wire','link','label','region','background'].includes(i.kind)
    && (i.kind!=='path'||Array.isArray(i.anchors)&&i.anchors.length>=2&&i.anchors.length<=1000&&typeof i.closed==='boolean'
      &&i.anchors.every(a=>Array.isArray(a)&&a.length===6&&a.every(n=>Number.isFinite(n)&&Math.abs(n)<1e7)))
    && (i.kind!=='line'||i.points?.length===2)
    && (i.kind!=='image'||isId(i.asset)) &&(!i.color||isColor(i.color))
    && (i.locked===undefined||typeof i.locked==="boolean")
    && (i.lockGroup===undefined||isId(i.lockGroup))
    && (i.highlight===undefined||i.kind==="ink"&&typeof i.highlight==="boolean")
    && (i.textColor===undefined||isColor(i.textColor))
    && (i.opacity===undefined||Number.isFinite(i.opacity)&&i.opacity>=0&&i.opacity<=1)
    && (i.fill===undefined||validFill(i.fill))
    && (i.kind!=="region"||!!i.mask&&validMask(i.mask)&&!!i.fill)
    && (i.kind==="background"?i.id==="background"&&!!i.fill:i.id!=="background")
    &&(!i.thick||Number.isFinite(i.thick)&&i.thick>0&&i.thick<=100)
    && [i.html,i.text,i.title].every(v=>v==null||typeof v==='string') &&(i.kind!=='html'||!!i.html)
    &&(i.kind!=='ink'&&i.kind!=='arrow'&&i.kind!=='line'||Array.isArray(i.points)&&i.points.length>=1&&i.points.every(p=>Array.isArray(p)&&p.length>=2&&p.every(Number.isFinite)))
    && JSON.stringify(i).length<=180000
}
export function beside(scope:Box,all:Item[],w:number,h:number):Box{
  const box={x:Math.round(scope.x+scope.w+88),y:Math.round(scope.y),w,h}
  const byX=[...all].sort((a,b)=>a.x-b.x)
  for(const i of byX) if(overlap(i,box,32))box.x=Math.round(i.x+i.w+88)
  return box
}
export const demoItems:Item[]=[
 {id:"paper",kind:"wire",x:0,y:0,w:286,h:542,title:"Music player sketch"},
 {id:"prototype",kind:"html",x:426,y:0,w:286,h:542,title:"Music player",html:"@afterglow",fromAI:true},
 {id:"connector",kind:"link",x:303,y:217,w:105,h:61},
 {id:"sketch-title",kind:"label",x:54,y:-70,w:178,h:55,text:"Sketch"},
 {id:"preview-title",kind:"label",x:469,y:-70,w:200,h:55,text:"Prototype"},
]
export const sampleChat:Chat[]=[
 {id:"sample-q",role:'user',message:"Turn my sketch into a music player. Keep it minimal and let the album art stand out.",created:1,answered:1},
 {id:"sample-a",role:'assistant',message:"I built a working player next to your sketch. The background picks up the colors of the cover, and the controls stay within thumb’s reach.",target:"prototype",created:2}
]
