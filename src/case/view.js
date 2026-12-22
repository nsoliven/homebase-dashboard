// Camera, input, the idle tour, picking and labels.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { W, D, H, FLOOR, BZ, PUMP, GPU, RAD, RAM_X } from './layout.js';
import { GROUPS, rpmOf } from './state.js';
import { canvas, scene, cam, quality } from './stage.js';
import { OBST, reduce } from './air.js';
import { fans } from './scene.js';
import { select } from './panel.js';

const EMBED=document.documentElement.classList.contains('embed');
const controls=new OrbitControls(cam,canvas);

controls.enableDamping=true;controls.maxPolarAngle=Math.PI*0.53;controls.target.set(0,3.0,0);controls.minDistance=2.2;controls.maxDistance=20;controls.enablePan=false;controls.rotateSpeed=0.8;
/* The stage stays passive until it is pressed, so scrolling the page past it never zooms the case.
   Pressing it (drag or click) takes control; leaving it hands scroll back. Idle for a few seconds, it spins. */
let stageActive=false,lastInput=-1e9;
const stageHint=document.getElementById('stage-hint');
function setStage(on){stageActive=on;controls.enabled=on;canvas.style.touchAction=on?'none':'pan-y';stageHint.hidden=on}
export const touched=()=>{lastInput=performance.now()};
canvas.addEventListener('pointerdown',e=>{touched();if(!stageActive)setStage(true)},{capture:true});   // capture: runs before the controls' own handler, so the first drag works
canvas.addEventListener('wheel',()=>{if(stageActive)touched()},{passive:true});
canvas.addEventListener('pointerleave',e=>{if(!e.buttons)setStage(false)});
addEventListener('blur',()=>setStage(false));
setStage(false);
/* WASD to fly, Space up, Shift down: after you click the stage, until you click elsewhere or leave the window.
   Camera and orbit point move together, so dragging still orbits where you have flown to. */
const keys=new Set();let keysOn=false;
// the orbit controls cancel the click's default focus, so focus the stage ourselves; inside the dashboard frame this is what routes keys here
canvas.tabIndex=0;canvas.style.outline='none';
canvas.addEventListener('pointerdown',()=>{keysOn=true;canvas.focus({preventScroll:true})},{capture:true});
document.addEventListener('pointerdown',e=>{if(e.target!==canvas){keysOn=false;keys.clear()}});
addEventListener('blur',()=>{keysOn=false;keys.clear()});
addEventListener('keydown',e=>{if(!keysOn||e.target.closest?.('input,select,textarea'))return;const k=e.key===' '?'space':e.key.toLowerCase();if(!['w','a','s','d','space','shift'].includes(k))return;keys.add(k);touched();e.preventDefault()});
addEventListener('keyup',e=>keys.delete(e.key===' '?'space':e.key.toLowerCase()));
const _f=new THREE.Vector3(),_r=new THREE.Vector3(),_m=new THREE.Vector3();
// for tests, screenshots and debugging: read the camera, or park it and hold the tour
window.homebaseCase={camera:()=>({pos:cam.position.toArray().map(v=>+v.toFixed(3)),target:controls.target.toArray().map(v=>+v.toFixed(3)),keys:[...keys],keysOn,tour:cine.on}),quality,pose:(pos,tgt,fov=34)=>{stopCine();tween=null;lastInput=Infinity;controls.minDistance=0.5;cam.position.set(...pos);controls.target.set(...tgt);cam.fov=fov;cam.updateProjectionMatrix();controls.update()}};
function fly(dt){
  if(!keys.size)return;touched();
  cam.getWorldDirection(_f);_r.crossVectors(_f,cam.up).normalize();
  const k=n=>keys.has(n)?1:0;
  _m.set(0,0,0).addScaledVector(_f,k('w')-k('s')).addScaledVector(_r,k('d')-k('a'));_m.y+=k('space')-k('shift');
  if(!_m.lengthSq())return;_m.normalize().multiplyScalar(3.4*dt);
  cam.position.add(_m);controls.target.add(_m);
  const lift=Math.max(0,0.25-cam.position.y);if(lift){cam.position.y+=lift;controls.target.y+=lift}   // never through the desk
}
/* ---------- camera, layers, panels ---------- */
const VIEWS={iso:[-7.52,5.4,9.28],front:[0,3.0,12.2],right:[11.4,3.2,1.9],back:[0.35,3.2,-12.2],gpu:[-7.2,4.6,2.6],top:[0.01,15,0.6]};
// a tall, narrow stage (phones) needs the camera further out to fit the whole case
export function setView(k,quiet){tween=null;inspecting=false;if(!quiet)touched();controls.minDistance=3.5;if(cam.fov!==34){cam.fov=34;cam.updateProjectionMatrix()}controls.target.set(0,3.0,0);const r=canvas.getBoundingClientRect(),far=k==='top'?1:Math.max(1,Math.min(1.7,1.15/Math.max(0.4,r.width/Math.max(1,r.height))));const v=VIEWS[k];cam.position.set(v[0]*far,3+(v[1]-3)*far,v[2]*far);controls.update();Object.keys(VIEWS).forEach(v=>document.getElementById('cam-'+v).setAttribute('aria-pressed',v===k))}
Object.keys(VIEWS).forEach(k=>document.getElementById('cam-'+k).onclick=()=>setView(k));
/* ---------- cinematic idle: a product-demo tour ----------
   After 5 s without input the camera runs a loop of eased shots (orbits, dollies, cranes and close-ups),
   each with a caption, like a build showcase. Any input stops it and hands the camera over where it is. */
