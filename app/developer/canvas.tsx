import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent as PE} from "react"
import {around,type Motion} from "@/lib/developer/camera"
import {fromFrame,useFrameMotion,useNavigation,type Navigation} from "./navigation"
import {ChevronDown,Check,ChevronLeft,Code2,Layers,Maximize,Minus,Moon,Play,Plus,Redo2,SunMedium,Undo2,CircleHelp} from "lucide-react"
import {clamp} from "@/lib/board"
import {editDocument,type Rect,type Metrics} from "@/lib/developer/frame"
import {inlineStyle} from "@/lib/developer/source"
import {HTMLFrame} from "../editors"
import {IconBtn} from "../shared"
import {Inspector} from "./inspector"
import type {Developer} from "./session"

function validRect(r:Rect){
 return r&&[r.x,r.y,r.w,r.h].every(n=>Number.isFinite(n)&&Math.abs(n)<1e8)&&r.w>=0&&r.h>=0
}
function validate(m:Metrics){
 return m&&Number.isInteger(m.id)&&validRect(m.rect)&&Array.isArray(m.boxes)&&m.boxes.length<=96&&m.boxes.every(validRect)
   &&[m.width,m.height,m.x,m.y].every(v=>Number.isFinite(v)&&Math.abs(v)<1e8)
   &&Array.isArray(m.locked)&&m.locked.length<50&&m.locked.every(k=>typeof k==="string"&&k.length<=50)
   &&m.authored&&[m.authored.width,m.authored.height].every(v=>typeof v==="string"&&v.length<=90)
   &&m.style&&Object.entries(m.style).length<=80&&Object.values(m.style).every(s=>typeof s==="string"&&s.length<=200)
}
function InspectionFrame({d,navigation}:{d:Developer,navigation:Navigation}){
 const motion=useFrameMotion(navigation)
 const doc=d.doc!,src=useMemo(()=>editDocument(doc),[doc])
 const current=useRef(d)
 current.current=d
 const port=d.channel
 function post(){
  const s=current.current
  s.send({kind:"update",values:Object.entries(s.history.current.now).map(([key,p])=>{
   const id=Number(key)
   return {id,...p,style:p.css?inlineStyle(s.nodes[id],p.css):undefined}
  })})
 }
 function attach(frame:HTMLIFrameElement){
  motion(frame)
  port.current?.close()
  const {port1,port2}=new MessageChannel()
  port.current=port1
  let sequence=0
  port1.onmessage=({data:m})=>{
   if(port.current!==port1||!m||typeof m.kind!=="string"||!Number.isSafeInteger(m.sequence)||m.sequence<=sequence)return
   sequence=m.sequence
   const s=current.current
   if(s.doc!==doc||!s.active||s.preview)return
   const known=Number.isInteger(m.id)&&!!s.nodes[m.id]
   if(m.kind==="ready"){
    s.setReady(true);s.setNoMarkup(m.count===0&&doc.scripted)
    post();s.send({kind:"tool",tool:s.tool});s.send({kind:"select",id:s.picked,reveal:true})
   }
   if(m.kind==="context"&&known&&Number.isFinite(m.x)&&Number.isFinite(m.y)){
    const p=fromFrame(frame,m.x,m.y)
    s.openMenu(m.id,p.x,p.y)
   }
   if(m.kind==="pick"&&(known||m.id===-1))s.select(m.id,false,m.inline===true)
   if(m.kind==="hover")s.setHover(known&&m.id!==s.picked&&validRect(m.rect)?m.rect:undefined)
   if(m.kind==="measure"&&validate(m.value)&&m.value.id===s.picked&&s.nodes[s.picked])s.setMetrics(m.value)
   if(m.kind==="typing"&&known){s.setTyping(true);s.begin()}
   if(known&&s.nodes[m.id].text!==undefined&&(m.kind==="edited"||m.kind==="input")&&typeof m.value==="string"&&m.value.length<=180000){
    if(!m.cancel)s.modify(m.id,{},m.value,true)
    if(m.kind==="edited"){s.finish(m.cancel===true);s.setTyping(false)}
   }
   if(m.kind==="key"&&typeof m.key==="string"&&/^(Escape|Enter|Backspace|Delete|F2|[dlhtvfzxcs]|\[|\])$/i.test(m.key))s.shortcut(m.key,!!m.shift,!!m.mod)
  }
  frame.contentWindow?.postMessage("sketchroom:inspect","*",[port2])
  d.send({kind:"init",layers:doc.nodes.map(n=>({id:n.id,parent:n.parent,run:n.run,text:n.text!==undefined}))})
 }
 useLayoutEffect(()=>{if(d.ready)post()},[d.patches,d.ready])
 useEffect(()=>{d.send({kind:"tool",tool:d.tool})},[d.tool])
 useLayoutEffect(()=>()=>{port.current?.close();port.current=null},[doc])
 return <iframe title="Editable HTML" onLoad={e=>attach(e.currentTarget)} referrerPolicy="no-referrer" sandbox="allow-scripts" srcDoc={src}/>
}
type Drag={pointer:number,x:number,y:number,w:number,h:number,axis:string,z:number,dx:number,dy:number}
const fit={dx:0,dy:0,zoom:1}
function Workarea({d}:{d:Developer}){
 const host=useRef<HTMLDivElement>(null),drag=useRef<Drag|null>(null)
 const [screen,setScreen]=useState({w:window.innerWidth,h:window.innerHeight})
 const [camera,move]=useState(fit),[resizing,setResizing]=useState(false)
 const [fault,setFault]=useState(false)
 const item=d.conflict?d.base:d.item||d.base,m=d.metrics,phone=screen.w<750,mid=screen.w<1000
 const show=d.picked>=0&&!d.preview&&!d.browse
 const left=d.preview?18:phone?(show?8:Math.min(188,Math.max(148,screen.w*.4))+20):mid?204:241
 const right=d.preview?18:phone?(show?Math.min(260,screen.w*.61)+20:10):mid?280:316
 const top=screen.h<545?58:76
 const aw=Math.max(64,screen.w-left-right),ah=Math.max(60,screen.h-top*2)
 const [w,h]=item?[item.w,item.h]:[1,1]
 const focus=phone&&show&&m&&m.rect.w>=4&&m.rect.h>=4?m.rect:null
 const focusBox=useRef<Rect|null>(null)
 if(!drag.current)focusBox.current=focus
 const r=focusBox.current
 const scale=Math.min(r?1.25:1.4,(aw-12)/(r?r.w:w),ah/(r?r.h:h))*camera.zoom
 const x=left+aw/2-(r?r.x+r.w/2:w/2)*scale+camera.dx,y=screen.h/2-(r?r.y+r.h/2:h/2)*scale+camera.dy
 const box=(b:Rect)=>({left:x+b.x*scale,top:y+b.y*scale,width:b.w*scale,height:b.h*scale})
 const center={x:left+aw/2,y:screen.h/2}
 function navigate(motion:Motion){
  if(d.popup||!item)return
  const rect=host.current!.getBoundingClientRect()
  const shift={x:center.x+rect.left,y:center.y+rect.top}
  move(c=>around(c,shift,motion))
 }
 const {navigation,pinching}=useNavigation(host,navigate,()=>cancel(true),d.preview?"preview":d.doc)
 function zoomBy(by:number){move(c=>around(c,center,{from:center,to:center,factor:by}))}
 useLayoutEffect(()=>{
  const el=host.current!
  const resize=()=>setScreen({w:el.clientWidth,h:el.clientHeight})
  const obs=new ResizeObserver(resize);obs.observe(el);resize()
  return()=>obs.disconnect()
 },[])
 useLayoutEffect(()=>{move(fit)},[item?.id,d.preview,phone,phone?d.picked:null,d.fitKey])
 useEffect(()=>{
  setFault(false)
  if(!d.doc||d.preview||d.ready)return
  const timer=setTimeout(()=>setFault(true),4500)
  return()=>clearTimeout(timer)
 },[d.doc,d.preview,d.ready])
 function cancel(abort=false){
  const g=drag.current;if(!g)return
  drag.current=null
  if(g.axis==="pan"||g.axis==="blank"){if(abort)move(c=>({...c,dx:g.dx,dy:g.dy}))}
  else {d.finish(abort);setResizing(false)}
 }
 useEffect(()=>{
  function esc(e:KeyboardEvent){if(e.key==="Escape"&&drag.current){e.preventDefault();e.stopImmediatePropagation();cancel(true)}}
  const abort=()=>cancel(true)
  const second=(e:PointerEvent)=>{if(drag.current&&e.pointerId!==drag.current.pointer)cancel(true)}
  window.addEventListener("pointerdown",second,true)
  window.addEventListener("keydown",esc,true);window.addEventListener("blur",abort)
  return()=>{window.removeEventListener("pointerdown",second,true);window.removeEventListener("keydown",esc,true);window.removeEventListener("blur",abort)}
 })
 function start(e:PE,axis:string){
  if(e.button!==0||d.saving||pinching())return
  e.stopPropagation();e.preventDefault()
  if(drag.current){cancel(true);return}
  // Capture on the stationary work area. The moving handle can disappear
  // as the box shrinks, and a pointer crossing an iframe must stay here.
  const field=document.activeElement
  if(field instanceof HTMLElement&&field.closest(".dev-fields"))field.blur()
  d.finish()
  host.current!.setPointerCapture(e.pointerId)
  const s=m?.style||{}
  const content=s["box-sizing"]==="content-box"
  const rw=content?parseFloat(s.width):m?.width,rh=content?parseFloat(s.height):m?.height
  drag.current={axis,pointer:e.pointerId,x:e.clientX,y:e.clientY,w:rw||0,h:rh||0,z:scale,dx:camera.dx,dy:camera.dy}
  if(axis!=="pan"&&axis!=="blank"){d.begin();setResizing(true)}
 }
 function dragTo(e:PE){
  const g=drag.current;if(!g||g.pointer!==e.pointerId)return
  const a=e.clientX-g.x,b=e.clientY-g.y
  if(g.axis==="pan"||g.axis==="blank"){
   if(g.axis==="blank"&&Math.hypot(a,b)<4)return
   g.axis="pan";move(c=>({...c,dx:g.dx+a,dy:g.dy+b}));return
  }
  const css:Record<string,string>={}
  if(g.axis.includes("w"))css.width=clamp(Math.round(g.w+a/g.z),1,10000)+"px"
  if(g.axis.includes("h"))css.height=clamp(Math.round(g.h+b/g.z),1,10000)+"px"
  d.modify(d.picked,css,undefined,true)
 }
 const positioned=m&&d.node&&m.id===d.picked&&m.rect.w>0&&m.rect.h>0
 const allowSize=!!positioned&&d.node?.run===undefined&&(m?.style.display!=="inline"||["img","svg","video","input","canvas"].includes(d.node?.tag||""))
 return <>
 <div className={"dev-space"+(d.tool==="pan"?" panning":"")+(resizing?" resizing":"")} ref={host}
    onPointerDown={e=>{if(drag.current)cancel(true);else if(d.tool==="pan")start(e,"pan");else if(e.currentTarget===e.target)start(e,"blank")}}
    onPointerMove={dragTo} onPointerUp={e=>{
     const g=drag.current
     if(g&&g.pointer===e.pointerId){
      if(g.x!==e.clientX||g.y!==e.clientY)dragTo(e)
      if(g.axis==="blank"&&!d.preview&&!pinching())d.select(-1)
      cancel()
     }
    }} onPointerCancel={()=>cancel(true)} onLostPointerCapture={e=>{if(e.target===host.current&&drag.current?.pointer===e.pointerId)cancel(true)}}>
   {item&&d.doc&&<>
    <div className="dev-caption" hidden={y<88||scale*w<178||screen.h<545||!!focus} style={{left:x,top:y-27,width:scale*w}}>
     <Code2 size={15}/><span>{item.title||"HTML prototype"}</span><small>{Math.round(w)} × {Math.round(h)}</small>
    </div>
    <div className="dev-sheet" style={{width:w,height:h,transform:"translate("+x+"px,"+y+"px) scale("+scale+")"}}>
     {d.preview?<HTMLFrame item={{...item,html:d.draft}} navigation={navigation}/>:<InspectionFrame d={d} navigation={navigation}/>}
    </div>
    {!d.preview&&d.tool!=="pan"&&<>
    <div className="dev-boundary" style={{clipPath:"inset("+[Math.max(0,y-28),Math.max(0,screen.w-x-w*scale-12),Math.max(0,screen.h-y-h*scale-32),Math.max(0,x-12)].map(v=>v+"px").join(" ")+")"}}>
    {d.hover&&!resizing&&<div className="dev-hover" style={box(d.hover)}/>}
    {m&&positioned&&<div className="dev-outline" style={box(m.rect)}>
      {m.boxes.length>1&&m.boxes.map((b,i)=><i key={i} style={{left:(b.x-m.rect.x)*scale,top:(b.y-m.rect.y)*scale,width:b.w*scale,height:b.h*scale}}/>)}
      {!phone&&m.rect.w!==0&&<span className="dev-tag" style={{top:y+m.rect.y*scale<85?3:-26,...((w-m.rect.x)*scale<170?{left:"auto",right:-2}:{}),maxWidth:Math.min(170,w*scale)}}>{d.node.name}{!resizing&&m.rect.w*scale>140?" · "+Math.round(m.width)+" × "+Math.round(m.height):""}</span>}
      {allowSize&&!d.typing&&<>
       <b className="dev-corner"/>
       {["w","h","wh"].map(axis=>axis!=="wh"&&Math.min(m.rect.h,m.rect.w)*scale<29?null:<button key={axis}
        aria-label={"Resize "+(axis==="w"?"width":axis==="h"?"height":"width and height")} className={"dev-handle axis-"+axis}
        onPointerDown={e=>start(e,axis)} onKeyDown={e=>{
         const k=e.key,dir=["ArrowRight","ArrowDown"].includes(k)?1:["ArrowLeft","ArrowUp"].includes(k)?-1:0
         if(!dir)return
         e.preventDefault()
         const p=k==="ArrowLeft"||k==="ArrowRight"?"width":"height"
         if(axis.includes(p[0]))d.modify(d.picked,{[p]:Math.max(1,Math.round(parseFloat(m.style[p])||m[p])+dir*(e.shiftKey?10:1))+"px"})
        }}/>)}
      </>}
      {resizing&&<span className="dev-size">{Math.round(m.width)} × {Math.round(m.height)}</span>}
    </div>}
    </div>
    </>}
    {(fault||d.noMarkup)&&!d.preview&&<div className="dev-static floating">
     <span>{fault?"Inspector unavailable. Reopen Developer mode or review the source.":"This preview is drawn by JavaScript. Only elements in its HTML can be edited visually."}</span>
     <div><button onClick={()=>d.test(true)}>Run preview</button><button onClick={()=>d.setPopup("source")}>View HTML</button></div>
    </div>}
   </>}
 </div>
 {item&&<div className="dev-zoom floating">
   {phone&&!d.preview&&<IconBtn label="Layers" onClick={d.focusLayers}><Layers/></IconBtn>}
   <IconBtn label="Zoom out" onClick={()=>zoomBy(1/1.2)}><Minus/></IconBtn>
   <button className="zoom" onClick={()=>move({...fit,zoom:camera.zoom/scale})}>{Math.round(100*scale)}%</button>
   <IconBtn label="Zoom in" onClick={()=>zoomBy(1.2)}><Plus/></IconBtn>
   <IconBtn label="Fit preview" onClick={()=>move(fit)}><Maximize/></IconBtn>
 </div>}
 </>
}
export function DeveloperCanvas({d,dark,theme}:{d:Developer,dark:boolean,theme:()=>void}){
 const [height,setHeight]=useState<number>()
 const [options,setOptions]=useState(false),brand=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  if(!options)return
  const hide=(e:Event)=>{if(!brand.current?.contains(e.target as Node))setOptions(false)}
  const close=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.stopImmediatePropagation();setOptions(false)}}
  document.addEventListener("pointerdown",hide,true);window.addEventListener("blur",hide)
  window.addEventListener("keydown",close,true)
  return()=>{document.removeEventListener("pointerdown",hide,true);window.removeEventListener("blur",hide);window.removeEventListener("keydown",close,true)}
 },[options])
 useEffect(()=>{
  const vv=visualViewport
  function adjust(){setHeight(vv?.scale===1?vv.height:undefined);if(document.activeElement?.closest('.dev-fields'))document.activeElement.scrollIntoView({block:"nearest"})}
  adjust();vv?.addEventListener("resize",adjust)
  return()=>vv?.removeEventListener("resize",adjust)
 },[])
 return <div className="dev-canvas" style={{height:height||"100%"}}>
  <Workarea d={d}/>
  <div className="dev-bar">
   <div className="floating dev-brand" ref={brand}>
    <button className="dev-wordmark" aria-label="Developer menu" aria-expanded={options} onClick={()=>setOptions(!options)}><img src="/favicon.svg" width={26} height={26} alt=""/><b>Sketchroom</b><span>Developer</span><ChevronDown size={13}/></button>
    {options&&<div className="popover dev-options-menu">
     <button onClick={()=>{setOptions(false);d.setPopup("chooser")}}><Layers/>Choose preview</button>
     <button onClick={()=>{theme();setOptions(false)}}>{dark?<SunMedium/>:<Moon/>}{dark?"Light mode":"Dark mode"}</button>
     <button onClick={()=>{setOptions(false);d.setPopup("help")}}><CircleHelp/>Developer help</button>
    </div>}
    <IconBtn label="Undo edit" onClick={()=>d.undo(true)} disabled={!d.canHistory(true)}><Undo2/></IconBtn>
    <IconBtn label="Redo edit" onClick={()=>d.undo(false)} disabled={!d.canHistory(false)}><Redo2/></IconBtn>
   </div>
   {d.base&&<div className="floating"><button className="dev-action" onClick={()=>d.test(!d.preview)} disabled={d.saving}>{d.preview?<ChevronLeft/>:<Play/>}{d.preview?"Back":"Preview"}</button></div>}
   {d.base&&<div className="floating">
    <button className="dev-action" disabled={!d.dirty||d.saving} onClick={()=>d.setPopup("discard")}>Discard</button>
    <button className="dev-action dev-apply" disabled={d.saving||!d.dirty||d.sizeError||d.conflict} onClick={()=>d.apply()}><Check/>{d.saving?"Saving…":"Apply"}</button>
   </div>}
  </div>
  {(d.conflict||d.sizeError)&&<button className="dev-alert" onClick={()=>d.setPopup("conflict")}>{d.conflict?"Preview changed elsewhere":"Draft too large"} · Review draft</button>}
  {!d.preview&&<Inspector d={d}/>}
 </div>
}
