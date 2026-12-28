// Runs in an opaque frame. Its dedicated port can request navigation only.
// In Preview, leave ordinary scrolling and all single-finger controls alone.
export const frameMotion=String.raw`(()=>{
 let port,gesture=0,touching=false,blocked=false
 const send=m=>port?.postMessage(m)
 addEventListener('message',e=>{
  if(e.source===parent&&e.data==='sketchroom:motion'&&e.ports[0]&&!port){
   e.stopImmediatePropagation()
   port=e.ports[0]
  }
 },true)
 const opts={capture:true,passive:false}
 addEventListener('wheel',e=>{
  if(!e.isTrusted)return
  const mod=e.ctrlKey||e.metaKey
  if(!mod){
   if(!EDIT_FRAME)return
   for(let el=e.target;el instanceof Element;el=el.parentElement){
    if(el.scrollHeight>el.clientHeight+1&&/(scroll|auto)/.test(getComputedStyle(el).overflowY))return
   }
   if(document.documentElement.scrollHeight>innerHeight+1||document.documentElement.scrollWidth>innerWidth+1)return
  }
  e.preventDefault()
  if(!gesture)send({kind:'wheel',x:e.clientX,y:e.clientY,dx:e.deltaX,dy:e.deltaY,mode:e.deltaMode,mod})
 },opts)
 for(const name of ['touchstart','touchmove','touchend','touchcancel'])addEventListener(name,e=>{
  if(!e.isTrusted)return
  const phase=name==='touchstart'?'start':name==='touchmove'?'move':'end'
  if(e.touches.length>1)blocked=true
  if(blocked&&e.cancelable)e.preventDefault()
  touching=e.touches.length>0
  if(!touching)blocked=false
  for(const t of e.changedTouches)send({kind:'touch',id:t.identifier,phase,x:t.clientX,y:t.clientY,sx:t.screenX,sy:t.screenY})
 },opts)
 for(const name of ['gesturestart','gesturechange','gestureend'])addEventListener(name,e=>{
  if(!e.isTrusted)return
  e.preventDefault()
  if(touching){gesture=0;return}
  if(name==='gesturechange'&&gesture>0)send({kind:'gesture',x:e.clientX??innerWidth/2,y:e.clientY??innerHeight/2,factor:e.scale/gesture})
  gesture=name==='gestureend'?0:e.scale||1
 },opts)
})()`
export function motionScript(editing:boolean){
 return frameMotion.replaceAll("EDIT_FRAME",String(editing))
}
