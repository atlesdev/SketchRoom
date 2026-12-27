import {env} from "cloudflare:workers"
import {demoItems, isId, type Board, type Item,type Chat} from "./board"
export const db=()=>env.DB!
export const bucket=()=>env.BUCKET!
export const sql=(q:string,...args:unknown[])=>db().prepare(q).bind(...args)
export const json=(d:unknown,status=200)=>Response.json(d,{status,headers:{"Cache-Control":"private, no-store"}})
export class InputError extends Error {}
export function check(a:unknown,msg="Invalid board data"):asserts a {if(!a)throw new InputError(msg)}
export function ownerOf(r:Request) {
  const owner=r.headers.get("oai-authenticated-user-id") || (process.env.NODE_ENV==="development"?"dev-preview":"")
  check(owner,"Sign in to Sketchroom to continue.")
  return owner
}
export function browserOwner(r:Request) {
  const origin=r.headers.get("origin")
  if(r.method!=="GET")check(r.headers.get("x-sketchroom")==="1"&&(!origin||new URL(origin).host===new URL(r.url).host||r.headers.get("sec-fetch-site")==="same-origin"),"Use this board directly.")
  return ownerOf(r)
}
export function fail(e:unknown) {
  if(e instanceof InputError)return json({error:e.message},400)
  console.error(e instanceof Error?e.name+': '+e.message:'Board error')
  return json({error:"Couldn’t reach your board. Please try again."},503)
}
export const fileKey=(owner:string,id:string)=>"files/"+encodeURIComponent(owner)+"/"+id
export type BoardRow=Board & {preview?:string,previewRevision?:number}
export async function list(owner:string) {
  return (await sql("SELECT id,name,icon,revision,updated FROM boards WHERE owner=? AND archived=0 ORDER BY updated DESC",owner).all<Board>()).results
}
export async function meta(owner:string,id:string) {
  check(isId(id))
  const b=await sql("SELECT id,name,icon,revision,updated,preview,previewRevision FROM boards WHERE owner=? AND id=? AND archived=0",owner,id).first<BoardRow>()
  check(b,"Board unavailable.")
  return b
}
export async function readItems(owner:string,board:string) {
  const rows=(await sql("SELECT body FROM items WHERE owner=? AND board=? ORDER BY created,rowid",owner,board).all<{body:string}>()).results
  return rows.map(r=>JSON.parse(r.body) as Item)
}
export function chatOf(r:Record<string,unknown>):Chat {
  const {id,role,message,context,target,created,answered,replyTo}=r
  return {id,role,message,context:context?JSON.parse(String(context)):undefined,target,created,answered,replyTo} as Chat
}
export async function messages(owner:string,board:string) {
  const rows=(await sql("SELECT * FROM messages WHERE owner=? AND board=? ORDER BY created DESC,rowid DESC LIMIT 180",owner,board).all()).results
  return rows.reverse().map(chatOf)
}
export function addItem(owner:string,board:string,i:Item,time:number,update=false) {
  return sql("INSERT OR IGNORE INTO items(owner,board,id,body,created) VALUES(?,?,?,?,?)"+(update?" ON CONFLICT(owner,board,id) DO UPDATE SET body=excluded.body WHERE json_extract(items.body,'$.kind')!='html'":""),owner,board,i.id,JSON.stringify(i),time)
}
export const increment=(owner:string,board:string)=>sql("UPDATE boards SET revision=revision+1,updated=? WHERE owner=? AND id=?",Date.now(),owner,board)
export async function createBoard(owner:string,id:string,name:string,sample=false) {
  check(isId(id)&&name.length>0&&name.length<=80)
  const now=Date.now()
  await db().batch([sql("INSERT OR IGNORE INTO boards(owner,id,name,updated) VALUES (?,?,?,?)",owner,id,name,now),
    ...(sample?demoItems.map(i=>addItem(owner,id,i,now)):[])])
}
export async function storeFile(owner:string,bytes:ArrayBuffer,type:string,id=crypto.randomUUID() as string) {
  check(bytes.byteLength>0&&bytes.byteLength<=12582912,"Images can be up to 12 MB.")
  const a=new Uint8Array(bytes,0,Math.min(bytes.byteLength,14))
  const detected=a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71?"image/png":a[0]===255&&a[1]===216?"image/jpeg":a[0]===82&&a[8]===87&&a[9]===69&&a[10]===66&&a[11]===80?"image/webp":a[0]===71&&a[1]===73&&a[2]===70?"image/gif":""
  check(detected&&(!type||detected===type||type==="application/octet-stream"),"Use a PNG, JPEG, GIF or WebP image.")
  await bucket().put(fileKey(owner,id),bytes,{httpMetadata:{contentType:detected}})
  return id
}
export async function getView(owner:string,id:string) {
  const board=await meta(owner,id)
  const [boards,items,m]=await Promise.all([list(owner),readItems(owner,id),messages(owner,id)])
  return {boards,board,items,messages:m}
}

// A duplicated image can still be in another board. Only clean up unused files.
export async function discardUnused(owner:string,ids:unknown[]){
  const candidates=[...new Set(ids.filter(isId))]
  if(!candidates.length)return
  try{
    const free=await sql(`SELECT value AS id FROM json_each(?)
      EXCEPT SELECT preview FROM boards WHERE owner=?
      EXCEPT SELECT substr(icon,7) FROM boards WHERE owner=? AND icon LIKE 'asset:%'
      EXCEPT SELECT json_extract(body,'$.asset') FROM items WHERE owner=?
      EXCEPT SELECT json_extract(context,'$.asset') FROM messages WHERE owner=?`,
      JSON.stringify(candidates),owner,owner,owner,owner).all<{id:string}>()
    const keys=free.results.map(row=>fileKey(owner,row.id))
    for(let i=0;i<keys.length;i+=500)await bucket().delete(keys.slice(i,i+500))
  }catch{console.warn("Could not clean up unused board files.")}
}