const SHOTS=[
  {tgt:[0,3.0,0],from:[-9.6,5.2,10.8],to:[-4.2,6.6,12.6],dur:8,fov:34,cap:['prox','Thermaltake The Tower 500 · Snow']},
  {tgt:[GPU.x-0.3,GPU.y+0.1,BZ+0.75],from:[-4.7,4.4,2.6],to:[-3.6,2.6,3.0],dur:7,fov:30,cap:['GeForce RTX 3070 Gaming OC','Gigabyte · WINDFORCE 3X · 286 mm']},
  {tgt:[PUMP.x,PUMP.y+0.1,BZ+0.6],from:[1.5,4.1,3.4],to:[-0.2,3.5,3.0],dur:7,fov:28,cap:['Galahad II Trinity 360','Lian Li · pump at 3,200 rpm']},
  {tgt:[RAM_X,2.6,BZ+0.3],from:[-0.2,2.4,3.0],to:[1.0,3.2,2.9],dur:6,fov:28,cap:['Ryzen 9 7900X · 96 GB DDR5','MSI MAG X870E Tomahawk WiFi · Corsair Vengeance RGB']},
  {tgt:[RAD.x-0.2,RAD.y,RAD.z],from:[-1.6,1.9,5.4],to:[-1.1,4.7,5.1],dur:7,fov:32,cap:['360 mm radiator','3 × 120 mm exhaust · right grille']},
  {tgt:[0,FLOOR,0.3],from:[-2.2,3.4,4.6],to:[2.0,3.0,4.6],dur:7,fov:32,cap:['Bottom intake','2 × 140 mm · fresh air from below']},
  {tgt:[0,5.2,-0.8],from:[-4.2,9.0,-4.8],to:[3.6,8.4,-5.4],dur:7,fov:34,cap:['Top and back','Warm air out, above and behind the board']},
  {tgt:[0,3.0,0],from:[7.2,4.0,9.0],to:[10.6,6.2,9.6],dur:7,fov:34,cap:['Live airflow','Smoke and streaks, cool to warm']},
];
const capEl=document.getElementById('cine-cap'),BLEND=2.4;
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,glide=t=>(1-Math.cos(Math.PI*t))/2;
const cine={on:false,i:0,t0:0,from:null};
const lerp3=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function startCine(now){cine.on=true;cine.t0=now;cine.from={pos:cam.position.toArray(),tgt:controls.target.toArray(),fov:cam.fov};
  if(!cine.started){cine.started=true;cine.t0=now-BLEND-SHOTS[cine.i].dur*0.3}}   // first run: already mid-shot, no fade-in from a still pose
function stopCine(){if(!cine.on)return;cine.on=false;capEl.classList.remove('show');
  // keep the camera where the tour left it; allow the close distance it was at
  controls.minDistance=Math.min(3.5,cam.position.distanceTo(controls.target));controls.update()}
