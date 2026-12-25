"use client"
import {useRef,useState,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from "react"
import {usePickerPosition} from "./picker-position"
import {X,Plus,GripVertical,Pipette,PanelTopClose,PanelTopOpen,Trash2,Check} from "lucide-react"
import {recalled,remember} from "@/lib/room"
import {axisOf,stopsOf,withStops} from "@/lib/gradient"
import {GradientAxis,GradientStops,type FillBox} from "./gradient"
import type {Fill} from "@/lib/board"
import {IconBtn} from "./shared"
export type ColorFormat = "hex" | "rgb" | "hsl" | "oklch";
export interface ColorSwatch { id: string; color: string }
export type Hsva = { h: number; s: number; v: number; a: number };
type Rgba = { r: number; g: number; b: number; a: number };
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const round = (value: number, digits = 0) => { const f = 10 ** digits; return Math.round(value * f) / f; };
/* Color math. sRGB channels are 0 to 1. */
function hsvToRgb({ h, s, v, a }: Hsva): Rgba {
  const f = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return { r: f(5), g: f(3), b: f(1), a };
}
function rgbToHsv({ r, g, b, a }: Rgba, hue = 0): Hsva {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = hue;
  if (d > 1e-6) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max, a };
}
function hslToRgb(h: number, s: number, l: number, a: number): Rgba {
  const k = (n: number) => (n + h / 30) % 12, c = s * Math.min(l, 1 - l);
  const f = (n: number) => l - c * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return { r: f(0), g: f(8), b: f(4), a };
}
function rgbToHsl({ r, g, b }: Rgba, hue: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const s = d < 1e-6 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: d < 1e-6 ? hue : rgbToHsv({ r, g, b, a: 1 }).h, s, l };
}
const toLinear = (c: number) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const fromLinear = (c: number) => c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055;
function rgbToOklch({ r, g, b }: Rgba, hue: number) {
  const lr = toLinear(r), lg = toLinear(g), lb = toLinear(b);
  const l = Math.cbrt(.4122214708 * lr + .5363325363 * lg + .0514459929 * lb);
  const m = Math.cbrt(.2119034982 * lr + .6806995451 * lg + .1073969566 * lb);
  const s = Math.cbrt(.0883024619 * lr + .2817188376 * lg + .6299787005 * lb);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s;
  const B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  const C = Math.hypot(A, B);
  let H = Math.atan2(B, A) * 180 / Math.PI;
  if (H < 0) H += 360;
  return { l: L, c: C, h: C < .0005 ? hue : H };
}
function oklchToRgb(L: number, C: number, H: number, a: number): Rgba {
  const A = C * Math.cos(H * Math.PI / 180), B = C * Math.sin(H * Math.PI / 180);
  const l = (L + .3963377774 * A + .2158037573 * B) ** 3;
  const m = (L - .1055613458 * A - .0638541728 * B) ** 3;
  const s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
  return {
    r: clamp(fromLinear(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s)),
    g: clamp(fromLinear(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s)),
    b: clamp(fromLinear(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)),
    a,
  };
}
const byte = (c: number) => Math.round(clamp(c) * 255);
const hex2 = (c: number) => byte(c).toString(16).padStart(2, "0").toUpperCase();

export function toHex(hsva: Hsva) {
  const { r, g, b, a } = hsvToRgb(hsva);
  return `#${hex2(r)}${hex2(g)}${hex2(b)}${a < .999 ? hex2(a) : ""}`;
}
function format(hsva: Hsva, kind: ColorFormat) {
  const rgb = hsvToRgb(hsva);
  const alpha = hsva.a < .999 ? ` / ${Math.round(hsva.a * 100)}%` : "";
  if (kind === "hex") return toHex(hsva);
  if (kind === "rgb") return `rgb(${byte(rgb.r)} ${byte(rgb.g)} ${byte(rgb.b)}${alpha})`;
  if (kind === "hsl") { const { h, s, l } = rgbToHsl(rgb, hsva.h); return `hsl(${Math.round(h) % 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%${alpha})`; }
  const { l, c, h } = rgbToOklch(rgb, hsva.h);
  return `oklch(${round(l * 100, 1)}% ${round(c, 3)} ${round(h, 1) % 360}${alpha})`;
}
const readAlpha = (text?: string) => text === undefined ? 1 : text.endsWith("%") ? clamp(parseFloat(text) / 100) : clamp(parseFloat(text));

