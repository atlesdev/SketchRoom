import type {Axis,ColorStop,Fill} from "./board"

// Keep storage order stable so dragging past a neighbor never changes selection.
export function stopsOf(f:Fill):ColorStop[]{
  return f.stops??[{at:0,color:f.a},{at:1,color:f.b}]
}
export function ordered(stops:ColorStop[]){
  return [...stops].sort((a,b)=>a.at-b.at)
}
export function withStops(f:Fill,stops:ColorStop[]):Fill{
  const sorted=ordered(stops)
  return {...f,stops,a:sorted[0].color,b:sorted[sorted.length-1].color}
}
export function sample(stops:ColorStop[],at:number){
  const sorted=ordered(stops)
  const high=sorted.findIndex(s=>s.at>at)
  if(high<0)return sorted[sorted.length-1].color
  if(!high)return sorted[0].color
  const a=sorted[high-1],b=sorted[high],t=(at-a.at)/(b.at-a.at)
  const channel=(c:string,i:number)=>parseInt(c.slice(i,i+2)||"ff",16)
  const bytes=[1,3,5,7].map(i=>Math.round(channel(a.color,i)*(1-t)+channel(b.color,i)*t).toString(16).padStart(2,"0"))
  return "#"+bytes.slice(0,bytes[3]==="ff"?3:4).join("").toUpperCase()
}

// Coordinates are fractions of the fill box. An axis may extend beyond any edge.
export function axisOf(f:Fill,w:number,h:number):Axis{
  if(f.axis)return f.axis
  const a=f.angle*Math.PI/180,x=Math.cos(a),y=Math.sin(a),d=(Math.abs(w*x)+Math.abs(h*y))/2
  return [[.5-d*x/w,.5-d*y/h],[.5+d*x/w,.5+d*y/h]]
}
export function ramp(stops:ColorStop[],start=0,span=1){
  return ordered(stops).map(s=>s.color+" "+(100*(start+span*s.at))+"%").join(",")
}
export function swatch(f:Fill,w=1,h=1){
  if(f.mode==="solid")return f.a
  const stops=stopsOf(f)
  if(f.mode==="radial")return "radial-gradient(circle,"+ramp(stops)+")"
  // CSS anchors the gradient line at the center. Project our free axis onto it.
  const [[x,y],[u,v]]=axisOf(f,w||1,h||1)
  const dx=(u-x)*w,dy=(v-y)*h
  const span=Math.abs(w*dx)+Math.abs(h*dy)
  if(!span)return f.a
  const start=.5+((x-.5)*w*dx+(y-.5)*h*dy)/span
  return "linear-gradient("+(90+Math.atan2(dy,dx)*180/Math.PI)+"deg,"+ramp(stops,start,(dx*dx+dy*dy)/span)+")"
}
export function paintFill(c:CanvasRenderingContext2D,f:Fill,w:number,h:number){
  if(f.mode==="solid"||!w||!h)return f.a
  const [[x,y],[u,v]]=axisOf(f,w,h)
  const g=f.mode==="linear"?c.createLinearGradient(x*w,y*h,u*w,v*h):c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)/2)
  for(const s of ordered(stopsOf(f)))g.addColorStop(s.at,s.color)
  return g
}
