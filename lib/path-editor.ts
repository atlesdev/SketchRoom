import {useLayoutEffect,useRef,useState,type RefObject} from "react"
import {uid,type Anchor,type Item,type Point} from "./board"
import {screenCanvas,shade,paintFill,type View} from "./paint"
import {anchorsOf,makePath,snapAngle,trace,insertOnEdge} from "./vector"

const point=(x:number,y:number):Anchor=>[x,y,x,y,x,y]
type Draft={nodes:Anchor[],closed:boolean}
type Drag={before:Draft,base:Draft,index:number,part:"new"|"anchor"|"in"|"out"|"close",start:Point,alt:boolean}
type Session={draft:Draft,undo:Draft[],redo:Draft[],source?:Item,drag?:Drag,selected:number}
function empty():Session{return {draft:{nodes:[],closed:false},undo:[],redo:[],selected:-1}}
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

export function usePathEditor(enabled:boolean,layer:RefObject<HTMLCanvasElement|null>,view:View,size:{w:number,h:number},dark:boolean,color:string,weight:number,commit:(i:Item,replace:boolean)=>void){
  const session=useRef<Session>(empty())
  const [version,refresh]=useState(0)
  const redraw=()=>refresh(n=>n+1)
  const sessionNow=session.current
  const {nodes,closed}=sessionNow.draft
  function reset(){session.current=empty();redraw()}
  function edit(i:Item){
    session.current={...empty(),source:i,draft:{nodes:anchorsOf(i,true),closed:!!i.closed}}
    redraw()
  }
  function saveStep(before:Draft){
    const s=session.current
    s.undo.push(before);if(s.undo.length>100)s.undo.shift()
    s.redo=[];redraw()
  }
  function history(back:boolean){
    const s=session.current
    if(s.drag)return
    const next=(back?s.undo:s.redo).pop()
    if(!next)return
    const other=back?s.redo:s.undo
    other.push(s.draft)
    s.draft=next;s.selected=-1;redraw()
  }
  function finish(close=session.current.draft.closed){
    const {source,draft,drag}=session.current
    if(drag||draft.nodes.length<2)return
    const item=makePath(draft.nodes,close,source?.id||uid(),source?.color||color,source?.thick||weight,source)
    reset();commit(item,!!source)
  }
  function removeNode(){
    const s=session.current,old=s.draft
    if(s.drag||!old.nodes.length||s.source&&old.nodes.length<=2)return
    const index=s.selected<0?old.nodes.length-1:s.selected
    s.draft={...old,nodes:old.nodes.filter((_,i)=>i!==index)}
    s.selected=-1;saveStep(old)
  }
  function down(start:Point,alt:boolean,touch:boolean){
    const s=session.current,before=s.draft,{nodes,closed}=before
    const near=(x:number,y:number)=>distance(start,[x,y])*view.z<(touch?14:9)
    let index=nodes.findIndex(a=>near(a[0],a[1]))
    let part:Drag["part"]="anchor"
    if(index===0&&nodes.length>=2&&!closed&&!alt&&!s.source)part="close"
    if(index<0){
      index=nodes.findIndex(a=>near(a[2],a[3])||near(a[4],a[5]))
      if(index>=0)part=near(nodes[index][2],nodes[index][3])?"in":"out"
      else{
        if(nodes.length>=1000)return
        const split=s.source&&insertOnEdge(nodes,closed,start,(touch?12:7)/view.z)
        if(split){
          index=split.index;s.draft={nodes:split.nodes,closed}
        }else{
          if(closed)return
          part="new";index=nodes.length
          s.draft={nodes:[...nodes,point(start[0],start[1])],closed:false}
        }
      }
    }
    s.selected=index;s.drag={before,base:s.draft,index,part,start,alt};redraw()
  }
  function move(p:Point,alt:boolean,shift:boolean){
    const s=session.current,g=s.drag
    if(!g){paint(p);return}
    const {index,start,base}=g
    if(distance(start,p)*view.z<3&&s.draft===base)return
    if(g.part==="close")g.part="anchor"
    const a=base.nodes[index]
    const [x,y]=a,dx=p[0]-start[0],dy=p[1]-start[1]
    const [u,v]=shift?snapAngle([x,y],p):p
    let next:Anchor
    if(g.part==="anchor"&&!g.alt)next=[x+dx,y+dy,a[2]+dx,a[3]+dy,a[4]+dx,a[5]+dy]
    else if(g.part==="in")next=[x,y,u,v,alt?a[4]:2*x-u,alt?a[5]:2*y-v]
    else next=[x,y,alt?a[2]:2*x-u,alt?a[3]:2*y-v,u,v]
    const updated=[...s.draft.nodes];updated[index]=next
    s.draft={...s.draft,nodes:updated};redraw()
  }
  function up(p:Point,alt:boolean,shift:boolean){
    const s=session.current,g=s.drag
    if(!g)return
    if(distance(g.start,p)*view.z>=3)move(p,alt,shift)
    s.drag=undefined
    if(g.part==="close"){finish(true);return}
    if(g.part==="anchor"&&g.alt&&s.draft===g.before){
      const nodes=[...s.draft.nodes],a=nodes[g.index]
      nodes[g.index]=point(a[0],a[1]);s.draft={...s.draft,nodes}
    }
    if(s.draft!==g.before)saveStep(g.before)
    else redraw()
  }
  function abortDrag(){
    const s=session.current
    if(s.drag){s.draft=s.drag.before;s.drag=undefined;s.selected=-1;redraw()}
  }
  function paint(cursor?:Point){
    if(!layer.current||!size.w)return
    const c=screenCanvas(layer.current,view,size.w,size.h)
    const {source,draft:{nodes,closed},selected}=session.current
    if(!nodes.length)return
    const unit=1/view.z,accent=dark?"#99b6ff":"#315ef5",ink=source?.color||color
    c.lineCap="round";c.lineJoin="round"
    c.lineWidth=source?.thick||weight;c.strokeStyle=dark&&ink===shade?"#f2f2f4":ink
    const path=trace(nodes,closed)
    if(closed&&source?.fill){
      c.save();c.translate(source.x,source.y)
      c.fillStyle=paintFill(c,source.fill,source.w,source.h)
      c.fill(trace(nodes.map(a=>a.map((n,k)=>n-(k%2?source.y:source.x)) as Anchor),true));c.restore()
    }
    c.stroke(path)
    c.lineWidth=1.5*unit;c.strokeStyle=accent
    if(!closed&&cursor){
      const a=nodes[0],closing=!source&&nodes.length>=2&&distance(cursor,[a[0],a[1]])<9*unit
      c.setLineDash([4*unit,4*unit])
      c.stroke(trace([nodes.at(-1)!,closing?a:point(cursor[0],cursor[1])]))
      c.setLineDash([])
      if(closing){c.beginPath();c.arc(a[0],a[1],9*unit,0,Math.PI*2);c.stroke()}
    }
    nodes.forEach(([x,y,ix,iy,ox,oy],i)=>{
      c.fillStyle="#fff"
      for(const [u,v] of [[ix,iy],[ox,oy]]){
        if(Math.hypot(x-u,y-v)<unit)continue
        c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
        c.beginPath();c.arc(u,v,3.7*unit,0,Math.PI*2);c.fill();c.stroke()
      }
      c.fillStyle=i===selected?accent:"#fff"
      c.beginPath();c.rect(x-4*unit,y-4*unit,8*unit,8*unit);c.fill();c.stroke()
    })
  }
  useLayoutEffect(()=>{
    if(enabled)paint()
    return ()=>{if(enabled&&layer.current)screenCanvas(layer.current,view,size.w,size.h)}
  },[enabled,version,view,size,dark,color,weight])
  return {down,move,up,abortDrag,reset,edit,finish,history,removeNode,paint,count:nodes.length,closed,
    source:sessionNow.source,canUndo:!!sessionNow.undo.length,canRedo:!!sessionNow.redo.length}
}
