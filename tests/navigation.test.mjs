import test from 'node:test'
import assert from 'node:assert/strict'
import {around,contacts,wheelMotion} from '../lib/developer/camera.ts'
import {motionScript} from '../lib/developer/frame-motion.ts'
import {runInNewContext} from 'node:vm'

const center={x:500,y:440}
const point=(p,c)=>[(p.x-center.x-c.dx)/c.zoom,(p.y-center.y-c.dy)/c.zoom]
function same(a,b){a.forEach((n,i)=>assert.ok(Math.abs(n-b[i])<1e-6))}
test('zoom preserves the point under the cursor through limits and reversal',()=>{
 let c={zoom:1,dx:34,dy:-22}
 const p={x:809,y:151}
 for(const dy of [-12,-25,10,-600,-300,-300,-300,350,410,700,600,400,320]){
  const before=point(p,c)
  c=around(c,center,wheelMotion(p,0,dy,true,0))
  assert.ok(c.zoom>=.1&&c.zoom<=16)
  same(point(p,c),before)
 }
})
test('touch pinch stays anchored when starting inside and outside a transformed frame',()=>{
 const fingers=contacts(),c={zoom:2,dx:16,dy:50}
 const input=(source,phase,x,screen)=>fingers.update(source,{id:0,phase,x,y:240,sx:screen,sy:300})
 input('host','start',100,150)
 input('frame','start',200,250)
 const step=input('frame','move',100,350)
 assert.equal(step.factor,2)
 const next=around(c,center,step)
 assert.equal(next.zoom,4)
 same(point({x:100,y:240},c),point({x:100,y:240},next))
 input('host','end',100,150)
 assert.equal(input('frame','move',700,420),undefined)
 fingers.clear()
 assert.equal(fingers.count(),0)
})
test('frame keeps normal scrolling interactive but captures trackpad and WebKit pinch in Edit and Preview',()=>{
 for(const edit of [true,false]){
  const hooks={},out=[],parent={}
  runInNewContext(motionScript(edit),{parent,addEventListener:(k,listener)=>{hooks[k]=listener},document:{documentElement:{scrollHeight:1200}},Element:class {},innerHeight:600,innerWidth:400})
  hooks.message({source:parent,data:'sketchroom:motion',ports:[{postMessage:m=>out.push(m)}],stopImmediatePropagation(){}})
  let stopped=0
  const e={isTrusted:true,clientX:123,clientY:320,deltaX:3,deltaY:12,deltaMode:0,preventDefault:()=>stopped++}
  hooks.wheel({...e,isTrusted:false,ctrlKey:true});assert.equal(out.length,0)
  hooks.wheel(e)
  assert.equal(stopped,0)
  hooks.wheel({...e,ctrlKey:true})
  assert.equal(stopped,1);assert.equal(out[0].kind,"wheel")
  hooks.gesturestart({...e,scale:1})
  hooks.gesturechange({...e,scale:1.4})
  hooks.gesturechange({...e,scale:2.8})
  hooks.gestureend(e)
  assert.deepEqual(out.map(m=>m.factor),[undefined,1.4,2])
  const touches=[{identifier:0,clientX:12,clientY:34,screenX:100,screenY:200},{identifier:1,clientX:80,clientY:150,screenX:178,screenY:316}]
  hooks.touchstart({...e,cancelable:true,touches,changedTouches:touches})
  hooks.touchmove({...e,cancelable:true,touches,changedTouches:touches.slice(1)})
  hooks.touchend({...e,cancelable:true,touches:[],changedTouches:touches})
  assert.deepEqual(out.slice(-5).map(m=>m.phase),['start','start','move','end','end'])
  assert.equal(stopped,8)
 }
})
test('smooth scrolling pans without a zoom modifier',()=>{
 const at={x:215,y:324}
 const after=around({zoom:3,dx:30,dy:60},center,wheelMotion(at,-6,12,false,0))
 assert.deepEqual(after,{zoom:3,dx:36,dy:48})
})