/** Reads hex, rgb(), hsl(), and oklch() in modern or comma syntax. Returns null for anything else. */
export function parseColor(input: string, hue = 0): Hsva | null {
  const text = input.trim().toLowerCase();
  let match = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text);
  if (match) {
    let digits = match[1]!;
    if (digits.length <= 4) digits = digits.split("").map(d => d + d).join("");
    const n = (i: number) => parseInt(digits.slice(i, i + 2), 16) / 255;
    return rgbToHsv({ r: n(0), g: n(2), b: n(4), a: digits.length === 8 ? n(6) : 1 }, hue);
  }
  match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/.exec(text);
  if (match) return rgbToHsv({ r: clamp(+match[1]! / 255), g: clamp(+match[2]! / 255), b: clamp(+match[3]! / 255), a: readAlpha(match[4]) }, hue);
  match = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/.exec(text);
  if (match) {
    const h = +match[1]! % 360;
    const next = rgbToHsv(hslToRgb(h, clamp(+match[2]! / 100), clamp(+match[3]! / 100), readAlpha(match[4])), h);
    return { ...next, h };
  }
  match = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(text);
  if (match) {
    const L = match[2] ? +match[1]! / 100 : +match[1]!;
    return rgbToHsv(oklchToRgb(clamp(L), +match[3]!, +match[4]!, readAlpha(match[5])), hue);
  }
  return null;
}

/** WCAG contrast of a color, composited over the background, against that background. */
function contrast(hsva: Hsva, background: Rgba) {
  const fg = hsvToRgb(hsva);
  const mix = (c: number, bg: number) => c * fg.a + bg * (1 - fg.a);
  const lum = (r: number, g: number, b: number) => .2126 * toLinear(r) + .7152 * toLinear(g) + .0722 * toLinear(b);
  const a = lum(mix(fg.r, background.r), mix(fg.g, background.g), mix(fg.b, background.b)), b = lum(background.r, background.g, background.b);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}
const level = (ratio: number) => ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA large" : "Fails";

const formats: ColorFormat[] = ["hex", "rgb", "hsl", "oklch"];
const formatNames: Record<ColorFormat, string> = { hex: "Hex", rgb: "RGB", hsl: "HSL", oklch: "OKLCH" };
type EyeDropperCtor = new () => { open: () => Promise<{ sRGBHex: string }> };
/** Tracks a pointer drag over an element and reports its position as fractions of the element's box. */
function usePad(onMove: (x: number, y: number) => void, onActive: (active: boolean) => void) {
  const pointer = useRef<number | null>(null);
  const read = (event: ReactPointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onMove(clamp((event.clientX - box.left) / box.width), clamp((event.clientY - box.top) / box.height));
  };
  return {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (event.button !== 0 || pointer.current !== null) return;
      pointer.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      onActive(true);
      read(event);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) { if (event.pointerId === pointer.current) read(event); },
    onPointerUp(event: ReactPointerEvent<HTMLElement>) { if (event.pointerId !== pointer.current) return; pointer.current = null; onActive(false); },
    onPointerCancel(event: ReactPointerEvent<HTMLElement>) { if (event.pointerId !== pointer.current) return; pointer.current = null; onActive(false); },
  };
}

