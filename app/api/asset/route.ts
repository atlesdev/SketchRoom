import {browserOwner,storeFile,bucket,json,fail,check,fileKey} from "@/lib/store"
import {isId} from "@/lib/board"
export const dynamic="force-dynamic"
export async function POST(r:Request) {
  try{
    const owner=browserOwner(r)
    check(Number(r.headers.get('content-length')||0)<=12582912,"Images can be up to 12 MB.")
    return json({asset:await storeFile(owner,await r.arrayBuffer(),r.headers.get("content-type")||"")})
  }catch(e){return fail(e)}
}
export async function GET(r:Request) {
  try{
    const owner=browserOwner(r),id=new URL(r.url).searchParams.get('id')
    check(isId(id))
    const file=await bucket().get(fileKey(owner,id))
    if(!file)return new Response(null,{status:404})
    return new Response(file.body as unknown as ReadableStream,{headers:{"Content-Type":file.httpMetadata?.contentType||"application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"private, max-age=1800","Content-Security-Policy":"default-src 'none'"}})
  }catch(e){return fail(e)}
}
