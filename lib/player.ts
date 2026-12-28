import {frameSnapshotScript} from "./frame-snapshot"
import {cover} from "./cover"
export const player=`<!doctype html>
<html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:#191717;color:#fff;font:14px -apple-system,BlinkMacSystemFont,Arial,sans-serif;overflow:hidden;user-select:none}
main{width:286px;height:542px;position:relative;overflow:hidden;transform-origin:0 0;background:linear-gradient(160deg,#723019,#421b10 35%,#211814 63%,#151414 91%);border-radius:29px}
#glow{position:absolute;inset:-34px -8px 140px;background:url("${cover}") center/cover;filter:blur(42px);opacity:.5;mask-image:linear-gradient(black,transparent)}
.inner{position:relative;padding:19px 23px 0}
.row{display:flex;justify-content:space-between;align-items:center}
.head{height:31px;font-size:13px;letter-spacing:.1px;font-weight:500;margin:0 -4px 18px}
button{font:inherit;cursor:pointer;border:0;color:inherit;background:none;display:grid;place-items:center;padding:3px;transition:transform .15s}
button:hover{transform:scale(1.08)}button:active{transform:scale(.92)}
svg{width:21px;height:21px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
img{display:block;width:240px;height:237px;border-radius:13px;box-shadow:0 6px 25px #260c0940;object-fit:cover}
h1{font-size:23px;letter-spacing:-.7px;margin:0 0 4px;line-height:1.15}
small{font-size:14px;color:#ffffffad}
.track{margin:21px 0 15px}
#like{margin-right:-3px}#like svg{width:22px;height:22px;stroke-width:1.7}
.on{color:#ff9455}
#like.on svg{fill:#ff754c;stroke:#ff754c}
input{appearance:none;width:100%;height:4px;border-radius:4px;cursor:pointer;margin:0;background:#ffffff40;display:block}
input::-webkit-slider-thumb{appearance:none;background:#fff;width:9px;height:9px;border-radius:50%}
.times{font-size:10.5px;color:#ffffffaa;font-variant-numeric:tabular-nums;margin-top:8px}
.controls{margin:17px -2px 0}
#play{background:white;color:#191817;border-radius:50%;width:54px;height:54px}
#play svg{width:26px;height:26px;fill:currentColor;stroke-width:1}
.skip svg{fill:white;stroke-width:1.5;width:22px;height:22px}
#shuffle svg,#repeat svg{width:18px;height:18px}
#queue{margin:19px auto 0;color:#eee;font-size:12px;gap:7px;display:flex}
#queue svg{width:16px;height:16px}
aside{position:absolute;bottom:0;left:0;width:100%;padding:19px 20px 28px;background:#242121fa;box-shadow:0 -10px 55px #0007;border-radius:20px 20px 0 0}
aside button{margin-top:10px;text-align:left;display:block;font-size:15px;line-height:1.7}
aside small{font-size:12px}aside .row{font-size:16px;font-weight:600}
aside .row button{margin:0} [hidden]{display:none}
</style>
<main><div id="glow"></div><div class="inner">
<div class="row head"><button aria-label="Show queue" onclick="toggleList()"><svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
Now Playing
<button aria-label="More tracks" onclick="toggleList()"><svg viewBox="0 0 24 24"><path stroke-width="3.5" d="M4 12h.1 M12 12h.1 M20 12h.1"/></svg></button></div>
<img id="art" alt="Sunlit mountain album cover" src="${cover}">
<div class="row track"><div><h1 id="title">Afterglow</h1><small id="artist">Luca Ellis</small></div>
<button id="like" aria-label="Favorite" onclick="this.classList.toggle('on')"><svg viewBox="0 0 24 24"><path d="M12 21 3.3 12.4C-2 5.6 6.4-.1 12 6.5 17.6-.1 26 5.6 20.7 12.4Z"/></svg></button></div>
<input type="range" id="progress" min="0" max="222" value="84" aria-label="Seek">
<div class="row times"><span id="elapsed">1:24</span><span id="duration">3:42</span></div>
<div class="row controls">
<button id="shuffle" aria-label="Shuffle" onclick="this.classList.toggle('on')"><svg viewBox="0 0 24 24"><path d="M3 5h3c5 0 7 14 12 14h3m-3-3 3 3-3 3M3 19h3c2 0 3-2 4-4m4-6c2-3 2-4 5-4h2m-3-3 3 3-3 3"/></svg></button>
<button class="skip" onclick="change(-1)" aria-label="Previous"><svg viewBox="0 0 24 24"><path d="M5 5v14h1V5ZM19 5 8 12l11 7z"/></svg></button>
<button id="play" aria-label="Play"><svg viewBox="0 0 24 24"><path id="symbol" d="M7 4v16l13-8Z"/></svg></button>
<button class="skip" onclick="change(1)" aria-label="Next"><svg viewBox="0 0 24 24"><path d="M19 5v14h-1V5ZM5 5l11 7-11 7z"/></svg></button>
<button id="repeat" aria-label="Repeat" onclick="this.classList.toggle('on')"><svg viewBox="0 0 24 24"><path d="m16 2 3 3-3 3M19 5H7a4 4 0 0 0-4 4v3m5 10-3-3 3-3m-3 3h12a4 4 0 0 0 4-4v-3"/></svg></button>
</div><button id="queue" aria-label="Queue" onclick="toggleList()"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>Queue</button></div>
<aside hidden><div class="row">Up next<button onclick="toggleList()" aria-label="Close">×</button></div></aside>
</main>
<script>
const el=id=>document.getElementById(id),list=document.querySelector('aside'),tracks=[['Afterglow','Luca Ellis',222,0],['Blue hour','Sora Lee',193,187],['Nightfall','Miro West',246,296]];
let idx=0,t=84,playing=false,ctx,bus,timer,beat=0;
function fit(){document.querySelector('main').style.transform='scale('+(Math.min(window.innerWidth/286,window.innerHeight/542)||1)+')'}
fit();window.onresize=fit;window.addEventListener('load',fit);requestAnimationFrame(fit);
function toggleList(){list.hidden=!list.hidden}
for(const [i,tr] of tracks.entries()){let b=document.createElement('button');b.innerHTML=tr[0]+'<br><small>'+tr[1]+'</small>';b.onclick=()=>{idx=i;load();toggleList()};list.append(b)}
function fmt(n){return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function update(){let p=el('progress');p.value=t;p.style.background='linear-gradient(to right,white '+100*t/p.max+'%,#ffffff40 '+100*t/p.max+'%)';el('elapsed').textContent=fmt(t)}
el('progress').oninput=e=>{t=+e.target.value;update()};update()
function load(){const [n,a,d,h]=tracks[idx];el('title').textContent=n;el('artist').textContent=a;el('progress').max=d;el('duration').textContent=fmt(d);el('art').style.filter='hue-rotate('+h+'deg)';document.querySelector('main').style.background=idx===0?'':'linear-gradient('+(idx===1?'#164558':'#592645')+',#171616 80%)';el('glow').style.opacity=idx?0:.5;t=0;beat=0;update()}
function change(d){idx=(idx+d+3)%3;load()}
function tone(midi,level,span,delay=0){
 const o=ctx.createOscillator(),g=ctx.createGain(),s=ctx.currentTime+delay;
 o.frequency.value=440*Math.pow(2,(midi-69)/12);
 g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(level,s+.085);g.gain.exponentialRampToValueAtTime(.0001,s+span);o.connect(g);g.connect(bus);o.start(s);o.stop(s+span+.05)
}
function pulse(){const root=[50,46,53,48][Math.floor(beat/8)%4]+idx*2;
 if(beat%8===0){tone(root-12,.17,4);tone(root,.077,3);tone(root+7,.06,4)}
 const note=root+[12,19,22,14,17,19,24,19][beat%8];
 tone(note,.064,1.6);tone(note,.022,1.2,.22);beat++;
 t+=.4;if(t>=tracks[idx][2]){if(el('repeat').classList.contains('on'))t=0;else change(el('shuffle').classList.contains('on')&&Math.random()>.5?2:1)}update()
}
el('play').onclick=async()=>{
 if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();bus=ctx.createGain();bus.connect(ctx.destination)}
 playing=!playing;
 if(playing){await ctx.resume();bus.gain.setTargetAtTime(.7,ctx.currentTime,.02);pulse();timer=setInterval(pulse,400)}
 else{clearInterval(timer);bus.gain.setTargetAtTime(0,ctx.currentTime,.04)}
 el('symbol').setAttribute('d',playing?'M6 5h4v14H6zM14 5h4v14h-4z':'M7 4v16l13-8Z');el('play').setAttribute('aria-label',playing?'Pause':'Play')
}
</script></html>`
export const exampleCode=`<!doctype html>
<html lang="en">
<style>
  body { margin: 0; display: grid; height: 100vh; place-content: center; gap: 16px; font: 16px system-ui; color: #152615; background: #ebf9e2; text-align: center }
  button { cursor: pointer; padding: 14px 28px; border: 0; border-radius: 24px; background: #1c3124; color: white; font: inherit }
</style>
<h2>Quick counter</h2>
<button onclick="this.textContent = ++count">Tap to count</button>
<script>let count = 0</script>
</html>`
export const source=(html?:string)=>html==="@afterglow"?player:html||""
export const sandboxHTML=(html?:string,setup="")=>`<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"><style>html,body{margin:0}html{background:transparent}</style>`+setup+frameSnapshotScript+source(html).replace(/<!doctype[^>]*>/i,"")