/* click-to-inspect: glide the camera to a close framing of the item and orbit around it */
const FOCUS={
  rad:{tgt:[RAD.x-0.2,RAD.y,RAD.z],pos:[-3.0,3.6,7.2]},
  top:{tgt:[0,H-0.5,0.2],pos:[0.4,9.4,3.0]},
  rear:{tgt:[0,3.6,-D/2],pos:[0.8,4.4,-8.8]},
  floor:{tgt:[0,FLOOR,0.45],pos:[0,3.9,4.9]},
  pump:{tgt:[PUMP.x,PUMP.y+0.05,BZ+0.55],pos:[0.75,3.8,3.3]},
  cpu:{tgt:[PUMP.x,PUMP.y+0.05,BZ+0.55],pos:[0.75,3.8,3.3]},
  gpu:{tgt:[GPU.x-0.3,GPU.y,BZ+0.75],pos:[-4.0,3.7,3.4]},
};
let tween=null,inspecting=false;   // after inspecting an item the tour waits 15 s of no input (instead of 5) before it resumes
export function focusOn(k){
  const f=FOCUS[k];if(!f)return;touched();stopCine();inspecting=true;
  const r=canvas.getBoundingClientRect(),far=Math.max(1,Math.min(1.7,1.15/Math.max(0.4,r.width/Math.max(1,r.height))));
  const pos=f.pos.map((v,i)=>f.tgt[i]+(v-f.tgt[i])*far);
  tween={t0:performance.now()/1000,dur:1.1,fromPos:cam.position.toArray(),fromTgt:controls.target.toArray(),fromFov:cam.fov,pos,tgt:f.tgt};
  controls.minDistance=Math.min(3.5,Math.hypot(pos[0]-f.tgt[0],pos[1]-f.tgt[1],pos[2]-f.tgt[2])*0.5);
  Object.keys(VIEWS).forEach(v=>document.getElementById('cam-'+v).setAttribute('aria-pressed','false'));
}
function runTween(nowMs){
  if(!tween)return false;touched();
  const k=Math.min(1,(nowMs/1000-tween.t0)/tween.dur),e=ease(k);
  cam.position.set(...lerp3(tween.fromPos,tween.pos,e));controls.target.set(...lerp3(tween.fromTgt,tween.tgt,e));
  const fov=tween.fromFov+(32-tween.fromFov)*e;if(Math.abs(cam.fov-fov)>0.01){cam.fov=fov;cam.updateProjectionMatrix()}
  cam.lookAt(controls.target);
  if(k>=1){tween=null;controls.update()}
  return true;
}
function directShot(nowMs){
  const idle=!reduce&&nowMs-lastInput>(inspecting?15000:5000)&&!document.hidden;
  if(idle)inspecting=false;
  if(!idle){stopCine();return false}
  const now=nowMs/1000;if(!cine.on)startCine(now);
  const sh=SHOTS[cine.i],el=now-cine.t0;
  let pos,tgt,fov;
  if(el<BLEND){const k=ease(el/BLEND);pos=lerp3(cine.from.pos,sh.from,k);tgt=lerp3(cine.from.tgt,sh.tgt,k);fov=cine.from.fov+(sh.fov-cine.from.fov)*k}
  else{const k=glide(Math.min(1,(el-BLEND)/sh.dur));pos=lerp3(sh.from,sh.to,k);tgt=sh.tgt;fov=sh.fov}
  const r=canvas.getBoundingClientRect(),far=Math.max(1,Math.min(1.7,1.15/Math.max(0.4,r.width/Math.max(1,r.height))));   // tall stages (phones) frame wider
  cam.position.set(tgt[0]+(pos[0]-tgt[0])*far,tgt[1]+(pos[1]-tgt[1])*far,tgt[2]+(pos[2]-tgt[2])*far);controls.target.set(...tgt);cam.lookAt(controls.target);
  if(Math.abs(cam.fov-fov)>0.01){cam.fov=fov;cam.updateProjectionMatrix()}
  const shown=el>BLEND*0.6&&el<BLEND+sh.dur-0.6;
  if(shown&&capEl.dataset.i!==String(cine.i)){capEl.dataset.i=cine.i;capEl.querySelector('b').textContent=sh.cap[0];capEl.querySelector('span').textContent=sh.cap[1]}
  capEl.classList.toggle('show',shown);
  if(el>=BLEND+sh.dur){cine.i=(cine.i+1)%SHOTS.length;cine.t0=now;cine.from={pos,tgt,fov}}
  return true;
}
setView('iso',true);   // quiet: the tour starts right away on load
let showLabels=false;   // labels off by default: the clean view
export const setLabels=on=>{showLabels=on;labelsEl.hidden=!on};
/* floating labels anchored in 3D, one per group */
const ANCHOR={rad:[W/2+0.1,RAD.y+2.1,RAD.z],top:[0,H+0.35,0.3],floor:[0,0.2,D/2+0.15],rear:[0,4.95,-D/2-0.2],gpu:[GPU.x-0.55,GPU.y-1.6,BZ+0.75],pump:[PUMP.x,PUMP.y+0.6,BZ+0.8]};
const labelsEl=document.getElementById('labels');
labelsEl.innerHTML=Object.keys(ANCHOR).map(k=>{const g=GROUPS[k];return `<button class="l3" data-g="${k}" aria-pressed="false"><span class="dot" style="background:${g.color}"></span>${g.name}<b>${g.readonly?'auto':rpmOf(k).toLocaleString()+' rpm'}</b></button>`}).join('');
export const labelEls=[...labelsEl.querySelectorAll('.l3')];
labelEls.forEach(b=>b.onclick=()=>select(b.dataset.g));
const lv=new THREE.Vector3();
export function placeLabels(){if(!showLabels)return;const r=canvas.getBoundingClientRect();
  labelEls.forEach(b=>{const a=ANCHOR[b.dataset.g];lv.set(a[0],a[1],a[2]).project(cam);const vis=lv.z<1&&Math.abs(lv.x)<1.05&&Math.abs(lv.y)<1.05;b.style.opacity=vis?1:0;b.style.pointerEvents=vis?'auto':'none';
    b.style.transform=`translate(${(lv.x*.5+.5)*r.width}px,${(-lv.y*.5+.5)*r.height}px) translate(-50%,-50%)`})}
