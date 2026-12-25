"use client"
import {useEffect,useMemo,useRef,useState} from "react"
import {Camera,Check,Copy,LockKeyhole} from "lucide-react"
import {QRCode} from "@/vendor/qr/encoder.mjs"
import {Dialog,copyText} from "./shared"
import {isId,type Board} from "@/lib/board"

export function boardURL(id:string){return location.origin+"/?board="+encodeURIComponent(id)}
type Detector=new(opts:{formats:string[]})=>{detect:(v:HTMLVideoElement)=>Promise<{rawValue:string}[]>}
export function Connect({board,close,open}:{board:Board,close:()=>void,open:(id:string)=>void}){
 const url=boardURL(board.id)
 const [copied,setCopied]=useState(false),[scan,setScan]=useState(false),[error,setError]=useState("")
 const video=useRef<HTMLVideoElement>(null)
 const reader=(window as Window & {BarcodeDetector?:Detector}).BarcodeDetector
 const qr=useMemo(()=>{
   const code=new QRCode(0,0)
   code.addData(url);code.make()
   const n=code.getModuleCount()
   let path=""
   for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(code.isDark(y,x))path+="M"+(x+4)+" "+(y+4)+"h1v1h-1z"
   return {size:n+8,path}
 },[url])
 useEffect(()=>{
   if(!scan||!reader)return
   let ended=false,stream:MediaStream|undefined,timer=0
   function stop(){ended=true;clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop())}
   async function start(){
     const detector=new reader!({formats:["qr_code"]})
     stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false})
     if(ended||!video.current)return stop()
     const v=video.current;v.srcObject=stream;await v.play()
     while(!ended){
       const [found]=await detector.detect(v)
       if(ended)return
       if(found){
         let dest:URL|undefined
         try{dest=new URL(found.rawValue)}catch{}
         const id=dest?.searchParams.get("board")
         if(dest?.origin===location.origin&&dest.pathname==="/"&&isId(id)){stop();open(id);return}
         setError("Please use a QR code from this Sketchroom.")
       }
       await new Promise(r=>{timer=window.setTimeout(r,220)})
     }
   }
   start().catch(()=>{if(!ended){setError("Camera unavailable. Scan the code with the iPad Camera app instead.");setScan(false);stop()}})
   return stop
 },[scan])
 return <Dialog title="Open on another device" onClose={close}>
  <div className="qrbody">
   <strong>{board.name}</strong>
   {scan?<video ref={video} playsInline muted/>:<svg className="qrcode" viewBox={"0 0 "+qr.size+" "+qr.size} width={qr.size*5} height={qr.size*5} role="img" aria-label={"Board QR code for "+board.name} shapeRendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d={qr.path} fill="#000"/></svg>}
   <p>{scan?"Point your camera at a Sketchroom board code.":"Scan with your iPad camera to open this board. Changes sync automatically."}</p>
   <small><LockKeyhole size={14}/> Sign in with the same ChatGPT account.</small>
   {error&&<small role="alert">{error}</small>}
   <div className="actions">
   {reader&&navigator.mediaDevices&&<button className="secondary" onClick={()=>{setScan(!scan);setError("")}}><Camera size={16}/>{scan?"Show QR":"Scan QR"}</button>}
   <button className="primary" onClick={async()=>{if(await copyText(url))setCopied(true);else setError(url)}}>{copied?<Check size={16}/>:<Copy size={16}/>}{copied?"Copied":"Copy link"}</button>
   </div>
  </div>
 </Dialog>
}
