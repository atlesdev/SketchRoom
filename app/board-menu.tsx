import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react"
import {PenLine,Smile,Trash2,SquareDashed,ChevronRight,Search,Shuffle,Clock3,Leaf,Carrot,Volleyball,Plane,Lightbulb,CircleCheck,Flag,ImageUp,LoaderCircle} from "lucide-react"
import type {Board,BoardChange} from "@/lib/board"
import {boardPress,menuPosition,toned} from "@/lib/board-menu"
import {assetURL} from "@/lib/paint"
import {remember,recalled,storeAsset} from "@/lib/room"
import emojis from "@/lib/emoji-data.json"

export type BoardTarget={board:Board,anchor:HTMLButtonElement,list:boolean}

export function BoardButton({board,open,activate,title=false,children}:{
  board:Board,open:(target:BoardTarget)=>void,activate:()=>void,title?:boolean,children?:ReactNode
}){
  const press=useRef<ReturnType<typeof boardPress>|null>(null)
  const show=(anchor:HTMLButtonElement)=>open({board,anchor,list:!title})
  useEffect(()=>{
    const cancel=()=>press.current?.cancel()
    window.addEventListener("blur",cancel)
    return ()=>{cancel();window.removeEventListener("blur",cancel)}
  },[])
  return <button className={title?"boardtitle":"board-row"} aria-label={title?"Boards and settings":board.name}
    aria-description="Right-click or hold for board options" aria-keyshortcuts="Shift+F10"
    onPointerDown={e=>{
      press.current?.cancel()
      press.current=null
      if(e.button!==0||e.pointerType==="mouse"||!e.isPrimary)return
      const anchor=e.currentTarget
      anchor.setPointerCapture(e.pointerId)
      press.current=boardPress(e.clientX,e.clientY,()=>show(anchor))
    }}
    onPointerMove={e=>press.current?.move(e.clientX,e.clientY)}
    onPointerUp={()=>{if(!press.current?.opened){press.current?.cancel();press.current=null}}} onPointerCancel={()=>press.current?.cancel()}
    onLostPointerCapture={()=>press.current?.cancel()}
    onContextMenu={e=>{
      e.preventDefault()
      press.current?.cancel()
      if(press.current)press.current.open()
      else show(e.currentTarget)
    }}
    onKeyDown={e=>{
      press.current?.cancel();press.current=null
      if(e.key==="ContextMenu"||e.shiftKey&&e.key==="F10"){e.preventDefault();show(e.currentTarget)}
    }}
    onClick={()=>{
      if(!press.current?.opened)activate()
      press.current=null
    }}>
    <BoardIcon icon={board.icon} title={title}/><span>{board.name}</span>{children}
  </button>
}

function BoardIcon({icon,title}:{icon?:string|null,title?:boolean}){
  if(!icon)return title?<img draggable={false} src="/favicon.svg" alt="Sketchroom"/>:<SquareDashed/>
  return <i className="board-symbol" aria-hidden="true">{icon.startsWith("asset:")?
    <img draggable={false} alt="" src={assetURL(icon.slice(6))}/>:icon}</i>
}

async function imageIcon(file:File){
  if(!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>12582912)throw Error("Choose a PNG, JPEG, WebP or GIF up to 12 MB.")
  const picture=new Image(),url=URL.createObjectURL(file)
  try{
    picture.src=url
    await picture.decode()
    const canvas=document.createElement("canvas")
    canvas.width=canvas.height=128
    const edge=Math.min(picture.naturalWidth,picture.naturalHeight)
    canvas.getContext("2d")!.drawImage(picture,(picture.naturalWidth-edge)/2,(picture.naturalHeight-edge)/2,edge,edge,0,0,128,128)
    const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"))
    if(!blob)throw Error("Could not read this image.")
    return "asset:"+await storeAsset(blob)
  }finally{URL.revokeObjectURL(url)}
}

