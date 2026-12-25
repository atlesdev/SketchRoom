"use client"
import {useRef,type PointerEvent as PE} from "react"
import {ArrowLeftRight,Minus,Plus,RotateCcw} from "lucide-react"
import {clamp,maxStops,type Axis,type Fill} from "@/lib/board"
import {axisOf,ordered,ramp,sample,stopsOf,withStops} from "@/lib/gradient"
import {IconBtn} from "./shared"

export type FillBox={left:number,top:number,width:number,height:number}
type Props={fill:Fill,change:(f:Fill)=>void,active:number,select:(index:number)=>void}
const vertical:Axis=[[.5,0],[.5,1]]
const arrows:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}

export function GradientAxis({box,fill,change,active,select,begin}:Props&{box:FillBox,begin:()=>void}){
  const drag=useRef<{id:number,x:number,y:number,axis:Axis,index:number}|null>(null)
  const {left,top,width:w,height:h}=box
  const axis=axisOf(fill,w,h)
  const stops=stopsOf(fill),sorted=ordered(stops)
  const [[x,y],[u,v]]=axis
  const dx=(u-x)*w,dy=(v-y)*h,length=Math.hypot(dx,dy)
  const rotation=Math.atan2(dy,dx)-Math.PI/2
  function move(from:Axis,index:number,mx:number,my:number){
    const next:Axis=[from[0],from[1]]
    next[index]=[from[index][0]+mx/w,from[index][1]+my/h]
    const vx=(next[1][0]-next[0][0])*w,vy=(next[1][1]-next[0][1])*h
    if(Math.hypot(vx,vy)<1)return
    change({...fill,axis:next,angle:Math.atan2(vy,vx)*180/Math.PI})
  }
  function end(e:PE){
    if(drag.current?.id===e.pointerId)drag.current=null
  }
  return <div className="gradient-axis" data-paint="" data-menu="" onContextMenu={e=>e.preventDefault()}>
    <svg aria-hidden="true" width="100%" height="100%">
      <line x1={left+x*w} y1={top+y*h} x2={left+u*w} y2={top+v*h} stroke="white" strokeWidth="1.6"/>
    </svg>
    {axis.map(([px,py],index)=>{
      const stop=sorted[index?sorted.length-1:0],id=stops.indexOf(stop)
      const name=index?"Gradient end":"Gradient start"
      return <button key={index} aria-label={name} title={name+" · Drag to move"} aria-pressed={id===active}
        className="axis-point" style={{left:left+px*w,top:top+py*h,transform:"translate(-50%,-50%) rotate("+rotation+"rad)"}}
        onPointerDown={e=>{
          if(e.button!==0||drag.current)return
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current={id:e.pointerId,index,x:e.clientX,y:e.clientY,axis}
          begin();select(id)
        }}
        onPointerMove={e=>{
          const d=drag.current
          if(d?.id===e.pointerId&&(e.clientX!==d.x||e.clientY!==d.y||axis!==d.axis))
            move(d.axis,d.index,e.clientX-d.x,e.clientY-d.y)
        }}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
        onClick={()=>select(id)}
        onKeyDown={e=>{
          const dir=arrows[e.key]
          if(!dir)return
          e.preventDefault();begin();select(id)
          const step=e.shiftKey?10:1
          move(axis,index,dir[0]*step,dir[1]*step)
        }}>
        <span className="checkers" style={{left:index&&length<52?-17:28}}><i style={{background:stop.color}}/></span>
      </button>
    })}
  </div>
}

