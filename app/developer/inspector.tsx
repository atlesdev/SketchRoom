import {createPortal} from "react-dom"
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react"
import {AlignLeft,AlignRight,AlignCenter,ChevronDown,ChevronRight,Layers,LayoutPanelTop,SlidersHorizontal,RotateCcw,X,Minus,Plus,Scan,ArrowUpLeft,RectangleHorizontal,Image as Picture,Type,MousePointer2,Box,Link2,Unlink2} from "lucide-react"
import type {Layer} from "@/lib/developer/source"
import type {Developer} from "./session"
import {PaintPanel,parseColor,toHex} from "../picker"
import {IconBtn} from "../shared"

export function LayerIcon({n}:{n:Layer}){
 const Icon=n.tag==="img"||n.tag==="svg"?Picture:n.tag==="button"?MousePointer2:n.text!==undefined?Type:n.children.length?Layers:Box
 return <Icon size={16}/>
}
const number=(s:string,otherwise=0)=>Number.isFinite(parseFloat(s))?Math.round(parseFloat(s)*100)/100:otherwise
const palette=["#202126","#ffffff","#3162f6","#ea5149","#efa12e","#079e77","#985be6"]
const fonts=["system-ui","Arial","Georgia","Times New Roman","Verdana","Trebuchet MS","Courier New","monospace"]
const weights:Record<string,string>={"300":"Light","400":"Regular","500":"Medium","600":"Semibold","700":"Bold","800":"Extra bold","900":"Black"}
const shadows:Record<string,string>={None:"none",Soft:"0 2px 5px #11182724",Raised:"0 6px 12px #11182733",Inset:"inset 0 1px 3px #11182726"}
function boxLabel(text:string,node:ReactNode){return <div className="dev-labelled"><span>{text}</span>{node}</div>}
function pair(...nodes:ReactNode[]){return <div className="dev-pair">{nodes.map((n,i)=><div key={i}>{n}</div>)}</div>}
function section(title:string,content:ReactNode,action?:ReactNode){
 return <section><div className="dev-heading">{title}{action}</div>{content}</section>
}
function Input({value,label,unit="",icon,onEdit,d,min=0,max=10000,hex=false,end,disabled=false}:{value:string|number,label:string,unit?:string,icon?:string,onEdit:(s:string)=>void,d:Developer,min?:number,max?:number,hex?:boolean,end?:ReactNode,disabled?:boolean}){
 const [pending,setPending]=useState<string>()
 const valid=(v:string)=>hex?/^#?[\da-f]{6}$/i.test(v):v.trim()!==""&&Number.isFinite(+v)&&+v>=min&&+v<=max
 return <div className="dev-field" title={label}>
  {icon&&<i>{icon}</i>}
  <input type={hex?"text":"number"} inputMode={hex?"text":"decimal"} min={min} max={max} step="any" spellCheck="false" disabled={disabled} value={pending??value} aria-label={label}
   aria-invalid={pending!==undefined&&!valid(pending)}
   onChange={e=>{const v=e.target.value;setPending(v);if(valid(v))onEdit(v)}}
   onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();d.finish(true);e.currentTarget.blur()}else if(e.key==="Enter")e.currentTarget.blur()}}
   onBlur={()=>{d.finish(pending!==undefined&&!valid(pending));setPending(undefined)}}/>
  {unit&&<small>{unit}</small>}{end}
 </div>
}
function drop(label:string,value:string,options:string[]|Record<string,string>,onChange:(v:string)=>void){
 const entries=Array.isArray(options)?options.map(k=>[k,k[0].toUpperCase()+k.slice(1)]):Object.entries(options)
 return <label className="dev-field dev-drop" title={label}><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
  {!entries.some(([v])=>v===value)&&<option value={value}>{value||"Default"}</option>}
  {entries.map(([v,text])=><option key={v} value={v}>{text}</option>)}
 </select><ChevronDown size={14}/></label>
}
type Picker={key:string,title:string}
function Fields({d,pick}:{d:Developer,pick:(p:Picker)=>void}){
 const [sides,setSides]=useState(false),[separate,setSeparate]=useState(false)
 const n=d.node!,p=d.patches[n.id]||{},m=d.metrics
 const set=(css:Record<string,string|undefined>,continuous=false)=>d.modify(n.id,css,undefined,continuous)
 const text=n.text!==undefined&&section(n.run!==undefined?"Text run":"Wording",
  <textarea aria-label="Text content" id="dev-wording" rows={1} value={p.text??n.text} onChange={e=>d.modify(n.id,{},e.target.value,true)}
   onBlur={()=>d.finish()} onKeyDown={e=>{if(e.nativeEvent.isComposing)return;if(e.key==="Escape"){e.stopPropagation();d.finish(true);e.currentTarget.blur()}if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();e.currentTarget.blur()}}}/>)
 if(n.run!==undefined)return <>{text}<button className="dev-parent" onClick={()=>d.select(n.parent,true)}><ArrowUpLeft size={16}/>Style the parent</button></>
 if(!m||m.id!==n.id)return <>{text}<p className="dev-hint">{d.ready?"Waiting for the element’s bounds…":"Measuring…"}</p></>
 const s=m.style,css=p.css||{}
 function num(k:string,label:string,icon?:string,initial?:string,min=0,max=10000,other?:string){
  const opacity=k==="opacity"
  const val=initial??s[k]??"0"
  const unit=opacity||val.endsWith("%")?"%":"px"
  return <Input d={d} value={opacity?Math.round(100*number(val)):number(val)} label={label} unit={unit} icon={icon} min={min} max={max}
    onEdit={v=>{
     const value=opacity?String(+v/100):v+unit
     set({[k]:value,...(other?{[other]:value}:{}),...(k==="border-width"&&s["border-top-style"]==="none"&&+v?{"border-style":"solid"}:{})},true)
    }}/>
 }
 function dim(k:"width"|"height"){
  const label=k==="width"?"Width":"Height",locked=s.display==="inline"&&!["img","svg","input","video","canvas"].includes(n.tag)
  const isAuto=m!.authored[k]==="auto"
  return <Input d={d} label={label} icon={label[0]} value={number(s[k],m![k])} min={1} disabled={locked}
    onEdit={v=>set({[k]:v+"px"},true)}
    end={<button className={isAuto?"is-auto":""} disabled={locked} aria-label={"Automatic "+k} title="Use automatic sizing" onClick={()=>set({[k]:"auto"})}>Auto</button>}/>
 }
 function color(k:string,title:string,quick=false){
  const border=k==="border-color"
  const value=border?s["border-top-color"]:s[k],parsed=parseColor(value||"")
  const alpha=border&&s["border-top-style"]==="none"?0:Math.round(100*(parsed?.a??1))
  const hex=parsed?toHex({...parsed,a:1}).slice(0,7):"#202126"
  const apply=(c:string,group=false)=>set({[k]:c,...(border&&!alpha?{"border-style":"solid","border-width":"1px"}:{})},group)
  return <><div className="dev-color">
    <button className="dev-well" title={title} aria-label={"Choose "+title} onClick={()=>pick({key:k,title})}><span style={{background:hex,opacity:alpha/100}}/></button>
    <Input d={d} hex label={title+" hex"} value={hex.slice(1).toUpperCase()} onEdit={v=>apply("#"+v.replace("#",""),true)}/>
    <Input d={d} value={alpha} unit="%" label={title+" opacity"} max={100} onEdit={v=>apply(hex+Math.round(255*+v/100).toString(16).padStart(2,"0"),true)}/>
    <IconBtn label={(alpha?"Remove ":"Add ")+title} onClick={()=>alpha?set({[k]:"transparent",...(border?{"border-style":"none"}:{})}):apply(hex)}>{alpha?<Minus/>:<Plus/>}</IconBtn>
   </div>
   {quick&&<div className="dev-swatches">{palette.map(c=><button key={c} style={{background:c}} aria-label={"Use "+c.toUpperCase()} title={c} aria-pressed={hex.toLowerCase()===c&&alpha>0} onClick={()=>apply(c)}/>)}</div>}
   </>
 }
 function spacing(prefix:"padding"|"margin"){
  const min=prefix==="padding"?0:-2000
  const distinct=s[prefix+"-top"]!==s[prefix+"-bottom"]||s[prefix+"-left"]!==s[prefix+"-right"]
  const split=sides||distinct
  return <div className="dev-spacing"><div>{prefix==="padding"?"Padding":"Margin"}
   <IconBtn label={split?"Pair sides":"Individual sides"} onClick={()=>{
    if(distinct)set({[prefix+"-right"]:s[prefix+"-left"],[prefix+"-bottom"]:s[prefix+"-top"]})
    setSides(!split)
   }}>{split?<Unlink2/>:<Link2/>}</IconBtn></div>
   {split?pair(...["top","right","bottom","left"].map(a=>num(prefix+"-"+a,a[0].toUpperCase()+a.slice(1)+" "+prefix,a[0].toUpperCase(),undefined,min))):
    pair(num(prefix+"-left","Horizontal "+prefix,"↔",undefined,min,10000,prefix+"-right"),num(prefix+"-top","Vertical "+prefix,"↕",undefined,min,10000,prefix+"-bottom"))}
  </div>
 }
 const runs=n.children.map(id=>d.nodes[id]).filter(t=>t.run!==undefined)
 const family=s["font-family"].split(",")[0].replaceAll('"',"").trim()
 const corners=["top-left","top-right","bottom-right","bottom-left"]
 const radius=separate||corners.some(k=>css["border-"+k+"-radius"])
 const shadow=Object.keys(shadows).find(k=>shadows[k]===css["box-shadow"])||(s["box-shadow"]==="none"?"None":"Custom")
 const flex=/flex|grid/.test(s.display)
 const conflict=Object.entries(css).find(([k,v])=>{
  if(!v?.endsWith("px")||!s[k]?.endsWith("px")||k==="border-width")return false
  return Math.abs(number(s[k])-number(v))>1
 })
 return <>
  {m.rect.h===0&&m.rect.w===0&&<p className="dev-hint">This layer has no visible box in the static layout.</p>}
  {m.locked.length>0&&!conflict&&<p className="dev-hint">An existing CSS rule overrides {m.locked.join(", ")}.</p>}
  {conflict&&<p className="dev-hint">The layout resolved {conflict[0]} to {s[conflict[0]]}. Check the parent or CSS constraints.</p>}
  {d.tab==="style"?<>
   {text}
   {!!runs.length&&section("Text runs",runs.map(t=><button className="dev-run" key={t.id} onClick={()=>d.select(t.id,true,true)}>
     <Type size={15}/><span>{d.patches[t.id]?.text??t.text}</span><ChevronRight size={14}/>
   </button>))}
   {(n.text!==undefined||!!runs.length)&&section("Typeface",<>
    {drop("Font family",family,fonts,v=>set({"font-family":v.includes(" ")?'"'+v+'"':v}))}
    {pair(drop("Font weight",s["font-weight"],weights,v=>set({"font-weight":v})),num("font-size","Font size","T",undefined,1,700))}
    {pair(num("line-height","Line height","↕",s["line-height"]==="normal"?String(number(s["font-size"])*1.2):s["line-height"]),num("letter-spacing","Letter spacing","↔",undefined,-100))}
    <div className="dev-align">{[AlignLeft,AlignCenter,AlignRight].map((Icon,i)=>{
     const a=["left","center","right"][i]
     return <button key={a} title={"Align "+a} aria-label={"Align "+a} aria-pressed={s["text-align"]===a||!i&&s["text-align"]==="start"} onClick={()=>set({"text-align":a})}><Icon size={16}/></button>
    })}</div>
    {color("color","Text color",true)}
   </>)}
   {["img","video"].includes(n.tag)&&section("Image",<>
    {drop("Image fit",s["object-fit"],["cover","contain","fill","none","scale-down"],v=>set({"object-fit":v}))}
    {drop("Image position",s["object-position"],{"50% 50%":"Center","0% 50%":"Left","100% 50%":"Right","50% 0%":"Top","50% 100%":"Bottom"},v=>set({"object-position":v}))}
   </>)}
   {section("Surface",<>
    {pair(boxLabel("Opacity",num("opacity","Opacity",undefined,undefined,0,100)),boxLabel("Corner radius",num("border-radius","Corner radius",undefined,s["border-top-left-radius"])))}
    {radius&&pair(...corners.map((c,i)=>num("border-"+c+"-radius",c+" corner",["↖","↗","↘","↙"][i])))}
   </>,<IconBtn label={radius?"Join corners":"Individual corners"} onClick={()=>{
    if(radius)set({...Object.fromEntries(corners.map(c=>["border-"+c+"-radius",undefined])), "border-radius":s["border-top-left-radius"]})
    setSeparate(!radius)
   }}><Scan/></IconBtn>)}
   {section("Fill",<>{color("background-color","Fill",n.text===undefined)}{s["background-image"]!=="none"&&<small>Fill appears beneath the existing image or gradient.</small>}</>)}
   {section("Border",<>
    {color("border-color","Border")}
    {pair(num("border-width","Border width",undefined,s["border-top-width"],0,999),drop("Border style",s["border-top-style"],["none","solid","dotted","dashed","double"],v=>set({"border-style":v,...(!number(s["border-top-width"])&&v!=="none"?{"border-width":"1px"}:{})})))}
   </>)}
   {section("Effects",drop("Shadow",shadow,Object.keys(shadows),v=>set({"box-shadow":shadows[v]})))}
  </>:<>
   {section("Size and spacing",<>
    {boxLabel("Dimensions",pair(dim("width"),dim("height")))}
    <div className="dev-measured"><RectangleHorizontal size={14}/>{Math.round(m.width)} × {Math.round(m.height)} px{!m.authored.width&&!m.authored.height?" · From CSS":""}</div>
    {(m.authored.width||m.authored.height)&&<small className="dev-dimensions">Width {m.authored.width||"from CSS"} · Height {m.authored.height||"from CSS"}</small>}
    {s.display==="inline"&&!["img","svg","input","video","canvas"].includes(n.tag)&&<small>Text follows its line. Resize the parent to change the available space.</small>}
    {n.children.length>0&&<small>Changes to this container can reposition its children.</small>}
    {spacing("padding")}
    {flex&&pair(boxLabel("Gap",num("gap","Gap")),boxLabel("Align items",drop("Align items",s["align-items"],["normal","start","center","end","stretch","baseline"],v=>set({"align-items":v}))))}
    {flex&&boxLabel("Justify content",drop("Justify content",s["justify-content"],["normal","start","center","end","space-between","space-around","space-evenly"],v=>set({"justify-content":v})))}
   </>)}
   {section("Outer spacing",spacing("margin"))}
   {section("Position",pair(<div className="dev-field">X　{Math.round(m.x)} px</div>,<div className="dev-field">Y　{Math.round(m.y)} px</div>),<small>{s.position==="absolute"?"Positioned":"In layout"}</small>)}
  </>}
  {!!p.css&&section("Edited properties",Object.keys(p.css).map(k=><button key={k} className="dev-reset" onClick={()=>set({[k]:undefined})}>{k}<RotateCcw size={13}/>Reset</button>))}
 </>
}
export function Inspector({d}:{d:Developer}){
 const [picker,setPicker]=useState<Picker>()
 const [leaving,leave]=useState(false),prev=useRef<ReactNode>(null)
 const scroll=useRef<HTMLDivElement>(null),path=useRef<HTMLDivElement>(null)
 const n=d.browse?undefined:d.node
 useLayoutEffect(()=>{
  if(scroll.current)scroll.current.scrollTop=0
  if(path.current)path.current.scrollLeft=path.current.scrollWidth
  setPicker(undefined)
  if(n){leave(false);return}
  if(prev.current){
   leave(true)
   const t=setTimeout(()=>{prev.current=null;leave(false)},175)
   return()=>clearTimeout(t)
  }
 },[n,d.tab])
 useEffect(()=>{
  if(!picker)return
  const end=()=>{d.finish();setPicker(undefined)}
  const outside=(e:PointerEvent)=>{if(!(e.target as Element).closest("[data-paint]"))end()}
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.stopImmediatePropagation();end()}}
  document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",key,true)
  return()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",key,true)}
 },[picker])
 if(!n)return prev.current?<><aside className="dev-panel exiting" inert>{prev.current}</aside></>:null
 const trail:Layer[]=[]
 for(let i:Layer|undefined=n;i;i=d.nodes[i.parent])trail.unshift(i)
 const style=d.metrics?.style||{}
 const c=picker&&parseColor(style[picker.key==="border-color"?"border-top-color":picker.key]||"")
 const workspace=d.shell.current?.parentElement
 const body=<>
  <div className="dev-panel-head">
   <div className="dev-kind"><span><LayerIcon n={n}/></span><b aria-live="polite" title={n.name}>{n.name}</b>
    <IconBtn label="Show layers" onClick={d.focusLayers}><Layers/></IconBtn>
    <IconBtn label="Reset element" disabled={!d.patches[n.id]} onClick={()=>d.modify(n.id,{},undefined,false,true)}><RotateCcw/></IconBtn>
    <IconBtn label="Close inspector" onClick={()=>{d.select(-1);d.shell.current?.parentElement?.querySelector<HTMLButtonElement>('[aria-label="Developer mode"]')?.focus()}}><X/></IconBtn>
   </div>
   <div ref={path} className="dev-crumbs">{trail.map(t=>t===n?<span key={t.id}>{t.name}</span>:<button key={t.id} onClick={()=>d.select(t.id,true)}>{t.name}<ChevronRight size={12}/></button>)}</div>
   {n.run===undefined&&<div className={"dev-tabs "+d.tab}><button aria-pressed={d.tab==="style"} onClick={()=>d.setTab("style")}><SlidersHorizontal/>Style</button><button aria-pressed={d.tab==="layout"} onClick={()=>d.setTab("layout")}><LayoutPanelTop/>Layout</button></div>}
  </div>
  <div className="dev-fields" ref={scroll}><Fields key={n.id} d={d} pick={setPicker}/></div>
 </>
 prev.current=body
 return <>
 <aside className={"dev-panel"+(leaving?" entering":"")} aria-label="Element properties" inert={d.saving}>{body}</aside>
 {picker&&workspace&&createPortal(<PaintPanel key={picker.key} pen title={picker.title} dark={!!d.shell.current?.closest(".dark")} gaps={false} setGaps={()=>{}} canvasLabel="" close={()=>{d.finish();setPicker(undefined)}} begin={()=>{d.finish();d.begin()}} right={false}
  fill={{mode:"solid",a:c&&c.a?toHex(c):"#3162f6",b:"#ffffff",angle:0}}
  change={v=>d.modify(n.id,{[picker.key]:v.a,...(picker.key==="border-color"&&style["border-top-style"]==="none"?{"border-style":"solid","border-width":"1px"}:{})},undefined,true)}/>,workspace)}
 </>
}