type Panel="options"|"rename"|"icon"|"delete"
export function BoardMenu({target,close,change}:{target:BoardTarget,close:()=>void,change:(id:string,value:BoardChange)=>Promise<void>}){
  const {board,anchor,list}=target
  const [panel,setPanel]=useState<Panel>("options"),[name,setName]=useState(board.name)
  const [busy,setBusy]=useState(false),[error,setError]=useState("")
  const box=useRef<HTMLDivElement>(null)
  function dismiss(){if(!busy){close();anchor.focus({preventScroll:true})}}
  async function save(value:BoardChange|File){
    if(busy)return
    setBusy(true);setError("")
    try{
      const edit:BoardChange=value instanceof File?{action:"icon",icon:await imageIcon(value)}:value
      await change(board.id,edit)
      if(edit.action==="icon"&&edit.icon&&!edit.icon.startsWith("asset:")){
        const recent=[edit.icon,...recentIcons().filter(e=>e!==edit.icon)]
        remember("recentIcons",JSON.stringify(recent.slice(0,30)))
      }
      close();anchor.focus({preventScroll:true})
    }catch(e){setError((e as Error).message);setBusy(false)}
  }
  useLayoutEffect(()=>{
    const el=box.current!,v=window.visualViewport
    function place(){
      const viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||innerWidth,height:v?.height||innerHeight}
      el.style.maxHeight=(viewport.height-16)+"px"
      el.style.maxWidth=(viewport.width-16)+"px"
      const {left,top,transformOrigin}=menuPosition(anchor.getBoundingClientRect(),viewport,el.offsetWidth,el.offsetHeight,list)
      Object.assign(el.style,{left:left+"px",top:top+"px",transformOrigin})
    }
    place()
    const observer=new ResizeObserver(place)
    observer.observe(el)
    window.addEventListener("resize",place);v?.addEventListener("resize",place);v?.addEventListener("scroll",place)
    const field=el.querySelector("input")
    if(panel==="rename"||panel==="icon"&&matchMedia("(pointer:fine)").matches){
      field?.focus({preventScroll:true});field?.select()
    }else el.focus({preventScroll:true})
    return ()=>{observer.disconnect();window.removeEventListener("resize",place);v?.removeEventListener("resize",place);v?.removeEventListener("scroll",place)}
  },[panel,anchor,list])
  return <div className="board-overlay" data-menu="" onClick={e=>{if(e.target===e.currentTarget)dismiss()}}
    onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{
      e.stopPropagation()
      if(e.key==="Escape"){e.preventDefault();dismiss()}
      const buttons=Array.from(box.current!.querySelectorAll<HTMLElement>("button:enabled,input:not([hidden])"))
      if(panel==="options"&&["ArrowUp","ArrowDown"].includes(e.key)){
        e.preventDefault()
        const index=buttons.indexOf(document.activeElement as HTMLElement)
        buttons[(index+(e.key==="ArrowDown"?1:index<0?0:-1)+buttons.length)%buttons.length]?.focus()
      }
      if(e.key==="Tab"){
        const index=buttons.indexOf(document.activeElement as HTMLElement)
        if(index<0||(e.shiftKey?index===0:index===buttons.length-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0]?.focus()}
      }
    }}>
    <div key={panel} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={"Board options for "+board.name}
      aria-busy={busy} className={"board-popup board-"+panel}>
      <div inert={busy}>
        {panel==="options"&&<>
          <button onClick={()=>setPanel("rename")}><PenLine/>Rename</button>
          <button onClick={()=>setPanel("icon")}><Smile/>Change icon<ChevronRight className="end"/></button>
          <hr/>
          <button className="danger" onClick={()=>setPanel("delete")}><Trash2/>Delete</button>
        </>}
        {panel==="rename"&&<form onSubmit={e=>{e.preventDefault();if(name.trim())save({action:"rename",name:name.trim()})}}>
          <label htmlFor="board-name">Rename board</label>
          <input id="board-name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/>
          <div className="board-buttons"><button type="button" onClick={dismiss}>Cancel</button><button className="commit" disabled={!name.trim()}>Save</button></div>
        </form>}
        {panel==="delete"&&<>
          <strong>Delete “{board.name}”?</strong>
          <p>This board and its chat will be deleted. You can’t undo this.</p>
          <div className="board-buttons"><button onClick={dismiss}>Cancel</button><button className="commit destroy" onClick={()=>save({action:"delete"})}>Delete</button></div>
        </>}
        {panel==="icon"&&<IconPicker icon={board.icon} save={save}/>}
      </div>
      {busy&&<LoaderCircle className="spin board-busy" aria-label="Saving"/>}
      {error&&<div className="board-error" role="alert">{error}</div>}
    </div>
  </div>
}

