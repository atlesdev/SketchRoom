import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent as PE,type RefObject} from "react"
import {ArrowDown,ArrowUp,ArrowDownToLine,ArrowUpToLine,Clipboard,ClipboardPlus,Copy,CopyPlus,PenLine,Scissors,Trash2,type LucideIcon} from "lucide-react"
import {acceptsChildren,canDrop,movable,reorderTarget,type Destination,type Layer} from "@/lib/developer/source"
import type {Developer,LayerCommand} from "./session"

type Entry=[LayerCommand,string,LucideIcon,string?]
const actions:Entry[][]=[
 [["cut","Cut",Scissors,"X"],["copy","Copy",Copy,"C"],["paste","Paste",Clipboard,"V"],["inside","Paste inside",ClipboardPlus,"⇧V"],["duplicate","Duplicate",CopyPlus,"D"],["rename","Rename",PenLine,"F2"]],
 [["top","Bring to top",ArrowUpToLine],["up","Bring up",ArrowUp],["down","Bring down",ArrowDown],["bottom","Bring to bottom",ArrowDownToLine]],
 [["delete","Delete",Trash2,"⌫"]]
]
export function LayerMenu({d}:{d:Developer}){
 const ref=useRef<HTMLDivElement>(null)
 const {menu,doc,setMenu}=d,n=menu&&d.nodes[menu.id]
 useLayoutEffect(()=>{
  if(!menu||!ref.current)return
  const el=ref.current
  const position=()=>{
   const x=Math.max(8,Math.min(menu.x,window.innerWidth-el.offsetWidth-8))
   const y=Math.max(8,Math.min(menu.y,window.innerHeight-el.offsetHeight-8))
   Object.assign(el.style,{left:x+"px",top:y+"px",transformOrigin:(menu.x-x)+"px "+(menu.y-y)+"px"})
  }
  position()
  el.focus({preventScroll:true})
  const dismiss=(e:Event)=>{if(!el.contains(e.target as Node))setMenu(undefined)}
  document.addEventListener("pointerdown",dismiss,true)
  window.addEventListener("resize",position)
  return()=>{document.removeEventListener("pointerdown",dismiss,true);window.removeEventListener("resize",position)}
 },[menu,setMenu])
 if(!menu||!n||!doc||!d.active||d.preview)return null
 function enabled(key:LayerCommand){
  if(key==="paste"||key==="inside")return d.hasClipboard&&(key!=="inside"||acceptsChildren(n))
  if(key==="rename")return true
  if(key==="up"||key==="down"||key==="top"||key==="bottom")return !!reorderTarget(doc!,n!,key)
  return movable(n)
 }
 const mod=/Mac|iP(ad|hone|od)/.test(navigator.platform)?"⌘":"Ctrl "
 return <div role="menu" tabIndex={-1} aria-label={"Layer actions for "+n.name} className="board-popup board-options dev-context" ref={ref}
  onContextMenu={e=>e.preventDefault()}
  onKeyDown={e=>{
   if(e.key==="Tab"||e.key==="Escape"){e.stopPropagation();e.preventDefault();setMenu(undefined);d.shell.current?.querySelector<HTMLElement>('.dev-row.active [data-layer]')?.focus({preventScroll:true});return}
   if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return
   e.preventDefault();e.stopPropagation()
   const items=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"))
   const i=items.indexOf(document.activeElement as HTMLButtonElement)
   items[(i+(e.key==="ArrowDown"?1:i<0?0:-1)+items.length)%items.length]?.focus()
  }}>
  <div className="dev-menu-name">{n.name}</div>
  {actions.map((group,i)=><div key={i}>{i>0&&<hr/>}{group.map(([key,label,Icon,hint])=>
   <button key={key} role="menuitem" className={key==="delete"?"danger":""} disabled={!enabled(key)}
    onClick={()=>d.command(key,n.id)}><Icon/>{label}{hint&&<kbd>{hint==="F2"||hint==="⌫"?hint:mod+hint}</kbd>}</button>
  )}</div>)}
 </div>
}

