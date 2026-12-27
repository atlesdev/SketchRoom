"use client"
import {useDeveloper} from "./developer/session"
import {ToolRail,DeveloperDialog} from "./developer/rail"
import {DeveloperCanvas} from "./developer/canvas"
import {flushSync} from "react-dom"
import {BoardButton,BoardMenu,type BoardTarget} from "./board-menu"
import {DrawingTools} from "./drawing-tools"
import {InlineEditor,letterColor} from "./inline-editor"
import {useEffect,useRef,useState} from "react"
import {LockKeyhole,LockKeyholeOpen,PaintBucket,QrCode,MousePointer2,Hand,Pencil,Eraser,ArrowUpRight,Type,StickyNote,ImagePlus,Code2,PanelRightOpen,Scan,CloudCheck,CloudOff,Plus,Minus,Maximize,Redo2,Undo2,Download,Moon,Sun,CircleHelp,Trash2,Copy,PenLine,MoreHorizontal,ChevronDown,Check,X,Link2,MessageCircle,Send,Expand,Upload,FileCode2,Sparkles,FileImage,Image as Picture,Move,SquarePen,NotebookPen,Clipboard,CopyCheck,FileDown,ExternalLink,Play,RefreshCcw,LoaderCircle,LayoutGrid,FilePlus2,Palette,Grid2x2,Monitor,PenTool,FolderOpen,SunMedium,PanelRightClose} from "lucide-react"
import {bounds,clamp,canFill,uid,type Item,type Fill,type Point,type Box} from "@/lib/board"
import {hit,swatch,assetURL,blue,shade,snapshot} from "@/lib/paint"
import {useRoom,storeAsset,remember,recalled} from "@/lib/room"
import {mapBox,useStage,type Tool} from "@/lib/stage"
import {source,sandboxHTML} from "@/lib/player"
import {IconBtn,Dialog,download,copyText} from "./shared"
import ChatPanel from "./chat"
import {Editor,Expanded,Help,HTMLFrame,Rename} from "./editors"

import {PaintPanel} from "./picker"
import {Connect,boardURL} from "./connect"
import {enclosed} from "@/lib/flood"

