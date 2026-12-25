export class QRCode {
 constructor(version:number,correction:number)
 addData(data:string):void
 make():void
 getModuleCount():number
 isDark(y:number,x:number):boolean
}
