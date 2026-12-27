import {useEffect,useMemo,useRef,useState} from "react"
import {beside,uid,validItem,type Item} from "@/lib/board"
import {source} from "@/lib/player"
import type {useRoom} from "@/lib/room"
import {indexSource,inlineStyle,patchSource,verifySource,type Doc,type Patches} from "@/lib/developer/source"
import type {Metrics,Rect} from "@/lib/developer/frame"
import {download} from "../shared"

type Room=ReturnType<typeof useRoom>
type Session={base:Item,board:string,doc:Doc}
export type Mode="select"|"pan"|"text"
type Popup="discard"|"source"|"leave"|"help"|"conflict"|"chooser"|""
type Args={room:Room;notify:(s:string)=>void;enter:()=>void;selected?:Item}
type Trail={past:Patches[];future:Patches[];now:Patches;gesture?:Patches}
const empty=():Trail=>({past:[],future:[],now:{}})
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

export function useDeveloper({room,notify,enter,selected}:Args){
 const [active,setActive]=useState(false),[preview,setPreview]=useState(false)
 const [session,setSession]=useState<Session>(),[patches,setPatches]=useState<Patches>({})
 const [picked,setPicked]=useState(-1),[metrics,setMetrics]=useState<Metrics>(),[hover,setHover]=useState<Rect>()
 const [tool,setTool]=useState<Mode>("select"),[popup,setPopup]=useState<Popup>("")
 const [tab,setTab]=useState<"style"|"layout">("style"),[saving,setSaving]=useState(false)
 const [ready,setReady]=useState(false),[noMarkup,setNoMarkup]=useState(false),[typing,setTyping]=useState(false)
 const [collapsed,setCollapsed]=useState<Set<number>>(new Set())
 const [fitKey,fit]=useState(0)
 const [last,setLast]=useState(-1),[historyKey,tick]=useState(0)
 const history=useRef<Trail>(empty()),channel=useRef<MessagePort|null>(null),after=useRef<((ok:boolean)=>void)|null>(null)
 const live=useRef(false),shell=useRef<HTMLDivElement>(null),savedSelection=useRef(-1)
 const returning=useRef<{item:Item,at:number}|null>(null)
 const board=room.state?.board.id,items=room.state?.items||[]
 const previews=items.filter(i=>i.kind==="html")
 const base=session?.base,doc=session?.doc,nodes=doc?.nodes||[]
 const item=previews.find(i=>i.id===base?.id)
 const dirty=Object.keys(patches).length>0
 const conflict=!!session&&(!item||session.board!==board||item.locked||!room.localMove(session.base,item))
 const draft=useMemo(()=>doc?patchSource(doc,patches):"",[doc,patches])
 const sizeError=!!(base&&dirty&&!validItem({...item||base,html:draft}))
 const node=nodes[picked]
 const send=(message:object)=>channel.current?.postMessage(message)
 function closeChannel(){channel.current?.close();channel.current=null;setReady(false);setHover(undefined);setMetrics(undefined);setTyping(false)}
 function publish(value:Patches){
  history.current.now=value;setPatches(value)
 }
 function clearHistory(){
  history.current=empty();setPatches(history.current.now);tick(n=>n+1)
 }
 function begin(){history.current.gesture??=history.current.now}
 function finish(cancel=false){
  const t=history.current,s=t.gesture
  if(!s)return
  delete t.gesture
  if(cancel)publish(s)
  else if(!equal(s,t.now)){
   t.past.push(s);if(t.past.length>100)t.past.shift()
   t.future=[];tick(n=>n+1)
  }
 }
 function modify(id:number,styles:Record<string,string|undefined>={},text?:string,group=false,reset=false){
  const n=nodes[id]
  if(!n||saving||live.current||!active)return
  if(!group)finish()
  begin()
  const next={...history.current.now},p={...next[id]},css={...p.css}
  for(const [k,v] of Object.entries(styles)){
   if(v===undefined)delete css[k]
   else{
    if(!CSS.supports(k,v)){notify("That value isn’t valid for "+k+".");return}
    css[k]=v
   }
  }
  if(Object.keys(css).length){
   try{inlineStyle(n,css)}catch{notify("This inline style needs to be edited in HTML.");return}
   p.css=css
  }else delete p.css
  if(text!==undefined&&n.text!==undefined){
   if(text===n.text)delete p.text
   else p.text=text
  }
  if(reset||!Object.keys(p).length)delete next[id]
  else next[id]=p
  publish(next)
  if(!group)finish()
 }
 function select(id:number,reveal=false,inline=false){
  finish();setHover(undefined)
  if(!nodes[id]){
   setPicked(-1);setMetrics(undefined);send({kind:"select",id:-1});setTab("style");return
  }
  if(inline&&nodes[id].text===undefined){
   const child=nodes.find(n=>n.parent===id&&n.text!==undefined)
   if(child)id=child.id
  }
  if(id!==picked)setMetrics(undefined)
  setPicked(id);setLast(id)
  const open=new Set(collapsed)
  for(let i=nodes[id].parent;i>=0;i=nodes[i].parent)open.delete(i)
  setCollapsed(open)
  send({kind:"select",id,reveal})
  if(inline){
   setTab("style")
   if(nodes[id].run!==undefined)requestAnimationFrame(()=>document.getElementById('dev-wording')?.focus())
   else if(nodes[id].text!==undefined)send({kind:"edit",id})
   else notify("Choose a text layer.")
  }
 }
 function load(i?:Item,keep=-1){
  closeChannel();clearHistory();setPreview(false);setNoMarkup(false)
  setPopup("");setTool("select");setCollapsed(new Set());setTab("style")
  setPicked(keep);setLast(keep);savedSelection.current=keep
  if(!i||i.locked||!board){setSession(undefined);return}
  try{setSession({base:i,board,doc:indexSource(source(i.html))})}
  catch{setSession(undefined);notify("This document could not be mapped. Use Edit HTML to inspect its source.")}
 }
 function leave(){
  if(live.current)return
  send({kind:"finish"});finish();closeChannel()
  setActive(false);setPreview(false);setPopup("")
  if(base)returning.current=picked>=0?{item:base,at:picked}:null
  if(!Object.keys(history.current.now).length){
   // Hold the outgoing layer names during the reverse crossfade.
   clearHistory();setPicked(-1)
  }
  else notify("Draft kept. Return to Developer to continue.")
 }
 async function open(explicit?:Item){
  if(saving)return
  const eligible=previews.filter(i=>!i.locked)
  const target=explicit||(!dirty&&selected?.kind==="html"&&!selected.locked?selected:undefined)
  if(dirty&&target&&target.id!==base?.id){
   if(!await guard())return
  }
  enter();setPopup("")
  if(!dirty||target&&target.id!==base?.id){
   const next=target||(eligible.length===1?eligible[0]:undefined)
   const previous=returning.current
   const restore=next&&previous&&previous.item.id===next.id&&previous.item.html===next.html&&!matchMedia("(max-width:749px)").matches
   load(next,restore?previous.at:-1)
  }else if(matchMedia("(max-width:749px)").matches)setPicked(-1)
  setActive(true)
  room.flush().then(()=>room.poll(true)).catch(e=>notify(e.message))
 }
 function toggle(next:boolean){
  if(active===next||saving)return
  if(next)void open()
  else leave()
 }
 function test(on:boolean){
  finish();closeChannel();setPreview(on);setTool("select")
  if(on){savedSelection.current=picked;setPicked(-1)}
  else setPicked(matchMedia("(max-width:749px)").matches?-1:savedSelection.current)
 }
 function undo(back:boolean){
  if(saving||typing||preview)return
  finish()
  const h=history.current,from=back?h.past:h.future,to=back?h.future:h.past
  if(from.length){to.push(h.now);publish(from.pop()!);return}
  if(Object.keys(h.now).length||!base)return
  const rows=room.peekHistory(back)
  const target=rows?.find(i=>i.id===base.id)
  if(!target||target.html===item?.html)return
  room.history(back)
  load(target)
 }
 function canHistory(back:boolean){
  if(preview||saving)return false
  if((back?history.current.past:history.current.future).length)return true
  const next=room.peekHistory(back)?.find(i=>i.id===base?.id)
  return !dirty&&!!next&&next.html!==item?.html
 }
 function guard():Promise<boolean>{
  if(!Object.keys(history.current.now).length)return Promise.resolve(true)
  return new Promise(resolve=>{after.current?.(false);after.current=resolve;setPopup("leave")})
 }
 function resolve(ok=false){const cb=after.current;after.current=null;setPopup("");cb?.(ok)}
 function discard(){
  const remain=active&&!after.current
  load(remain?item:undefined)
  resolve(true)
  if(!remain)setActive(false)
  notify("Draft discarded")
 }
 async function apply(copy=false){
  if(!session||live.current||sizeError)return
  finish()
  if(!Object.keys(history.current.now).length)return
  live.current=true;setSaving(true)
  try{
   const result=verifySource(session.doc,history.current.now)
   const latest=room.current.current!
   if(latest.board.id!==session.board)throw Error("Switch to the original board first.")
   let saved:Item
   if(copy){
    saved={...session.base,...beside(session.base,latest.items,session.base.w,session.base.h),id:uid(),title:(session.base.title||"Preview")+" copy",html:result}
    if(!validItem(saved))throw Error("Download the draft to keep this large preview.")
    room.apply([...latest.items,saved]);await room.flush()
   }else saved=await room.commitHTML(session.board,session.base,result)
   const keep=active&&!after.current
   // Removing the final characters of a mixed text run can shift later IDs.
   let restore=-1
   if(keep&&picked>=0&&nodes[picked]?.at>=0&&!matchMedia("(max-width:749px)").matches){
    const ordinal=nodes.slice(0,picked).filter(n=>n.at>=0).length
    restore=indexSource(result).nodes.filter(n=>n.at>=0)[ordinal]?.id??-1
   }
   load(keep?saved:undefined,restore)
   if(!keep)setActive(false)
   resolve(true);notify(copy?"Draft saved as a new preview":"Applied to "+(saved.title||"the preview"))
  }catch(e){
   notify((e as Error).message)
   if(after.current)resolve(false)
   setPopup("conflict")
  }finally{live.current=false;setSaving(false)}
 }
 function exportCode(useDraft:boolean){
  const code=useDraft?draft:source(item?.html||base?.html)
  download(new Blob([code],{type:"text/html"}),(base?.title||"Preview")+(useDraft?"-draft":"")+".html")
 }
 const ref=useRef(board)
 useEffect(()=>{
  if(ref.current!==board){
   if(session&&dirty)exportCode(true)
   ref.current=board;returning.current=null;load();setActive(false);resolve(false)
  }
 },[board])
 useEffect(()=>{
  if(!dirty)return
  const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
  window.addEventListener("beforeunload",warn)
  return()=>window.removeEventListener("beforeunload",warn)
 },[dirty])
 useEffect(()=>{
  if(active&&session&&conflict&&!dirty&&!saving)load(item)
 },[active,conflict,item,dirty,saving])
 useEffect(()=>{
  if(active||dirty||!session)return
  const done=setTimeout(()=>setSession(undefined),180)
  return()=>clearTimeout(done)
 },[active,dirty,session])
 useEffect(()=>()=>{channel.current?.close()},[])
 function shortcut(key:string,shift:boolean,mod:boolean){
  const k=key.toLowerCase()
  if(popup){if(k==="escape"&&!saving)resolve();return}
  if(saving)return
  if(mod&&k==="z"){undo(!shift);return}
  if(mod&&k==="s"){if(!conflict)void apply();return}
  if(mod)return
  if(k==="escape"){
   if(preview)test(false)
   else if(tool!=="select")setTool("select")
   else if(node)select(-1)
   else leave()
  }else if(k==="d")leave()
  else if(!preview){
   if(k==="enter"&&node){if(shift)select(node.parent);else select(picked,false,true)}
   if(k==="f")fit(n=>n+1)
   if(k==="l")focusLayers()
   if(k==="v")setTool("select")
   if(k==="h")setTool("pan")
   if(k==="t")setTool("text")
  }
 }
 function focusLayers(){
  if(matchMedia("(max-width:749px)").matches)select(-1)
  requestAnimationFrame(()=>{
   const root=shell.current
   const button=root?.querySelector<HTMLButtonElement>('.dev-row.active [data-layer]')||root?.querySelector<HTMLButtonElement>('.dev-layers button[data-layer]')
   button?.focus()
  })
 }
 return {active,preview,session,base,doc,nodes,node,item,previews,dirty,conflict,sizeError,draft,patches,picked,metrics,hover,tool,tab,saving,ready,noMarkup,typing,last,collapsed,historyKey,fitKey,
 popup,after,history,channel,shell,setTool,setPopup,setTab,setMetrics,setHover,setCollapsed,setReady,setNoMarkup,setTyping,
 send,begin,finish,modify,select,load,leave,open,toggle,test,undo,canHistory,guard,resolve,discard,apply,exportCode,shortcut,focusLayers}
}
export type Developer=ReturnType<typeof useDeveloper>