type Grab={who:number;id:number;x:number;y:number;dragging:boolean;touch:boolean;grip:boolean;held:boolean}
type Indicator={id:number;x:number;y:number;to?:Destination}
export function useLayerDrag(d:Developer,list:RefObject<HTMLDivElement|null>){
 const grab=useRef<Grab|null>(null),timer=useRef(0),suppress=useRef(false)
 const [drop,setDrop]=useState<Indicator>()
 const over=useRef<Indicator|undefined>(undefined)
 function cancel(){
  clearTimeout(timer.current);grab.current=null;over.current=undefined;setDrop(undefined)
 }
 function hover(id:number,x:number,y:number){
  const row=document.elementFromPoint(x,y)?.closest<HTMLElement>(".dev-row")
  const dest=row&&d.nodes[Number(row.dataset.row)]
  let to:Destination|undefined
  if(row&&dest&&d.doc&&list.current?.contains(row)){
   const b=row.getBoundingClientRect(),f=(y-b.top)/b.height
   const middle=f>.26&&f<.74&&acceptsChildren(dest)&&(!dest.text||dest.children.length>0)
   const candidate:Destination={id:dest.id,side:middle?"inside":f<.5?"before":"after"}
   if(canDrop(d.doc,id,candidate))to=candidate
  }
  over.current={id,x,y,to};setDrop(over.current)
 }
 useEffect(()=>{
  if(!drop)return
  let raf=0
  const scroll=()=>{
   const el=list.current,p=over.current
   if(!el||!p)return
   const rect=el.getBoundingClientRect(),old=el.scrollTop
   if(p.x>=rect.left&&p.x<=rect.right)el.scrollTop+=p.y>rect.bottom-25?6:p.y<rect.top+25?-6:0
   if(old!==el.scrollTop)hover(p.id,p.x,p.y)
   raf=requestAnimationFrame(scroll)
  }
  raf=requestAnimationFrame(scroll)
  return()=>cancelAnimationFrame(raf)
 },[!!drop])
 useEffect(()=>{
  function key(e:KeyboardEvent){if(e.key==="Escape"&&grab.current){e.stopImmediatePropagation();e.preventDefault();cancel()}}
  window.addEventListener("keydown",key,true);window.addEventListener("blur",cancel)
  return()=>{window.removeEventListener("keydown",key,true);window.removeEventListener("blur",cancel);clearTimeout(timer.current)}
 },[])
 useEffect(()=>{cancel()},[d.doc,d.active,d.preview])
 function onPointerDown(e:PE<HTMLButtonElement>,n:Layer){
  if(e.button!==0||d.saving)return
  if(grab.current){cancel();return}
  suppress.current=false
  const touch=e.pointerType==="touch",grip=!!(e.target as Element).closest(".dev-drag-grip")
  const g=grab.current={who:e.pointerId,id:n.id,x:e.clientX,y:e.clientY,dragging:false,touch,grip,held:false} as Grab
  e.currentTarget.setPointerCapture(e.pointerId)
  if(touch)timer.current=window.setTimeout(()=>{
   if(grab.current!==g||g.dragging)return
   g.held=suppress.current=true;d.openMenu(g.id,g.x,g.y,true)
  },480)
 }
 function onPointerMove(e:PE<HTMLButtonElement>){
  const g=grab.current
  if(!g||g.who!==e.pointerId||g.held)return
  if(!g.dragging){
   if(Math.hypot(g.x-e.clientX,g.y-e.clientY)<6)return
   clearTimeout(timer.current)
   if(g.touch&&!g.grip||!movable(d.nodes[g.id])){cancel();return}
   suppress.current=g.dragging=true
  }
  hover(g.id,e.clientX,e.clientY)
 }
 function onPointerUp(e:PE<HTMLButtonElement>){
  const g=grab.current
  if(!g||g.who!==e.pointerId)return
  if(g.dragging){
   hover(g.id,e.clientX,e.clientY)
   const to=over.current?.to
   if(to)d.moveLayer(g.id,to)
  }
  cancel()
 }
 return {drop,onPointerDown,onPointerMove,onPointerUp,cancel,suppress}
}
