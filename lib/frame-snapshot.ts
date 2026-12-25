// Rasterize inside the existing opaque-origin sandbox. Only a PNG is
// returned on a single-use port. No same-origin access is needed.
export const frameSnapshotScript = `<script>
addEventListener('message', async function(e){
 if(e.source!==parent || e.data!=='sketchroom:still' || !e.ports[0])return;
 const port=e.ports[0];
 try {
  await document.fonts.ready;
  const w=innerWidth,h=innerHeight;
  if(!w||!h)throw Error();
  const root=document.documentElement.cloneNode(true);
  for (const el of root.querySelectorAll('script,meta,iframe,object,embed'))el.remove();
  const canvases=document.querySelectorAll('canvas');
  root.querySelectorAll('canvas').forEach((copy,i)=>{
    const img=new Image();
    img.src=canvases[i].toDataURL();img.style.cssText=copy.style.cssText;
    img.width=canvases[i].clientWidth;img.height=canvases[i].clientHeight;copy.replaceWith(img);
  });
  const style=document.createElement('style');
  style.textContent='*{animation-play-state:paused!important;transition:none!important}';
  root.append(style);
  root.style.width=w+'px';root.style.height=h+'px';
  root.style.transform='translate('+-scrollX+'px,'+-scrollY+'px)';
  const body=new XMLSerializer().serializeToString(root);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject width="100%" height="100%">'+body+'</foreignObject></svg>';
  const image=new Image();
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  await image.decode();
  const out=document.createElement('canvas'),scale=Math.min(2,1800/Math.max(w,h));
  out.width=Math.max(1,Math.round(w*scale));out.height=Math.max(1,Math.round(h*scale));
  const c=out.getContext('2d');
  c.fillStyle='#ffffff';c.fillRect(0,0,out.width,out.height);
  c.drawImage(image,0,0,out.width,out.height);
  port.postMessage(out.toDataURL());
 }catch{port.postMessage(null)}
 finally{port.close()}
});
</script>`

export function captureFrame(id:string):Promise<HTMLImageElement|undefined>{
 const frame=document.querySelector<HTMLIFrameElement>('.surface iframe[data-still="'+CSS.escape(id)+'"]')?.contentWindow
 if(!frame)return Promise.resolve(undefined)
 return new Promise(resolve=>{
   const {port1,port2}=new MessageChannel()
   const done=(image?:HTMLImageElement)=>{clearTimeout(timer);port1.close();resolve(image)}
   const timer=setTimeout(()=>done(),1800)
   port1.onmessage=({data})=>{
     if(typeof data!=="string"||data.length>18000000||!data.startsWith("data:image/png;base64,iVBORw0KGgo"))return done()
     const image=new Image()
     image.onload=()=>done(image)
     image.onerror=()=>done()
     image.src=data
   }
   frame.postMessage("sketchroom:still","*",[port2])
 })
}
