import {useEffect,useLayoutEffect,useRef,useState, type PointerEvent as PE} from "react"
import {contacts,type Contact,type Motion as CameraMotion} from "./developer/camera"
import {bounds,clamp,overlap,uid,type Item,type Point,type Box} from "./board"
import {screenCanvas,drawItem,hit,makeStroke,shade,ink,type View} from "./paint"
import {usePathEditor} from "./path-editor"
import {snapAngle} from "./vector"
import {recalled,remember} from "./room"
export type Tool="highlight"|"bucket"|"select"|"hand"|"ink"|"eraser"|"rect"|"ellipse"|"triangle"|"line"|"path"|"arrow"|"text"|"sticky"
type Action="bucket"|"pan"|"pinch"|"move"|"resize"|"select"|"erase"|"ink"|"rect"|"ellipse"|"triangle"|"line"|"path"|"arrow"
type Motion={
  action:Action,start:Point,screen:Point,view:View,who:number,list:Item[],snaps:Item[],
  ids:string[],key:string,pts:Point[],color:string,weight:number,highlight?:boolean,
  box?:Box,corner?:string,distance?:number
}
export const asRect=(a:Point,b:Point)=>({x:Math.min(a[0],b[0]),y:Math.min(a[1],b[1]),w:Math.max(1,Math.abs(a[0]-b[0])),h:Math.max(1,Math.abs(a[1]-b[1]))})
const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
export const mapBox=(b:Box,v:View)=>({left:b.x*v.z+v.x,top:b.y*v.z+v.y,width:b.w*v.z,height:b.h*v.z})
export function useStage(board:string,items:Item[],apply:(items:Item[])=>void,working:React.MutableRefObject<boolean>,dark:boolean,edit:(item:Item,fresh?:boolean)=>void,dismiss:()=>void,bucketAt:(p:Point)=>void,editFill:(i:Item)=>void,editing?:string){
  const root=useRef<HTMLDivElement>(null),surface=useRef<HTMLCanvasElement>(null),strokeLayer=useRef<HTMLCanvasElement>(null)
  const defaultSelect=useRef(true),frame=useRef(0)
  const [tool,setTool]=useState<Tool>("select"),[color,setColor]=useState(shade),[weight,setWeight]=useState(3.5)
  const [marker,setMarker]=useState("#ffdb22"),[broad,setBroad]=useState(24)
  const [penOnly,setPenOnly]=useState(false),[space,setSpace]=useState(false)
  const [selection,setSelected]=useState<string[]>([]),[overlay,setOverlay]=useState<Box>(),[display,setDisplay]=useState<Item[]|null>(null)
  const [view,setView]=useState({x:0,y:0,z:1}),v=useRef<View>(view),auto=useRef(true)
  const [size,setSize]=useState({w:0,h:0})
  const gesture=useRef<Motion|null>(null),pointers=useRef(new Map<number,Point>()),stylus=useRef(false)
  const frameTouches=useRef(contacts())
  const [stamp,refresh]=useState(0)
  const [active,setActive]=useState<string>()
  const objects=display||items
  const wanted=new Set(selection)
  const picked=objects.filter(i=>!i.locked&&i.kind!=="background"&&wanted.has(i.id))
  const selected=picked.map(i=>i.id)
  const box=picked.length?bounds(picked):undefined
  const [marquee,setMarquee]=useState<Box>()
  function position(next:View,isAuto=false){
    auto.current=isAuto;v.current=next;setView(next)
    if(board)remember("view-"+board,isAuto?"":JSON.stringify(next))
  }
  function coords(p:Point,vw=v.current):Point{return [(p[0]-vw.x)/vw.z,(p[1]-vw.y)/vw.z]}
  const center=():Point=>coords([size.w/2,size.h/2])
  const viewport=():Box=>({x:-v.current.x/v.current.z,y:-v.current.y/v.current.z,w:size.w/v.current.z,h:size.h/v.current.z})
  function fit(list:Item[]=items,automatic=true){
    if(!root.current)return
    const width=root.current.clientWidth,height=root.current.clientHeight
    const tight=width<600,b=bounds(list)
    const z=list.length?Math.max(.025,Math.min((width-(tight?44:146))/b.w,(height-(tight?212:180))/b.h,automatic?1.15:1.5)):1
    position({x:width/2+(tight?0:21)-(b.x+b.w/2)*z,y:height/2-(tight?13:0)-(b.y+b.h/2)*z,z},automatic)
  }
  function zoom(to:number,p:Point=[size.w/2,size.h/2]){
    const q=coords(p),z=clamp(to,.025,7)
    position({z,x:p[0]-q[0]*z,y:p[1]-q[1]*z})
  }
  function frameZoom(m:CameraMotion){
    const el=root.current
    if(!el||el.inert||gesture.current)return
    const b=el.getBoundingClientRect(),[x,y]=coords([m.from.x-b.left,m.from.y-b.top])
    const z=clamp(v.current.z*m.factor,.025,7)
    position({z,x:m.to.x-b.left-x*z,y:m.to.y-b.top-y*z})
  }
  const navigation={zoom:frameZoom,touch:(t:Contact)=>{
    const m=frameTouches.current.update("frame",t)
    if(m)frameZoom(m)
  }}
  const path=usePathEditor(tool==="path",strokeLayer,view,size,dark,color,weight,(item,replace)=>{
    if(!replace)apply([...items,item])
    else if(items.some(i=>i.id===item.id&&!i.locked))apply(items.map(i=>i.id===item.id?item:i))
    setSelected([item.id]);setTool("select");dismiss()
  })
  function useTool(mode:Tool){
    if(tool==="path"&&mode!=="path")path.reset()
    defaultSelect.current=false;setTool(mode);setActive(undefined);if(mode!=="select")setSelected([])
  }
  function editPath(i:Item){
    if(i.locked||i.kind!=="path")return
    dismiss();useTool("path");path.edit(i);root.current?.focus({preventScroll:true})
  }
  function onlyPen(on:boolean){setPenOnly(on);remember("pen",on?"yes":"no")}
  function cancel(){
    cancelAnimationFrame(frame.current);frame.current=0
    const el=strokeLayer.current
    if(gesture.current?.action==="path")path.abortDrag()
    if(el&&gesture.current?.action==="ink"){const c=el.getContext("2d");c?.setTransform(1,0,0,1,0,0);c?.clearRect(0,0,el.width,el.height)}
    frameTouches.current.clear()
    working.current=false;gesture.current=null;stylus.current=false;pointers.current.clear()
    setDisplay(null);setOverlay(undefined);setMarquee(undefined)
  }
  useLayoutEffect(()=>{
    const el=root.current
    if(!el||!board)return
    const resize=new ResizeObserver(()=>{
      setSize({w:el.clientWidth,h:el.clientHeight})
    })
    resize.observe(el)
    setPenOnly(recalled("pen")==="yes")
    setSelected([]);setActive(undefined);cancel();path.reset();defaultSelect.current=true;setTool("select")
    const saved=recalled("view-"+board)
    if(saved){
      try{const previous=JSON.parse(saved);if(previous.z>0)position(previous);else fit()}catch{fit()}
    }else fit()
    const reload=()=>refresh(i=>i+1)
    document.fonts.load("32px Caveat").then(reload)
    document.fonts.load("21px DM").then(reload)
    window.addEventListener("board-image",reload)
    return()=>{resize.disconnect();window.removeEventListener("board-image",reload)}
  },[board])
  useLayoutEffect(()=>{if(auto.current&&board)fit()},[size])
  useEffect(()=>{
    if(!root.current||!board)return
    const el=root.current
    const area=el.parentElement!
    let scale=0
    function safari(event:Event){
      if(el.inert)return
      const e=event as Event&{scale:number,clientX:number,clientY:number}
      e.preventDefault()
      const p={x:e.clientX??el.clientWidth/2,y:e.clientY??el.clientHeight/2}
      if(e.type==="gesturechange"&&scale&&e.scale>0&&!pointers.current.size)
        frameZoom({from:p,to:p,factor:e.scale/scale})
      scale=e.type==="gestureend"?0:e.scale||1
    }
    const gestures=["gesturestart","gesturechange","gestureend"]
    function wheel(e:WheelEvent){
      if(el.inert)return
      if(!e.ctrlKey&&!e.metaKey&&(!el.contains(e.target as Node)||e.target instanceof Element&&e.target.closest("button,textarea,input,.popover,.floating,.over-menu")))return
      if(scale){e.preventDefault();return}
      e.preventDefault()
      const rect=el.getBoundingClientRect()
      if(e.ctrlKey||e.metaKey||e.deltaMode!==0||(!e.deltaX&&Math.abs(e.deltaY)>=85)){
        zoom(v.current.z*Math.exp(-e.deltaY*(e.ctrlKey?.008:.002)),[e.clientX-rect.left,e.clientY-rect.top])
      }else position({x:v.current.x-e.deltaX,y:v.current.y-e.deltaY,z:v.current.z})
    }
    const down=(e:KeyboardEvent)=>{if(e.code==='Space'&&!(e.target instanceof HTMLElement&&e.target.closest('input,textarea,button,[contenteditable]'))){setSpace(true);e.preventDefault()}}
    const up=(e:KeyboardEvent)=>{if(e.code==='Space')setSpace(false)}
    const blur=()=>{setSpace(false);cancel()}
    area.addEventListener("wheel",wheel,{capture:true,passive:false})
    for(const k of gestures)area.addEventListener(k,safari,{capture:true,passive:false})
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener('blur',blur)
    return()=>{
      area.removeEventListener('wheel',wheel,true)
      for(const k of gestures)area.removeEventListener(k,safari,true)
      frameTouches.current.clear()
      window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener('blur',blur)}
  },[board])
  function paint() {
    if(!surface.current||!size.w)return
    const ctx=screenCanvas(surface.current,view,size.w,size.h)
    for(const i of objects)if(i.kind!=="html"&&i.id!==editing&&i.id!==path.source?.id)drawItem(ctx,i,dark)
  }
  function liveInk(){
    if(frame.current)return
    frame.current=requestAnimationFrame(()=>{
      frame.current=0
      const g=gesture.current
      if(!strokeLayer.current||g?.action!=="ink")return
      const c=screenCanvas(strokeLayer.current,v.current,size.w,size.h)
      ink(c,g.pts,dark&&g.color===shade?"#f2f2f2":g.color,g.weight,g.highlight)
    })
  }
  useLayoutEffect(paint,[objects,dark,size,view,stamp,editing,path.source])
  function local(e:{clientX:number,clientY:number}):Point{
    const rect=root.current!.getBoundingClientRect()
    return [e.clientX-rect.left,e.clientY-rect.top]
  }
  function pick(p:Point,onlyInk=false){
    return [...items].reverse().find(i=>!i.locked&&(!onlyInk||i.kind==="ink")&&i.kind!=="html"&&hit(i,p,(onlyInk?10:6)/v.current.z))||(!onlyInk?items.findLast(i=>!i.locked&&i.kind==="html"&&hit(i,p,4/v.current.z)):undefined)
  }
  function pointerDown(e:PE<HTMLElement>,forced?:"resize"|"move",target?:Item,corner="se"){
    if(!board||target?.locked||e.button===2||e.pointerType==="touch"&&stylus.current)return
    if(e.pointerType==="pen"){
      if(gesture.current)cancel()
      stylus.current=true
      if(!penOnly&&recalled("pen")!=="no")onlyPen(true)
    }
    e.preventDefault();e.stopPropagation();dismiss();setActive(undefined)
    const scr=local(e),p=coords(scr),touch=e.pointerType==="touch",pen=e.pointerType==="pen"
    if(touch)pointers.current.set(e.pointerId,scr)
    root.current?.setPointerCapture(e.pointerId)
    const begin=(action:Action,ids:string[]=selected)=>{
      const g:Motion={action,start:p,screen:scr,view:v.current,who:e.pointerId,list:items,snaps:items,ids,key:uid(),pts:[],color,weight}
      gesture.current=g;working.current=true;return g
    }
    if(touch&&pointers.current.size>=2){
      if(gesture.current?.action==="path")path.abortDrag()
      if(gesture.current?.action==="ink"){const el=strokeLayer.current;if(el)screenCanvas(el,view,size.w,size.h)}
      setDisplay(null);setMarquee(undefined);setOverlay(undefined)
      const [a,b]=[...pointers.current.values()]
      const g=begin("pinch")
      g.distance=dist(a,b)||1;g.start=coords([(a[0]+b[0])/2,(a[1]+b[1])/2]);return
    }
    if(gesture.current)return
    if(forced==="resize"&&box){const g=begin("resize");g.box=box;g.corner=corner;return}
    if(!forced&&(space||tool==="hand"||e.button===1||touch&&penOnly&&tool!=="select"&&tool!=="bucket"&&tool!=="text"&&tool!=="sticky")){begin('pan');return}
    const mode=pen&&(e.button===5||e.buttons===32)?"eraser":pen&&tool==="select"&&defaultSelect.current&&!forced?"ink":tool
    if(mode==="select"||forced){
      const pointed=target||pick(p)
      if(pointed||box&&picked.length>1&&overlap(box,{x:p[0],y:p[1],w:1,h:1})){
        let ids=selected
        if(pointed){
          if(e.shiftKey)ids=selected.includes(pointed.id)?selected.filter(k=>k!==pointed.id):[...selected,pointed.id]
          else if(!selected.includes(pointed.id))ids=[pointed.id]
        }
        setSelected(ids)
        begin("move",ids);return
      }
      if(!e.shiftKey)setSelected([])
      if(touch&&defaultSelect.current){begin("pan");return}
      begin('select',e.shiftKey?selected:[]);return
    }
    setSelected([])
    if(mode==="path"){root.current?.focus({preventScroll:true});begin("path");path.down(p,e.altKey,touch);return}
    if(mode==="bucket"){begin("bucket");return}
    if(mode==="text"||mode==="sticky"){
      stylus.current=false;pointers.current.delete(e.pointerId)
      const sticky=mode==="sticky"
      const obj:Item={id:uid(),kind:mode,x:p[0]-(sticky?90:4),y:p[1]-(sticky?80:14),w:sticky?204:248,h:sticky?174:45,color,thick:25,text:""}
      edit(obj,true);return
    }
    if(mode==="eraser"){
      const g=begin("erase")
      g.list=items.filter(i=>i.locked||!(i.kind==="ink"&&hit(i,p,11/view.z)));setDisplay(g.list);return
    }
    const g=begin(mode==="highlight"?"ink":mode as Action)
    if(mode==="highlight"){g.highlight=true;g.color=marker;g.weight=broad}
    g.pts=[pen?[p[0],p[1],e.pressure||.45]:p]
    if(g.action==="ink")liveInk()
  }
  function pointerMove(e:PE<HTMLDivElement>){
    const g=gesture.current
    if(!g){if(tool==="path"&&!space&&e.pointerType!=="touch"&&path.count)path.move(coords(local(e)),e.altKey,e.shiftKey);return}
    const s=local(e)
    if(pointers.current.has(e.pointerId))pointers.current.set(e.pointerId,s)
    if(g.action==="pinch"){
      if(pointers.current.size>=2){
        const [a,b]=[...pointers.current.values()],z=clamp(g.view.z*dist(a,b)/g.distance!,.025,7)
        position({z,x:(a[0]+b[0])/2-g.start[0]*z,y:(a[1]+b[1])/2-g.start[1]*z})
      }
      return
    }
    if(g.who!==e.pointerId||g.action==="bucket")return
    const p=coords(s),dx=p[0]-g.start[0],dy=p[1]-g.start[1]
    if(g.action==="path"){path.move(p,e.altKey,e.shiftKey);return}
    if(g.action==="pan"){position({...g.view,x:g.view.x+s[0]-g.screen[0],y:g.view.y+s[1]-g.screen[1]});return}
    if(g.action==="ink"){
      const points=e.nativeEvent.getCoalescedEvents?.()||[]
      for(const ev of points.length?points:[e.nativeEvent]){
        const pt=coords(local(ev))
        if(dist(g.pts.at(-1)!,pt)*view.z<.65)continue
        if(ev.pointerType==="pen")pt[2]=ev.pressure||.36
        g.pts.push(pt)
        if(g.pts.length>5100)g.pts=g.pts.filter((_,n)=>n%2===0)
      }
      liveInk();return
    }
    if(g.action==="erase"){g.list=g.list.filter(i=>i.locked||i.kind!=="ink"||!hit(i,p,11/view.z))}
    else if(g.action==="move"){
      if(dist(g.screen,s)<2&&g.list===g.snaps)return
      g.list=g.snaps.map(i=>g.ids.includes(i.id)?{...i,x:i.x+dx,y:i.y+dy}:i)
    }else if(g.action==="resize"){
      const b=g.box!,kx=Math.max(12,b.w+dx)/b.w,ky=Math.max(12,b.h+dy)/b.h
      if(g.ids.length===1&&g.snaps.some(i=>i.id===g.ids[0]&&i.kind==="image")){
        const west=g.corner?.includes("w"),north=g.corner?.includes("n")
        const ratio=clamp(1+((west?-dx:dx)*b.w+(north?-dy:dy)*b.h)/(b.w*b.w+b.h*b.h),20/Math.max(b.w,b.h),1000000/Math.max(b.w,b.h))
        const w=b.w*ratio,h=b.h*ratio
        g.list=g.snaps.map(i=>i.id===g.ids[0]?{...i,x:b.x+(west?b.w-w:0),y:b.y+(north?b.h-h:0),w,h}:i)
        setDisplay(g.list);return
      }
      g.list=g.snaps.map(i=>{
        if(!g.ids.includes(i.id))return i
        const keep=e.shiftKey||i.kind==="image"||i.kind==="wire"||i.html==="@afterglow"
        const sy=keep?kx:ky
        return {...i,x:b.x+(i.x-b.x)*kx,y:b.y+(i.y-b.y)*sy,w:i.w*kx,h:i.h*sy}
      })
    }else if(g.action==="select"){
      const m=asRect(g.start,p)
      g.box=m;setMarquee(m)
      const ids=g.snaps.filter(i=>!i.locked&&i.kind!=="background"&&overlap(m,i)).map(i=>i.id)
      setSelected([...new Set([...g.ids,...ids])]);return
    }else{
      const item:Item=g.action==="arrow"||g.action==="line"?makeStroke([g.start,e.shiftKey?snapAngle(g.start,p):p],g.action,g.key,g.color,g.weight):{...asRect(g.start,p),kind:g.action,color:g.color,thick:g.weight,id:g.key}
      setOverlay(item);g.list=[...g.snaps,item]
    }
    setDisplay(g.list)
  }
  function pointerUp(e:PE<HTMLDivElement>){
    pointers.current.delete(e.pointerId)
    if(e.pointerType==="pen")stylus.current=false
    const g=gesture.current
    if(!g||g.action!=="pinch"&&g.who!==e.pointerId)return
    if(g.action==="path"){
      path.up(coords(local(e)),e.altKey,e.shiftKey);cancel();return
    }
    if(g.action==="bucket"){
      cancel()
      if(dist(g.screen,local(e))<10)bucketAt(g.start)
      return
    }
    if(g.action==="move"&&g.list===g.snaps&&g.ids.length===1&&!e.shiftKey){
      const obj=items.find(i=>i.id===g.ids[0])
      if(obj?.fill&&obj.kind!=="sticky")editFill(obj)
    }
    if(g.action==="ink"){
      const end=coords(local(e))
      if(dist(g.pts.at(-1)!,end)*view.z>1.5)g.pts.push([end[0],end[1],g.pts.at(-1)?.[2]??.45])
    }
    if(g.action==="ink")g.list=[...g.snaps,{...makeStroke(g.pts,"ink",g.key,g.color,g.weight),highlight:g.highlight}]
    if(g.action==="rect"||g.action==="ellipse"||g.action==="triangle"||g.action==="line"||g.action==="arrow"){
      if(g.list===g.snaps||dist(g.screen,local(e))<4){
        const [x,y]=g.start
        const newI:Item=g.action==="arrow"||g.action==="line"?makeStroke([[x,y],[x+112,y]],g.action,g.key,g.color,g.weight):{id:g.key,kind:g.action,color,thick:weight,x:x-70,y:y-45,w:140,h:90}
        g.list=[...g.snaps,newI]
      }
      setTool("select");setSelected([g.key])
    }
    if(g.list!==g.snaps&&(g.action!=="erase"||g.list.length!==g.snaps.length))apply(g.list)
    if(g.action==="move"&&g.list===g.snaps&&g.ids.length===1&&e.pointerType==="touch"&&items.some(i=>i.id===g.ids[0]&&i.kind==="html"))setActive(g.ids[0])
    cancel();refresh(i=>i+1)
  }
  return {path,editPath,navigation,root,surface,strokeLayer,size,view,position,fit,zoom,coords,center,viewport,tool,useTool,space,selected,setSelected,picked,box,overlay,marquee,objects,penOnly,onlyPen,color:tool==="highlight"?marker:color,setColor:tool==="highlight"?setMarker:setColor,weight:tool==="highlight"?broad:weight,setWeight:tool==="highlight"?setBroad:setWeight,active,setActive,cancel,pointerCancel:(e:PE<HTMLDivElement>)=>{if(gesture.current?.who===e.pointerId||pointers.current.has(e.pointerId))cancel()},pointerDown,pointerMove,pointerUp,
    doubleClick:(e:React.MouseEvent<HTMLDivElement>)=>{if(tool==="path"){path.finish();return}if(tool!=="select")return;const item=pick(coords(local(e)));if(item?.kind==="path")editPath(item);else if(item&&["sticky","text","html"].includes(item.kind))edit(item)}}
}
