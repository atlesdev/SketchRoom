import type {ButtonHTMLAttributes,ReactNode} from "react"
import {X} from "lucide-react"
export function Knot({size=24}:{size?:number}){
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
    <g stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round">{[0,60,120,180,240,300].map(n=><path key={n} transform={"rotate("+n+" 16 16)"} d="M11.37 18.68V8.97L19.39 4.34a7.16 7.16 0 0 1 10.1 8.53"/>)}</g>
  </svg>
}
export function IconBtn({label,active,children,className,...props}:ButtonHTMLAttributes<HTMLButtonElement>&{label:string,active?:boolean}){
 return <button type="button" title={label} aria-label={label} className={'ib '+(active?'chosen ':'')+(className||'')} {...props}>{children}</button>
}
export function Dialog({title,onClose,children,wide=false}:{title:string,onClose:()=>void,children:ReactNode,wide?:boolean}){
 return <div className="veil" onPointerDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <section className={"dialog "+(wide?"wide":"")} role="dialog" aria-modal="true" aria-label={title}>
      <div className="dialogtop"><strong>{title}</strong><IconBtn label="Close" onClick={onClose}><X/></IconBtn></div>{children}
    </section></div>
}
export function download(blob:Blob,name:string) {
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),8000)
}
export async function copyText(s:string){
 try{await navigator.clipboard.writeText(s);return true}catch{
   const t=document.createElement("textarea");t.value=s;t.style.cssText="position:fixed;top:0;left:0;opacity:0;";document.body.appendChild(t);t.select()
   const ok=document.execCommand("copy");t.remove();return ok
 }
}
