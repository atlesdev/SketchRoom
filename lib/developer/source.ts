import {parse,parseFragment, type DefaultTreeAdapterTypes as Tree} from "parse5"


type Span={startOffset:number,endOffset:number}
export type Layer={
 id:number;parent:number;depth:number;tag:string;name:string;children:number[]
 range:Span;contentEnd?:number;nameRange?:Span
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
   const node:Layer={id:nodes.length,tag,name:attr("data-sketchroom-name")||label(name)||tag,parent,depth,children:[],style:attr("style"),styleRange:loc.attrs?.style,at,
    range:{startOffset:loc.startOffset,endOffset:loc.endOffset},contentEnd:loc.endTag?.startOffset??(tag==="body"?loc.endOffset:undefined),nameRange:loc.attrs?.["data-sketchroom-name"]}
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
    add({id:nodes.length,tag:"#text",name:n.value.trim().slice(0,48),parent:next,depth,children:[],style:"",at:-1,run,range:n.sourceCodeLocation,text:n.value,textRange:n.sourceCodeLocation})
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
export function patchSource(m:Doc,patches:Patches,within?:Span){
 const cuts:Cut[]=[]
 for(const [id,edit] of Object.entries(patches)){
  const n=m.nodes[Number(id)]
  if(!n)throw Error("Layer changed. Reopen the preview.")
  if(within&&(n.range.startOffset<within.startOffset||n.range.endOffset>within.endOffset))continue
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
 if(within){
  const {startOffset:start,endOffset:end}=within
  return splice(m.html.slice(start,end),cuts.map(([a,b,s])=>[a-start,b-start,s]))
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

// Structural operations splice the author's source, never the instrumented iframe.
// Re-index after each operation so subsequent patches still belong to the same nodes.
export type DropSide="before"|"inside"|"after"
export type Destination={id:number;side:DropSide}
export type Reorder="top"|"up"|"down"|"bottom"
export type TreeAction={kind:"remove"}|{kind:"rename";name:string}|{kind:"move";to:Destination}|{kind:"insert";to:Destination;html:string}
const quoted=(s:string)=>esc(s).replaceAll('"',"&quot;")
const restricted=new Set("img input area source base link br col hr meta param wbr track iframe object embed picture canvas video audio select textarea svg math".split(" "))
export const movable=(n?:Layer)=>!!n&&n.tag!=="body"
export const acceptsChildren=(n?:Layer)=>!!n&&n.contentEnd!==undefined&&!restricted.has(n.tag)
export function siblings(doc:Doc,n:Layer){
 return doc.nodes[n.parent]?.children??doc.nodes.filter(x=>x.parent===-1).map(x=>x.id)
}
export function reorderTarget(doc:Doc,n:Layer,how:Reorder):Destination|undefined{
 const list=siblings(doc,n),pos=list.indexOf(n.id)
 const i=how==="top"?0:how==="bottom"?list.length-1:pos+(how==="up"?-1:1)
 if(!movable(n)||i===pos||list[i]===undefined)return
 return {id:list[i],side:i<pos?"before":"after"}
}
export function canDrop(doc:Doc,from:number,to:Destination){
 const n=doc.nodes[from],dest=doc.nodes[to.id]
 if(!dest||!movable(n)||from===to.id)return false
 if(to.side==="inside"?!acceptsChildren(dest):!movable(dest))return false
 for(let p=dest.parent;p>=0;p=doc.nodes[p].parent)if(p===from)return false
 return true
}
export function copyLayer(doc:Doc,patches:Patches,id:number){
 const n=doc.nodes[id]
 if(!movable(n))throw Error("Choose a layer inside the page.")
 const html=patchSource(doc,patches,n.range)
 return n.run===undefined?html:"<span>"+html+"</span>"
}

// Preserve existing IDs on cut/paste. Only remap collisions in a copied subtree,
// including form labels, ARIA relationships and SVG paint references.
function uniqueCopy(html:string,source:string){
 type Attr={name:string,value:string,range:Span}
 function attributes(s:string,whole=false){
  const out:Attr[]=[]
  function scan(nodes:Tree.ChildNode[]){
   for(const el of nodes)if("tagName" in el){
    for(const a of el.attrs){
     const name=a.prefix?a.prefix+":"+a.name:a.name
     const range=el.sourceCodeLocation?.attrs?.[name.toLowerCase()]
     if(range)out.push({name,value:a.value,range})
    }
    scan(el.childNodes)
   }
  }
  if(whole)scan(parse(s,{sourceCodeLocationInfo:true}).childNodes)
  else scan(parseFragment(s,{sourceCodeLocationInfo:true}).childNodes)
  return out
 }
 const attrs=attributes(html)
 if(!attrs.some(a=>a.name==="id"))return html
 const taken=new Set(attributes(source,true).filter(a=>a.name==="id").map(a=>a.value))
 const rename=new Map<string,string>()
 for(const {name,value} of attrs){
  if(name!=="id"||!value||!taken.has(value))continue
  let fresh=value+"-copy",i=2
  while(taken.has(fresh)||attrs.some(a=>a.name==="id"&&a.value===fresh))fresh=value+"-copy-"+i++
  taken.add(fresh);rename.set(value,fresh)
 }
 const cuts:Cut[]=[]
 for(const {name,value,range} of attrs){
  let updated=value
  if(/^(id|for|list|form|headers|aria-(labelledby|describedby|controls|owns|activedescendant|details|errormessage|flowto))$/.test(name))
   updated=value.replace(/\S+/g,key=>rename.get(key)??key)
  else if((name==="href"||name==="xlink:href")&&value[0]==="#"&&rename.has(value.slice(1)))
   updated="#"+rename.get(value.slice(1))
  else if(/^(style|fill|stroke|clip-path|filter|mask|marker-start|marker-mid|marker-end)$/.test(name))
   updated=value.replace(/url\(\s*(["']?)#([^"')\s]+)\1\s*\)/gi,(match,q,k)=>rename.has(k)?"url("+q+"#"+rename.get(k)+q+")":match)
  if(value!==updated)cuts.push([range.startOffset,range.endOffset,name+'="'+quoted(updated)+'"'])
 }
 return splice(html,cuts)
}

export function editTree(doc:Doc,patches:Patches,id:number,action:TreeAction){
 const n=doc.nodes[id],out=action.kind==="remove"||action.kind==="move",moving=action.kind==="move"
 const dest="to" in action?doc.nodes[action.to.id]:undefined
 if(action.kind!=="insert"&&!n||out&&!movable(n))throw Error("Choose a layer inside the page.")
 const invalid=()=>Error("That placement would change the HTML structure. Try another parent or position.")
 if(moving&&!canDrop(doc,id,action.to))throw invalid()
 const raw=doc.html
 let start=0,end=0,replacement="",insert=-1,part="",parent=-1
 if(out){
  start=n.range.startOffset;end=n.range.endOffset
  if(end<=start)throw invalid()
  // A document with an implicit body still needs a paste target after its
  // final visible root was cut, even when scripts and styles remain.
  if(!moving&&n.parent<0&&doc.nodes.every(row=>row.parent>=0||row===n))replacement="<body></body>"
  // Keep neighboring mixed-text runs independently selectable after a removal.
  const list=siblings(doc,n),i=list.indexOf(id)
  if(doc.nodes[list[i-1]]?.run!==undefined&&doc.nodes[list[i+1]]?.run!==undefined)replacement="<!---->"
 }else if(action.kind==="rename"){
  const name=action.name.trim().slice(0,80)
  if(!name||name===n.name)return
  if(n.run!==undefined){
   start=n.range.startOffset;end=n.range.endOffset
   replacement='<span data-sketchroom-name="'+quoted(name)+'">'+raw.slice(start,end)+'</span>'
  }else{
   start=n.nameRange?.startOffset??n.at;end=n.nameRange?.endOffset??start
   replacement=(n.nameRange?"":" ")+'data-sketchroom-name="'+quoted(name)+'"'
  }
 }
 const delta=replacement.length-(end-start)
 const without=raw.slice(0,start)+replacement+raw.slice(end)
 const shifted=(p:number)=>p>=end?p+delta:p
 if("to" in action){
  const side=action.to.side
  if(!dest||side==="inside"&&!acceptsChildren(dest)||side!=="inside"&&!movable(dest))throw invalid()
  parent=side==="inside"?dest.id:dest.parent
  const place=side==="inside"?dest.contentEnd!:side==="before"?dest.range.startOffset:dest.range.endOffset
  if(moving&&(place===start||place===end)&&parent===n.parent)return
  if(moving&&place>start&&place<end)throw invalid()
  insert=shifted(place)
  part=moving?raw.slice(start,end):uniqueCopy(action.html,without)
  if(moving&&n.run!==undefined)part="<span>"+part+"</span>"
 }
 const result=insert<0?without:without.slice(0,insert)+part+without.slice(insert)
 if(raw===result)return
 if(result.length>350000)throw Error("That copy is too large for one preview.")
 const next=indexSource(result||"<body></body>"),byStart=new Map(next.nodes.map(node=>[node.range.startOffset,node]))
 const mapping=new Map<number,number>(),edits:Patches={}
 let selection=-1
 const inserted=byStart.get(insert)
 // For each untouched source offset, account for the removal and the insertion.
 for(const node of doc.nodes){
  let at=node.range.startOffset
  if(out&&at>=start&&at<end){
   if(!moving)continue
   at=insert+at-start
  }else if(!(node===n&&action.kind==="rename"&&n.run!==undefined)){
   at=shifted(at)
   if(insert>=0&&at>=insert)at+=part.length
  }
  const match=byStart.get(at)
  const wrapped=node===n&&n.run!==undefined&&(moving||action.kind==="rename")
  // The only text of a formerly mixed element becomes its parent's own text.
  if(!match&&node.run!==undefined){
   const p=next.nodes[mapping.get(node.parent)??-1]
   if(p?.textRange?.startOffset===at){mapping.set(node.id,p.id);continue}
  }
  if(!match||match.tag!==(wrapped?"span":node.tag))throw invalid()
  mapping.set(node.id,match.id)
 }
 for(const [old,key] of mapping){
  const before=doc.nodes[old],after=next.nodes[key]
  if(before.run===undefined&&!(moving&&old===id)&&after.parent!==(mapping.get(before.parent)??-1))throw invalid()
  const patch=patches[old]
  if(patch){
   if(patch.text!==undefined&&!after.textRange){
    const run=after.children.map(i=>next.nodes[i]).find(c=>c.run!==undefined)
    if(!run)throw invalid()
    edits[run.id]={text:patch.text}
    if(patch.css)edits[key]={css:patch.css}
   }else edits[key]={...edits[key],...patch}
  }
 }
 if("to" in action){
  if(!inserted||inserted.parent!==(mapping.get(parent)??-1))throw invalid()
  selection=inserted.id
 }else if(action.kind==="rename")selection=mapping.get(id)??-1
 else{
  const list=siblings(doc,n),pos=list.indexOf(id)
  selection=mapping.get(list[pos+1]??list[pos-1]??n.parent)??-1
 }
 verifySource(next,edits)
 return {doc:next,patches:edits,picked:selection,mapping}
}
