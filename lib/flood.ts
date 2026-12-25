import {bounds,clamp,overlap,uid,validItem,type Item,type Point,type Fill} from "./board"
import {drawItem,loadPic,assetURL} from "./paint"

// Expand by Manhattan distance. A single multi-source queue keeps the work
// linear in the pixel count even on a densely hatched page.
function grow(bits:Uint8Array,w:number,q:Int32Array,r:number,wall?:Uint8Array){
  if(!r)return
  let tail=0,head=0
  for(let j=0;j<bits.length;j++)if(bits[j])q[tail++]=j
  function add(j:number){if(!bits[j]&&!wall?.[j]){bits[j]=1;q[tail++]=j}}
  while(r-->0&&tail>head){
    const end=tail
    while(head<end){
      const j=q[head++]
      if(j%w)add(j-1)
      if(j%w<w-1)add(j+1)
      if(j>=w)add(j-w)
      if(j+w<bits.length)add(j+w)
    }
  }
}
export function flood(wall:Uint8Array,w:number,seed:number,r:number,cropped=false){
  if(wall[seed])return
  const q=new Int32Array(wall.length),out=new Uint8Array(wall.length)
  const thick=wall.slice()
  grow(thick,w,q,r)
  // Taps close to an outline may lie inside the added margin.
  while(thick[seed]&&r){r--;thick.set(wall);grow(thick,w,q,r)}
  let head=0,tail=0
  function add(i:number){if(!thick[i]&&!out[i]){out[i]=1;q[tail++]=i}}
  add(seed)
  while(head<tail){
    const j=q[head++]
    if(!cropped&&(j<w||j>=wall.length-w||j%w===0||j%w===w-1))return
    if(j%w)add(j-1)
    if(j%w<w-1)add(j+1)
    if(j>=w)add(j-w)
    if(j+w<wall.length)add(j+w)
  }
  grow(out,w,q,r,wall)
  return out
}
export function enclosed(items:Item[],p:Point,z:number,fill:Fill,gaps:boolean,image?:Item):Item|undefined{
  const gap=gaps?4/z:0
  const edges=items.filter(i=>!i.highlight&&["rect","ellipse","triangle","line","path","arrow","ink","wire","link"].includes(i.kind))
  if(!edges.length&&!image)return
  // Distant sketches should not reduce the resolution of the tapped area.
  const all=bounds(edges),reach=1200/z
  const b=image||{x:Math.max(all.x,p[0]-reach),y:Math.max(all.y,p[1]-reach),
    w:Math.min(all.x+all.w,p[0]+reach)-Math.max(all.x,p[0]-reach),
    h:Math.min(all.y+all.h,p[1]+reach)-Math.max(all.y,p[1]-reach)}
  if(b.w<=0||b.h<=0)return
  if(!overlap(b,{x:p[0],y:p[1],w:0,h:0},.01))return
  const pad=image?0:Math.max(14/z,Math.max(b.w,b.h)*.02)
  const x=b.x-pad,y=b.y-pad,width=b.w+pad*2,height=b.h+pad*2
  const s=Math.min(2*z,1450/Math.max(width,height))
  const w=Math.ceil(width*s),h=Math.ceil(height*s),sx=w/width,sy=h/height
  const seed=clamp(Math.floor((p[1]-y)*sy),0,h-1)*w+clamp(Math.floor((p[0]-x)*sx),0,w-1)
  const el=document.createElement("canvas");el.width=w;el.height=h
  const ctx=el.getContext("2d",{willReadFrequently:true})!
  const wall=new Uint8Array(w*h)
  if(image?.asset){
    const pic=loadPic(assetURL(image.asset))
    if(!pic.naturalWidth)throw Error("Wait for the image to load, then tap again.")
    ctx.drawImage(pic,0,0,w,h)
    const a=ctx.getImageData(0,0,w,h).data,k=seed*4
    for(let j=0;j<wall.length;j++){
      const m=j*4
      if(Math.max(Math.abs(a[m]-a[k]),Math.abs(a[m+1]-a[k+1]),Math.abs(a[m+2]-a[k+2]),Math.abs(a[m+3]-a[k+3]))>34)wall[j]=1
    }
    ctx.clearRect(0,0,w,h)
  }
  ctx.scale(sx,sy);ctx.translate(-x,-y)
  for(const i of edges)if(overlap(i,b))drawItem(ctx,{...i,fill:undefined,color:"#000000",thick:Math.max(i.thick||2.5,1/s)})
  const pixels=ctx.getImageData(0,0,w,h).data
  for(let j=0;j<wall.length;j++)if(pixels[j*4+3]>42)wall[j]=1
  el.width=el.height=1
  if(wall[seed])throw Error("Tap just inside the outline.")
  const mask=flood(wall,w,seed,Math.min(9,Math.round(gap*s)),!!image)
  if(!mask){
    // A leak from an almost closed sketch should never recolor the page.
    let sides=0
    for(const step of [1,-1,w,-w]){
      for(let j=seed+step;j>=0&&j<wall.length;j+=step){
        if(Math.abs(step)===1&&Math.floor(j/w)!==Math.floor(seed/w))break
        if(wall[j]){sides++;break}
      }
    }
    if(sides>=3)throw Error("This outline is open. Close the gap or choose Fill canvas in the bucket menu.")
    return
  }
  const runs:number[]=[]
  let l=w,t=h,right=0,bottom=0
  for(let row=0;row<h;row++){
    for(let u=0;u<w;u++){
      if(!mask[row*w+u])continue
      const start=u
      while(u<w&&mask[row*w+u])u++
      l=Math.min(l,start);t=Math.min(t,row);right=Math.max(right,u);bottom=row+1
      runs.push(row,start,u)
      if(runs.length>33000)throw Error("That area has too much detail. Try a smaller area.")
    }
  }
  for(let j=0;j<runs.length;j+=3){runs[j]-=t;runs[j+1]-=l;runs[j+2]-=l}
  const item:Item={id:uid(),kind:"region",fill,x:x+l/sx,y:y+t/sy,w:(right-l)/sx,h:(bottom-t)/sy,mask:{w:right-l,h:bottom-t,runs}}
  if(!validItem(item))throw Error("Choose a simpler area.")
  return item
}
