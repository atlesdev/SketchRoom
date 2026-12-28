import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {boardPress,holdDelay,menuPosition,toned} from '../lib/board-menu.ts'

test("a hold opens once, including native contextmenu, while taps and scrolling cancel",t=>{
  t.mock.timers.enable({apis:["setTimeout"]})
  let count=0
  const start=()=>boardPress(15,20,()=>count++)
  const tap=start()
  t.mock.timers.tick(100)
  tap.cancel()
  const scroll=start()
  scroll.move(16,34)
  t.mock.timers.tick(holdDelay)
  assert.equal(count,0)
  const hold=start()
  hold.move(18,20)
  t.mock.timers.tick(holdDelay-1)
  assert.equal(count,0)
  t.mock.timers.tick(1)
  hold.open()
  assert.equal(count,1)
  assert.ok(hold.opened)
  const early=start()
  early.open()
  t.mock.timers.tick(holdDelay)
  assert.ok(early.opened)
  assert.equal(count,2)
})

test("menu, confirmation and picker fit phones, tablets and reduced keyboard viewports",()=>{
  for(const [width,height,top] of [[320,568,0],[390,271,100],[844,320,20],[768,1024,0],[1366,900,0]]){
    for(const [w,h] of [[184,140],[268,156],[370,389]]){
      for(const y of [20,260,height-48]){
        const W=Math.min(width-16,w),H=Math.min(height-16,h)
        const p=menuPosition({left:20,top:y,width:250,height:38},{left:0,top,width,height},W,H,y!==20)
        assert.ok(p.left>=8&&p.top>=top+8&&p.left+W<=width-8&&p.top+H<=top+height-8)
      }
    }
  }
})

test("each picker option and tone is one valid emoji",()=>{
  const groups=JSON.parse(readFileSync(new URL('../lib/emoji-data.json',import.meta.url)))
  const rows=Object.values(groups).flat(),emoji=/^\p{RGI_Emoji}$/v
  assert.equal(toned(rows.find(r=>r[0]==='👋'),'🏾'),'👋🏾')
  for(const row of rows)for(const tone of ['','🏻','🏼','🏽','🏾','🏿'])assert.match(toned(row,tone),emoji)
})
