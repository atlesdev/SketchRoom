import {useFrameMotion,type Navigation} from "./developer/navigation"
import {motionScript} from "@/lib/developer/frame-motion"
import {useEffect,useRef,useState} from "react"
import {Check,Code2,Copy,Download,Eye,Image,Maximize2,Minus,Plus,X} from "lucide-react"
import {Dialog,IconBtn,copyText,download} from "./shared"
import {sandboxHTML,source,exampleCode} from "@/lib/player"
import {assetURL} from "@/lib/paint"
import {clamp,type Item} from "@/lib/board"

export function HTMLFrame({item,live=true,navigation}:{item:Item,live?:boolean,navigation?:Navigation}){
  const attach=useFrameMotion(navigation)
  const setup=navigation?"<style>html{touch-action:pan-x pan-y!important}</style><script>"+motionScript(false)+"</script>":""
  return <iframe onLoad={e=>attach(e.currentTarget)} data-still={item.id} inert={!live} title={item.title||"Interactive prototype"} loading="eager" tabIndex={live?0:-1} srcDoc={sandboxHTML(item.html,setup)} referrerPolicy="no-referrer" sandbox="allow-scripts" style={{pointerEvents:live?"auto":"none"}}/>
}
export function Editor({item,save,cancel,notify}:{item:Item,save:(i:Item)=>void,cancel:()=>void,notify:(s:string)=>void}){
  const [name,setName]=useState(item.title||"HTML prototype"),[w,setW]=useState(String(item.w)),[h,setH]=useState(String(item.h))
  const [html,setHtml]=useState(source(item.html)||exampleCode),[preview,setPreview]=useState(false)
  return <Dialog title={item.html?"Edit HTML":"Add HTML"} onClose={cancel} wide>
    <div className="fields"><label>Title<input className="field" value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label>
      <label>Width<input className="field" type="number" min="60" max="3200" value={w} onChange={e=>setW(e.target.value)}/></label>
      <label>Height<input className="field" type="number" min="60" max="4000" value={h} onChange={e=>setH(e.target.value)}/></label>
    </div>
    <div className="codeopts"><button className={!preview?'tab active':'tab'} onClick={()=>setPreview(false)}><Code2 size={16}/>Code</button>
     <button className={preview?'tab active':'tab'} onClick={()=>setPreview(true)}><Eye size={16}/>Preview</button>
     <IconBtn label="Copy HTML" className="end" onClick={async()=>{if(await copyText(html))notify("Copied HTML")}}><Copy/></IconBtn>
     <IconBtn label="Download HTML" onClick={()=>download(new Blob([html],{type:"text/html"}),name+'.html')}><Download/></IconBtn></div>
    {preview?<div className="testhtml"><div style={{width:clamp(+w,60,3200),height:clamp(+h,60,4000)}}><HTMLFrame item={{...item,html}}/></div></div>:<textarea autoFocus className="codefield" aria-label="HTML code" spellCheck={false} value={html} onChange={e=>setHtml(e.target.value)} placeholder="Paste standalone HTML here…"/>}
    <small>Use inline CSS, JavaScript and embedded images. Network requests are disabled in the preview.</small>
    <div className="actions"><button className="secondary" onClick={cancel}>Cancel</button><button className="primary" disabled={!html.trim()||!name.trim()||+w<60||+h<60} onClick={()=>{
      const next={...item,html:html===source("@afterglow")?"@afterglow":html,title:name.trim(),w:clamp(+w,60,3200),h:clamp(+h,60,4000)}
      if(JSON.stringify(next).length>180000)return notify('Keep HTML under 175 KB.')
      save(next)
    }}>{item.html?'Save changes':'Add to board'}</button></div>
  </Dialog>
}
export function Rename({value,submit,cancel}:{value:string,submit:(name:string)=>void,cancel:()=>void}){
 const [name,setName]=useState(value)
 return <Dialog title="Rename board" onClose={cancel}><form onSubmit={e=>{e.preventDefault();if(name.trim())submit(name.trim())}}>
   <input className="field" aria-label="Board name" value={name} onFocus={e=>e.target.select()} onChange={e=>setName(e.target.value)} maxLength={80} autoFocus/>
   <div className="actions"><button type="button" className="secondary" onClick={cancel}>Cancel</button><button className="primary" type="submit" disabled={!name.trim()}>Rename</button></div>
 </form></Dialog>
}
export function Expanded({item,edit,close,inspect}:{item:Item,edit:()=>void,close:()=>void,inspect:()=>void}){
 const area=useRef<HTMLDivElement>(null)
 const [z,setZ]=useState(1)
 const [actual,setActual]=useState(false)
 useEffect(()=>{
   const el=area.current!
   const obs=new ResizeObserver(()=>setZ(Math.min((el.clientWidth-28)/item.w,(el.clientHeight-32)/item.h,1.4)))
   obs.observe(el);return()=>obs.disconnect()
 },[])
 const zoom=actual?1:z
 return <div className="expanded" role="dialog" aria-modal="true" aria-label={item.title||'Preview'}>
   <header><b>{item.title||"Preview"}</b><span className="spacer"/>
    {item.kind==="html"&&!item.locked&&<button className="secondary" aria-label="Developer mode" onClick={inspect}><Code2 size={17}/><span className="dev-open-label">Developer</span></button>}
    {item.kind==="html"&&!item.locked&&<button className="secondary" onClick={edit}>Code</button>}
    {item.kind==='html'&&<IconBtn label={actual?"Fit to window":"Actual size"} onClick={()=>setActual(!actual)}><Maximize2/></IconBtn>}
    <IconBtn label="Close preview" onClick={close}><X/></IconBtn></header>
   <div className="previewarea" ref={area}>{item.kind==="image"?<img src={assetURL(item.asset!)} alt={item.title}/>:<div className="previewbox" style={{width:item.w*zoom,height:item.h*zoom}}><div style={{width:item.w,height:item.h,transform:'scale('+zoom+')',transformOrigin:'top left'}}><HTMLFrame item={item}/></div></div>}</div>
 </div>
}
export function Help({onClose}:{onClose:()=>void}) {
 return <Dialog title="Sketch with ChatGPT" onClose={onClose}>
 <div className="guide">
 <h3>1. Draw an idea</h3><p>Use your Pencil or the pen tool. Pinch to zoom and drag with the hand tool to move around. Drag the selection tool around a sketch to select several strokes.</p>
 <h3>2. Queue a question</h3><p>Choose the whole board, selection, or current view in the sidebar. The paper plane saves a snapshot and your question.</p>
 <h3>3. Say “check my board” in ChatGPT</h3><p>Mention the Sketchroom plugin in the main chat. Install or connect it under Plugins → Personal → Created by you if prompted. This page can’t start a chat turn on its own.</p>
 <p>Ask for feedback, an image, or a working HTML mockup. Replies appear here and new designs go beside the original. Your other ChatGPT messages stay in ChatGPT.</p>
 <h3>Edit an HTML design</h3><p>Choose the code icon in the bottom-right switch or press D. Choose a preview, select a layer, then use Style or Layout. Double-click text to write directly. Preview tests the result. Apply saves one change to the board. The scribble returns to Sketch and keeps your unfinished draft in this tab.</p>
 <h3>Lock and annotate</h3><p>Select one or more items and tap the lock. For a live HTML preview, hover over it and use the lock below it. In Select mode, tap the lock badge to unlock, or choose Unlock all in the board menu. Use Board or Current view to include the preview beneath your marks in a question.</p>
 <h3>Switch drawing tools</h3><p>Hold the pencil, slide to the pen, highlighter or bucket, then lift to choose. Tap the active tool to adjust its settings. Highlighter strokes leave the objects underneath untouched.</p>
 <h3>Shapes and paths</h3><p>Tap Shapes or hold and slide to a tool. Drag to size a shape. Hold Shift to snap a line or arrow to 45° steps.</p>
 <p>Choose the Pen tool (U). Tap for corners or drag for curves. Tap the first point to close a shape, or press Enter to finish an open path. Escape cancels. Double-click a path to edit its points and handles. Tap its edge to insert a point. Option/Alt-drag a handle to bend one side independently. Backspace removes the selected point.</p>
 <h3>Type on the board</h3><p>Choose text or a sticky note and tap the board. Use the color dot for lettering. Press Shift + Enter for a new line, Enter to finish or Escape to cancel. Double-click to edit again.</p>
 <h3>Fill and recolor</h3><p>Choose the bucket and tap a shape or enclosed sketch. Tapping empty space fills the canvas. Tap a fill again to edit or remove it. Choose Linear and drag either endpoint on the board, even outside the shape. Drag the picker by its title to move it out of the way. Reopen it within a minute to keep that position. Use Hide colors for more room. For Linear or Radial, tap the gradient strip to add a color, drag stops to move them, or select a stop and use the minus button to remove it.</p>
 <h3>Use reference images</h3><p>Upload, drop, or paste an image. Use Select to move it, drag a corner to resize it, or lower its opacity to trace over it.</p>
 <h3>Connect your iPad</h3><p>Open the QR code in the top bar or board menu. Scan it with Camera and sign in with the same account.</p>
 <small>Shortcuts · V select, H hand, P pen, M highlighter, G fill, E eraser, R rectangle, O ellipse, Y triangle, L line, A arrow, U Pen tool, T text, N note, F fit, ⌘/Ctrl Z undo. Hold Space to pan.</small>
 </div><div className="actions"><button className="primary" onClick={onClose}>Got it</button></div>
 </Dialog>
}
