import {useEffect,useRef,useState} from "react"
import {bounds,uid,type Item,type Scope,type State,type BoardChange} from "./board"
import {snapshot} from "./paint"
export const call=async<T=State>(data:Record<string,unknown>|Blob):Promise<T>=>{
  const upload=data instanceof Blob
  const r=await fetch(upload?'/api/asset':'/api/board',{method:'POST',headers:{"Content-Type":upload?data.type:"application/json","X-Sketchroom":"1"},body:upload?data:JSON.stringify(data),cache:'no-store'})
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error("Reconnect to Sketchroom and retry.")
  const d=await r.json() as T&{error?:string}
  if(!r.ok||d.error)throw Error(d.error||"Couldn’t save your work.")
  return d
}
export const storeAsset=async(blob:Blob)=>(await call<{asset:string}>(blob)).asset
export const remember=(name:string,value:string)=>{try{localStorage.setItem('sr-'+name,value)}catch{}}
export const recalled=(name:string)=>{try{return localStorage.getItem('sr-'+name)||''}catch{return ''}}
export function useRoom(working:React.MutableRefObject<boolean>,notify:(s:string)=>void){
 const [state,render]=useState<State>(),[failure,setFailure]=useState(""),[status,setStatus]=useState("Saved")
 const current=useRef<State|undefined>(undefined),active=useRef(true),busy=useRef(false),dirty=useRef(false),generation=useRef(0),timer=useRef(0),previewTimer=useRef(0)
 const edits=useRef(new Map<string,Item|null>()),saving=useRef<Promise<void>|null>(null)
 const undoList=useRef<Item[][]>([]),redoList=useRef<Item[][]>([])
 const adopt=(s:State)=>{current.current=s;render(s)}
 function cache(){
   const id=current.current?.board.id
   if(id)remember("edits-"+id,edits.current.size?JSON.stringify([...edits.current]):'')
 }
 function schedulePreview(){
   window.clearTimeout(previewTimer.current)
   previewTimer.current=window.setTimeout(async()=>{
     const s=current.current
     if(!s||edits.current.size||working.current||!active.current)return
     const board=s.board as State['board']&{previewRevision?:number}
     if(board.previewRevision===board.revision)return
     try{
       const blob=await snapshot(s.items,bounds(s.items))
       if(current.current!==s)return
       const asset=await storeAsset(blob)
       await call({action:"preview",id:board.id,revision:board.revision,asset})
     }catch{/* Explicit questions always create and verify their own image. */}
   },2200)
 }
 async function flush(){
   clearTimeout(timer.current)
   if(saving.current)await saving.current
   const s=current.current
   if(!edits.current.size||!s)return
   const entries=Array.from(edits.current.entries()).slice(0,500),up:Item[]=[],del:string[]=[]
   for(const [id,i] of entries){if(i)up.push(i);else del.push(id)}
   const work=(async()=>{
     try{
       setStatus('Saving')
       const data=await call<{revision:number}>({action:"edit",id:s.board.id,up,del})
       for(const [id,i]of entries)if(edits.current.get(id)===i)edits.current.delete(id)
       cache()
       const now=current.current!
       if(now.board.revision+1!==data.revision)dirty.current=true
       adopt({...now,board:{...now.board,revision:data.revision}})
       setStatus(edits.current.size?"Saving":"Saved")
       schedulePreview()
     }catch(e){
       setStatus('Retry save')
       clearTimeout(timer.current);timer.current=window.setTimeout(()=>flush().catch(()=>{}),5500)
       throw e
     }finally{saving.current=null}
   })()
   saving.current=work
   await work
   if(edits.current.size)await flush()
 }
 function apply(items:Item[],record=true){
   const s=current.current
   if(!s)return
   if(record){undoList.current.push(s.items);if(undoList.current.length>90)undoList.current.shift();redoList.current=[]}
   const old=new Map(s.items.map(i=>[i.id,i]))
   for(const i of items){if(old.get(i.id)!==i)edits.current.set(i.id,i);old.delete(i.id)}
   for(const id of old.keys())edits.current.set(id,null)
   generation.current++;adopt({...s,items});cache();setStatus('Saving')
   clearTimeout(timer.current)
   timer.current=window.setTimeout(()=>flush().catch(()=>{}),300)
 }
 function history(undo:boolean) {
   const next=(undo?undoList:redoList).current.pop(),s=current.current
   if(next&&s){(undo?redoList:undoList).current.push(s.items);apply(next,false)}
 }
 function reconcile(s:State){
   if(!current.current||s.board.id!==current.current.board.id)return
   const old=current.current.items
   const known=new Set(old.map(i=>i.id))
   const additions=s.items.filter(i=>!known.has(i.id))
   const retained=new Map(s.items.map(i=>[i.id,i]))
   const changed=old.filter(i=>JSON.stringify(i)!==JSON.stringify(retained.get(i.id)))
   // Keep remote additions, including assistant designs, when undoing local edits.
   for(const stack of [undoList,redoList]){
     if(changed.length)stack.current=[]
     else if(additions.length)stack.current=stack.current.map(row=>[...row,...additions])
   }
   if(additions.length||changed.length)schedulePreview()
   adopt(s)
 }
 function opened(next:State){
     undoList.current=[];redoList.current=[];generation.current++;dirty.current=false
     remember("last",next.board.id)
     adopt(next);setStatus("Saved")
     const pending=recalled("edits-"+next.board.id)
     if(pending){
       try{
         const saved=new Map<string,Item|null>(JSON.parse(pending))
         const merged=new Map(next.items.map(i=>[i.id,i]))
         for(const [k,i] of saved)if(i)merged.set(k,i);else merged.delete(k)
         apply([...merged.values()])
       }catch{}
     }
     schedulePreview()
 }
 async function changeBoard(id:string,change:BoardChange){
   if(busy.current)throw Error("Please wait for the current save.")
   busy.current=true
   try{
     await flush()
     const s=current.current!
     const next=await call({...change,id,current:s.board.id})
     if(change.action==="delete")remember("edits-"+id,"")
     if(!active.current)return
     if(next.board.id!==s.board.id)opened(next)
     else if(current.current===s&&!working.current)reconcile(next)
     else dirty.current=true
   }finally{busy.current=false}
 }
 async function navigate(action:"new"|"open",id?:string,name?:string){
   if(busy.current)return
   busy.current=true
   try{
     await flush()
     setFailure("")
     const next=await call({action,id:action==='new'?uid():id||recalled("last"),name})
     if(!active.current)return
     await flush()
     opened(next)
   }catch(e){
     if(!current.current)setFailure((e as Error).message)
     else notify((e as Error).message)
   }finally{busy.current=false}
 }
 async function poll(force=false){
   const s=current.current
   if(!s||busy.current||working.current||edits.current.size||saving.current||document.hidden)return
   const version=generation.current
   try{
     const res=await call<State&{same?:boolean}>({action:"sync",id:s.board.id,revision:force||dirty.current?-1:s.board.revision})
     if(s!==current.current||version!==generation.current||busy.current||working.current)return
     if(!res.same){
       if(res.messages.some(m=>m.role==='assistant'&&!s.messages.find(t=>t.id===m.id)))notify("ChatGPT replied to your board")
       reconcile(res);dirty.current=false
     }
     setStatus("Saved")
   }catch(e){
     if(current.current===s&&!busy.current&&!edits.current.size&&(e as Error).message==="Board unavailable."){
       notify("This board was deleted on another device.")
       await navigate("open")
     }else if(!edits.current.size)setStatus("Offline")
   }
 }
 async function send(action:string,data:Record<string,unknown>){
   if(busy.current)throw Error("Please wait for the current save.")
   busy.current=true
   try{
     await flush()
     const s=current.current!,version=generation.current
     const res=await call({action,id:s.board.id,...data})
     if(current.current===s&&generation.current===version&&!working.current)reconcile(res)
     else dirty.current=true
   }finally{busy.current=false}
 }
 async function ask(message:string,scope:Scope,items:Item[],mid:string){
   const id=current.current?.board.id
   const asset=await storeAsset(await snapshot(items,scope))
   if(id!==current.current?.board.id)throw Error("Switch back to the original board to ask.")
   await send('ask',{message,mid,context:{...scope,asset}})
 }
 useEffect(()=>{
   active.current=true
   navigate("open",location.hash.slice(1)||new URLSearchParams(location.search).get("board")||"")
   const tick=window.setInterval(()=>poll(),2200)
   function resume(){if(!document.hidden)poll(true);else flush().catch(()=>{})}
   function closing(e:BeforeUnloadEvent){if(edits.current.size){e.preventDefault();e.returnValue=true}}
   window.addEventListener("focus",resume);document.addEventListener("visibilitychange",resume);window.addEventListener("beforeunload",closing)
   return()=>{active.current=false;clearInterval(tick);clearTimeout(previewTimer.current);window.removeEventListener("focus",resume);document.removeEventListener("visibilitychange",resume);window.removeEventListener("beforeunload",closing)}
 },[])
 return {state,status,failure,canUndo:!!undoList.current.length,canRedo:!!redoList.current.length,history,navigate,changeBoard,ask,send,poll,flush,apply,current}
}
