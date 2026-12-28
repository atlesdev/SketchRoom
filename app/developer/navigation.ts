import {useLayoutEffect,useRef,type RefObject} from "react"
import {contacts,wheelMotion,type Contact,type Motion} from "@/lib/developer/camera"

type Navigate={zoom:(m:Motion)=>void;touch:(t:Contact)=>void}
export function fromFrame(el:HTMLIFrameElement,x:number,y:number){
 const rect=el.getBoundingClientRect()
 return {x:rect.left+x*rect.width/el.clientWidth,y:rect.top+y*rect.height/el.clientHeight}
}
export function useFrameMotion(navigation?:Navigate){
 const latest=useRef(navigation),port=useRef<MessagePort|null>(null)
 latest.current=navigation
 useLayoutEffect(()=>()=>{port.current?.close();port.current=null},[])
 return (el:HTMLIFrameElement)=>{
  if(!latest.current)return
  port.current?.close()
  const {port1,port2}=new MessageChannel()
  port.current=port1
  port1.onmessage=({data:m})=>{
   const n=latest.current
   if(!n||port.current!==port1||!m||!el.isConnected||el.closest("[inert]")||!el.clientWidth||!el.clientHeight)return
   const finite=(v:number)=>Number.isFinite(v)&&Math.abs(v)<1e6
   if(!finite(m.x)||!finite(m.y))return
   const point=fromFrame(el,m.x,m.y)
   if(m.kind==="wheel"&&finite(m.dx)&&finite(m.dy)&&[0,1,2].includes(m.mode))
    n.zoom(wheelMotion(point,m.dx,m.dy,!!m.mod,m.mode))
   if(m.kind==="gesture"&&finite(m.factor)&&m.factor>0)n.zoom({from:point,to:point,factor:m.factor})
   if(m.kind==="touch"&&Number.isSafeInteger(m.id)&&["start","end","move"].includes(m.phase)&&finite(m.sx)&&finite(m.sy))
    n.touch({...point,id:m.id,phase:m.phase,sx:m.sx,sy:m.sy})
  }
  el.contentWindow?.postMessage("sketchroom:motion","*",[port2])
 }
}

type SafariGesture=Event&{clientX:number;clientY:number;scale:number}
export function useNavigation(host:RefObject<HTMLDivElement|null>,zoom:(m:Motion)=>void,abort:()=>void,key:unknown){
 const state=useRef({zoom,abort}),touches=useRef(contacts()),guard=useRef(false)
 state.current={zoom,abort}
 function touch(scope:string,t:Contact){
  const p=touches.current
  if(!p.count()&&t.phase==="start")guard.current=false
  const m=p.update(scope,t)
  if(p.count()>1&&!guard.current){guard.current=true;state.current.abort()}
  if(m)state.current.zoom(m)
 }
 useLayoutEffect(()=>{
  const el=host.current!,space=el.closest<HTMLElement>(".workspace")!
  let gesture=0
  function wheel(e:WheelEvent){
   const mod=e.ctrlKey||e.metaKey
   if(!mod&&!el.contains(e.target as Node))return
   e.preventDefault()
   if(!gesture)state.current.zoom(wheelMotion({x:e.clientX,y:e.clientY},e.deltaX,e.deltaY,mod,e.deltaMode))
  }
  function finger(e:TouchEvent){
   const phase=e.type==="touchstart"?"start":e.type==="touchmove"?"move":"end"
   for(const t of Array.from(e.changedTouches))touch("host",{id:t.identifier,phase,x:t.clientX,y:t.clientY,sx:t.screenX,sy:t.screenY})
   if(guard.current&&e.cancelable)e.preventDefault()
  }
  function safari(event:Event){
   const e=event as SafariGesture
   e.preventDefault()
   if(touches.current.count()){gesture=0;return}
   const at={x:e.clientX??el.clientWidth/2,y:e.clientY??el.clientHeight/2}
   if(e.type==="gesturechange"&&gesture>0&&e.scale>0)state.current.zoom({from:at,to:at,factor:e.scale/gesture})
   gesture=e.type==="gestureend"?0:e.scale||1
  }
  function clear(){touches.current.clear();gesture=0;guard.current=false}
  const options={capture:true,passive:false}
  const touchNames=["touchstart","touchmove","touchend","touchcancel"] as const
  const gestureNames=["gesturestart","gesturechange","gestureend"]
  space.addEventListener("wheel",wheel,options)
  for(const k of touchNames)space.addEventListener(k,finger,options)
  for(const k of gestureNames)space.addEventListener(k,safari,options)
  window.addEventListener("blur",clear)
  return()=>{
   clear();window.removeEventListener("blur",clear)
   space.removeEventListener("wheel",wheel,true)
   for(const k of touchNames)space.removeEventListener(k,finger,true)
   for(const k of gestureNames)space.removeEventListener(k,safari,true)
  }
 },[key])
 return {navigation:{zoom,touch:(t:Contact)=>touch("design",t)},pinching:()=>guard.current&&touches.current.count()>0}
}
export type Navigation=Navigate
