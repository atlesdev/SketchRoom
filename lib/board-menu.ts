export const holdDelay=460

// A drag in the scrollable board list should cancel the hold.
export function boardPress(x:number,y:number,show:()=>void){
  let opened=false
  function open(){if(!opened){opened=true;show()}}
  const timer=setTimeout(open,holdDelay)
  function cancel(){clearTimeout(timer)}
  return {
    cancel,open,
    move(cx:number,cy:number){if(Math.hypot(cx-x,cy-y)>10)cancel()},
    get opened(){return opened}
  }
}

type Bounds={left:number,top:number,width:number,height:number}
export function menuPosition(anchor:Bounds,viewport:Bounds,width:number,height:number,list:boolean){
  const right=anchor.left+anchor.width,bottom=anchor.top+anchor.height
  const minX=viewport.left+8,minY=viewport.top+8
  const maxX=viewport.left+viewport.width-width-8,maxY=viewport.top+viewport.height-height-8
  const beside=list&&right+10<=maxX
  const left=Math.max(minX,Math.min(maxX,beside?right+10:anchor.left))
  const above=bottom+7>maxY&&anchor.top-height-7>=minY
  const top=Math.max(minY,Math.min(maxY,beside?anchor.top:above?anchor.top-height-7:bottom+7))
  return {left,top,transformOrigin:beside?"left 18px":above?"left bottom":"left top"}
}

export function toned([glyph,,light]:string[],tone:string){
  return light&&tone?light.replaceAll("🏻",tone):glyph
}
