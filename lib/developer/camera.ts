export type XY={x:number;y:number}
export type Camera={dx:number;dy:number;zoom:number}
export type Motion={from:XY;to:XY;factor:number}
type Finger=XY&{sx:number;sy:number}
export type Contact=Finger&{id:number;phase:"start"|"move"|"end"}

// The point under the cursor (or the previous pinch midpoint) is invariant
// under scaling, including when the requested zoom is clamped.
export function around(c:Camera,center:XY,m:Motion):Camera{
 const zoom=Math.max(.1,Math.min(16,c.zoom*m.factor)),k=zoom/c.zoom
 return {zoom,dx:m.to.x-center.x-(m.from.x-center.x-c.dx)*k,
              dy:m.to.y-center.y-(m.from.y-center.y-c.dy)*k}
}
export function wheelMotion(at:XY,dx:number,dy:number,modified:boolean,mode:number):Motion{
 if(modified||mode!==0||!dx&&Math.abs(dy)>=85){
  const delta=dy*(mode===1?16:mode===2?120:1)*(modified?.01:.002)
  return {from:at,to:at,factor:Math.exp(Math.max(-1,Math.min(1,-delta)))}
 }
 return {from:at,to:{x:at.x-dx,y:at.y-dy},factor:1}
}
export function contacts(){
 const points=new Map<string,Finger>()
 function pair(){
  const [a,b]=points.values()
  if(!a||!b)return
  return {mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},span:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}
 }
 function update(scope:string,t:Contact):Motion|undefined{
  const key=scope+t.id
  if(t.phase==="end"){points.delete(key);return}
  if(t.phase==="start"){if(points.size<8)points.set(key,t);return}
  const p=points.get(key)
  if(!p)return
  const from=pair()
  // iframe-relative client positions change as the design zooms. Derive
  // movement from physical screen deltas, in CSS pixels, after first contact.
  points.set(key,{x:p.x+t.sx-p.sx,y:p.y+t.sy-p.sy,sx:t.sx,sy:t.sy})
  const to=pair()
  if(from&&to)return {from:from.mid,to:to.mid,factor:to.span/from.span}
 }
 return {update,count:()=>points.size,clear:()=>points.clear()}
}
