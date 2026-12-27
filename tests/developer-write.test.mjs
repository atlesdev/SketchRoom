import {DatabaseSync} from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {applyHTML,deleteHTML,replaceHTML,insertHTML,removeOthers} from '../lib/developer/write.ts'
const id=['person','board','prototype']
const board=id.slice(0,2)
const item=(html,more={})=>JSON.stringify({kind:'html',id:id[2],x:5,y:6,html,...more})
const a=item('<p>original</p>'),b=item('<p>mine</p>'),c=item('<p>theirs</p>')
function fixture(){
 const db=new DatabaseSync(':memory:')
 db.exec('CREATE TABLE boards (owner TEXT,id TEXT,archived INTEGER); CREATE TABLE items (owner TEXT,board TEXT,id TEXT,body TEXT,created INTEGER,PRIMARY KEY(owner,board,id))')
 db.prepare('INSERT INTO boards VALUES(?,?,0)').run(...board)
 const run=(sql,...args)=>db.prepare(sql).run(...args).changes
 const read=()=>db.prepare('SELECT body FROM items').get()?.body
 assert.equal(run(insertHTML,...id,a,12,...board),1)
 return {db,run,read}
}
test('only one tab can apply from an identical base, undo and redo are guarded',()=>{
 const {run,read,db}=fixture()
 assert.equal(run(applyHTML,b,...id,a,...board),1)
 assert.equal(run(applyHTML,c,...id,a,...board),0)
 assert.equal(run(deleteHTML,...id,a),0)
 assert.equal(run(insertHTML,...id,c,42,...board),0)
 assert.equal(run(removeOthers,...board,JSON.stringify([id[2]])),0)
 assert.equal(read(),b)
 assert.equal(run(replaceHTML,a,...id,b),1)
 assert.equal(run(replaceHTML,b,...id,a),1)
 assert.equal(read(),b)
 db.close()
})
test('lock, position, board removal and deletion invalidate pending edits',()=>{
 const {run,read,db}=fixture()
 const moved=item('original',{x:90}),locked=item('original',{locked:true})
 assert.equal(run(replaceHTML,moved,...id,a),1)
 assert.equal(run(applyHTML,b,...id,a,...board),0)
 assert.equal(run(replaceHTML,locked,...id,moved),1)
 assert.equal(run(applyHTML,b,...id,locked,...board),0)
 assert.equal(run(replaceHTML,moved,...id,locked),1)
 db.exec('UPDATE boards SET archived=1')
 assert.equal(run(applyHTML,b,...id,moved,...board),0)
 assert.equal(run(deleteHTML,...id,moved),1)
 assert.equal(run(applyHTML,b,...id,moved,...board),0)
 assert.equal(run(insertHTML,...id,a,12,...board),0)
 assert.equal(read(),undefined)
 db.close()
})
