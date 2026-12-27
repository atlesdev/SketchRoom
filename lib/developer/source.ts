import {parse, type DefaultTreeAdapterTypes as Tree} from "parse5"


type Span={startOffset:number,endOffset:number}
export type Layer={
 id:number;parent:number;depth:number;tag:string;name:string;children:number[]
 at:number;style:string;styleRange?:Span;text?:string;textRange?:Span;run?:number
}
export type Doc={html:string;nodes:Layer[];omit:Span[];scripted:boolean}
export type Change={css?:Record<string,string>;text?:string}
export type Patches=Record<number,Change>
type Cut=[number,number,string]

const ignored=new Set("head title meta base link script style template noscript iframe object embed canvas svg video audio textarea select option datalist picture math noembed noframes xmp plaintext".split(" "))
const hidden=new Set("head title meta base link script style template noscript option datalist noembed noframes xmp plaintext".split(" "))
const tags:Record<string,string>={p:"Paragraph",div:"Group",span:"Text",strong:"Bold",a:"Link",img:"Image",svg:"Graphic",main:"Main",body:"Page",nav:"Navigation",li:"List item",ul:"List",ol:"List",br:"Break",hr:"Divider",h1:"Heading",h2:"Heading",h3:"Heading",h4:"Heading",h5:"Heading",h6:"Heading"}
const label=(s:string)=>s.replace(/[_-]+/g," ").replace(/\s+/g," ").trim().slice(0,46).replace(/^./,c=>c.toUpperCase())
const isText=(n:Tree.ChildNode):n is Tree.TextNode=>n.nodeName==="#text"
export function indexSource(html:string):Doc{
 const doc=parse(html,{sourceCodeLocationInfo:true})
 const nodes:Layer[]=[],omit:Span[]=[],seen=new Set<number>()
 let scripted=false
 const add=(node:Layer)=>{
  nodes.push(node)
  if(node.parent>=0)nodes[node.parent].children.push(node.id)
  return node.id
 }
 function visit(e:Tree.Element,parent:number,depth:number,skip=false){
  const tag=e.tagName,loc=e.sourceCodeLocation
  if(tag==="script")scripted=true
  if(loc&&["meta","base","script"].includes(tag)){omit.push(loc);return}
  const attr=(key:string)=>e.attrs.find(a=>a.name===key)?.value||""
  const hide=skip||hidden.has(tag)||attr("type")==="hidden"
  let next=parent
  if(!hide&&tag!=="html"&&loc?.startTag&&!seen.has(loc.startOffset)){
   seen.add(loc.startOffset)
   const at=loc.startOffset+1+tag.length
   if(html.slice(loc.startOffset+1,at).toLowerCase()!==tag)return
   const name=attr("data-kind")||attr("aria-label")||attr("id")||attr("alt")||attr("class").split(/\s+/).find(v=>/^[a-z][\w-]{1,28}$/i.test(v))||tags[tag]||tag
   const node:Layer={id:nodes.length,tag,name:label(name)||tag,parent,depth,children:[],style:attr("style"),styleRange:loc.attrs?.style,at}
   next=add(node)
   depth++
   const unique=e.childNodes.length===1&&isText(e.childNodes[0])?e.childNodes[0]:null
   if(!ignored.has(tag)&&unique?.sourceCodeLocation){
    node.text=unique.value;node.textRange=unique.sourceCodeLocation
   }else if(!e.childNodes.length&&loc.endTag&&loc.startTag.endOffset===loc.endTag.startOffset&&/^(h[1-6]|p|span|button|a|label|strong|small|em|b|li|div)$/.test(tag)){
    node.text="";node.textRange={startOffset:loc.endTag.startOffset,endOffset:loc.endTag.startOffset}
   }
  }
  const descendantsHidden=hide||ignored.has(tag)&&tag!=="picture"
  if(descendantsHidden&&tag!=="head")return
  e.childNodes.forEach((n,run)=>{
   if("tagName" in n)visit(n,next,depth,descendantsHidden)
   else if(!descendantsHidden&&next>=0&&nodes[next].text===undefined&&isText(n)&&n.value.trim()&&n.sourceCodeLocation){
    add({id:nodes.length,tag:"#text",name:n.value.trim().slice(0,48),parent:next,depth,children:[],style:"",at:-1,run,text:n.value,textRange:n.sourceCodeLocation})
   }
  })
 }
 for(const n of doc.childNodes)if("tagName" in n)visit(n,-1,0)
 return {html,nodes,omit,scripted}
}

