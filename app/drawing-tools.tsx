import {useEffect,useRef,useState,type PointerEvent as PE} from "react"
import {Pencil,Highlighter,PaintBucket,Square,Circle,Triangle,Slash,ArrowUpRight,PenTool,Shapes} from "lucide-react"
import type {Tool} from "@/lib/stage"

const drawing=[
 {mode:"ink",label:"Pen (P)",icon:Pencil},
 {mode:"highlight",label:"Highlighter (M)",icon:Highlighter},
 {mode:"bucket",label:"Fill (G)",icon:PaintBucket},
] as const
const shapes=[
 {mode:"rect",label:"Rectangle (R)",icon:Square},
 {mode:"ellipse",label:"Ellipse (O)",icon:Circle},
 {mode:"triangle",label:"Triangle (Y)",icon:Triangle},
 {mode:"line",label:"Line (L)",icon:Slash},
 {mode:"arrow",label:"Arrow (A)",icon:ArrowUpRight},
 {mode:"path",label:"Pen tool (U)",icon:PenTool},
] as const
type Mode=typeof drawing[number]["mode"]|typeof shapes[number]["mode"]
type Props={group?:"shapes",tool:Tool,tint?:string,open:boolean,show:()=>void,close:()=>void,select:(mode:Mode)=>void,tap?:(mode:Mode)=>void}

export function DrawingTools({group,tool,tint,open,show,close,select,tap}:Props){
 const choices=group?shapes:drawing
 const title=group?"Shapes":"Drawing tools"
 const current=choices.findIndex(c=>c.mode===tool),choice=choices[Math.max(0,current)]
 const Trigger=group&&(current<0||tool==="arrow")?Shapes:choice.icon
 const active=group?open||current>=0&&tool!=="arrow":current>=0
 const activate=()=>group?(open?close():show()):tap?.(choice.mode)
 const [hover,setHover]=useState(-1)
 const lensIndex=Math.max(0,hover<0?current:hover)
 const palette=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null)
 const hold=useRef<{id:number,x:number,y:number,timer:number,shown:boolean,wasOpen:boolean}|null>(null)
 function clear(){
   if(hold.current)clearTimeout(hold.current.timer)
   hold.current=null
 }
 useEffect(()=>()=>{
   if(hold.current)clearTimeout(hold.current.timer)
 },[])
 useEffect(()=>{
   if(!open){setHover(-1);return}
   const cancel=()=>{clear();close()}
   window.addEventListener("blur",cancel)
   return()=>window.removeEventListener("blur",cancel)
 },[open])
 function at(e:PE){
   const r=palette.current?.getBoundingClientRect()
   if(!r||e.clientX<r.left-12||e.clientX>r.right+16||e.clientY<r.top-10||e.clientY>r.bottom+10)return -1
   const step=(r.height-10)/choices.length
   return Math.max(0,Math.min(choices.length-1,Math.floor((e.clientY-r.top-5)/step)))
 }
 function down(e:PE<HTMLButtonElement>){
   if(e.button!==0||hold.current)return
   e.preventDefault()
   e.currentTarget.setPointerCapture(e.pointerId)
   const g={id:e.pointerId,x:e.clientX,y:e.clientY,timer:0,shown:open,wasOpen:open}
   hold.current=g
   if(!open)g.timer=window.setTimeout(()=>{g.shown=true;show()},310)
 }
 function move(e:PE<HTMLButtonElement>){
   const g=hold.current
   if(!g||e.pointerId!==g.id)return
   if(!g.shown&&Math.hypot(g.x-e.clientX,g.y-e.clientY)>14){
     clearTimeout(g.timer);g.shown=true;show()
   }
   if(g.shown)setHover(at(e))
 }
 function up(e:PE<HTMLButtonElement>){
   const g=hold.current
   if(!g||e.pointerId!==g.id)return
   clear()
   if(!g.shown){activate();return}
   const index=at(e)
   if(index>=0)select(choices[index].mode)
   else if(Math.hypot(g.x-e.clientX,g.y-e.clientY)>24||group&&g.wasOpen)close()
 }
 function cancel(){if(hold.current){clear();close()}}
 function arrows(k:string){
   if(!open)show()
   const pos=hover<0?Math.max(current,0):hover
   setHover((pos+(k==="ArrowDown"?1:-1)+choices.length)%choices.length)
 }
 return <>
  <button ref={trigger} className={"ib hasmore draw-trigger"+(active?" chosen":"")} type="button" aria-label={group?title:choice.label} title={group?title:choice.label}
    aria-description={group?"Click or hold and slide to choose a shape":"Hold and slide to choose pen, highlighter or fill"} aria-expanded={open} aria-haspopup="menu"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel} onLostPointerCapture={cancel}
    onContextMenu={e=>{e.preventDefault();if(!hold.current)show()}}
    onClick={e=>{if(e.detail===0&&!hold.current)activate()}}
    onKeyDown={e=>{
      if(["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();arrows(e.key)}
      if(open&&(e.key==="Enter"||e.key===" ")){e.preventDefault();select(choices[hover<0?Math.max(current,0):hover].mode)}
    }}>
    <Trigger/>{tint&&current>=0&&<i style={{background:tint}}/>}
  </button>
  <div className={"draw-palette"+(group?" shape-palette":"")+(open?" revealed":"")} ref={palette} role="menu" aria-label={title} aria-hidden={!open} inert={!open}
    onPointerLeave={()=>{if(!hold.current)setHover(-1)}}>
    <div className="glass-shell">
      <div className={"glass-lens"+(hover>=0?" sliding":"")} style={{translate:`0 ${lensIndex*100}%`}}/>
    </div>
    {choices.map(({mode,label,icon:Icon},index)=><button key={mode} role="menuitemradio" aria-label={label} title={label} aria-checked={current===index}
      className={hover===index?"under-tip":""} onPointerEnter={()=>setHover(index)} onFocus={()=>setHover(index)}
      onClick={()=>{select(mode);trigger.current?.focus({preventScroll:true})}}><Icon size={22}/></button>)}
  </div>
 </>
}
