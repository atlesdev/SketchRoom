import test from 'node:test'
import assert from 'node:assert/strict'
import {indexSource,copyLayer,editTree,verifySource,reorderTarget,canDrop} from '../lib/developer/source.ts'

const html='<body><main><h1 id="top">A</h1><p>B</p><button>C</button><img src="x"/></main><footer></footer><script>let a="<b>"</script></body>'
const doc=indexSource(html),patches={2:{text:'H & <Q>'},3:{css:{color:"blue"}}}
function edit(id,kind,to){return editTree(doc,patches,id,{kind,to})}
test('reorder in both directions, preserve patches, unrelated script and selection',()=>{
 for(const [dir,id,expected] of [['top',4,'button,h1,p,img'],['up',4,'h1,button,p,img'],['down',3,'h1,button,p,img'],['bottom',2,'p,button,img,h1']]){
  const next=edit(id,'move',reorderTarget(doc,doc.nodes[id],dir))
  assert.equal(next.doc.nodes[1].children.map(i=>next.doc.nodes[i].tag).join(),expected)
  assert.equal(next.doc.nodes[next.picked].tag,doc.nodes[id].tag)
  const source=verifySource(next.doc,next.patches)
  assert.match(source,/<h1 id="top">H &amp; &lt;Q&gt;<\/h1>/)
  assert.match(source,/<p style="color:blue">B<\/p>/)
  assert.ok(source.endsWith(html.slice(html.indexOf('<footer>'))))
 }
})
test('drop inside or beside a group, prevent cycles, void targets and invalid DOM relocation',()=>{
 const a=edit(2,'move',{id:6,side:"inside"})
 assert.equal(a.doc.nodes[a.doc.nodes[a.picked].parent].tag,"footer")
 assert.equal(a.patches[a.picked].text,"H & <Q>")
 assert.ok(!canDrop(doc,1,{id:4,side:"after"}))
 assert.throws(()=>edit(2,'move',{id:5,side:"inside"}))
 assert.throws(()=>edit(1,'move',{id:2,side:"before"}))
 assert.throws(()=>edit(2,'move',{id:3,side:"inside"}))
 assert.throws(()=>editTree(doc,{},0,{kind:'remove'}))
})
test('copy has edited content and new IDs, cut restores original IDs, paste into empty page',()=>{
 const fragment=copyLayer(doc,patches,2)
 const dup=editTree(doc,patches,2,{kind:'insert',to:{id:2,side:'after'},html:fragment})
 assert.match(dup.doc.html,/id="top-copy">H &amp; &lt;Q&gt;/)
 assert.equal(dup.picked,3)
 const cut=editTree(doc,patches,2,{kind:'remove'})
 const result=editTree(cut.doc,cut.patches,1,{kind:'insert',to:{id:1,side:'inside'},html:fragment})
 assert.equal(result.doc.nodes[result.picked].text,'H & <Q>')
 assert.ok(result.doc.html.includes('id="top"'))
 const empty=editTree(indexSource('<p>only</p>'),{},0,{kind:'remove'})
 const restored=editTree(empty.doc,{},0,{kind:'insert',to:{id:0,side:'inside'},html:fragment})
 assert.equal(restored.doc.nodes[1].tag,'h1')
})
test('copy repairs nested label, form and SVG references without modifying existing nodes',()=>{
 const group='<section><label for="a">Name</label><input id="a"/><svg><defs><linearGradient id="g"/></defs><path fill="url(#g)"/></svg></section>'
 const m=indexSource(group)
 const out=editTree(m,{},0,{kind:'insert',to:{id:0,side:'after'},html:copyLayer(m,{},0)})
 assert.ok(out.doc.html.startsWith(group))
 assert.match(out.doc.html,/for="a-copy".*id="a-copy".*id="g-copy".*url\(#g-copy\)/)
})
test('rename is a safe layer label independent of IDs and on-screen text',()=>{
 const one=editTree(doc,patches,2,{kind:'rename',name:'my "Title" <1>'})
 assert.equal(one.doc.nodes[2].name,'my "Title" <1>')
 const two=editTree(one.doc,one.patches,2,{kind:'rename',name:'new_label'})
 assert.equal(two.doc.nodes[2].name,'new_label')
 assert.ok(two.doc.html.includes('<h1 data-sketchroom-name="new_label" id="top">A</h1>'))
})
test('mixed text keeps its edits after deleting or duplicating a nested sibling',()=>{
 const m=indexSource('<p>start <b>bold</b> end</p>')
 const out=editTree(m,{1:{text:'one '},3:{text:' two'}},2,{kind:'remove'})
 assert.equal(verifySource(out.doc,out.patches),'<p>one <!----> two</p>')
 const mix=indexSource('<button>go <b>now</b></button>')
 const a=editTree(mix,{1:{text:'yes'}},2,{kind:'remove'})
 assert.equal(verifySource(a.doc,a.patches),'<button>yes</button>')
})
test('a cut leaves a paste target even when a fragment only has scripts and styles left',()=>{
 const before=indexSource('<style>p{color:red}</style><p>One</p><script>let x=1</script>')
 const html=copyLayer(before,{},0)
 const empty=editTree(before,{},0,{kind:'remove'})
 assert.equal(empty.doc.nodes[0].tag,'body')
 const restored=editTree(empty.doc,{},0,{kind:'insert',to:{id:0,side:'inside'},html})
 assert.equal(restored.doc.html,'<style>p{color:red}</style><body><p>One</p></body><script>let x=1</script>')
})
