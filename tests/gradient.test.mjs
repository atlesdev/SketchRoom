// node --experimental-strip-types --test tests/gradient.test.mjs
import test from "node:test"
import assert from "node:assert/strict"
import {validItem} from "../lib/board.ts"
import {axisOf,paintFill,sample,stopsOf,withStops} from "../lib/gradient.ts"

const legacy={a:"#FFD000",b:"#FF0000",angle:35,mode:"linear"}
const item={kind:"rect",id:"test",x:0,y:0,w:345,h:60,fill:legacy}

test("legacy angles preserve their projected length on a non-square shape",()=>{
  assert.ok(validItem(item))
  for(const angle of [0,35,90,125,180,270,345]){
    const rad=angle*Math.PI/180,x=Math.cos(rad),y=Math.sin(rad)
    const d=(Math.abs(x*345)+Math.abs(y*60))/2
    const actual=axisOf({...legacy,angle},345,60).flat().map((n,i)=>n*(i%2?60:345))
    const expected=[172.5-d*x,30-d*y,172.5+d*x,30+d*y]
    actual.forEach((n,i)=>assert.ok(Math.abs(n-expected[i])<1e-10))
  }
})

test("inserting between stops samples color and opacity",()=>{
  assert.equal(sample(stopsOf(legacy),.5),"#FF6800")
  assert.equal(sample([{color:"#00000000",at:0},{color:"#FFFFFF",at:1}],.5),"#80808080")
})

test("off-shape axes scale with the shape and crossed stops render in order",()=>{
  const fill=withStops({...legacy,axis:[[-.5,.3],[1.5,.7]]},[
    {at:.98,color:"#FF0000"},{at:.16,color:"#FF9900"},{at:.5,color:"#FF5500"}
  ])
  assert.ok(validItem({...item,fill}))
  assert.equal(fill.a,"#FF9900")
  assert.equal(sample(fill.stops,.33),"#FF7700")
  const calls=[]
  const ctx={createLinearGradient(...args){calls.push(args);return this},addColorStop(...args){calls.push(args)}}
  paintFill(ctx,fill,300,100)
  assert.deepEqual(calls,[[-150,30,450,70],[.16,"#FF9900"],[.5,"#FF5500"],[.98,"#FF0000"]])
  assert.equal(fill.stops[0].at,.98)
})

test("the board rejects invalid axes and stops before drawing",()=>{
  for(const invalid of [{axis:[[0,0],[0,0]]},{axis:[[0,1],[Infinity,0]]},{stops:[]},
    {stops:[{at:2,color:"#111111"},{at:.2,color:"#123456"}]}]){
    assert.ok(!validItem({...item,fill:{...legacy,...invalid}}))
  }
})