const groups:Record<string,string[][]>=emojis
const categories=["Recent","People","Animals & Nature","Food & Drink","Activities","Travel & Places","Objects","Symbols","Flags"]
const categoryIcons=[Clock3,Smile,Leaf,Carrot,Volleyball,Plane,Lightbulb,CircleCheck,Flag]
const all=Object.values(groups).flat()
const tones=["","🏻","🏼","🏽","🏾","🏿"]
const skinNames=["Default","Light","Medium light","Medium","Medium dark","Dark"]
const keywords:Record<string,string>={
  "😂":"lol laugh","😀":"happy smile","😃":"happy smile","🥳":"party celebrate","💡":"idea","🎉":"celebrate",
  "🚀":"launch space","🔥":"hot lit","✨":"magic stars","💻":"computer","📝":"notes write","🎨":"art paint",
  "✅":"done tick","👍":"like yes","👎":"no","📚":"study school","✏️":"draw","🧠":"brainstorm","👋":"hello hi",
}
function recentIcons():string[]{
  try{return JSON.parse(recalled("recentIcons")||"[]")}catch{return []}
}
function IconPicker({icon,save}:{icon?:string|null,save:(value:BoardChange|File)=>void}){
  const [upload,setUpload]=useState(false),[query,setQuery]=useState(""),[category,setCategory]=useState("People")
  const [tone,setTone]=useState(()=>recalled("emojiTone")),[palette,setPalette]=useState(false)
  const file=useRef<HTMLInputElement>(null)
  const search=query.trim().toLowerCase()
  const rows=search?all.filter(([emoji,name])=>search.split(/\s+/).every(word=>
    (emoji+" "+name+" "+(keywords[emoji]||"")).toLowerCase().includes(word))):
    category==="Recent"?recentIcons().map(value=>[value,all.find(row=>row[0]===value||toned(row,tone)===value)?.[1]||value]):groups[category]
  const select=(icon:string|null)=>save({action:"icon",icon})
  return <div className="emoji-picker" onClick={()=>setPalette(false)}>
    <header>
      <button aria-pressed={!upload} onClick={()=>setUpload(false)}>Emoji</button>
      <button aria-pressed={upload} onClick={()=>setUpload(true)}>Upload</button>
      <button className="end" disabled={!icon} onClick={()=>select(null)}>Remove</button>
    </header>
    {upload?<div className="icon-upload">
      <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={e=>{const f=e.target.files?.[0];if(f)save(f);e.target.value=""}}/>
      <button onClick={()=>file.current?.click()}><ImageUp/>Choose image</button>
      <p>PNG, JPEG, WebP or GIF · Up to 12 MB</p>
    </div>:<>
      <div className="emoji-tools">
        <label><Search/><input type="search" aria-label="Filter emojis" placeholder="Filter…" value={query}
          onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
            if(e.key==="Enter"&&!e.nativeEvent.isComposing&&rows.length)select(toned(rows[0],tone))
          }}/></label>
        <button title="Random emoji" aria-label="Random emoji" disabled={!rows.length}
          onClick={()=>select(toned(rows[Math.floor(Math.random()*rows.length)],tone))}><Shuffle/></button>
        <button aria-expanded={palette} title="Skin tone" aria-label="Skin tone" onClick={e=>{e.stopPropagation();setPalette(!palette)}}>✋{tone}</button>
        {palette&&<div className="emoji-tones">{tones.map((value,i)=>
          <button key={value} aria-pressed={tone===value} aria-label={skinNames[i]} onClick={()=>{setTone(value);remember("emojiTone",value)}}>✋{value}</button>)}</div>}
      </div>
      <div className="emoji-scroll" key={category+search}>
        <h3>{search?"Results":category}</h3>
        {!rows.length&&<p>{search?"No emoji found":"Recently used emoji will appear here."}</p>}
        <div className="emoji-grid">{rows.map(row=>{
          const value=toned(row,tone)
          return <button key={value} aria-label={row[1]} title={row[1]} aria-pressed={value===icon} onClick={()=>select(value)}>{value}</button>
        })}</div>
      </div>
      <footer>{categories.map((label,i)=>{
        const Icon=categoryIcons[i]
        return <button key={label} title={label} aria-label={label} aria-pressed={!search&&category===label}
          onClick={()=>{setQuery("");setCategory(label)}}><Icon/></button>
      })}</footer>
    </>}
  </div>
}
