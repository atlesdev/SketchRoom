import {outline,hitsOutline} from "./vector"
import {captureFrame} from "./frame-snapshot"
import {bounds,clamp,type Item,type Point,type Box,type Fill} from "./board"
export type View={x:number,y:number,z:number}
type C=CanvasRenderingContext2D
export const shade="#212329"
export const blue="#3866f6"
const pictures=new Map<string,HTMLImageElement>()
export function loadPic(url:string) {
  if(!pictures.has(url)){
    const pic=new Image()
    pic.src=url
    pictures.set(url,pic)
    pic.onload=()=>window.dispatchEvent(new Event('board-image'))
    pic.onerror=()=>pictures.delete(url)
  }
  return pictures.get(url)!
}
export const assetURL=(id:string)=>"/api/asset?id="+encodeURIComponent(id)
function round(c:C,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient) {
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill()
}
function scribble(c:C,d:string,t=2.3) {
  const p=new Path2D(d)
  c.lineWidth=t;c.stroke(p)
  c.save();c.translate(.38,.5);c.globalAlpha=.22;c.lineWidth=t*.6;c.stroke(p);c.restore()
}
function wire(c:C,color:string){
  c.strokeStyle=color;c.fillStyle=color;c.lineJoin='round';c.lineCap='round'
  const draw=(d:string,t?:number)=>scribble(c,d,t)
  const txt=(s:string,x:number,y:number,n:number,angle=-.025)=>{
    c.save();c.translate(x,y);c.rotate(angle);c.font=n+"px Caveat, cursive";c.fillText(s,0,0);c.restore()
  }
  draw("M32 5 Q98 3.5 135 5 T252 5 Q279 4 280 29 C282 111 278 161 281 214 Q282 284 280 347 C279 387 283 466 280 516 Q278 536 255 537 Q196 538 141 536 Q60 538 29 536 Q5 537 5 512 C6 469 4 434 6 391 Q3 319 5 288 C6 189 4 136 6 63 L6 31 Q5 6 32 5.4",2.6)
  draw("M10 16 Q15 4 33 6.3 L71 6 M279 418 Q281 468 278 508 M176 535 L234 535.8",1)
  draw("M27 32l8 7 8-7.5")
  txt("Now Playing",94,41,22)
  for(let k=0;k<3;k++){c.beginPath();c.arc(241+7*k,34+(k===1?1:0),1.85,0,Math.PI*2);c.fill()}
  draw("M31 71 Q78 69 126 71 C169 69 211 71 249 70 Q259 70 258 78 Q257 135 259 191 L257 288 Q259 298 250 299 C194 296 96 300 35 298 Q27 298 28 291 Q29 264 27 213 C28 156 29 124 28 80 Q27 71 34 71",2.15)
  draw("M28 242 Q62 206 92 172 Q95 168 102 175 L155 222 M132 202 Q155 177 178 151 Q181 146 187 152 L257 230",2.2)
  draw("M106 130 C108 101 67 102 68 130 C68 156 104 157 106 130 Z",2.05)
  txt("Song title",28,343,29);txt("Artist name",29,368,21)
  draw("M242 359 C231 350 220 342 228 335 Q234 330 242 338 C252 325 267 338 250 351 Z",2)
  draw("M29 391 Q145 389 257 391",1.65)
  draw("M29 391.4 Q62 390 112 391.5",3.4)
  c.beginPath();c.arc(111,391,4.6,0,Math.PI*2);c.fill()
  txt("1:24",28,411,15);txt("3:42",230,411,15)
  draw("M144 426 C178 424 180 478 143 479 C109 477 108 427 144 426Z M136 440 L136 465 156 452Z",2.4)
  draw("M80 445 L67 453 81 461 Z M64 445 L64 461 M205 445 L219 453 206 461 Z M222 445 L222 461",2.1)
  draw("M27 446 C38 445 35 461 45 460 m-4 -4 4 4-4 3 M27 459 C37 461 34 445 45 446 m-4-4 4 4-4 4 M255 446 L244 446 Q239 446 239 452 M252 442l4 4-4 4 M239 459 L250 459 Q256 459 256 454 M243 455l-4 4 4 4",1.9)
  draw("M110 504l12-.5m-12 4.5h12m-12 4h9",1.7);txt("Queue",129,514,18)
}
function label(c:C,text:string,w:number){
  c.strokeStyle=blue;c.fillStyle=blue;c.textAlign='center'
  c.translate(w/2,0);c.rotate(text==="Sketch"?-.062:-.03)
  c.font="36px Caveat, cursive";c.fillText(text,0,34)
  const length=c.measureText(text).width/2
  c.scale(length/60,1)
  scribble(c,"M-63 44 Q-32 38 56 42 Q61 42 47 44 Q15 44 -25 48",1.8)
}
function connector(c:C){
  c.strokeStyle=blue
  scribble(c,"M4 46 C19 58 45 41 48 24 C52 -3 22 10 35 29 C44 44 74 43 99 19 M79 21 Q93 19 100 17 Q98 26 94 37",2.8)
}
export function relativePoints(i:Item):Point[] {
  return (i.points||[]).map(p=>[p[0]*i.w,p[1]*i.h,p[2]])
}
export function ink(c:C,pts:Point[],color:string,width:number,highlight=false) {
  if(!pts.length)return
  c.lineCap="round";c.lineJoin="round";c.strokeStyle=color;c.fillStyle=color
  if(highlight){
    // A single path keeps overlaps within a single pass translucent.
    c.save();c.globalAlpha*=.4;c.lineWidth=width;c.beginPath()
    c.moveTo(pts[0][0],pts[0][1])
    for(let n=1;n<pts.length;n++){
      const a=pts[n-1],b=pts[n],last=n===pts.length-1
      c.quadraticCurveTo(a[0],a[1],last?b[0]:(a[0]+b[0])/2,last?b[1]:(a[1]+b[1])/2)
    }
    if(pts.length===1){c.arc(pts[0][0],pts[0][1],width/2,0,2*Math.PI);c.fill()}
    else c.stroke()
    c.restore();return
  }
  const weight=(p:Point)=>width*(p[2]===undefined?1:.47+1.1*p[2])
  const a=pts[0]
  if(pts.length===1){c.beginPath();c.arc(a[0],a[1],weight(a)/2,0,Math.PI*2);c.fill();return}
  let x=a[0],y=a[1]
  for(let k=1;k<pts.length;k++){
    const p=pts[k],prev=pts[k-1],end=k===pts.length-1
    const nx=end?p[0]:(p[0]+prev[0])/2,ny=end?p[1]:(p[1]+prev[1])/2
    c.lineWidth=(weight(prev)+weight(p))/2;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(prev[0],prev[1],nx,ny);c.stroke()
    x=nx;y=ny
  }
}
export function textLines(c:C,text:string,max:number){
  const lines:string[]=[]
  for(const line of text.split('\n')){
    if(!line){lines.push('');continue}
    let s=''
    for(const word of line.split(' ')){
      if(s&&c.measureText(s+' '+word).width>max){lines.push(s);s=''}
      if(c.measureText(word).width>max)for(const ch of word){
        if(c.measureText(s+ch).width>max){lines.push(s);s=''}
        s+=ch
      }
      else s+=(s?' ':'')+word
    }
    lines.push(s)
  }
  return lines
}
function playerStill(c:C) {
  const grd=c.createLinearGradient(0,0,70,542)
  grd.addColorStop(0,'#a75120');grd.addColorStop(.65,'#2c1913');grd.addColorStop(1,'#161515')
  c.beginPath();c.roundRect(0,0,286,542,28);c.fillStyle=grd;c.fill()
  const pic=loadPic('/afterglow.webp')
  c.fillStyle='#fff';c.font='14px Arial';c.textAlign='center';c.fillText('Now Playing',143,39)
  c.save();c.beginPath();c.roundRect(23,68,240,237,12);c.clip();if(pic.naturalWidth)c.drawImage(pic,23,68,240,237);c.restore()
  c.font='bold 23px Arial';c.textAlign='left';c.fillText('Afterglow',23,348);c.font='14px Arial';c.fillText('Luca Ellis',23,369)
  round(c,23,389,240,4,3,"#ffffff66");round(c,23,389,90,4,3,"#fff")
  c.font='11px Arial';c.fillText('1:24',23,412);c.fillText('3:42',239,412)
  round(c,116,428,54,54,28,"white");c.fillStyle="#141414";c.fill(new Path2D("M137 445L154 455 137 465Z"))
  c.fillStyle="white";c.font='bold 16px Arial';c.fillText('I◀',65,460);c.fillText('▶I',201,460);c.font='13px Arial';c.fillText('Queue',124,513)
}
export function swatch(f:Fill){
  if(f.mode==="solid")return f.a
  return (f.mode==="linear"?"linear-gradient("+(90+f.angle)+"deg,":"radial-gradient(circle,")+f.a+","+f.b+")"
}
export function paintFill(c:C,f:Fill,w:number,h:number){
  if(f.mode==="solid")return f.a
  const a=f.angle*Math.PI/180,x=Math.cos(a),y=Math.sin(a),d=(Math.abs(w*x)+Math.abs(h*y))/2
  const g=f.mode==="linear"?c.createLinearGradient(w/2-d*x,h/2-d*y,w/2+d*x,h/2+d*y):c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)/2)
  g.addColorStop(0,f.a);g.addColorStop(1,f.b)
  return g
}
export function noteInk(f:Fill|undefined,dark:boolean){
  if(!f)return "#3a3117"
  const luminance=(v:string)=>{
    const a=v.length>7?parseInt(v.slice(7),16)/255:1
    const channel=(offset:number)=>parseInt(v.slice(offset,offset+2),16)*a+(1-a)*(dark?23:251)
    return .299*channel(1)+.587*channel(3)+.114*channel(5)
  }
  return (luminance(f.a)+luminance(f.mode==="solid"?f.a:f.b))/2<134?"#fff":"#161719"
}
export function drawItem(c:C,i:Item,dark=false,exporting=false) {
  const {kind,w,h}=i
  c.save();c.translate(i.x,i.y);c.lineJoin='round';c.lineCap="round"
  const color=dark&&(!i.color||i.color===shade)?"#f1f2f6":i.color||shade
  c.fillStyle=color;c.strokeStyle=color;c.lineWidth=i.thick||2.5
  if(i.fill)c.fillStyle=paintFill(c,i.fill,w,h)
  if(kind==="region"&&i.mask){
    const {runs,w:mw,h:mh}=i.mask
    c.beginPath()
    for(let j=0;j<runs.length;j+=3)c.rect(runs[j+1]*w/mw,runs[j]*h/mh,(runs[j+2]-runs[j+1])*w/mw,h/mh)
    c.fill()
  }
  if(kind==="wire"){c.scale(w/286,h/542);wire(c,color)}
  if(kind==="label"){c.scale(1,h/55);label(c,i.text||'',w)}
  if(kind==="link"){c.scale(w/105,h/61);connector(c)}
  if(kind==="ink")ink(c,relativePoints(i),color,i.thick||3,i.highlight)
  if(kind==="triangle"||kind==="path"){
    const path=outline(i)
    if(i.fill&&(kind==="triangle"||i.closed))c.fill(path)
    c.stroke(path)
  }
  if(kind==="arrow"||kind==="line"){
    const [a,b]=relativePoints(i)
    if(a&&b){
      c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke()
      if(kind==="arrow"){
        c.translate(b[0],b[1]);c.rotate(Math.atan2(b[1]-a[1],b[0]-a[0]))
        const size=Math.min(13+c.lineWidth,Math.hypot(w,h)*.36)
        c.beginPath();c.moveTo(-size,-size*.52);c.lineTo(0,0);c.lineTo(-size,size*.52);c.stroke()
      }
    }
  }
  if(kind==="rect"){c.beginPath();c.roundRect(0,0,w,h,Math.min(8,w/3,h/3));if(i.fill)c.fill();c.stroke()}
  if(kind==="ellipse"){c.beginPath();c.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);if(i.fill)c.fill();c.stroke()}
  if(kind==="sticky"||kind==="text"){
    const sticky=kind==="sticky",pad=sticky?16:1
    if(sticky){c.shadowColor='#30301f18';c.shadowBlur=8;c.shadowOffsetY=4;round(c,0,0,w,h,5,i.fill?c.fillStyle:'#fff1a8');c.shadowColor='transparent';c.fillStyle=i.textColor||noteInk(i.fill,dark)}else c.fillStyle=i.textColor||color
    c.beginPath();c.rect(0,0,w,h);c.clip()
    let n=sticky?21:(i.thick||25)
    c.font=n+"px DM, sans-serif"
    let lines=textLines(c,i.text||"",w-2*pad)
    while(n>10&&lines.length*n*1.25>h-2*pad+2){n--;c.font=n+"px DM, sans-serif";lines=textLines(c,i.text||"",w-2*pad)}
    lines.forEach((line,k)=>c.fillText(line,pad,pad+n+k*n*1.25))
  }
  if(kind==="image"&&i.asset){
    c.globalAlpha=i.opacity??1
    const image=loadPic(assetURL(i.asset))
    if(image.naturalWidth)c.drawImage(image,0,0,w,h)
    else round(c,0,0,w,h,8,"#dadde544")
  }
  if(kind==="html"&&exporting){
    if(i.html==="@afterglow"){c.scale(w/286,h/542);playerStill(c)}
    else{round(c,0,0,w,h,12,"#f3f5fb");c.fillStyle="#3354cd";c.font="bold 20px DM, sans-serif";c.textAlign='center';c.fillText("</>   "+(i.title||'HTML'),w/2,h/2,w-24);c.font="15px DM, sans-serif";c.fillText("Interactive HTML",w/2,h/2+30,w-24)}
  }
  c.restore()
}
export function screenCanvas(el:HTMLCanvasElement,v:View,width:number,height:number){
  const d=Math.min(window.devicePixelRatio||1,2.5)
  if(el.width!==Math.round(width*d))el.width=Math.round(width*d)
  if(el.height!==Math.round(height*d))el.height=Math.round(height*d)
  const c=el.getContext('2d')!
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,el.width,el.height)
  c.setTransform(d*v.z,0,0,d*v.z,d*v.x,d*v.y)
  return c
}
export async function snapshot(items:Item[],box:Box,full=false){
  const s=clamp((full?3200:1550)/Math.max(box.w+56,box.h+56),.0001,2.4)
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil((box.w+56)*s);canvas.height=Math.ceil((box.h+56)*s)
  const pics=items.filter(i=>i.asset).map(i=>loadPic(assetURL(i.asset!)))
  if(items.some(i=>i.html==="@afterglow"))pics.push(loadPic("/afterglow.webp"))
  await Promise.all(pics.map(image=>image.decode().catch(()=>undefined)))
  await document.fonts.ready
  const c=canvas.getContext('2d')!
  const dark=!!document.querySelector(".app.dark .workspace")
  c.fillStyle=dark?"#161719":"#fff";c.fillRect(0,0,canvas.width,canvas.height)
  const bg=items.find(i=>i.kind==="background")?.fill
  if(bg){c.fillStyle=paintFill(c,bg,canvas.width,canvas.height);c.fillRect(0,0,canvas.width,canvas.height)}
  c.scale(s,s);c.translate(28-box.x,28-box.y)
  const frames=items.filter(i=>i.kind==="html")
  for(let n=0;n<frames.length;n+=4){
    const batch=frames.slice(n,n+4)
    const stills=await Promise.all(batch.map(i=>i.html==="@afterglow"?undefined:captureFrame(i.id)))
    batch.forEach((i,k)=>{
      const still=stills[k]
      if(still){
        c.save();c.beginPath();c.roundRect(i.x,i.y,i.w,i.h,12);c.clip()
        c.drawImage(still,i.x,i.y,i.w,i.h);c.restore()
      }else drawItem(c,i,dark,true)
    })
  }
  for(const i of items)if(i.kind!=="html")drawItem(c,i,dark,true)
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Couldn’t create image.')),full?'image/png':'image/jpeg',.9))
}
export function makeStroke(pts:Point[],kind:"ink"|"arrow"|"line",id:string,color:string,thick:number):Item{
  const box=bounds(pts.map(([x,y])=>({x,y,w:.01,h:.01})))
  return {...box,id,kind,color,thick,points:pts.map(p=>{
    const a=+((p[0]-box.x)/box.w).toFixed(5),b=+((p[1]-box.y)/box.h).toFixed(5)
    return p[2]==null?[a,b]:[a,b,+p[2].toFixed(2)]
  })}
}
export function hit(i:Item,p:Point,tol:number){
  const x=p[0]-i.x,y=p[1]-i.y,r=tol+(i.thick||2)/2
  if(x< -r||y< -r||x>i.w+r||y>i.h+r)return false
  if(i.kind==="background")return false
  if(i.kind==="triangle"||i.kind==="path")return hitsOutline(i,x,y,r)
  if(i.kind==="ellipse")return Math.hypot((x-i.w/2)/(i.w/2+r),(y-i.h/2)/(i.h/2+r))<=1
  if(i.kind==="region"&&i.mask){
    const {runs,w,h}=i.mask,row=Math.floor(y*h/i.h),col=x*w/i.w
    for(let j=0;j<runs.length;j+=3)if(runs[j]===row&&col>=runs[j+1]&&col<runs[j+2])return true
    return false
  }
  if(i.kind==='ink'||i.kind==='arrow'||i.kind==='line'){
    const points=relativePoints(i)
    return points.some(([a,b],n)=>{
      const [u,v]=points[n+1]||[a,b],dx=u-a,dy=v-b
      const ratio=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1)
      return Math.hypot(x-a-ratio*dx,y-b-ratio*dy)<=r
    })
  }
  return true
}
