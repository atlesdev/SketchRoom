import {useEffect,useRef,useState} from 'react'
import {PanelRightClose,Plus,Code2,Expand,Scan,ChevronDown,Image as Picture,MessageCircle,Copy,Send,Check,FileCode2,Paperclip,ScanLine,CircleHelp,Sparkles,SquareDashed,LoaderCircle,ArrowUpRight,Clipboard,RefreshCcw} from 'lucide-react'
import {IconBtn,Knot,copyText} from "./shared"
import {bounds,overlap,sampleChat,uid,type Box,type Item,type State,type Chat} from "@/lib/board"
import {assetURL} from "@/lib/paint"
import type {useRoom} from "@/lib/room"
type Mode='Board'|'Selection'|'View'
type Props={state:State,room:ReturnType<typeof useRoom>,selection:Item[],viewport:()=>Box,open:boolean,close:()=>void,help:()=>void,focus:(items:Item[])=>void,expand:(i:Item)=>void,upload:()=>void,notify:(t:string)=>void,snapshot:(asset:string)=>void,composer:React.RefObject<HTMLTextAreaElement|null>}
const prompts=[
 {label:'Review my sketch',icon:MessageCircle,text:'Review this sketch and suggest improvements to '},
 {label:'Build an HTML prototype',icon:Code2,text:'Build a working HTML prototype beside my sketch. '},
 {label:'Generate an image',icon:Picture,text:'Generate an image and place it beside my sketch. '},
]
const modes=[{name:'Board',icon:Scan,label:'Entire board'},{name:'Selection',icon:SquareDashed,label:'Selection'},{name:'View',icon:ScanLine,label:'Current view'}] as const
const checkText='Check my board using Sketchroom. Read my pending question and its snapshot, then post your reply and any requested design back on the same board.'
export default function ChatPanel({state,room,selection,viewport,open,close,help,focus,expand,upload,notify,snapshot,composer}:Props){
 const [input,setInput]=useState(''),[menu,setMenu]=useState(''),[mode,setMode]=useState<Mode>('Board'),[pending,setPending]=useState(false),[copied,setCopied]=useState(false)
 const scroll=useRef<HTMLDivElement>(null),form=useRef<HTMLFormElement>(null),mid=useRef(uid())
 const sample=state.board.id==='example'
 const thread=sample?[...sampleChat,...state.messages]:state.messages
 const unanswered=state.messages.filter(m=>m.role==='user'&&!m.answered)
 const last=unanswered.at(-1)
 const count=selection.length
 const which=count?mode:mode==="Selection"?"Board":mode
 const Area=modes.find(m=>m.name===which)!.icon
 useEffect(()=>{setMode(count?'Selection':'Board')},[selection.map(i=>i.id).join('|')])
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=scroll.current.scrollHeight},[state.messages.length,open,pending])
 useEffect(()=>{
   const outside=(e:PointerEvent)=>{if(!form.current?.contains(e.target as Node))setMenu('')}
   document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside)
 },[])
 useEffect(()=>{
   const text=composer.current
   if(text){text.style.height='auto';text.style.height=Math.min(154,Math.max(53,text.scrollHeight))+'px'}
 },[input,open])
 function prompt(text:string){setMenu("");setInput(text);composer.current?.focus()}
 async function send(){
   if(pending||!input.trim())return
   setPending(true);setMenu("")
   const area=viewport()
   const items=which==='Selection'?selection:which==='View'?state.items.filter(i=>i.kind==="background"||overlap(i,area)):state.items
   const box=which==='View'||!items.length?area:bounds(items)
   try {
     await room.ask(input.trim(),{...box,mode:which,ids:items.map(i=>i.id)},items,mid.current)
     setInput('');mid.current=uid()
   }catch(e){notify((e as Error).message)}
   finally{setPending(false)}
 }
 async function copy(){
   if(await copyText(checkText)){setCopied(true);setTimeout(()=>setCopied(false),2500)}
   else notify('Send “check my board” in this ChatGPT conversation.')
 }
 function message(m:Chat){
   const mine=m.role==='user',item=state.items.find(i=>i.id===m.target)
   return <div className={'message '+(mine?'mine':'theirs')} key={m.id}>
     {m.context?.asset&&<button className="snapshot" title="View attached snapshot" onClick={()=>snapshot(m.context!.asset!)}><img alt={m.context.mode+" snapshot"} src={assetURL(m.context.asset)}/></button>}
     {!mine&&<div className="author"><Knot size={20}/>ChatGPT</div>}
     <div className="bodytext">{m.message}</div>
     {mine&&m.created>2&&<div className="msgmeta">{m.answered===2?"Canceled":m.answered?"Answered":"Queued"} · {m.context?.mode}{!m.answered&&<button className="textbtn" onClick={()=>room.send("cancel",{mid:m.id}).catch(e=>notify(e.message))}>Cancel</button>}</div>}
     {item&&<div className="result">
       <button className="focusitem" title="Show on board" onClick={()=>focus([item])}>
       {item.kind==="image"?<img src={assetURL(item.asset!)} alt=""/>:item.html==="@afterglow"?<img src="/afterglow.webp" alt=""/>:<span className="codebadge"><Code2 size={20}/></span>}
       <span><strong>{item.title||'Design'}</strong><small>{item.kind==='html'?'Interactive HTML':item.kind==='image'?'Image':'Note'}</small></span></button>
       {item.kind!=='sticky'&&<IconBtn label="Expand preview" onClick={()=>expand(item)}><Expand size={17}/></IconBtn>}
     </div>}
     {!mine&&<div className="message-tools"><IconBtn label="Copy response" onClick={async()=>{if(await copyText(m.message))notify('Copied response')}}><Copy/></IconBtn></div>}
   </div>
 }
 return <aside className={"chat "+(open?"open":"")} aria-hidden={!open} inert={!open}>
    <div className="chathead"><div><Knot size={24}/><strong>ChatGPT</strong></div><div>
      <IconBtn label="How to chat" onClick={help}><CircleHelp size={18}/></IconBtn>
      <IconBtn label="Collapse chat" onClick={close}><PanelRightClose size={20}/></IconBtn>
    </div></div>
    <div className="thread" ref={scroll}>
      {sample&&<div className="sample-tag"><span>Example conversation</span></div>}
      {!thread.length&&<div className="welcome"><div className="welcome-icon"><Knot size={31}/></div>
        <strong>What are we sketching?</strong><p>Draw an idea, then ask about a selection or the whole board.</p>
        {prompts.map(p=><button key={p.label} onClick={()=>prompt(p.text)}><p.icon size={18}/>{p.label}</button>)}
      </div>}
      {thread.map(message)}
      {last&&<div className="nextstep"><div className="ready"><MessageCircle size={16}/>Ready for ChatGPT</div>
        <p>Send <b>“check my board”</b> in your ChatGPT conversation. The reply will appear here.</p>
        <button onClick={copy}>{copied?<Check size={15}/>:<Clipboard size={15}/>}{copied?'Copied':'Copy prompt'}</button>
        <button onClick={()=>{room.poll(true);notify("Checking for replies")}}><RefreshCcw size={14}/>Refresh</button>
      </div>}
    </div>
    <div className="compose-area">
      {!!thread.length&&!last&&<div className="quick">{[prompts[2],prompts[1]].map(p=><button key={p.label} onClick={()=>prompt(p.text)}><p.icon size={15}/>{p===prompts[2]?'Generate image':'Build HTML'}</button>)}</div>}
      <form ref={form} className="composer" onSubmit={e=>{e.preventDefault();send()}}>
        <textarea ref={composer} rows={2} value={input} maxLength={6000} aria-label="Question for ChatGPT" placeholder={which==='Selection'?'Ask about your selection…':'Ask about your board…'} disabled={pending}
         onChange={e=>setInput(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&matchMedia('(pointer: fine)').matches){e.preventDefault();send()}}}/>
        <div className="composer-tools">
          <IconBtn label="Attach or create" onClick={()=>setMenu(menu==='add'?'':'add')}><Plus/></IconBtn>
          <button className="contextbtn" type="button" onClick={()=>setMenu(menu==='scope'?'':'scope')}><Area size={16}/>{which}{which==="Selection"?" ("+count+")":""}<ChevronDown size={14}/></button>
          <button className="send" type="submit" title="Queue for ChatGPT" aria-label="Queue for ChatGPT" disabled={!input.trim()||pending}>{pending?<LoaderCircle className="spin" size={17}/>:<Send size={17}/>}</button>
        </div>
        {menu&&<div className="popover compose-menu">
          {menu==='scope'?modes.map(m=><button type="button" key={m.name} disabled={m.name==='Selection'&&!count} onClick={()=>{setMode(m.name);setMenu('')}}><m.icon/>{m.label}{m.name===which&&<Check className="end"/>}</button>):
          <><button type="button" onClick={()=>{setMenu("");upload()}}><Paperclip/>Add image to board</button><hr/>{prompts.map(p=><button type="button" key={p.label} onClick={()=>prompt(p.text)}><p.icon/>{p.label}</button>)}</>}
        </div>}
      </form>
      <button className="chatfoot" onClick={help}>How to connect with this chat<CircleHelp size={13}/></button>
    </div>
 </aside>
}
