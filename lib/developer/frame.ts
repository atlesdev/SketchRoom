import {motionScript} from "./frame-motion"
import {instrument,properties,type Doc} from "./source"

export type Rect={x:number;y:number;w:number;h:number}
export type Metrics={id:number;rect:Rect;boxes:Rect[];style:Record<string,string>;authored:{width:string,height:string};width:number;height:number;x:number;y:number;locked:string[]}
export function editDocument(doc:Doc){
 const key=crypto.randomUUID().replaceAll("-","")
 const marker="data-sr-"+key
 const policy="default-src 'none'; img-src data: blob:; font-src data:; media-src data: blob:; style-src 'unsafe-inline'; script-src 'nonce-"+key+"'; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'"
 return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>html,body{margin:0}html{background:transparent;touch-action:pan-x pan-y!important;-webkit-touch-callout:none}*,*:before,*:after{animation:none!important;transition:none!important;scroll-behavior:auto!important}body *{cursor:default!important;user-select:none!important;-webkit-user-select:none!important}body [contenteditable="plaintext-only"]{cursor:text!important;user-select:text!important;-webkit-user-select:text!important;outline:none!important}</style><script nonce="'+key+'">'+motionScript(true)+';('+bridge+')('+JSON.stringify(marker)+','+JSON.stringify(properties)+')</script>'+instrument(doc,marker).replace(/<!doctype[^>]*>/i,"")
}