export function GradientStops({fill,change,active,select,canvas}:Props&{canvas:boolean}){
  const drag=useRef<{id:number,index:number,offset:number}|null>(null)
  const stops=stopsOf(fill),sorted=ordered(stops)
  const at=stops[active].at
  function update(index:number,pos:number){
    const value=Math.round(clamp(pos,0,1)*1000)/1000
    if(value!==stops[index].at)change(withStops(fill,stops.map((s,i)=>i===index?{...s,at:value}:s)))
  }
  function add(pos?:number){
    if(stops.length>=maxStops)return
    if(pos===undefined){
      const edges=[0,...sorted.map(s=>s.at),1]
      let widest=0
      pos=.5
      for(let i=1;i<edges.length;i++){
        const gap=edges[i]-edges[i-1]
        if(gap>widest){widest=gap;pos=edges[i-1]+gap/2}
      }
    }
    const at=Math.round(clamp(pos,0,1)*1000)/1000
    select(stops.length)
    change(withStops(fill,[...stops,{at,color:sample(stops,at)}]))
  }
  function remove(index:number){
    if(stops.length<=2)return
    const rest=stops.filter((_,i)=>i!==index)
    select(rest.indexOf(ordered(rest)[Math.max(0,sorted.indexOf(stops[index])-1)]))
    change(withStops(fill,rest))
  }
  function end(e:PE){
    if(drag.current?.id===e.pointerId)drag.current=null
  }
  return <div className="gradient-stops">
    <div className="stop-rail" role="group" aria-label="Gradient stops" title="Tap the gradient to add a color"
      onPointerDown={e=>{
        if(e.button!==0||drag.current)return
        e.preventDefault()
        const rail=e.currentTarget,rect=rail.getBoundingClientRect()
        const handle=(e.target as Element).closest<HTMLElement>("[data-index]")
        const index=handle?Number(handle.dataset.index):stops.length
        if(!handle&&index>=maxStops)return
        const pos=(e.clientX-rect.left)/rect.width
        rail.setPointerCapture(e.pointerId)
        drag.current={id:e.pointerId,index,offset:handle?pos-stops[index].at:0}
        if(handle)select(index)
        else add(pos)
      }}
      onPointerMove={e=>{
        const d=drag.current
        if(d?.id!==e.pointerId||!stops[d.index])return
        const rect=e.currentTarget.getBoundingClientRect()
        update(d.index,(e.clientX-rect.left)/rect.width-d.offset)
      }}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onContextMenu={e=>e.preventDefault()}>
      <div className="checkers"><div style={{background:"linear-gradient(90deg,"+ramp(stops)+")"}}/></div>
      {stops.map((s,i)=><button key={i} data-index={i} role="slider" aria-label={"Color stop "+(sorted.indexOf(s)+1)}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.at*1000)/10}
        aria-valuetext={s.color+" at "+Math.round(s.at*1000)/10+"%"} data-active={active===i}
        title={s.color+" · "+Math.round(s.at*1000)/10+"%"} style={{left:s.at*100+"%"}}
        onFocus={()=>select(i)} onClick={()=>select(i)}
        onKeyDown={e=>{
          const step=e.shiftKey ? .1 : .01
          const dir=arrows[e.key]
          if(dir)update(i,s.at+(dir[0]-dir[1])*step)
          else if(e.key==="Home"||e.key==="End")update(i,e.key==="Home"?0:1)
          else if(e.key==="Delete"||e.key==="Backspace")remove(i)
          else return
          e.preventDefault()
        }}><span className="checkers"><i style={{background:s.color}}/></span></button>)}
    </div>
    <div className="stop-controls">
      <select aria-label="Selected color stop" value={active} onChange={e=>select(Number(e.target.value))}>
        {sorted.map((s,i)=><option key={stops.indexOf(s)} value={stops.indexOf(s)}>Stop {i+1}</option>)}
      </select>
      <output>{Math.round(at*1000)/10}%</output>
      <IconBtn label="Add color stop" disabled={stops.length>=maxStops} onClick={()=>add()}><Plus/></IconBtn>
      <IconBtn label="Remove color stop" disabled={stops.length<=2} onClick={()=>remove(active)}><Minus/></IconBtn>
      <IconBtn label="Reverse gradient" onClick={()=>{
        select(stops.length-1-active)
        change(withStops(fill,stops.map(s=>({...s,at:1-s.at})).reverse()))
      }}><ArrowLeftRight/></IconBtn>
      {fill.mode==="linear"&&<IconBtn label="Reset endpoints" onClick={()=>change({...fill,axis:canvas?[[.5,.14],[.5,.86]]:vertical,angle:90})}><RotateCcw/></IconBtn>}
    </div>
  </div>
}