const markers=["#ffdb22","#93ed42","#36d8ee","#ff7bb2","#ff9947","#ad87fc"]
const colors=[shade,blue,"#ea5149","#efa12e","#079e77","#985be6"]
type Modal="connect"|"rename"|"help"|"export"|"edit"|"expand"|"settings"|""
export default function Page(){
 const [message,setMessage]=useState(""),timeout=useRef(0)
 function notify(text:string){setMessage(text);clearTimeout(timeout.current);timeout.current=window.setTimeout(()=>setMessage(""),3600)}
 const working=useRef(false)
 const room=useRoom(working,notify)
 const {state,status}=room
 const [dark,setDark]=useState(false),[chat,setChat]=useState(true),[menu,setMenu]=useState(""),[modal,setModal]=useState<Modal>(""),[grid,setGrid]=useState(true)
 const [boardTarget,setBoardTarget]=useState<BoardTarget>()
 const sourceBase=useRef<Item|undefined>(undefined)
 const [object,setObject]=useState<Item>(),[unread,setUnread]=useState(false)
 const composer=useRef<HTMLTextAreaElement>(null),file=useRef<HTMLInputElement>(null),lastReply=useRef("")
 const current=state?.board.id||"",items=state?.items||[]
 const [draft,setDraft]=useState<Item>()
 const inputRef=useRef<HTMLTextAreaElement>(null)
 function openSource(i:Item){
   sourceBase.current=room.current.current?.items.find(o=>o.id===i.id)
   setObject(i);setModal("edit");setMenu("")
 }
 function edit(i:Item){
   if(i.kind==="html"&&i.id===dev.base?.id&&dev.dirty){
     void dev.guard().then(ok=>{if(ok){const latest=room.current.current?.items.find(x=>x.id===i.id);if(latest&&!latest.locked){openSource(latest)}}})
     return
   }
   if(i.locked)return
   if(i.kind==="text"||i.kind==="sticky"){
     flushSync(()=>{choose("select");onBoard([]);setDraft(i)})
     inputRef.current?.focus({preventScroll:true})
     return
   }
   openSource(i)
 }
 function finishText(commit=true){
   if(!draft)return
   setDraft(undefined);setMenu("")
   const list=room.current.current?.items
   if(!commit||!list||!draft.text?.trim())return
   const old=list.find(i=>i.id===draft.id)
   if(old?.locked||old===draft)return
   room.apply(old?list.map(i=>i.id===draft.id?draft:i):[...list,draft])
 }
 useEffect(()=>{
   if(!draft)return
   const outside=(e:Event)=>{
     if(e.target instanceof Element&&e.target.closest(".inline-editor,.inline-actions,[data-paint]"))return
     flushSync(()=>finishText())
   }
   const leave=()=>{if(document.hidden)finishText()}
   const warn=(e:BeforeUnloadEvent)=>{if(draft.text?.trim()){e.preventDefault();e.returnValue=true}}
   window.addEventListener("beforeunload",warn)
   document.addEventListener("pointerdown",outside,true)
   document.addEventListener("visibilitychange",leave)
   return()=>{window.removeEventListener("beforeunload",warn);document.removeEventListener("pointerdown",outside,true);document.removeEventListener("visibilitychange",leave)}
 },[draft])
 function textPicker(i:Item){setTarget(i.id);setMenu(menu==="letters"?"":"letters")}
 function closePicker(){setMenu("");if(draft)inputRef.current?.focus({preventScroll:true})}
 function expand(i:Item){setObject(i);setModal("expand");setMenu("")}
 const [brush,setBrush]=useState<Fill>({mode:"solid",a:"#7798FF",b:"#B782FF",angle:90})
 const [target,setTarget]=useState(""),[gaps,setGaps]=useState(true)
 const changing=useRef(false)
 function begin(){changing.current=false}
 function patch(id:string,changes:Partial<Item>){
   const list=room.current.current?.items
   if(!list?.some(i=>i.id===id&&!i.locked))return
   room.apply(list.map(i=>i.id===id?{...i,...changes}:i),!changing.current)
   changing.current=true
 }
 function editFill(i:Item){
   if(i.locked)return
   setTarget(i.id);setMenu("fill")
   setBrush(i.fill??{...brush,mode:"solid"})
 }
 const stage=useStage(current,items,room.apply,working,dark,edit,()=>setMenu(""),bucketAt,editFill,draft?.id)
 const bg=items.find(i=>i.kind==="background")
 const targetItem=items.find(i=>i.id===target)
 function bucketAt(p:Point){
   const direct=items.findLast(i=>(canFill(i)||i.kind==="image")&&hit(i,p,0))
   if(direct?.locked){notify("Unlock this item to change its fill.");return}
   if(direct&&direct.kind!=="image"){
     if(direct.fill)editFill(direct)
     else {begin();patch(direct.id,{fill:brush});if(brush.mode!=="solid")editFill({...direct,fill:brush})}
     return
   }
   try{
     const region=enclosed(items,p,stage.view.z,brush,gaps,direct)
     if(region){room.apply([...items,region]);if(brush.mode!=="solid")editFill(region);return}
     if(direct)return
     if(items.some(i=>i.kind==="html"&&hit(i,p,0))){notify("Use Edit HTML to change the prototype background.");return}
     fillCanvas()
   }catch(err){notify((err as Error).message)}
 }
 function fillCanvas(){
     setMenu("")
     if(bg?.locked){notify("Unlock the canvas fill in the board menu.");return}
     if(bg){editFill(bg);return}
     const fill:Fill=brush.mode==="linear"&&!brush.axis?{...brush,axis:[[.5,.14],[.5,.86]]}:brush
     const paper:Item={kind:"background",id:"background",fill,x:0,y:0,w:1,h:1}
     room.apply([...items,paper])
     if(fill.mode!=="solid"){editFill(paper);return}
     notify("Canvas filled. Tap again to edit or use Undo.")
 }
 function clearFill(){
   if(!targetItem||targetItem.locked)return
   if(["region","background"].includes(targetItem.kind)){room.apply(items.filter(i=>i.id!==target));onBoard([])}
   else {begin();patch(target,{fill:undefined})}
   setMenu("")
 }
 function connect(){setMenu("");setModal("connect")}
 async function pasteImage(){
   setMenu("")
   try{
     const data=await navigator.clipboard.read()
     for(const entry of data){
       const type=entry.types.find(t=>/^image\/(jpeg|png|webp|gif)$/.test(t))
       if(type){const blob=await entry.getType(type);await handleFile(new File([blob],"Clipboard image",{type}));return}
     }
     notify("Copy an image first, then paste it here.")
   }catch{notify("Use ⌘V or Ctrl+V on the board, or choose Upload image.")}
 }
 const {view,tool,picked,selected,box,root,path}=stage
 const one=picked.length===1?picked[0]:undefined
 const dev=useDeveloper({room,notify,selected:one,enter:()=>{
   if(tool==="path"&&path.count>=2)path.finish()
   stage.cancel();setMenu("");setModal("");setBoardTarget(undefined)
 }})
 const chatVisible=chat&&!dev.active
 function navigate(id:string){setMenu("");void dev.guard().then(ok=>{if(ok)room.navigate("open",id)})}
 async function changeBoard(id:string,change:Parameters<typeof room.changeBoard>[1]){
   if(change.action==="delete"&&id===current&&!await dev.guard())throw Error("Board kept.")
   await room.changeBoard(id,change)
 }
 async function fromDeveloper(i?:Item){
   if(!await dev.guard())return
   dev.leave()
   if(i){
     const latest=room.current.current?.items.find(x=>x.id===i.id)
     if(latest&&!latest.locked){openSource(latest)}
   }else addHTML()
 }
 const lettering=draft||one
 function theme(){remember("theme",dark?"light":"dark");setDark(!dark)}
 function toggleMenu(m:string){if(m==="boards"&&menu!==m)room.poll(true);setMenu(menu===m?"":m)}
 function choose(mode:Tool){stage.useTool(mode);setMenu("")}
 function switchTool(mode:Tool){
   if(tool==="path"&&mode!=="path"&&path.count>=2)path.finish()
   choose(mode)
 }
 function openChat(focus=false){setChat(true);setUnread(false);if(focus)setTimeout(()=>composer.current?.focus(),100)}
 function closeChat(){setChat(false)}
 function closeAll(){setModal("");setMenu("")}
 function save(item:Item){
   const latest=room.current.current?.items||items
   const saved=latest.find(i=>i.id===item.id)
   if(item.kind==="html"&&(saved?.locked||JSON.stringify(saved)!==JSON.stringify(sourceBase.current))){
     notify("The preview changed elsewhere. Copy or download your HTML before reopening.")
     return
   }
   if(saved)room.apply(latest.map(i=>i.id===item.id?item:i))
   else room.apply([...latest,item])
   choose('select');stage.setSelected([item.id]);closeAll()
   if(item.kind==="html"&&(!item.html||item.w*view.z>stage.size.w*.88||item.h*view.z>stage.size.h*.85))stage.fit([item],false)
 }
 function addHTML(){
   const [x,y]=stage.center()
   edit({id:uid(),kind:"html",title:"HTML prototype",x:x-180,y:y-230,w:360,h:460})
 }
 function onBoard(ids:string[]){stage.setSelected(ids);stage.setActive(undefined)}
 const locked=items.filter(i=>i.locked)
 const lockGroups=new Map<string,Item[]>()
 for(const i of locked){
   if(i.kind==="background")continue
   const k=i.lockGroup||i.id
   if(!lockGroups.has(k))lockGroups.set(k,[])
   lockGroups.get(k)!.push(i)
 }
 async function lock(list:Item[],value=true){
   if(list.some(i=>i.id===dev.base?.id)&&!await dev.guard())return
   const ids=new Set(list.map(i=>i.id))
   const lockGroup=value&&ids.size>1?uid():undefined
   room.apply((room.current.current?.items||items).map(i=>ids.has(i.id)?{...i,locked:value||undefined,lockGroup}:i))
   onBoard([]);setMenu("")
   if(value)notify(list[0].kind==="background"?"Canvas fill locked. Unlock it in the board menu.":"Locked. Use Select and tap the lock to unlock.")
 }
 async function remove(){
   if(!picked.length)return
   if(dev.base&&selected.includes(dev.base.id)&&!await dev.guard())return
   room.apply((room.current.current?.items||items).filter(i=>!selected.includes(i.id)));onBoard([]);setMenu("")
 }
 function duplicate(){
   if(!picked.length)return
   const copies=picked.map(i=>({...i,id:uid(),x:i.x+32/view.z,y:i.y+32/view.z}))
   room.apply([...items,...copies]);onBoard(copies.map(i=>i.id));setMenu("")
 }
 function show(list:Item[]){
   if(matchMedia("(max-width: 850px)").matches)closeChat()
   choose("select");onBoard(list.map(i=>i.id));stage.fit(list,false)
 }
 async function newBoard(){
   if(!await dev.guard())return
   closeAll()
   if(matchMedia("(max-width:850px)").matches)closeChat()
   const n=state?.boards.filter(b=>b.name.startsWith("Untitled")).length||0
   await room.navigate("new",undefined,n?"Untitled "+(n+1):"Untitled")
 }
 async function handleFile(f:File,point=stage.center()){
   try{
     const id=current
     if(f.name.match(/\.html?$/i)){
       if(f.size>170000)throw Error("Choose an HTML file smaller than 170 KB.")
       const html=await f.text()
       edit({id:uid(),kind:"html",title:f.name.replace(/\.html?$/i,''),x:point[0]-210,y:point[1]-260,w:420,h:520,html})
       return
     }
     if(!/^image\/(jpeg|png|webp|gif)$/.test(f.type))throw Error("Choose a PNG, JPEG, WebP, GIF, or HTML file.")
     if(f.size>12582912)throw Error("Choose an image up to 12 MB.")
     const src=URL.createObjectURL(f),img=new Image()
     img.src=src;try{await img.decode()}finally{URL.revokeObjectURL(src)}
     const asset=await storeAsset(f)
     if(id!==room.current.current?.board.id)return
     const s=Math.min(1,550/img.naturalWidth,570/img.naturalHeight,stage.size.w*.68/img.naturalWidth/view.z,stage.size.h*.60/img.naturalHeight/view.z)
     const w=img.naturalWidth*s,h=img.naturalHeight*s
     const item:Item={id:uid(),kind:"image",asset,title:f.name.slice(0,80),w,h,x:point[0]-w/2,y:point[1]-h/2}
     room.apply([...(room.current.current?.items||[]),item]);choose("select");onBoard([item.id])
     if(matchMedia("(max-width: 850px)").matches)closeChat()
   }catch(e){notify((e as Error).message)}
 }
 function upload(){setMenu("");file.current?.click()}
 async function goHistory(undo:boolean){
   const prev=room.peekHistory(undo)?.find(i=>i.id===dev.base?.id)
   if(dev.dirty&&(!prev||prev.locked||prev.html!==dev.base?.html)&&!await dev.guard())return
   if(tool==="path"){path.history(undo);root.current?.focus({preventScroll:true});return}stage.cancel();onBoard([]);room.history(undo);setMenu("")}
 function drawButton(mode:Tool,label:string,node:React.ReactNode){
   return <IconBtn label={label} active={tool===mode} onClick={()=>switchTool(mode)}>{node}</IconBtn>
 }
 function resolveItem(i:Item){if(i.kind==="image"||i.kind==="html")expand(i);else edit(i)}
 async function exportPNG(){
   const list=picked.length?picked:items
   try{notify("Preparing image…");download(await snapshot(list,bounds(list),true),(state?.board.name||"Sketch")+".png");closeAll();notify("PNG ready")}
   catch(e){notify((e as Error).message)}
 }
 useEffect(()=>{
   setDark(recalled('theme')==="dark");setGrid(recalled("grid")!=="off")
   setChat(!matchMedia("(max-width:850px)").matches)
 },[])
 useEffect(()=>{setBoardTarget(undefined);setDraft(undefined);setMenu("");if(current){window.history.replaceState(null,"",location.pathname+"#"+current);lastReply.current=state?.messages.filter(m=>m.role==="assistant").at(-1)?.id||"";setUnread(false)}},[current])
 useEffect(()=>{
   const m=state?.messages.filter(m=>m.role==="assistant").at(-1)
   if(m&&lastReply.current!==m.id){
     lastReply.current=m.id
     if(!chat)setUnread(true)
     const item=items.find(i=>i.id===m.target)
     if(item&&!dev.active&&!working.current&&tool==="select"&&!modal){stage.fit(items);onBoard([])}
   }
 },[state?.messages])
 useEffect(()=>{
   function key(e:KeyboardEvent){
     if(e.defaultPrevented||e.isComposing)return
     if(dev.popup){if(e.key==="Escape"&&!dev.saving)dev.resolve();return}
     if(dev.active){
       if(e.target instanceof HTMLElement&&e.target.closest("input,textarea,select,[contenteditable],[data-paint]"))return
       if(e.key==="Enter"&&e.target instanceof Element&&e.target.closest("button"))return
       if((e.metaKey||e.ctrlKey)&&["s","z"].includes(e.key.toLowerCase()))e.preventDefault()
       dev.shortcut(e.key,e.shiftKey,e.metaKey||e.ctrlKey);return
     }
     if(boardTarget)return
     if(e.key==="Escape"){
       if(menu==="letters"){closePicker();return}
       if(draft){finishText(false);return}
       if(modal||menu){closeAll();return}
       stage.cancel();onBoard([]);choose("select");return
     }
     if(!state||modal||draft||e.target instanceof HTMLElement&&e.target.closest('input,textarea,[data-paint],[contenteditable]'))return
     const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase()
     if(tool==="path"&&!menu&&!mod&&k==="enter"&&!(e.target instanceof HTMLElement&&e.target.closest("button"))){e.preventDefault();path.finish();return}
     if(tool==="path"&&mod&&k==="s"&&path.count>=2){e.preventDefault();path.finish();room.flush().catch(err=>notify(err.message));return}
     if(tool==="path"&&(k==="backspace"||k==="delete")){e.preventDefault();path.removeNode();return}
     if(mod&&k==="z"){e.preventDefault();goHistory(!e.shiftKey)}
     else if(mod&&k==="y"){e.preventDefault();goHistory(false)}
     else if(mod&&k==="d"){e.preventDefault();duplicate()}
     else if(mod&&k==="a"){e.preventDefault();choose("select");onBoard(items.filter(i=>!i.locked&&i.kind!=="background").map(i=>i.id))}
     else if(mod&&k==="s"){e.preventDefault();room.flush().then(()=>notify("Board saved")).catch(err=>notify(err.message))}
     else if(k==="backspace"||k==="delete"){e.preventDefault();remove()}
     else if(!mod&&!e.altKey){
       const map:Record<string,Tool>={v:"select",h:"hand",p:"ink",b:"ink",m:"highlight",g:"bucket",e:"eraser",r:"rect",o:"ellipse",y:"triangle",l:"line",u:"path",a:"arrow",t:"text",n:"sticky"}
       if(k==="d")void dev.open();else if(map[k])switchTool(map[k])
       else if(k==="f"){stage.fit()}
       else if(k==="?")setModal('help')
       else if(k==="+"||k==="=")stage.zoom(view.z*1.2)
       else if(k==="-")stage.zoom(view.z/1.2)
       else if(k==="0")stage.zoom(1)
       else if(k==="enter"&&one&&["html","image","text","sticky"].includes(one.kind))resolveItem(one)
     }
   }
   function paste(e:ClipboardEvent){
     if(dev.active||dev.popup)return
     if(boardTarget)return
     if(modal||e.target instanceof HTMLElement&&e.target.closest("textarea,input"))return
     const blob=e.clipboardData?.files[0];if(blob){e.preventDefault();handleFile(blob)}
   }
   function dismiss(e:PointerEvent){if(!(e.target as HTMLElement).closest("[data-menu]"))setMenu("")}
   window.addEventListener("keydown",key);window.addEventListener("paste",paste);document.addEventListener("pointerdown",dismiss)
   return()=>{window.removeEventListener("keydown",key);window.removeEventListener("paste",paste);document.removeEventListener("pointerdown",dismiss)}
 })
 if(!state)return <main className={"loading "+(dark?"dark":"")}><img src="/favicon.svg" alt=""/><b>Sketchroom</b>{room.failure?<><p>{room.failure}</p><button className="primary" onClick={()=>room.navigate("open")}>Retry</button></>:<LoaderCircle className="spin"/>}</main>
 const size=stage.size
 const selectedBounds=box?mapBox(box,view):undefined
 const letterBox=lettering&&mapBox(lettering,view)
 const compact=size.h<=610||window.matchMedia("(max-width:599px)").matches
 const pickerRight=letterBox&&(compact?letterBox.top+letterBox.height/2<size.h/2:letterBox.left<390&&letterBox.left+letterBox.width/2<size.w/2)
 const canvasFill=targetItem?.kind==="background"
 const fillBox=targetItem&&!targetItem.locked?(canvasFill?{left:0,top:0,width:size.w,height:size.h}:mapBox(targetItem,view)):undefined
 const editingAxis=menu==="fill"&&targetItem?.fill?.mode==="linear"
 const highlighting=tool==="highlight"
 const tint=dark&&stage.color===shade?"#f2f2f4":stage.color
 const spacing=view.z*22*Math.pow(2,Math.floor(Math.log2(1/view.z)+.5))
 const penPanel=<div className="popover pen-menu" data-menu="">
   <div className="swatches">{(highlighting?markers:colors).map(col=><button key={col} style={{background:col===shade&&dark?"white":col}} className={stage.color===col?"swatch chosen":"swatch"} aria-label={"Ink "+col} onClick={()=>stage.setColor(col)}/>)}</div>
   <div className="weights">{(highlighting?[12,18,24,36]:[1.75,3.5,6.5,10]).map(n=><button key={n} aria-label={"Stroke "+n} className={stage.weight===n?"current":""} onClick={()=>stage.setWeight(n)}><span style={{height:highlighting?n*.65:n,width:highlighting?7:n,borderRadius:highlighting?2:undefined,transform:highlighting?"rotate(32deg)":undefined,background:tint}}/></button>)}</div>
   <hr/><button onClick={()=>setMenu("customPen")}><Palette/>Custom color</button><label className="switchrow">Pencil-only ink<input type="checkbox" checked={stage.penOnly} onChange={e=>stage.onlyPen(e.target.checked)}/></label>
 </div>
 return <main className={"app "+(dark?"dark ":"")+(chatVisible?"chat-open ":"")+(dev.active?"in-developer ":"")+(dev.preview?"testing-preview ":"")+(dev.node?"inspecting ":"")}>
   <input type="file" hidden ref={file} accept="image/jpeg,image/png,image/webp,image/gif,.html,.htm" onChange={e=>{const f=e.target.files?.[0];if(f)handleFile(f);e.target.value=""}}/>
   <section className="workspace" aria-label="Sketchroom whiteboard">
    <div className="paperbase" style={{background:bg?.fill?swatch(bg.fill,size.w,size.h):undefined}}/>
    <div className={"surface tool-"+(stage.space?"hand":tool)} ref={root} inert={dev.active} tabIndex={-1}
      style={{backgroundImage:grid?"radial-gradient(circle, var(--dot) 1px, transparent 1.1px)":"none",backgroundSize:spacing+"px "+spacing+"px",backgroundPosition:view.x+"px "+view.y+"px"}}
      onPointerDown={e=>stage.pointerDown(e)} onPointerMove={stage.pointerMove} onPointerUp={stage.pointerUp} onPointerCancel={stage.pointerCancel} onPointerLeave={()=>{if(tool==="path"&&!working.current)path.paint()}}
      onDoubleClick={stage.doubleClick} onContextMenu={e=>e.preventDefault()} onDragOver={e=>e.preventDefault()}
      onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0],b=root.current!.getBoundingClientRect();if(f)handleFile(f,stage.coords([e.clientX-b.left,e.clientY-b.top]))}}>
      {stage.objects.filter(i=>i.kind==="html").map(i=>{
        const parked=dev.dirty&&i.id===dev.base?.id&&!dev.active&&!dev.conflict
        const live=!dev.active&&!parked&&!draft&&!i.locked&&tool==="select"&&!stage.space&&!working.current&&(stage.active===i.id||(!(typeof window!=="undefined"&&window.matchMedia("(pointer:coarse)").matches)&&(!selected.length||selected.includes(i.id))))
        return <div key={i.id} className={"htmlobj "+(i.html==="@afterglow"?"player ":"")+(i.locked?"locked ":"")+(selected.includes(i.id)?"marked":"")} style={{...mapBox(i,view),pointerEvents:live?"auto":"none"}}>
          <div className="iframebox" style={{width:i.w,height:i.h,transform:"scale("+view.z+")"}}>
            <HTMLFrame item={i} live={live}/>
            {parked&&<div className="dev-parked"><iframe title="Draft reference" inert tabIndex={-1} sandbox="" referrerPolicy="no-referrer" srcDoc={sandboxHTML(dev.draft)}/></div>}
          </div>
          {!i.locked&&tool==="select"&&<div className="over-menu floating" onPointerDown={e=>e.stopPropagation()}>
            <IconBtn label="Move prototype" className="move" onPointerDown={e=>stage.pointerDown(e,"move",i)}><Move/></IconBtn>
            <IconBtn label="Lock prototype" onClick={()=>lock([i])}><LockKeyhole/></IconBtn>
            <IconBtn label="Developer mode for preview" onClick={()=>dev.open(i)}><Code2/></IconBtn>
            <IconBtn label="Edit HTML" onClick={()=>edit(i)}><FileCode2/></IconBtn>
            <IconBtn label="Open prototype" onClick={()=>expand(i)}><Expand/></IconBtn>
          </div>}
        </div>
      })}
      <canvas ref={stage.surface} aria-label="Drawing layer"/>
      <canvas ref={stage.strokeLayer} aria-hidden="true"/>
      {tool==="select"&&!stage.space&&!stage.marquee&&Array.from(lockGroups.values()).map(group=>{
        const i=group[0],b=mapBox(bounds(group),view)
        const label="Unlock "+(group.length>1?group.length+" items":i.title||i.kind)
        return <button key={"lock-"+i.id} className="lock-badge" title={label} aria-label={label} style={{left:b.left+b.width-12,top:b.top-14}}
          onPointerDown={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()} onClick={()=>lock(group,false)}><LockKeyhole size={14}/></button>
      })}
      {!draft&&!stage.objects.length&&tool==="select"&&<div className="empty"><div>Start with a sketch</div><p>Pick up your Pencil or choose a tool.</p></div>}
      {!editingAxis&&selectedBounds&&tool==="select"&&!stage.marquee&&<div className="selected" style={selectedBounds}>
         {(one?.kind==="image"?["nw","ne","sw","se"]:["se"]).map(c=><div key={c} className={"resize "+c} role="button" aria-label={c==="se"?"Resize selection":"Resize "+c} onPointerDown={e=>stage.pointerDown(e,"resize",undefined,c)}/>)}
      </div>}
      {stage.marquee&&<div className="marquee" style={mapBox(stage.marquee,view)}/>}
    </div>
    {draft&&<InlineEditor item={draft} field={inputRef} size={size} view={view} dark={dark} update={setDraft} color={()=>textPicker(draft)} finish={()=>finishText()}/>}
    {!editingAxis&&selectedBounds&&tool==="select"&&!stage.marquee&&!working.current&&<div className="floating selectionbar" style={{left:clamp(selectedBounds.left+selectedBounds.width/2,140,Math.max(140,size.w-140)),top:clamp(selectedBounds.top-(one?.kind==="image"?94:54),74,Math.max(74,size.h-(one?.kind==="image"?170:111)))}}>
       <button className="asksel" onClick={()=>openChat(true)}><MessageCircle size={16}/>Ask</button>
       {one?.kind==="image"&&<label className="image-opacity" onPointerDownCapture={begin} onKeyDownCapture={begin}>Opacity<input aria-label="Image opacity" type="range" min="0" max="100" value={Math.round(100*(one.opacity??1))} onChange={e=>patch(one.id,{opacity:Number(e.target.value)/100})}/><span>{Math.round(100*(one.opacity??1))}%</span></label>}
       {one?.kind==="path"&&<IconBtn label="Edit path" onClick={()=>stage.editPath(one)}><PenTool/></IconBtn>}
       {one&&canFill(one)&&<IconBtn label="Edit fill" onClick={()=>editFill(one)}>{one.fill?<i className="mini-fill" style={{background:swatch(one.fill)}}/>:<PaintBucket/>}</IconBtn>}
       {one&&["sticky","text"].includes(one.kind)&&<IconBtn label="Text color" data-menu="" onClick={()=>textPicker(one)}><i className="mini-fill" style={{background:letterColor(one,dark)}}/></IconBtn>}
       {one?.kind==="html"&&<IconBtn label="Inspect HTML" onClick={()=>dev.open(one)}><Code2/></IconBtn>}
       {one&&["sticky","text","html"].includes(one.kind)&&<IconBtn label={one.kind==="html"?"Edit code":"Edit text"} onClick={()=>edit(one)}>{one.kind==="html"?<FileCode2/>:<SquarePen/>}</IconBtn>}
       {one&&["image","html"].includes(one.kind)&&<IconBtn label="Open preview" onClick={()=>expand(one)}><Expand/></IconBtn>}
       <IconBtn label="Lock selection" onClick={()=>lock(picked)}><LockKeyhole/></IconBtn>
       <IconBtn label="Duplicate" onClick={duplicate}><Copy/></IconBtn>
       <IconBtn label="Delete" onClick={remove}><Trash2/></IconBtn>
    </div>}
    <div className="topbar">
      <div className="boardhead floating" data-menu="">
        <BoardButton title board={state.board} open={target=>{setMenu("");setBoardTarget(target)}} activate={()=>toggleMenu("boards")}><ChevronDown size={16}/></BoardButton>
        <span className="separator"/>
        <IconBtn label="New board" onClick={newBoard}><Plus/></IconBtn>
        {menu==="boards"&&<div className="popover boards">
          <div className="menutitle"><img src="/favicon.svg" alt=""/>Sketchroom</div>
          <button onClick={newBoard}><Plus/>New board</button>
          <button onClick={()=>{setMenu("");setModal("rename")}}><PenLine/>Rename board</button>
          <button onClick={connect}><QrCode/>Open on another device</button>
          {bg&&<button onClick={()=>lock([bg],!bg.locked)}>{bg.locked?<LockKeyholeOpen/>:<LockKeyhole/>}{bg.locked?"Unlock":"Lock"} canvas fill</button>}
          {!!locked.length&&<button onClick={()=>lock(locked,false)}><LockKeyholeOpen/>Unlock all ({locked.length})</button>}
          <hr/><div className="micro">Your boards</div>
          <div className="boardlist">{state.boards.map(b=><BoardButton key={b.id} board={b} open={setBoardTarget}
            activate={()=>navigate(b.id)}>{b.id===current&&<Check className="end"/>}</BoardButton>)}</div>
          <hr/><button onClick={()=>{setGrid(!grid);remember("grid",grid?"off":"on")}}><Grid2x2/>{grid?"Hide dots":"Show dots"}</button>
          <button onClick={theme}>{dark?<Sun/>:<Moon/>}{dark?"Light mode":"Dark mode"}</button>
          <button onClick={()=>{setMenu("");setModal('help')}}><CircleHelp/>How it works</button>
        </div>}
      </div>
      <button className={"saved "+(status==="Saved"?"":"warn")} title={status==="Saved"?"Saved to your private board":status} onClick={()=>room.flush().then(()=>room.poll(true)).catch(e=>notify(e.message))}>
        {status==="Saved"?<CloudCheck/>:status==="Saving"?<LoaderCircle className="spin"/>:<CloudOff/>}<span>{status}</span></button>
      <div className="spacer"/>
      <div className="history floating"><IconBtn label="Undo" disabled={tool==="path"?!path.canUndo:!room.canUndo} onClick={()=>goHistory(true)}><Undo2/></IconBtn>
        <IconBtn label="Redo" disabled={tool==="path"?!path.canRedo:!room.canRedo} onClick={()=>goHistory(false)}><Redo2/></IconBtn>
        <IconBtn label="Open on iPad" className="connect-btn" onClick={connect}><QrCode/></IconBtn>
        <span className="separator"/><button className="export" aria-label="Export" title="Export" onClick={()=>setModal("export")}><Download/><span>Export</span></button>
      </div>
      {!chat&&<button className="floating showchat" onClick={()=>openChat()} aria-label="Open chat"><PanelRightOpen size={19}/><span>Chat</span>{unread&&<i/>}</button>}
    </div>
    {dev.active&&<DeveloperCanvas d={dev} dark={dark} theme={theme}/>}
    <ToolRail d={dev} add={()=>fromDeveloper()}>
      {drawButton("select","Select (V)",<MousePointer2 fill="currentColor"/>)}
      {drawButton("hand","Pan (H)",<Hand/>)}
      <span className="separator"/>
      <div className="toolslot">
        <DrawingTools tool={tool} tint={tool==="bucket"?swatch(brush):tint} open={menu==="draw"} show={()=>setMenu("draw")} close={()=>setMenu("")}
          select={mode=>{setTarget("");switchTool(mode)}}
          tap={mode=>{const panel=mode==="bucket"?"fill":"pen";switchTool(mode);setTarget("");toggleMenu(panel)}}/>
        {menu==="pen"&&penPanel}
      </div>
      {drawButton("eraser","Erase strokes (E)",<Eraser/>)}
      <div className="toolslot">
        <DrawingTools group="shapes" tool={tool} open={menu==="shapes"} show={()=>setMenu("shapes")} close={()=>setMenu("")} select={switchTool}/>
      </div>
      {drawButton("arrow","Arrow (A)",<ArrowUpRight/>)}
      <div className="toolslot"><IconBtn label="Add image" className="hasmore" active={menu==="image"} onClick={()=>toggleMenu("image")}><Picture/></IconBtn>
       {menu==="image"&&<div className="popover image-menu"><button onClick={upload}><ImagePlus/>Upload image</button><button onClick={pasteImage}><Clipboard/>Paste image</button><button onClick={addHTML}><FileCode2/>Add HTML</button></div>}
      </div>
      {drawButton("text","Text (T)",<Type/>)}
      {drawButton("sticky","Sticky note (N)",<StickyNote/>)}
    </ToolRail>
    {menu==="letters"&&lettering&&<PaintPanel right={pickerRight} key={lettering.id} title="Text color" fill={{...brush,mode:"solid",a:letterColor(lettering,dark)}} pen dark={dark} gaps={gaps} setGaps={setGaps} begin={begin} canvasLabel="" close={closePicker}
      change={f=>draft?setDraft({...draft,textColor:f.a}):patch(lettering.id,{textColor:f.a})}/>}
    {(menu==="fill"||menu==="customPen")&&<PaintPanel key={menu+target}
      box={menu==="fill"?fillBox:undefined} canvas={canvasFill} viewport={size} canvasAction={targetItem?undefined:fillCanvas} canvasLabel={bg?"Edit canvas fill":"Fill canvas"} pen={menu==="customPen"} dark={dark} gaps={gaps} setGaps={setGaps} begin={begin}
      title={menu==="customPen"?(highlighting?"Highlighter color":"Pen color"):targetItem?.kind==="background"?"Canvas fill":targetItem?"Edit fill":"Fill color"}
      fill={menu==="customPen"?{...brush,mode:"solid",a:stage.color}:targetItem?.fill||brush}
      clear={menu==="fill"&&targetItem?.fill?clearFill:undefined} close={()=>setMenu("")}
      change={f=>{if(menu==="customPen")stage.setColor(f.a);else{setBrush(f);if(targetItem)patch(targetItem.id,{fill:f})}}}/>}
    {tool==="path"&&<div className="path-bar floating" role="toolbar" aria-label="Pen path">
      <PenTool size={17}/>
      <span>{path.source?"Drag points · Tap edge to add":!path.count?"Tap for corners · Drag for curves":path.count===1?"Add another point":"Tap the first point to close"}</span>
      <IconBtn label="Cancel path (Esc)" onClick={()=>choose("select")}><X/></IconBtn>
      {!path.closed&&path.count>=2&&<button className="close-path" onClick={()=>path.finish(true)}>Close path</button>}
      <button className="finish-path" disabled={path.count<2} onClick={()=>path.finish()}>Finish</button>
    </div>}
    <div className="bottomleft floating">
      <IconBtn label="Zoom out" onClick={()=>stage.zoom(view.z/1.2)}><Minus/></IconBtn>
      <button className="zoom" title="Reset zoom" onClick={()=>stage.zoom(1)}>{Math.round(view.z*100)}%</button>
      <IconBtn label="Zoom in" onClick={()=>stage.zoom(view.z*1.2)}><Plus/></IconBtn>
      <span className="separator"/>
      <IconBtn label="Fit board (F)" onClick={()=>stage.fit()}><Maximize/></IconBtn>
    </div>
    <div className="bottomright floating">
     <IconBtn label={dark?"Light mode":"Dark mode"} onClick={theme}>{dark?<SunMedium/>:<Moon/>}</IconBtn>
     <IconBtn label="Whiteboard help" onClick={()=>setModal("help")}><CircleHelp/></IconBtn>
    </div>
   </section>
   {chatVisible&&<div className="chatback" onClick={closeChat}/>}
   <ChatPanel key={current} state={state} room={{...room,ask:async(message,scope,visible,mid)=>{
     if(!await dev.guard())throw Error("Your question hasn’t been sent.")
     const latest=room.current.current!.items
     await room.ask(message,scope,visible.map(i=>latest.find(a=>a.id===i.id)||i),mid)
   }}} selection={picked} viewport={stage.viewport} open={chatVisible} close={closeChat} help={()=>setModal("help")} focus={show} expand={expand} upload={upload} notify={notify} composer={composer} snapshot={asset=>expand({kind:'image',asset,id:'snapshot',title:'Question snapshot',w:800,h:600,x:0,y:0})}/>
   {modal==="connect"&&<Connect board={state.board} close={closeAll} open={id=>{closeAll();navigate(id)}}/>}
   {modal==="help"&&<Help onClose={closeAll}/>}
   {modal==="rename"&&<Rename value={state.board.name} cancel={closeAll} submit={name=>{room.send('rename',{name}).then(closeAll).catch(e=>notify(e.message))}}/>}
   {modal==="edit"&&object&&<Editor item={object} save={save} cancel={closeAll} notify={notify}/>}
   {modal==="expand"&&object&&<Expanded inspect={()=>dev.open(object)} item={object} edit={()=>edit(object)} close={closeAll}/>}
   {modal==="export"&&<Dialog title={picked.length?"Export selection":"Export board"} onClose={closeAll}>
    <div className="exports">
      <button disabled={!items.length} onClick={exportPNG}><FileImage/><span><strong>PNG image</strong><small>Includes annotations over previews. Unsupported HTML appears as a labeled frame.</small></span></button>
      {(picked.length?picked:items).filter(i=>i.kind==="html").map(i=><button key={i.id} onClick={()=>{download(new Blob([source(i.html)],{type:"text/html"}),(i.title||"prototype")+".html");closeAll()}}><FileCode2/><span><strong>{i.title}</strong><small>Standalone HTML file</small></span></button>)}
      <button onClick={async()=>{if(await copyText(boardURL(current)))notify("Copied private board link");closeAll()}}><Link2/><span><strong>Copy private link</strong><small>Open this board on another device with your account.</small></span></button>
    </div></Dialog>}
   {boardTarget&&<BoardMenu target={boardTarget} close={()=>setBoardTarget(undefined)} change={changeBoard}/>}
   <DeveloperDialog d={dev} add={()=>fromDeveloper()} edit={i=>fromDeveloper(i)}/>
   {message&&<div className="toast" role="status">{message}</div>}
 </main>
}