/* picking: fans select their group; the GPU and the CPU open their live view in Homebase */
const PARTS={gpu:['GeForce RTX 3070','live GPU view'],cpu:['Ryzen 9 7900X','live CPU view']};
const partHits=[['gpu',OBST.find(o=>o.id==='gpu').b],['cpu',OBST.find(o=>o.id==='pump').b]].map(([part,b])=>{
  const m=new THREE.Mesh(new THREE.BoxGeometry(b[1]-b[0],b[3]-b[2],b[5]-b[4]),new THREE.MeshBasicMaterial({visible:false}));
  m.position.set((b[0]+b[1])/2,(b[2]+b[3])/2,(b[4]+b[5])/2);m.userData={part,fx:true};scene.add(m);return m});
function openPart(part){focusOn(part);if(EMBED)parent.postMessage({type:'homebase-case-open',part},location.origin);else location.href='/#part/'+part}
const hitboxes=fans.map(f=>{const m=new THREE.Mesh(new THREE.BoxGeometry(f.size*1.03,f.size*1.03,0.5),new THREE.MeshBasicMaterial({visible:false}));m.position.copy(f.pos);m.quaternion.copy(f.root.quaternion);m.userData={fan:f,fx:true};scene.add(m);return m});
const ray=new THREE.Raycaster(),mouse=new THREE.Vector2();const tip=document.getElementById('tip');export let hover=null;let down=null;
function pick(e){const r=canvas.getBoundingClientRect();mouse.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(mouse,cam);const hit=ray.intersectObjects([...hitboxes,...partHits],false)[0];return hit?hit.object.userData:null}
canvas.addEventListener('pointermove',e=>{const u=pick(e),f=u?.fan||null,part=u?.part||(f?.group==='gpu'?'gpu':null);hover=f;canvas.style.cursor=u?'pointer':'grab';
  if(!u){tip.hidden=true;return}
  const r=canvas.getBoundingClientRect();tip.hidden=false;tip.style.left=(e.clientX-r.left)+'px';tip.style.top=(e.clientY-r.top)+'px';
  if(part){tip.innerHTML=`<b>${PARTS[part][0]}</b><span>click for the ${PARTS[part][1]}</span>`;return}
  const g=GROUPS[f.group];tip.innerHTML=`<b>${g.name}</b><span>${rpmOf(f.group).toLocaleString()} rpm · ${g.count}</span>`});
canvas.addEventListener('pointerleave',()=>{tip.hidden=true;hover=null});
canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});
canvas.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<5){const u=pick(e);if(u?.fan)select(u.fan.group);const part=u?.part||(u?.fan?.group==='gpu'?'gpu':null);if(part)openPart(part)}down=null});
let onReadings=()=>{};export const readingsChanged=()=>onReadings();export const whenReadings=f=>{onReadings=f;f()};
export function moveCamera(now,dt){fly(dt);if(!runTween(now)&&!directShot(now))controls.update()}
