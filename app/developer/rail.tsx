import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react"
import {Check,ChevronDown,ChevronRight,ChevronsDownUp,ChevronsUpDown,Code2,Copy,Download,FileText,Hand,LockKeyhole,MousePointer2,Plus,Type} from "lucide-react"
import type {Item} from "@/lib/board"
import {source} from "@/lib/player"
import {IconBtn,Dialog,copyText} from "../shared"
import type {Developer} from "./session"
import {LayerIcon} from "./inspector"

type Props={d:Developer,add:()=>void,edit:(i:Item)=>void}
function ChoosePreview({d,add}:{d:Developer,add:()=>void}){
 return <div className="dev-choose">
  {!d.previews.length?<p>Add HTML or ask ChatGPT for a design to edit.</p>:<p>Choose a preview</p>}
  {d.previews.map(i=><button disabled={i.locked} key={i.id} onClick={async()=>{
   if(i.id===d.base?.id){d.resolve();return}
   void d.open(i)
  }}>
   {i.locked?<LockKeyhole/>:<Code2/>}<span>{i.title||"Preview"}{i.locked&&" · Locked"}</span>{i.id===d.item?.id&&<Check/>}
  </button>)}
  {d.previews.some(i=>i.locked)&&<p>Unlock a preview in Sketch to edit it.</p>}
  <button onClick={add}><Plus/>Add HTML</button>
 </div>
}
function Tree({d,add}:{d:Developer,add:()=>void}){
 const list=useRef<HTMLDivElement>(null)
 const hidden=new Set<number>()
 const rows=d.nodes.filter(n=>{
  if(hidden.has(n.parent)||d.collapsed.has(n.parent)){hidden.add(n.id);return false}
  return true
 })
 const closed=d.nodes.every(n=>!n.children.length||d.collapsed.has(n.id))
 useLayoutEffect(()=>{
  const box=list.current,el=box?.querySelector<HTMLElement>(".dev-row.active")
  if(!box||!el)return
  if(el.offsetTop<box.scrollTop)box.scrollTop=el.offsetTop
  if(el.offsetTop+el.offsetHeight>box.scrollTop+box.clientHeight)box.scrollTop=el.offsetTop+el.offsetHeight-box.clientHeight
 },[d.picked,d.active])
 function fold(id:number){
  const next=new Set(d.collapsed)
  if(next.has(id))next.delete(id);else next.add(id)
  d.setCollapsed(next)
 }
 return <div className="dev-tree">
  <div className="dev-tree-title">
   <button title={d.base?.title||"Previews"} aria-label="Choose preview" onClick={()=>d.setPopup("chooser")}>Layers<ChevronDown size={14}/></button>
   {d.base&&<IconBtn label={closed?"Expand all groups":"Collapse all groups"} onClick={()=>d.setCollapsed(closed?new Set():new Set(d.nodes.filter(n=>n.children.length).map(n=>n.id)))}>{closed?<ChevronsUpDown/>:<ChevronsDownUp/>}</IconBtn>}
  </div>
  <div className="dev-layers" ref={list} role="group" aria-label="Layers" onPointerLeave={()=>d.send({kind:"hover",id:-1})}>
   {!d.base?<ChoosePreview d={d} add={add}/>:!rows.length?<p>No static layers. Open Preview to run the design.</p>:rows.map((n,i)=>{
    const expanded=!d.collapsed.has(n.id)
    return <div className={"dev-row"+(d.picked===n.id?" active":"")} key={n.id} style={{"--level":Math.min(n.depth,7)} as React.CSSProperties}
     onPointerEnter={()=>d.send({kind:"hover",id:n.id})}>
     {n.children.length?<button className="dev-twist" aria-expanded={expanded} aria-label={"Toggle "+n.name} onClick={()=>fold(n.id)}><ChevronRight/></button>:<i className="dev-twist"/>}
     <button data-layer={n.id} aria-pressed={n.id===d.picked} title={n.name+" · "+n.tag} onClick={()=>d.select(n.id,true)}
      onKeyDown={e=>{
       let focus=-1
       if(e.key==="ArrowDown")focus=rows[i+1]?.id
       else if(e.key==="ArrowUp")focus=rows[i-1]?.id
       else if(e.key==="ArrowRight"){if(n.children.length&&!expanded)fold(n.id);else focus=n.children[0]}
       else if(e.key==="ArrowLeft"){if(n.children.length&&expanded)fold(n.id);else focus=n.parent}
       else if(e.key==="Enter"&&e.shiftKey){d.select(n.parent,true)}
       else if(e.key==="Enter"&&n.id===d.picked&&n.text!==undefined){d.select(n.id,true,true)}
       else return
       e.preventDefault();e.stopPropagation()
       if(focus>=0)list.current?.querySelector<HTMLButtonElement>('[data-layer="'+focus+'"]')?.focus()
      }}>
      <LayerIcon n={n}/><span>{n.name}</span>{d.patches[n.id]&&<i className="dev-edited" aria-label="Edited"/>}
     </button>
    </div>
   })}
  </div>
 </div>
}
export function ToolRail({d,children,add}:{d:Developer,children:ReactNode,add:()=>void}){
 const slide=useRef<{id:number,y:number}|null>(null),ignore=useRef(false)
 const [small,setSmall]=useState(false)
 useEffect(()=>{
  const q=matchMedia("(max-width:749px)"),update=()=>setSmall(q.matches)
  update();q.addEventListener("change",update)
  return()=>q.removeEventListener("change",update)
 },[])
 const folded=small&&d.active&&!!d.node
 const off=!d.active||folded||d.preview
 const [squish,animate]=useState(false)
 const swipe=useRef(false)
 useEffect(()=>{
  if(!swipe.current){swipe.current=true;return}
  animate(true);const n=setTimeout(()=>animate(false),430)
  return()=>clearTimeout(n)
 },[d.active])
 return <div ref={d.shell} className={"dev-rail floating"+(d.active?" expanded-rail":"")+(folded?" folded-rail":"")+(d.preview?" preview-rail":"")} data-menu="" role="toolbar" aria-label={d.active?"Developer tools":"Drawing tools"}>
  <div className="dev-tool-list" inert={d.active}>{children}</div>
  <div className="dev-tree-clip" inert={off}><Tree d={d} add={add}/></div>
  <div className="dev-rail-footer">
   <div className={"dev-switch"+(squish?" moving":"")+(d.dirty?" has-draft":"")} role="group" aria-label="Editor mode"
    onPointerDown={e=>{if(e.button===0){ignore.current=false;slide.current={id:e.pointerId,y:e.clientY}}}}
    onPointerUp={e=>{
     const start=slide.current;slide.current=null
     if(start&&start.id===e.pointerId&&Math.abs(e.clientY-start.y)>9){ignore.current=true;d.toggle(e.clientY>start.y)}
    }} onPointerCancel={()=>slide.current=null}
    onClickCapture={e=>{if(ignore.current&&e.detail!==0){e.preventDefault();e.stopPropagation()}ignore.current=false}}
    onKeyDown={e=>{if(e.key==="ArrowUp"||e.key==="ArrowDown"){
     e.preventDefault();const next=e.key==="ArrowDown";d.toggle(next);e.currentTarget.querySelectorAll("button")[+next].focus()
    }}}>
    <i/>
    <button title="Sketch mode (D)" aria-label="Sketch mode" disabled={d.saving} aria-pressed={!d.active} onClick={()=>d.toggle(false)}><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 23C10 13 21 3 19 9S1 36 11 29 34 1 30 12 14 39 25 30Q33 22 36 26" stroke="currentColor" strokeWidth="4.3" fill="none" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    <button title="Developer mode (D)" aria-label="Developer mode" aria-pressed={d.active} disabled={d.saving} onClick={()=>d.toggle(true)}><Code2/></button>
   </div>
   <div className="dev-footer-clip" inert={off}>
    <div className="dev-tools">
     <IconBtn label="Select element (V)" disabled={!d.base} active={d.tool==="select"} onClick={()=>d.setTool("select")}><MousePointer2 fill="currentColor"/></IconBtn>
     <IconBtn label="Pan preview (H)" disabled={!d.base} active={d.tool==="pan"} onClick={()=>d.setTool("pan")}><Hand/></IconBtn>
     <IconBtn label="Edit text (T)" disabled={!d.base} active={d.tool==="text"} onClick={()=>d.setTool("text")}><Type/></IconBtn>
     <IconBtn label="Applied HTML" disabled={!d.base} onClick={()=>d.setPopup("source")}><FileText/></IconBtn>
    </div>
   </div>
  </div>
 </div>
}
export function DeveloperDialog({d,add,edit}:Props){
 const [copied,setCopied]=useState(false)
 const code=source(d.item?.html||d.base?.html)
 const dialog=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
  if(!d.popup)return
  const before=document.activeElement
  setCopied(false)
  dialog.current?.querySelector<HTMLButtonElement>('.dev-modal-body button:not(:disabled)')?.focus()
  function key(e:KeyboardEvent){
   if(e.key!=="Tab")return
   const list=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),textarea')
   if(!list?.length)return
   const first=list[0],last=list[list.length-1]
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
  document.addEventListener("keydown",key)
  return()=>{document.removeEventListener("keydown",key);if(before instanceof HTMLElement&&before.isConnected)before.focus({preventScroll:true})}
 },[d.popup])
 if(!d.popup)return null
 const close=()=>{if(!d.saving)d.resolve(false)}
 const title={chooser:"HTML previews",discard:"Discard changes?",help:"Developer mode",source:"Applied HTML",conflict:"Keep your draft",leave:"Unsaved HTML changes"}[d.popup]
 return <div ref={dialog}><Dialog title={title} onClose={close} wide={d.popup==="source"}>
  <div className="dev-modal-body">
   {d.popup==="chooser"?<ChoosePreview d={d} add={add}/>:d.popup==="help"?<>
    <p>Choose a layer or tap an element. Double-click text to write on the preview. Drag a blue handle to resize in place, or use Layout for exact values.</p>
    <p>Preview runs the draft. Apply updates the original HTML and its download. Switching back to Sketch keeps your draft until this tab closes.</p>
    <small>D switches modes · L opens Layers · V selects · H pans · T edits text · F fits the preview · Esc goes back</small>
    <div className="actions"><button className="primary" onClick={close}>Done</button></div>
   </>:d.popup==="source"?<>
    <p>Saved source{d.dirty?" · Apply to include your draft":""}</p>
    <textarea className="codefield" readOnly aria-label="Applied HTML source" value={code} spellCheck={false}/>
    <div className="actions">
     {d.item&&!d.item.locked&&<button className="secondary" onClick={()=>{close();edit(d.item!)}}><Code2 size={16}/>Edit HTML</button>}
     <button className="secondary" onClick={async()=>setCopied(await copyText(code))}><Copy size={16}/>{copied?"Copied":"Copy"}</button>
     <button className="primary" onClick={()=>d.exportCode(false)}><Download size={16}/>Download HTML</button>
    </div>
   </>:d.popup==="conflict"?<>
    <p>{d.sizeError?"This draft exceeds the board’s HTML size limit. Download it or reduce its size.":d.conflict?"The original changed, was locked or was removed. Your edits are still here.":"The draft couldn’t be saved. Try again or keep a local copy."}</p>
    <div className="actions">
     <button className="secondary" onClick={close}>Keep editing</button>
     <button className="secondary" onClick={()=>d.exportCode(true)}>Download draft</button>
     {d.conflict&&<button className="secondary" onClick={()=>d.setPopup("discard")}>Reload original</button>}
     {!d.sizeError&&<button disabled={d.saving} className="primary" onClick={()=>d.apply(!!d.conflict)}>{d.conflict?"Save as new preview":"Retry"}</button>}
    </div>
   </>:<>
    <p>{d.popup==="leave"?"Apply or discard the pending edits before continuing.":"The preview will return to the last saved HTML. Your sketch stays on the board."}</p>
    <div className="actions">
     <button className="secondary" disabled={d.saving} onClick={close}>Keep editing</button>
     <button className="secondary" disabled={d.saving} onClick={d.discard}>{d.popup==="leave"?"Discard and continue":"Discard changes"}</button>
     {d.popup==="leave"&&<button className="primary" disabled={d.saving||d.conflict||d.sizeError} onClick={()=>d.apply()}>Apply and continue</button>}
    </div>
   </>}
  </div>
 </Dialog></div>
}
