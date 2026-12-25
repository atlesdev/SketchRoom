import {discardUnused,browserOwner,db,sql,list,meta,getView,fail,check,increment,createBoard,addItem,json,bucket,fileKey} from "@/lib/store"
import {isId,validItem,validBox, type Item} from "@/lib/board"
export const dynamic="force-dynamic"
export async function POST(r:Request) {
  try {
    const owner=browserOwner(r)
    check(Number(r.headers.get("content-length")||0)<8000000)
    const a=await r.json() as Record<string,any>
    let id=a.id
    if(a.action==="open"){
      let boards=await list(owner)
      if(!boards.length) {
        await createBoard(owner,"example","Music player",true)
        boards=await list(owner)
      }
      id=boards.find(b=>b.id===id)?.id||boards[0].id
      return json(await getView(owner,id))
    }
    check(isId(id))
    if(a.action==="new"){
      check(id!=="example"&&typeof a.name==="string")
      await createBoard(owner,id,a.name.trim())
      return json(await getView(owner,id))
    }
    const b=await meta(owner,id)
    const current=isId(a.current)?a.current:id
    switch(a.action) {
      case "sync":{
        if(a.revision===b.revision)return json({same:true})
        return json(await getView(owner,id))
      }
      case "rename":{
        check(typeof a.name==="string"&&a.name.trim().length&&a.name.length<=80)
        await db().batch([sql("UPDATE boards SET name=? WHERE owner=? AND id=?",a.name.trim(),owner,id),increment(owner,id)])
        break
      }
      case "icon":{
        const icon=a.icon
        if(typeof icon==="string"&&icon.startsWith("asset:")){
          const key=icon.slice(6)
          check(isId(key)&&await bucket().head(fileKey(owner,key)),"Image unavailable.")
        }else{
          check(icon===null||typeof icon==="string"&&icon.length<=40&&
            new RegExp("^\\p{RGI_Emoji}$","v").test(icon),"Choose a single emoji.")
        }
        await db().batch([sql("UPDATE boards SET icon=? WHERE owner=? AND id=?",icon,owner,id),increment(owner,id)])
        if(b.icon?.startsWith("asset:")&&b.icon!==icon)await discardUnused(owner,[b.icon.slice(6)])
        break
      }
      case "delete":{
        // Keep a blank board when removing the last one, including the sample.
        const [files]=await db().batch<{asset:string|null}>([
          sql(`SELECT json_extract(body,'$.asset') AS asset FROM items WHERE owner=? AND board=?
            UNION SELECT json_extract(context,'$.asset') FROM messages WHERE owner=? AND board=?`,owner,id,owner,id),
          sql("DELETE FROM messages WHERE owner=? AND board=?",owner,id),
          sql("DELETE FROM items WHERE owner=? AND board=?",owner,id),
          sql("DELETE FROM boards WHERE owner=? AND id=?",owner,id),
          sql("INSERT INTO boards(owner,id,name,updated) SELECT ?,?,'Untitled',? WHERE NOT EXISTS (SELECT 1 FROM boards WHERE owner=? AND archived=0)",owner,crypto.randomUUID(),Date.now(),owner)
        ])
        await discardUnused(owner,[b.preview,b.icon?.startsWith("asset:")?b.icon.slice(6):null,...files.results.map(row=>row.asset)])
        const boards=await list(owner)
        const next=boards.find(board=>board.id===current)??boards[0]
        return json(await getView(owner,next.id))
      }
      case "edit":{
        const up:Item[]=a.up,del:string[]=a.del
        check(Array.isArray(up)&&Array.isArray(del)&&up.length+del.length<=2000&&del.every(isId)&&up.every(validItem))
        const now=Date.now(),ops=up.map(i=>addItem(owner,id,i,now,true))
        if(del.length)ops.push(sql("DELETE FROM items WHERE owner=? AND board=? AND id IN (SELECT value FROM json_each(?))",owner,id,JSON.stringify(del)))
        const result=await db().batch([...ops,increment(owner,id),sql("SELECT revision FROM boards WHERE owner=? AND id=?",owner,id)])
        return json({revision:(result[result.length-1].results[0] as {revision:number}).revision})
      }
      case "ask":{
        const c=a.context
        check(isId(a.mid)&&typeof a.message==='string'&&a.message.trim()&&a.message.length<=6000)
        check(validBox(c)&&Array.isArray(c.ids)&&c.ids.every(isId)&&c.ids.length<=3000&&['Board','Selection','View'].includes(c.mode)&&isId(c.asset))
        await db().batch([sql("INSERT OR IGNORE INTO messages(owner,board,id,role,message,created,context) VALUES (?,?,?,'user',?,?,?)",owner,id,a.mid,a.message.trim(),Date.now(),JSON.stringify(c)),increment(owner,id)])
        break
      }
      case "cancel":{
        check(isId(a.mid))
        await db().batch([sql("UPDATE messages SET answered=2 WHERE owner=? AND board=? AND id=? AND role='user' AND answered=0",owner,id,a.mid),increment(owner,id)])
        break
      }
      case "preview":{
        check(isId(a.asset))
        const res=await sql("UPDATE boards SET preview=?,previewRevision=? WHERE owner=? AND id=? AND revision=?",a.asset,a.revision,owner,id,a.revision).run()
        if(res.meta.changes&&b.preview&&b.preview!==a.asset&&b.previewRevision!==a.revision) {
          // Discard old automatic previews only. Request snapshots are independent.
          if(!await sql("SELECT id FROM messages WHERE owner=? AND json_extract(context,'$.asset')=? LIMIT 1",owner,b.preview).first())await bucket().delete(fileKey(owner,b.preview))
        }
        return json({saved:!!res.meta.changes})
      }
      default:check(false)
    }
    return json(await getView(owner,a.action==="rename"||a.action==="icon"?current:id))
  }catch(e){return fail(e)}
}