// Runs only inside the opaque edit iframe. The host keeps the source and all
// history. Only this nonce-authorized function can use the transferred port.
const bridge=String.raw`function(marker,keys){
 const nodes=new Map(),scriptsOff=new Set(['BUTTON','INPUT','A','SELECT','TEXTAREA'])
 let port,sequence=0,current=-1,over=-1,tool='select',editing=null,lastTap=null,queued=0,previous=new Map()
 const tell=(kind,extra={})=>port&&port.postMessage({kind,sequence:++sequence,...extra})
 const target=e=>e instanceof Element?e.closest('['+marker+']'):null
 const id=e=>e?Number(e.getAttribute(marker)):-1
 function rect(box){return {x:box.left,y:box.top,w:box.width,h:box.height}}
 function boxFor(n){
  if(n.nodeType===3){const range=document.createRange();range.selectNodeContents(n);return range}
  return n
 }
 function measure(){
  queued=0
  const node=nodes.get(current)
  if(node){
   const el=node.nodeType===3?node.parentElement:node
   const box=boxFor(node),r=box.getBoundingClientRect(),parent=el.parentElement?.getBoundingClientRect()
   const cs=getComputedStyle(el),style={}
   for(const k of keys.concat(['display','position','box-sizing','min-width','max-width','min-height','max-height','background-image','align-self','border-top-width','border-top-color','border-top-style','flex-direction','font-size','white-space']))style[k]=cs.getPropertyValue(k).slice(0,180)
   const locked=[]
   const authored={width:el.style?.width?.slice(0,90)||'',height:el.style?.height?.slice(0,90)||''}
   // Check priority conflicts without modifying author styles.
   const patch=previous.get(current)
   for(const [k,v] of Object.entries(patch?.css||{})){
    if(k==='opacity'&&Math.abs(+v-Number(style[k]))>.01||k.startsWith('padding-')&&v.endsWith('px')&&Math.abs(parseFloat(v)-parseFloat(style[k]))>.1)locked.push(k)
   }
   tell('measure',{value:{id:current,rect:rect(r),boxes:Array.from(box.getClientRects()).slice(0,96).map(rect),style,authored,width:el.offsetWidth??r.width,height:el.offsetHeight??r.height,x:r.left-(parent?.left||0),y:r.top-(parent?.top||0),locked}})
  }
  const hover=nodes.get(over)
  tell('hover',{id:over,rect:hover?rect(boxFor(hover).getBoundingClientRect()):null})
 }
 function queue(){if(!queued)queued=requestAnimationFrame(measure)}
 const resize=new ResizeObserver(queue)
 function restoreText(cancel){
  if(!editing)return
  const {el,initial,key}=editing
  editing=null
  const value=cancel?initial:el.innerText.replace(/\r/g,'')
  el.removeAttribute('contenteditable')
  el.removeAttribute('spellcheck')
  el.textContent=value
  window.getSelection()?.removeAllRanges()
  tell('edited',{id:key,value,cancel})
  queue()
 }
 function start(key){
  const e=nodes.get(key)
  if(!e||e.nodeType===3||!e.hasAttribute(marker)||editing?.el===e)return
  restoreText(false)
  editing={el:e,key,initial:e.textContent}
  e.setAttribute('contenteditable','plaintext-only');e.setAttribute('spellcheck','false')
  e.focus({preventScroll:true})
  const range=document.createRange();range.selectNodeContents(e)
  const s=window.getSelection();s.removeAllRanges();s.addRange(range)
  tell('typing',{id:key})
 }
 function change(data){
  const next=new Map(data.map(p=>[p.id,p]))
  for(const key of new Set([...previous.keys(),...next.keys()])){
   const n=nodes.get(key),p=next.get(key)
   if(!n)continue
   const original=originals.get(key)
   if(n.nodeType!==3){
    const style=p?.style??original.style
    if(style===null)n.removeAttribute('style');else if(n.getAttribute('style')!==style)n.setAttribute('style',style)
   }
   if(original.text!==undefined&&editing?.el!==n&&n.textContent!==(p?.text??original.text))n.textContent=p?.text??original.text
  }
  previous=next
 }
 const originals=new Map()
 function connect(e){
  if(e.source!==parent||e.data!=='sketchroom:inspect'||!e.ports[0]||port)return
  port=e.ports[0]
  for(const el of document.querySelectorAll('['+marker+']')){
   nodes.set(id(el),el)
   el.removeAttribute('autofocus')
   el.removeAttribute('contenteditable')
   el.removeAttribute('draggable')
   if(el.matches('a,button,input,select,textarea,[tabindex]'))el.tabIndex=-1
  }
  port.onmessage=({data:m})=>{
   if(m.kind==='init'){
    for(const layer of m.layers){
     if(layer.run!==undefined){
      const run=nodes.get(layer.parent)?.childNodes[layer.run]
      if(run?.nodeType===3)nodes.set(layer.id,run)
     }
     const n=nodes.get(layer.id)
     if(n)originals.set(layer.id,{text:layer.text?n.textContent:undefined,style:n.nodeType===3?null:n.getAttribute('style')})
    }
    resize.observe(document.documentElement)
    if(document.body)resize.observe(document.body)
    document.fonts.ready.then(queue)
    tell('ready',{count:[...nodes.values()].some(n=>n.nodeType===1&&n!==document.body&&n.getBoundingClientRect().height>0)?1:0})
   }
   if(m.kind==='update')change(m.values)
   if(m.kind==='tool')tool=m.tool
   if(m.kind==='hover')over=m.id
   if(m.kind==='select'){
    if(m.id!==current){
     restoreText(false);current=m.id;over=-1
     resize.disconnect();resize.observe(document.documentElement)
     if(document.body)resize.observe(document.body)
     const node=nodes.get(current)
     if(node){
      const el=node.nodeType===3?node.parentElement:node
      resize.observe(el)
      if(m.reveal)el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
     }
    }
   }
   if(m.kind==='edit')start(m.id)
   if(m.kind==='finish')restoreText(false)
   queue()
  }
 }
 window.addEventListener('message',connect)
 addEventListener('scroll',queue,true);addEventListener('resize',queue)
 addEventListener('load',queue,true)
 addEventListener('pointermove',e=>{
  if(editing||e.pointerType!=='mouse'||e.buttons)return
  const key=id(target(e.target))
  if(over!==key){over=key;queue()}
 },true)
 addEventListener('pointerout',e=>{if(!e.relatedTarget){over=-1;queue()}},true)
 let hold=0,press=null,ignoreTap=false
 function context(key,x,y){
  lastTap=null;ignoreTap=true
  if(key>=0)tell('context',{id:key,x,y})
 }
 function stopHold(){clearTimeout(hold);press=null}
 addEventListener('contextmenu',e=>{
  if(editing?.el.contains(e.target))return
  e.preventDefault();e.stopImmediatePropagation();stopHold()
  context(id(target(e.target)),e.clientX,e.clientY)
 },true)
 addEventListener('pointermove',e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>7)stopHold()
 },true)
 addEventListener('pointerup',stopHold,true)
 addEventListener('pointercancel',stopHold,true)
 addEventListener('touchstart',e=>{if(e.touches.length>1){ignoreTap=true;stopHold()}},{capture:true,passive:true})
 addEventListener('pointerdown',e=>{
  stopHold()
  ignoreTap=false
  if(editing?.el.contains(e.target))return
  if(e.pointerType==='touch'&&e.isPrimary){
   const key=id(target(e.target)),x=e.clientX,y=e.clientY
   press={x,y}
   hold=setTimeout(()=>context(key,x,y),480)
  }
  restoreText(false)
  if(e.pointerType==='mouse'||scriptsOff.has(e.target.tagName))e.preventDefault()
 },true)
 addEventListener('click',e=>{
  const el=target(e.target),key=id(el)
  e.preventDefault();e.stopImmediatePropagation()
  if(ignoreTap||editing?.el===el||tool==='pan')return
  const t=performance.now()
  tell('pick',{id:key,inline:tool==='text'||!!(lastTap&&lastTap.id===key&&t-lastTap.time<430)})
  lastTap={id:key,time:t}
 },true)
 for(const k of ['submit','dragstart','auxclick'])addEventListener(k,e=>{e.preventDefault();e.stopImmediatePropagation()},true)
 addEventListener('focusout',e=>{if(e.target===editing?.el)restoreText(false)},true)
 addEventListener('input',e=>{
  if(editing&&e.target===editing.el){tell('input',{id:editing.key,value:editing.el.innerText});queue()}
 },true)
 addEventListener('keydown',e=>{
  if(e.isComposing)return
  if(editing){
   if(e.key==='Escape'||(e.key==='Enter'&&!e.shiftKey)){e.preventDefault();restoreText(e.key==='Escape')}
   return
  }
  if(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey){
   const n=nodes.get(current)
   if(n){const r=boxFor(n).getBoundingClientRect();e.preventDefault();context(current,r.left,r.bottom)}
   return
  }
  const mod=e.metaKey||e.ctrlKey
  if(['Escape','Enter','Backspace','Delete','F2'].includes(e.key)||/^[dlhtvfz]$/i.test(e.key)||mod&&['x','c','s','[',']'].includes(e.key.toLowerCase())){
   e.preventDefault();tell('key',{key:e.key,shift:e.shiftKey,mod:e.metaKey||e.ctrlKey})
  }
 },true)
}`