/** Arrow keys step by a small amount, Shift by ten, Page keys by ten, Home and End to the ends. */
function stepFor(event: ReactKeyboardEvent, axis: "x" | "y" | "both") {
  const big = event.shiftKey || event.key.startsWith("Page");
  const size = big ? 10 : 1;
  const map: Record<string, [number, number]> = {
    ArrowRight: [size, 0], ArrowLeft: [-size, 0], ArrowUp: axis === "both" ? [0, size] : [size, 0], ArrowDown: axis === "both" ? [0, -size] : [-size, 0],
    PageUp: [10, 0], PageDown: [-10, 0],
  };
  return map[event.key] ?? null;
}
function ColorPicker({value,onValueChange,background}:{value:string,onValueChange:(s:string)=>void,background:string}){
  const defaultValue="#2F6BFF",defaultFormat="hex"
  const [hsva, setHsva] = useState<Hsva>(() => parseColor(value ?? defaultValue) ?? { h: 220, s: .8, v: 1, a: 1 });
  const [synced, setSynced] = useState(value);
  if (value !== undefined && value !== synced) {
    setSynced(value);
    if (value.toUpperCase() !== toHex(hsva)) { const next = parseColor(value, hsva.h); if (next) setHsva(next); }
  }
  const [kind, setKind] = useState<ColorFormat>(defaultFormat);
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const hex = toHex(hsva);
  const rgb = hsvToRgb(hsva);
  const css = `rgb(${byte(rgb.r)} ${byte(rgb.g)} ${byte(rgb.b)} / ${round(hsva.a, 3)})`;
  const opaque = `rgb(${byte(rgb.r)} ${byte(rgb.g)} ${byte(rgb.b)})`;
  const pure = `hsl(${hsva.h} 100% 50%)`;
  const bg = parseColor(background);
  const ratio = contrast(hsva, bg ? hsvToRgb(bg) : { r: 1, g: 1, b: 1, a: 1 });
  const text = format(hsva, kind);

  function commit(next: Hsva) {
    setHsva(next);
    const nextHex = toHex(next);
    if (nextHex !== hex) onValueChange?.(nextHex);
  }
  const [chips,setChips]=useState<string[]>(()=>recalled("swatches")?recalled("swatches").split(",").filter(Boolean):["#212329","#FFFFFF","#FF6157","#FFC548","#13B991","#3866F6","#915EFF"])
  const [manage,setManage]=useState(false)
  function save(next:string[]){setChips(next);remember("swatches",next.join(",")||",")}
  const pad=usePad((s,y)=>commit({...hsva,s,v:1-y}),()=>{})
  const Drop=(window as Window & {EyeDropper?:EyeDropperCtor}).EyeDropper
  function submit(){
    if(draft==null)return
    const next=parseColor(draft,hsva.h)
    if(!next||!Object.values(next).every(Number.isFinite)){setInvalid(true);return}
    commit(next);setDraft(null);setInvalid(false)
  }
  return <>
   <div className="sv" role="slider" tabIndex={0} aria-label="Saturation and brightness" aria-valuenow={round(hsva.s*100)} aria-valuetext={round(hsva.s*100)+"% saturation, "+round(hsva.v*100)+"% brightness"} style={{backgroundColor:pure}} {...pad} onKeyDown={e=>{
    const step=stepFor(e,"both")
    if(step){e.preventDefault();commit({...hsva,s:clamp(hsva.s+step[0]/100),v:clamp(hsva.v+step[1]/100)})}
   }}><i style={{left:hsva.s*100+"%",top:(1-hsva.v)*100+"%",background:opaque}}/></div>
   <div className="tuner"><div className="checkers"><div style={{background:css}}/></div>
    <div className="rails">
     <input type="range" className="hue" min={0} max={360} aria-label="Hue" value={hsva.h} onChange={e=>commit({...hsva,h:+e.target.value})}/>
     <div className="checkers"><input type="range" aria-label="Color opacity" min={0} max={100} style={{background:"linear-gradient(to right,transparent,"+opaque+")"}} value={round(hsva.a*100)} onChange={e=>commit({...hsva,a:+e.target.value/100})}/></div>
    </div>
    {Drop&&<IconBtn label="Pick screen color" onClick={async()=>{try{const result=await new Drop().open();commit(parseColor(result.sRGBHex)!)}catch{}}}><Pipette/></IconBtn>}
   </div>
   <div className="colorentry">
    <select aria-label="Color format" value={kind} onChange={e=>{setKind(e.target.value as ColorFormat);setDraft(null);setInvalid(false)}}>{formats.map(f=><option value={f} key={f}>{formatNames[f]}</option>)}</select>
    <input aria-label="Color value" aria-invalid={invalid} spellCheck={false} value={draft??text} onFocus={e=>e.target.select()} onChange={e=>{setDraft(e.target.value);setInvalid(false)}} onBlur={submit} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();if(e.key==="Escape"){e.stopPropagation();setDraft(null);setInvalid(false)}}}/>
   </div>
   <div className="tinyline">{invalid?<span role="alert">Enter a valid color</span>:<span title="Contrast against the theme background">Text contrast {round(ratio,1)}∶1 · {level(ratio)}</span>}<span>{round(hsva.a*100)}% opacity</span></div>
   <div className="tinyline"><strong>Swatches</strong><button onClick={()=>setManage(!manage)}>{manage?"Done":"Edit"}</button></div>
   <div className="chips">
    {chips.map((c,i)=><button key={c} title={(manage?"Remove ":"Use ")+c} aria-label={(manage?"Remove ":"Use ")+c} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",c)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();const src=e.dataTransfer.getData("text/plain");if(chips.includes(src)){const next=chips.filter(k=>k!==src);next.splice(i,0,src);save(next)}}} style={{background:c}} onClick={()=>manage?save(chips.filter(k=>k!==c)):commit(parseColor(c)!)}>{manage?<X/>:c===hex&&<Check/>}</button>)}
    <IconBtn label="Save color" onClick={()=>save([hex,...chips.filter(c=>c!==hex)].slice(0,7))}><Plus/></IconBtn>
   </div>
  </>
}
// Choose once on opening, so dragging a handle never makes the picker jump.
function preferRight(fill:Fill,box:FillBox|undefined,viewport:{w:number,h:number}|undefined){
  if(!box||!viewport||!box.width||!box.height)return false
  const {left,top,width,height}=box
  const points=axisOf(fill,width,height).map(([x,y])=>[left+x*width,top+y*height])
  const covered=(edge:number)=>points.filter(([x,y])=>x>=edge-28&&x<=edge+328&&Math.abs(y-viewport.h/2)<Math.min(viewport.h/2-42,314)).length
  const l=covered(86),r=covered(viewport.w-318)
  return l===r?left+width/2<viewport.w/2:r<l
}
export function PaintPanel({box,viewport,canvas=false,right,fill:f,change,close,title,dark,pen,gaps,setGaps,clear,begin,canvasAction,canvasLabel}:{box?:FillBox,viewport?:{w:number,h:number},canvas?:boolean,right?:boolean,canvasAction?:()=>void,canvasLabel:string,fill:Fill,change:(f:Fill)=>void,close:()=>void,title:string,dark:boolean,pen:boolean,gaps:boolean,setGaps:(g:boolean)=>void,clear?:()=>void,begin:()=>void}){
 const {wrap,handle,nudge}=usePickerPosition()
 const [dockRight]=useState(()=>preferRight(f,box,viewport))
 const stops=stopsOf(f)
 const first=stops.reduce((a,b)=>b.at<a.at?b:a)
 const [index,select]=useState(()=>stops.indexOf(first))
 const [folded,fold]=useState(false)
 const gradient=f.mode!=="solid"
 const active=stops[index]?index:0
 const axis=box&&box.width>0&&box.height>0&&f.mode==="linear"?box:undefined
 const props={fill:f,change,active,select}
 function recolor(color:string){
   if(!gradient){
     if(pen||!f.stops){change({...f,a:color});return}
     change(withStops(f,stops.map(s=>s===first?{...s,color}:s)))
     return
   }
   change(withStops(f,stops.map((s,i)=>i===active?{...s,color}:s)))
 }
 return <>
 {axis&&<GradientAxis {...props} box={axis} begin={begin}/>}
 <div ref={wrap} className={"paint-wrap"+((right??dockRight)?" on-right":"")+(axis&&folded?" folded":"")} data-menu="" data-paint="" onPointerDownCapture={begin} onKeyDownCapture={begin}>
  <div className="paintpanel popover" role="dialog" aria-label={title}>
   <header {...handle}>
    <button type="button" className="picker-grip" title="Drag to move · Arrow keys to adjust" aria-label="Move color picker" onKeyDown={nudge}>
      <GripVertical aria-hidden="true"/><strong>{title}</strong>
    </button>
    {axis&&<IconBtn label={folded?"Show colors":"Hide colors"} onClick={()=>fold(!folded)}>{folded?<PanelTopOpen/>:<PanelTopClose/>}</IconBtn>}
    {clear&&<IconBtn label="Remove fill" onClick={clear}><Trash2/></IconBtn>}<IconBtn label="Done" onClick={close}><X/></IconBtn></header>
   {!pen&&<>
    <div className="modes">{(["solid","linear","radial"] as const).map(m=><button key={m} aria-pressed={m===f.mode} onClick={()=>{
      select(stops.indexOf(first))
      change({...f,mode:m,...(canvas&&m==="linear"&&!f.axis&&f.mode!=="linear"?{axis:[[.5,.14],[.5,.86]],angle:90}:{})})
    }}>{m}</button>)}</div>
    {gradient&&<GradientStops {...props} canvas={canvas}/>}
    {f.mode==="linear"&&!box&&<div className="gradient-hint">Fill a shape or the canvas to drag the endpoints.</div>}
   </>}
   <ColorPicker key={gradient?active:"solid"} value={gradient?stops[active].color:f.a} background={dark?"#161719":"#fbfbfc"} onValueChange={recolor}/>
   {!pen&&canvasAction&&<label className="switchrow">Close small gaps<input type="checkbox" checked={gaps} onChange={e=>setGaps(e.target.checked)}/></label>}
   {!pen&&canvasAction&&<button className="paper-action" onClick={canvasAction}>{canvasLabel}</button>}
  </div>
 </div>
 </>
}
