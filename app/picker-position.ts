import {useLayoutEffect,useRef,type PointerEvent,type KeyboardEvent} from "react"

type Position={x:number,y:number}
type Drag={id:number,start:Position,origin:Position}
// Only a manually moved picker opts into recall. Never write layout to a shared board.
let lastClosed:{position:Position,expires:number}|undefined

export function usePickerPosition(){
  const wrap=useRef<HTMLDivElement>(null)
  const position=useRef<Position|null>(null)
  const drag=useRef<Drag|null>(null)

  function place(point:Position){
    const panel=wrap.current,workspace=panel?.parentElement
    if(!panel||!workspace)return
    const x=Math.max(8,Math.min(point.x,workspace.clientWidth-panel.offsetWidth-8))
    const y=Math.max(8,Math.min(point.y,workspace.clientHeight-panel.offsetHeight-8))
    position.current={x,y}
    Object.assign(panel.style,{left:x+"px",top:y+"px",right:"auto",bottom:"auto",transform:"none",zIndex:"14"})
  }

  useLayoutEffect(()=>{
    const panel=wrap.current!
    const workspace=panel.parentElement!
    // Read on mount, including when switching directly to a different shape.
    if(lastClosed&&Date.now()<lastClosed.expires)place(lastClosed.position)
    lastClosed=undefined
    const observer=new ResizeObserver(()=>{
      if(position.current)place(position.current)
    })
    observer.observe(panel)
    observer.observe(workspace)
    return ()=>{
      observer.disconnect()
      if(position.current)lastClosed={position:position.current,expires:Date.now()+60_000}
    }
  },[])

  function current(){
    const panel=wrap.current!
    const box=panel.getBoundingClientRect(),parent=panel.parentElement!.getBoundingClientRect()
    return {x:box.left-parent.left,y:box.top-parent.top}
  }
  function end(e:PointerEvent){
    if(drag.current?.id===e.pointerId)drag.current=null
  }
  const handle={
    onPointerDown(e:PointerEvent<HTMLElement>){
      if(e.button!==0||drag.current||(e.target as Element).closest(".ib"))return
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={id:e.pointerId,start:{x:e.clientX,y:e.clientY},origin:current()}
    },
    onPointerMove(e:PointerEvent<HTMLElement>){
      const d=drag.current
      if(d?.id!==e.pointerId)return
      place({x:d.origin.x+e.clientX-d.start.x,y:d.origin.y+e.clientY-d.start.y})
    },
    onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end
  }
  function nudge(e:KeyboardEvent){
    const arrow:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
    const dir=arrow[e.key]
    if(!dir)return
    e.preventDefault()
    const p=current(),step=e.shiftKey?40:8
    place({x:p.x+dir[0]*step,y:p.y+dir[1]*step})
  }
  return {wrap,handle,nudge}
}
