import type {Anchor,Item,Point} from "./board"

export function trace(anchors:Anchor[],closed=false){
  const path=new Path2D()
  if(!anchors.length)return path
  path.moveTo(anchors[0][0],anchors[0][1])
  for(let n=1;n<anchors.length+Number(closed);n++){
    const a=anchors[n-1],b=anchors[n%anchors.length]
    path.bezierCurveTo(a[4],a[5],b[2],b[3],b[0],b[1])
  }
  if(closed)path.closePath()
  return path
}
function transform(a:Anchor,x:number,y:number,w:number,h:number):Anchor{
  return [x+w*a[0],y+h*a[1],x+w*a[2],y+h*a[3],x+w*a[4],y+h*a[5]]
}
export function anchorsOf(i:Item,world=false){
  return (i.anchors||[]).map(a=>transform(a,world?i.x:0,world?i.y:0,i.w,i.h))
}
// Use the actual Bézier extrema so selection and export include the curve
// without extending to distant control handles.
function extent(nodes:Anchor[],closed:boolean,d:0|1){
  const values=nodes.map(a=>a[d])
  for(let n=1;n<nodes.length+Number(closed);n++){
    const u=nodes[n-1],v=nodes[n%nodes.length]
    const p=u[d],q=u[d+4],r=v[d+2],s=v[d]
    const a=s-3*r+3*q-p,b=2*(r-2*q+p),c=q-p
    const disc=b*b-4*a*c
    if(disc<0)continue
    const roots=Math.abs(a)<1e-10?[-c/b]:[(-b+Math.sqrt(disc))/(2*a),(-b-Math.sqrt(disc))/(2*a)]
    for(const t of roots)if(t>0&&t<1)values.push(p+3*c*t+1.5*b*t*t+a*t*t*t)
  }
  const lo=Math.min(...values)
  return [lo,Math.max(1,Math.max(...values)-lo)]
}
export function makePath(nodes:Anchor[],closed:boolean,id:string,color:string,thick:number,original?:Item):Item{
  const [x,w]=extent(nodes,closed,0),[y,h]=extent(nodes,closed,1)
  const anchors=nodes.map(a=>transform(a,-x/w,-y/h,1/w,1/h).map(n=>+n.toFixed(8)) as Anchor)
  return {...original,id,kind:"path",x,y,w,h,color,thick,anchors,closed,fill:closed?original?.fill:undefined}
}
export function outline(i:Item){
  if(i.kind==="path")return trace(anchorsOf(i),i.closed)
  const p=new Path2D()
  p.moveTo(i.w/2,0);p.lineTo(i.w,i.h);p.lineTo(0,i.h);p.closePath()
  return p
}
let tester:CanvasRenderingContext2D|null=null
export function hitsOutline(i:Item,x:number,y:number,r:number){
  const c=tester??=document.createElement("canvas").getContext("2d")!
  c.lineWidth=r*2;c.lineCap="round";c.lineJoin="round"
  const path=outline(i)
  return c.isPointInStroke(path,x,y)||((i.kind==="triangle"||!!i.closed)&&c.isPointInPath(path,x,y))
}
export function snapAngle(from:Point,to:Point):Point{
  const dx=to[0]-from[0],dy=to[1]-from[1],len=Math.hypot(dx,dy)
  const a=Math.round(Math.atan2(dy,dx)*4/Math.PI)*Math.PI/4
  return [from[0]+len*Math.cos(a),from[1]+len*Math.sin(a)]
}

// Split the closest segment with de Casteljau subdivision, preserving the curve.
export function insertOnEdge(nodes:Anchor[],closed:boolean,p:Point,tolerance:number){
  const mix=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  let best=tolerance,found:{nodes:Anchor[],index:number}|undefined
  for(let i=0;i<nodes.length-Number(!closed);i++){
    const j=(i+1)%nodes.length,a=nodes[i],b=nodes[j]
    const start:Point=[a[0],a[1]],out:Point=[a[4],a[5]],inc:Point=[b[2],b[3]],end:Point=[b[0],b[1]]
    const xs=[start[0],out[0],inc[0],end[0]],ys=[start[1],out[1],inc[1],end[1]]
    if(p[0]<Math.min(...xs)-best||p[0]>Math.max(...xs)+best||p[1]<Math.min(...ys)-best||p[1]>Math.max(...ys)+best)continue
    function split(t:number){
      const left=mix(start,out,t),center=mix(out,inc,t),right=mix(inc,end,t)
      const l=mix(left,center,t),r=mix(center,right,t),mid=mix(l,r,t)
      return {left,right,l,r,mid,d:Math.hypot(p[0]-mid[0],p[1]-mid[1])}
    }
    let t=0,d=Infinity
    for(let k=0;k<=32;k++){
      const sample=split(k/32)
      if(sample.d<d){t=k/32;d=sample.d}
    }
    let lo=Math.max(0,t-1/32),hi=Math.min(1,t+1/32)
    for(let k=0;k<26;k++){
      const step=(hi-lo)/3
      if(split(lo+step).d<split(hi-step).d)hi-=step
      else lo+=step
    }
    const cut=split((lo+hi)/2)
    if(cut.d>=best)continue
    best=cut.d
    const {left,right,l,r,mid}=cut,next=[...nodes]
    next[i]=[a[0],a[1],a[2],a[3],left[0],left[1]]
    next[j]=[b[0],b[1],right[0],right[1],b[4],b[5]]
    next.splice(i+1,0,[mid[0],mid[1],l[0],l[1],r[0],r[1]])
    found={nodes:next,index:i+1}
  }
  return found
}
