import test from 'node:test'
import assert from 'node:assert/strict'
import {indexSource,patchSource,instrument,inlineStyle} from '../lib/developer/source.ts'
const raw='<!DOCTYPE html>\n<style>.tag{width:40%}</style><main><button class=tag style=\'color: red; --token:"a;b"; padding:5%\' onclick="openIt()">Go &amp; <b>try</b> it</button><button class=tag>Other</button></main><script>function openIt(){this.value="<b>"}</script>'
const model=indexSource(raw)
test('instrumentation is temporary, with stable IDs and actual nested runs',()=>{
 assert.equal(patchSource(model,{}),raw)
 assert.equal(model.nodes.map(n=>n.tag).join(), 'main,button,#text,b,#text,button')
 assert.equal(model.nodes[2].text,'Go & ')
 assert.equal(model.nodes[4].parent,1)
 assert.ok(instrument(model,'data-test').includes('<button data-test="1" class=tag'))
})
test('edits to a shared class preserve the sibling, unknown CSS and script bytes',()=>{
 const out=patchSource(model,{1:{css:{color:'#123456','padding-left':'12px'}},2:{text:'A & <B> '},3:{text:'new'}})
 assert.ok(out.includes('A &amp; &lt;B&gt; <b>new</b> it'))
 assert.ok(out.endsWith(raw.slice(raw.indexOf('</button>'))))
 const next=indexSource(out)
 assert.match(next.nodes[1].style,/--token:"a;b"; padding:5%/)
 assert.match(next.nodes[1].style,/color:\s*#123456/)
 assert.ok(next.nodes[1].style.endsWith('padding-left:12px'))
 assert.equal(next.nodes[5].text,'Other')
})
test('style changes target a single tag including fragments and unquoted attributes',()=>{
 const m=indexSource('<img alt="a > b" src=x><p style=color:red>100%</p>')
 assert.equal(patchSource(m,{0:{css:{width:'90px'}}}),'<img style="width:90px" alt="a > b" src=x><p style=color:red>100%</p>')
 assert.equal(patchSource(m,{1:{css:{color:'#222'}}}).includes('style="color:#222"'),true)
 assert.throws(()=>inlineStyle(m.nodes[0],{width:'2px;background:url(no)'}))
})
test('mixed text can be emptied without removing its siblings or change listeners',()=>{
 const out=patchSource(model,{2:{text:''},5:{text:' '}})
 assert.ok(out.includes('><b>try</b> it</button><button class=tag> </button>'))
 assert.ok(out.endsWith(raw.slice(raw.indexOf('<script>'))))
})
test('ignore scripts, templates and graphic internals, preserve unicode offsets',()=>{
 const m=indexSource('<aside>⭐️</aside><template><b>Ignore</b></template><svg><path/></svg><h2>OK</h2>')
 assert.equal(m.nodes.map(n=>n.tag).join(),'aside,svg,h2')
 assert.match(patchSource(m,{2:{text:'done'}}),/h2>done<\/h2>$/)
})
test('preserve comments, data URIs, nested tokens and important declarations',()=>{
 const style='background:url(data:image/png;base64,abc); --sample:{x:y; z:q}; /* ; */ color: red ! important'
 const n=indexSource('<div style="'+style+'"></div>').nodes[0]
 assert.equal(inlineStyle(n,{color:'blue'}),'background:url(data:image/png;base64,abc); --sample:{x:y; z:q}; color:blue !important')
 assert.throws(()=>inlineStyle({...n,style:"--x:'unclosed"},{color:'red'}))
 assert.throws(()=>inlineStyle(n,{foo:'blue'}))
})
test('edit-only markers preserve mixed text run positions on either side of a script',()=>{
 const m=indexSource('<div>a<script>console.log(1)</script>b<b>M</b> end</div>')
 const edited=instrument(m,'data-test')
 assert.equal(edited.includes('console'),false)
 assert.deepEqual(indexSource(edited).nodes.map(n=>n.run),m.nodes.map(n=>n.run))
})
