import {Check} from "lucide-react"
import {useRef,type RefObject} from "react"
import {clamp,type Item} from "@/lib/board"
import {noteInk,shade,swatch,textLines,type View} from "@/lib/paint"
import {mapBox} from "@/lib/stage"
import {IconBtn} from "./shared"

export function letterColor(i:Item,dark:boolean){
 if(i.textColor)return i.textColor
 if(i.kind==="sticky")return noteInk(i.fill,dark)
 return dark&&(!i.color||i.color===shade)?"#f1f2f6":i.color||shade
}
type Props={item:Item,view:View,size:{w:number,h:number},field:RefObject<HTMLTextAreaElement|null>,dark:boolean,update:(item:Item)=>void,color:()=>void,finish:()=>void}
export function InlineEditor({item,view,size,field,dark,update,color,finish}:Props){
 const initial=useRef(item).current
 const sticky=item.kind==="sticky",font=sticky?21:item.thick||25,pad=sticky?16:1
 const b=mapBox(item,view),ink=letterColor(item,dark)
 function change(text:string){
   const ctx=document.createElement("canvas").getContext("2d")!
   ctx.font=font+"px DM, sans-serif"
   const natural=Math.max(...text.split("\n").map(s=>ctx.measureText(s).width))+12
   const w=sticky?Math.max(100,item.w):clamp(Math.ceil(natural),110,Math.max(500,initial.w))
   const lines=textLines(ctx,text,w-pad*2)
   const h=Math.max(sticky?initial.h:40,Math.ceil(lines.length*font*1.25)+pad*2+4)
   update({...item,text,w,h})
 }
 const top=b.top>120?b.top-52:b.top+b.height+9
 return <>
  <textarea ref={field} className={"inline-editor"+(sticky?" sticky-editor":"")} aria-label={sticky?"Sticky note text":"Board text"} spellCheck
    style={{left:b.left,top:b.top,width:Math.max(item.w,sticky?100:75),height:Math.max(item.h,font*1.25+pad*2+4),transform:"scale("+view.z+")",fontSize:font,padding:pad,color:ink,background:sticky?(item.fill?swatch(item.fill,item.w,item.h):"#fff1a8"):"transparent"}}
    value={item.text||""} placeholder={sticky?"Write a note…":"Type here…"} maxLength={sticky?470:3000}
    onChange={e=>change(e.target.value)}
    onKeyDown={e=>{
      if(e.nativeEvent.isComposing)return
      if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();finish()}
    }}/>
  <div className="floating inline-actions" data-menu="" style={{left:clamp(b.left,10,Math.max(10,size.w-100)),top:clamp(top,70,size.h-80)}}>
    <IconBtn label="Text color" onPointerDown={e=>e.preventDefault()} onClick={color}><i className="mini-fill" style={{background:ink}}/></IconBtn>
    <IconBtn label="Finish typing" onClick={finish}><Check/></IconBtn>
  </div>
 </>
}