function splice(html:string,cuts:Cut[]){
 const pieces:string[]=[]
 let last=0
 for(const [from,to,part] of cuts.sort((a,b)=>a[0]-b[0])){
  if(from<last||to<from||to>html.length)throw Error("Overlapping source ranges. Use Edit HTML for this element.")
  pieces.push(html.slice(last,from),part)
  last=to
 }
 return pieces.join("")+html.slice(last)
}
export function instrument(m:Doc,marker:string){
 const cuts:Cut[]=m.omit.map(r=>[r.startOffset,r.endOffset,"<!---->"])
 for(const n of m.nodes)if(n.at>=0)cuts.push([n.at,n.at,' '+marker+'="'+n.id+'"'])
 return splice(m.html,cuts)
}
const esc=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
export const properties=("color background-color opacity border-radius border-top-left-radius border-top-right-radius border-bottom-right-radius border-bottom-left-radius border-color border-style border-width box-shadow font-family font-size line-height font-weight text-align letter-spacing width height padding-top padding-right padding-bottom padding-left margin-top margin-bottom margin-left margin-right gap align-items justify-content object-fit object-position").split(" ")
// Tokenize only top-level declaration boundaries. Quoted values, data URLs,
// comments and custom properties can all contain semicolons. Keep unedited
// declarations verbatim and refuse ambiguous or unbalanced input.
function declarations(raw:string){
 const out:string[]=[],stack:string[]=[]
 let quote="",start=0
 for(let i=0;i<raw.length;i++){
  const c=raw[i]
  if(c==="\\"){i++;if(i>=raw.length)throw Error("Incomplete escape");continue}
  if(quote){if(c===quote)quote="";continue}
  if(c==='"'||c==="'"){quote=c;continue}
  if(c==="/"&&raw[i+1]==="*"){
   const end=raw.indexOf("*/",i+2)
   if(end<0)throw Error("Incomplete comment")
   i=end+1;continue
  }
  const open="([{".indexOf(c)
  if(open>=0)stack.push(")]}"[open])
  else if(")]}".includes(c)&&c!==stack.pop())throw Error("Unbalanced style")
  else if(c===";"&&!stack.length){out.push(raw.slice(start,i));start=i+1}
 }
 if(stack.length||quote)throw Error("Unbalanced style")
 out.push(raw.slice(start))
 return out
}
export function inlineStyle(n:Layer,css:Record<string,string>){
 if(!Object.keys(css).length)return n.style
 if(n.at<0)throw Error("Select the parent to change its style.")
 const additions:string[]=[],important=new Set<string>()
 const untouched=declarations(n.style).filter(part=>{
  const plain=part.replace(/\/\*[\s\S]*?\*\//g,"")
  const colon=plain.indexOf(":")
  if(colon<0)return !!part.trim()
  const prop=plain.slice(0,colon).trim().toLowerCase()
  if(!Object.hasOwn(css,prop))return true
  if(/!\s*important\s*$/i.test(plain))important.add(prop)
  return false
 }).join(";").trim()
 for(const [prop,value] of Object.entries(css)){
  if(!properties.includes(prop)||!value||value.length>200||/[;{}!\\<>]|url\s*\(|\/\*/i.test(value))throw Error("Unsupported style.")
  declarations(value)
  additions.push(prop+":"+value+(important.has(prop)?" !important":""))
 }
 return [untouched,...additions].filter(Boolean).join("; ")
}
export function patchSource(m:Doc,patches:Patches){
 const cuts:Cut[]=[]
 for(const [id,edit] of Object.entries(patches)){
  const n=m.nodes[Number(id)]
  if(!n)throw Error("Layer changed. Reopen the preview.")
  if(edit.css&&Object.keys(edit.css).length){
   const attr='style="'+esc(inlineStyle(n,edit.css)).replaceAll('"',"&quot;")+'"'
   const r=n.styleRange
   cuts.push(r?[r.startOffset,r.endOffset,attr]:[n.at,n.at," "+attr])
  }
  if(edit.text!==undefined){
   const r=n.textRange
   if(!r)throw Error("Choose a text layer.")
   cuts.push([r.startOffset,r.endOffset,esc(edit.text)])
  }
 }
 return splice(m.html,cuts)
}
export function verifySource(m:Doc,patches:Patches){
 const html=patchSource(m,patches),check=indexSource(html)
 const elements=m.nodes.filter(n=>n.at>=0),next=check.nodes.filter(n=>n.at>=0)
 if(elements.length!==next.length||elements.some((n,i)=>n.tag!==next[i].tag))throw Error("The document structure changed. Review the HTML before applying.")
 elements.forEach((n,i)=>{
  const edit=patches[n.id]
  if(edit?.css&&inlineStyle(n,edit.css)!==next[i].style)throw Error("Could not preserve this inline style.")
 })
 return html
}
