// The side panel: fan groups, curves, airflow balance and live control of prox's fans.
import { GROUPS, HEADERS, rearDir, liveRpm, rpmOf, cfm, selection } from './state.js';
import { buildFlow, resetAir } from './air.js';
import { touched, focusOn, labelEls, readingsChanged } from './view.js';

let sel=selection.group;
/* fan group list: one row per group; details live in the hover title */
const groupsEl=document.getElementById('groups');
const rowTitle=k=>{const g=GROUPS[k],hs=HEADERS.filter(h=>h.group===k).map(h=>h.id);return [g.count,g.dir,g.readonly?'Set by the NVIDIA driver':hs.length?'Header '+hs.join(' + '):''].filter(Boolean).join(' · ')};
groupsEl.innerHTML=Object.entries(GROUPS).map(([k,g])=>`<button class="grp" role="option" data-g="${k}" aria-selected="false"><i style="background:${g.color}"></i><span class="name">${g.name}</span><span class="rpm">${g.readonly?'auto':rpmOf(k).toLocaleString()}</span><span class="duty" aria-hidden="true"><b style="width:${g.duty}%;background:${g.color}"></b><em style="left:${g.duty}%" hidden></em></span></button>`).join('');
const groupEls=[...groupsEl.querySelectorAll('.grp')];
groupEls.forEach(b=>b.onclick=()=>select(b.dataset.g));

/* ---------- airflow balance ---------- */
function balance(){
  const inC=cfm(rpmOf('floor'),1.4)*2+(GROUPS.rear.flow==='in'?cfm(rpmOf('rear'),1.2)*2:0);
  const outC=cfm(rpmOf('top'),1.2)*2+cfm(rpmOf('rad'),1.2)*3*0.65+(GROUPS.rear.flow==='out'?cfm(rpmOf('rear'),1.2)*2:0);
  const mx=Math.max(inC,outC,1);
  document.getElementById('bal-in').style.width=(inC/mx*100)+'%';document.getElementById('bal-out').style.width=(outC/mx*100)+'%';
  document.getElementById('cfm-in').textContent='≈'+Math.round(inC)+' CFM';document.getElementById('cfm-out').textContent='≈'+Math.round(outC)+' CFM';
  const ratio=inC/outC,p=document.getElementById('press');
  p.className='tag '+(ratio>1.05?'good':ratio<0.95?'bad':'');
  p.textContent=ratio>1.05?'Positive · less dust':ratio<0.95?'Negative · dust gets in':'Balanced';
}
function setRear(flow){GROUPS.rear.flow=flow;GROUPS.rear.dir=rearDir();document.getElementById('dir-in').setAttribute('aria-pressed',flow==='in');document.getElementById('dir-out').setAttribute('aria-pressed',flow==='out');resetAir();balance();select(sel)}
document.getElementById('dir-in').onclick=()=>setRear('in');document.getElementById('dir-out').onclick=()=>setRear('out');

/* ---------- curve editor ---------- */
const svg=document.getElementById('curve');const X0=38,X1=344,Y0=190,Y1=14;const TMIN=20,TMAX=100;
const sx=t=>X0+(t-TMIN)/(TMAX-TMIN)*(X1-X0), sy=d=>Y0-d/100*(Y0-Y1), it=x=>TMIN+(x-X0)/(X1-X0)*(TMAX-TMIN), id_=y=>(Y0-y)/(Y0-Y1)*100;
// the curves saved in the BIOS on 2026-10-11 (same as the fan service's defaults)
const BIOS_CURVES={rad:[[50,20],[80,45],[95,60],[100,100]],floor:[[50,40],[60,55],[65,80],[68,100]],top:[[50,40],[60,55],[65,70],[68,100]],rear:[[50,40],[60,55],[65,70],[68,100]]};
const PRESETS={silent:[[40,20],[65,30],[85,45],[95,60]],cool:[[30,35],[50,45],[70,55],[85,60]]};
function drawCurve(){
  const g=GROUPS[sel];const pts=g.curve;const ro=g.readonly||g.fixed;
  let s=`<rect x="${X0}" y="${Y1}" width="${X1-X0}" height="${Y0-Y1}" fill="var(--glass)" rx="6"></rect>`;
  for(let t=30;t<=100;t+=10)s+=`<line x1="${sx(t)}" x2="${sx(t)}" y1="${Y1}" y2="${Y0}" stroke="var(--line)" stroke-width="1"></line><text x="${sx(t)}" y="${Y0+16}" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">${t}°</text>`;
  for(let d=0;d<=100;d+=25)s+=`<line x1="${X0}" x2="${X1}" y1="${sy(d)}" y2="${sy(d)}" stroke="var(--line)" stroke-width="1"></line><text x="${X0-6}" y="${sy(d)+3}" fill="var(--muted)" font-size="10" text-anchor="end" font-family="JetBrains Mono, monospace">${d}%</text>`;
  const poly=[[TMIN,pts[0][1]],...pts,[TMAX,pts[pts.length-1][1]]];
  s+=`<path d="M${poly.map(p=>sx(p[0])+','+sy(p[1])).join(' L')} L${X1},${Y0} L${X0},${Y0} Z" fill="${g.color}" opacity=".12"></path>`;
  s+=`<polyline points="${poly.map(p=>sx(p[0])+','+sy(p[1])).join(' ')}" fill="none" stroke="${g.color}" stroke-width="2.5" stroke-linejoin="round"></polyline>`;
  const now=Math.max(TMIN,Math.min(TMAX,g.temp));
  s+=`<line x1="${sx(now)}" x2="${sx(now)}" y1="${Y1}" y2="${Y0}" stroke="var(--fg)" stroke-dasharray="3 3" opacity=".5"></line><circle cx="${sx(now)}" cy="${sy(g.duty)}" r="5" fill="${g.color}" stroke="var(--fg)" stroke-width="1.5"></circle><text x="${sx(now)+8}" y="${sy(g.duty)-8}" fill="var(--fg)" font-size="11" font-family="JetBrains Mono, monospace">${g.held?'held':'target'} ${g.duty}% · ${g.temp}°</text>`;
  if(g.actual!=null&&!g.readonly)s+=`<circle cx="${sx(now)}" cy="${sy(g.actual)}" r="5" fill="none" stroke="var(--fg)" stroke-width="1.5" stroke-dasharray="2 2"></circle><text x="${sx(now)-8}" y="${sy(g.actual)+(g.actual<g.duty?14:-8)}" text-anchor="end" fill="var(--muted)" font-size="11" font-family="JetBrains Mono, monospace">actual ${g.actual}%</text>`;   // left of the line, so it never collides with the target label
  if(!ro)pts.forEach((p,i)=>{s+=`<circle class="pt" data-i="${i}" cx="${sx(p[0])}" cy="${sy(p[1])}" r="7" fill="var(--surface)" stroke="${g.color}" stroke-width="2.5" tabindex="0" aria-label="Point ${i+1}: ${p[0]} degrees, ${p[1]} percent"></circle>`});
  if(ro)s+=`<text x="${(X0+X1)/2}" y="${Y1+22}" fill="var(--muted)" font-size="12" text-anchor="middle">${g.readonly?'Set by the NVIDIA driver; shown for reference':'Pump runs flat out; leave it'}</text>`;
  svg.innerHTML=s;
}
let drag=null;
svg.addEventListener('pointerdown',e=>{const c=e.target.closest('.pt');if(!c)return;drag=+c.dataset.i;svg.setPointerCapture(e.pointerId)});
svg.addEventListener('pointermove',e=>{if(drag===null)return;const r=svg.getBoundingClientRect();const x=(e.clientX-r.left)/r.width*360,y=(e.clientY-r.top)/r.height*220;const pts=GROUPS[sel].curve;
  const lo=drag?pts[drag-1][0]+2:TMIN,hi=drag<pts.length-1?pts[drag+1][0]-2:TMAX;
  pts[drag]=[Math.round(Math.max(lo,Math.min(hi,it(x)))),Math.round(Math.max(0,Math.min(100,id_(y))))];
  document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed','false'));drawCurve()});
svg.addEventListener('pointerup',()=>{if(drag!==null)markDirty(sel);drag=null});
let keyTimer=0;
svg.addEventListener('keydown',e=>{const c=e.target.closest('.pt');if(!c)return;clearTimeout(keyTimer);keyTimer=setTimeout(()=>markDirty(sel),0);const i=+c.dataset.i,p=GROUPS[sel].curve[i];const k={ArrowUp:[0,2],ArrowDown:[0,-2],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(!k)return;e.preventDefault();p[0]+=k[0];p[1]=Math.max(0,Math.min(100,p[1]+k[1]));drawCurve();svg.querySelector(`.pt[data-i="${i}"]`)?.focus()});
document.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{const g=GROUPS[sel];if(g.readonly||g.fixed)return;const p=b.dataset.preset;g.curve=(p==='bios'?BIOS_CURVES[sel]:PRESETS[p]).map(x=>[...x]);document.querySelectorAll('[data-preset]').forEach(c=>c.setAttribute('aria-pressed',c===b));drawCurve();markDirty(sel)});

/* ---------- side panel ---------- */
export function select(k,quiet){sel=selection.group=k;const g=GROUPS[k];if(!quiet){selection.at=performance.now()/1000;touched();focusOn(k)}
  document.getElementById('g-name').textContent=g.name;
  document.getElementById('g-meta').textContent=g.readonly?`auto · ${g.temp}°C`:g.actual!=null?`${g.held?'held':'target'} ${g.duty}% · actual ${g.actual}% · ${g.temp}°C`:`${g.duty}% · ${g.temp}°C`;
  document.getElementById('dir-row').hidden=k!=='rear';
  groupEls.forEach(b=>{b.setAttribute('aria-selected',b.dataset.g===k);b.title=rowTitle(b.dataset.g)});
  labelEls.forEach(b=>b.setAttribute('aria-pressed',b.dataset.g===k));
  document.querySelectorAll('[data-preset]').forEach(b=>{b.disabled=!!(g.readonly||g.fixed)});
  document.getElementById('identify').disabled=!!(g.readonly||g.fixed);
  drawCurve();renderControls();
}
let renderControls=()=>{};
balance();select('rad',true);

/* ---------- live fan control (Homebase backend → prox) ----------
   Same-origin calls with the dashboard session. If there's no session or no fan service
   (for example on the public demo), everything stays modeled. Curve edits apply on Save; Hold pins a speed for a time. */
const live={headers:{},direct:{},reqMode:null,on:false,csrf:null,mode:null,timer:0,dirty:new Set(),saved:{},holds:{},holdsAt:0,holdsServer:0,holdTotal:{}};
const ctlEl=document.getElementById('ctl'),applyEl=document.getElementById('apply-state'),identifyEl=document.getElementById('identify'),noteEl=document.getElementById('live-note');
const CONTROLLED=['rad','top','floor','rear'];
const say=(text,tone='')=>{applyEl.hidden=!text;applyEl.textContent=text;applyEl.className='apply '+tone};
async function api(method,body){
  const r=await fetch('/api/fans',{method,credentials:'same-origin',headers:{'Content-Type':'application/json',...(live.csrf?{'X-Homebase-CSRF':live.csrf}:{})},body:body?JSON.stringify(body):undefined});
  if(!(r.headers.get('content-type')||'').includes('json'))throw new Error('unavailable');
  const data=await r.json();if(!r.ok||data.error)throw new Error(data.error||'failed');return data;
}
function applyStatus(st){
  const avg=a=>a&&a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;
  for(const[g,v]of Object.entries(st.groups||{})){if(!GROUPS[g])continue;const a=avg(v.duty),d=v.target??a,blind=v.rpm.length>0&&v.rpm.every(r=>r===0);GROUPS[g].noTach=blind;liveRpm[g]=blind?Math.round((a??0)*18):avg(v.rpm)??0;GROUPS[g].actual=a;if(d!=null)GROUPS[g].duty=Math.round(d)}   // no tach signal: spin and airflow are estimated from duty
  live.holds=st.holds||{};live.holdsAt=performance.now();live.holdsServer=st.observedAt/1000;for(const g of CONTROLLED)GROUPS[g].held=!!live.holds[g];
  if(st.temps?.tctl!=null){GROUPS.rad.temp=Math.round(st.temps.tctl);GROUPS.pump.temp=GROUPS.rad.temp}
  if(st.temps?.system!=null)['top','floor','rear'].forEach(g=>GROUPS[g].temp=Math.round(st.temps.system));
  for(const g of CONTROLLED)if(st.curves?.[g]){live.saved[g]=st.curves[g].map(p=>[...p]);if(!live.dirty.has(g)&&!(drag!==null&&g===sel))GROUPS[g].curve=st.curves[g].map(p=>[...p])}
  live.mode=st.mode;
  for(const m of ['curves','direct','bios'])document.getElementById('mode-'+m).setAttribute('aria-pressed',st.requestedMode===m||(m==='bios'&&!['curves','direct'].includes(st.requestedMode)));
  live.direct=st.direct||{};live.headers=st.headers||{};live.reqMode=st.requestedMode;renderDirect();
  groupEls.forEach(b=>{const g=GROUPS[b.dataset.g],tick=b.querySelector('.duty em');b.querySelector('.rpm').textContent=g.readonly?'auto':g.noTach?'no RPM':rpmOf(b.dataset.g).toLocaleString();b.querySelector('.duty b').style.width=(g.actual??g.duty)+'%';tick.hidden=g.readonly||g.fixed||g.actual==null;tick.style.left=g.duty+'%'});   // bar = actual speed, tick = target
  labelEls.forEach(b=>{const k=b.dataset.g;b.querySelector('b').textContent=GROUPS[k].readonly?'auto':rpmOf(k).toLocaleString()+' rpm'});
  const msg=st.error?`BIOS in charge · ${st.error}`:st.mode==='curves'?'Live from prox · your curves are running':st.mode==='direct'?'Live from prox · direct control':'Live from prox · BIOS curves in charge';
  noteEl.textContent=msg;parent!==window&&parent.postMessage({type:'homebase-case-live',live:true,mode:st.mode,error:st.error||null},location.origin);
  buildFlow();balance();select(sel,true);readingsChanged();
}
async function poll(){
  clearTimeout(live.timer);
  if(document.visibilityState==='visible'){try{applyStatus(await api('GET'))}catch{}}
  live.timer=setTimeout(poll,3000);
}
function markDirty(g){if(!live.on||!CONTROLLED.includes(g))return;live.dirty.add(g);say('');renderControls()}
async function saveCurve(){
  const g=sel;if(!live.dirty.has(g))return;say('Saving…');
  try{const st=await api('POST',{group:g,curve:GROUPS[g].curve});live.dirty.delete(g);applyStatus(st);say(`Saved · ${GROUPS[g].name} targets ${GROUPS[g].duty}% now`,'ok')}
  catch(e){say(`Not saved · ${e.message}`,'bad')}
}
function revertCurve(){const g=sel;if(live.saved[g])GROUPS[g].curve=live.saved[g].map(p=>[...p]);live.dirty.delete(g);document.querySelectorAll('[data-preset]').forEach(b=>b.setAttribute('aria-pressed','false'));say('');drawCurve();renderControls()}
document.getElementById('save').onclick=saveCurve;document.getElementById('revert').onclick=revertCurve;
/* hold: pin the selected group at a speed for a time; with "Other fans off" every other group stops meanwhile */
const holdDuty=document.getElementById('hold-duty'),holdVal=document.getElementById('hold-val'),holdBtn=document.getElementById('hold-btn'),holdBar=document.getElementById('hold-bar');
let holdSecs=60;
const timeChips=[...document.querySelectorAll('#hold-times .chip')];
timeChips.forEach(c=>c.onclick=()=>{holdSecs=c.dataset.s==='hold'?null:+c.dataset.s;renderControls()});
holdDuty.oninput=()=>renderControls();
const remaining=g=>{const h=live.holds[g];if(!h)return null;if(h.until==null)return Infinity;return Math.max(0,h.until-live.holdsServer-(performance.now()-live.holdsAt)/1000)};
const clock=s=>s>=60?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:`${Math.ceil(s)} s`;
renderControls=()=>{
  const g=GROUPS[sel],ctl=live.on&&CONTROLLED.includes(sel);
  document.getElementById('savebar').hidden=!(ctl&&live.dirty.has(sel));
  document.getElementById('hold-box').hidden=!ctl;if(!ctl)return;
  const d=+holdDuty.value;holdVal.textContent=d+'%';
  timeChips.forEach(c=>{const s=c.dataset.s==='hold'?null:+c.dataset.s;c.setAttribute('aria-pressed',s===holdSecs)});
  const left=remaining(sel);
  if(left!=null&&left>0){const h=live.holds[sel];holdBtn.classList.add('running');holdBtn.textContent=left===Infinity?`Holding ${h.duty}% · Release`:`Holding ${h.duty}% · ${clock(left)} · Release`;
    const tot=live.holdTotal[sel];holdBar.hidden=left===Infinity||!tot;if(tot)holdBar.style.width=Math.max(0,Math.min(100,left/tot*100))+'%'}
  else{holdBtn.classList.remove('running');holdBtn.textContent=`Hold ${d}%`;holdBar.hidden=true}
};
holdBtn.onclick=async()=>{
  const g=sel,left=remaining(g);
  try{
    if(left!=null&&left>0){say('Releasing…');applyStatus(await api('POST',{release:g}));say(`${GROUPS[g].name} back on its curve`,'ok');return}
    const duty=+holdDuty.value;say(`Holding ${GROUPS[g].name} at ${duty}%…`);
    const othersOff=document.getElementById('hold-others').checked;const st=await api('POST',{hold:g,duty,seconds:holdSecs,othersOff});live.holdTotal[g]=holdSecs;applyStatus(st);say(`${GROUPS[g].name} held at ${duty}%${holdSecs?` for ${clock(holdSecs)}`:' until you release it'}${othersOff?' · other fans off':''}`,'ok');
  }catch(e){say(`Not changed · ${e.message}`,'bad')}
};
setInterval(()=>{if(live.on&&Object.keys(live.holds).length)renderControls()},250);
async function setMode(mode){
  if(!live.on)return;say(mode==='curves'?'Turning your curves on…':'Handing back to the BIOS…');
  try{applyStatus(await api('POST',{mode}));say(mode==='curves'?'Your curves are running':'BIOS curves are in charge','ok')}catch(e){say(`Not changed · ${e.message}`,'bad')}
}
document.getElementById('mode-curves').onclick=()=>setMode('curves');
document.getElementById('mode-bios').onclick=()=>setMode('bios');
/* Direct mode: one slider per header (never the pump); letting go applies it at once */
const HEADER_NAMES={1:['CPU Fan 1','Radiator'],3:['System Fan 1','empty'],4:['System Fan 2','Top'],5:['System Fan 3','Back'],6:['System Fan 4','Back'],7:['System Fan 5','Bottom intake'],8:['System Fan 6','empty']};
const directList=document.getElementById('direct-list'),directState=document.getElementById('direct-state');
directList.innerHTML=Object.entries(HEADER_NAMES).map(([ch,[n,role]])=>`<div class="dir-row" data-ch="${ch}"><span class="dn">${n}<small>${role}</small></span><span class="dv">–</span><input type="range" min="0" max="100" step="5" value="40" aria-label="${n} speed"><span class="dr">–</span></div>`).join('');
const dirRows=[...directList.querySelectorAll('.dir-row')];
let dirDragging=null;
function renderDirect(){
  const on=live.on&&live.reqMode==='direct';
  document.getElementById('direct-ui').hidden=!on;document.getElementById('fans-ui').hidden=on;document.getElementById('detail-ui').hidden=on;
  if(!on)return;
  dirRows.forEach(r=>{const ch=r.dataset.ch,h=live.headers[ch]||{},set=live.direct[ch],input=r.querySelector('input');
    if(dirDragging!==ch)input.value=set??h.duty??0;
    r.classList.toggle('bios',set==null);
    r.querySelector('.dv').textContent=dirDragging===ch?input.value+'%':set!=null?set+'%':'BIOS';
    r.querySelector('.dr').textContent=h.rpm?`${h.rpm.toLocaleString()} rpm · actual ${h.duty}%`:`no rpm · actual ${h.duty??'–'}%`});
}
dirRows.forEach(r=>{const input=r.querySelector('input'),ch=r.dataset.ch;
  input.addEventListener('input',()=>{dirDragging=ch;r.querySelector('.dv').textContent=input.value+'%'});
  input.addEventListener('change',async()=>{dirDragging=null;const v=+input.value;directState.hidden=false;directState.className='apply';directState.textContent=`Setting ${HEADER_NAMES[ch][0]} to ${v}%…`;
    try{applyStatus(await api('POST',{direct:{[ch]:v}}));directState.className='apply ok';directState.textContent=`${HEADER_NAMES[ch][0]} → ${v}%`}
    catch(e){directState.className='apply bad';directState.textContent=`Not set · ${e.message}`}});
});
document.getElementById('direct-reset').onclick=async()=>{try{applyStatus(await api('POST',{direct:Object.fromEntries(Object.keys(HEADER_NAMES).map(ch=>[ch,null]))}));directState.hidden=false;directState.className='apply ok';directState.textContent='Every header back on its BIOS curve'}catch(e){directState.hidden=false;directState.className='apply bad';directState.textContent=`Not reset · ${e.message}`}};
// entering Direct starts every slider at the speed it is running now, so nothing jumps
document.getElementById('mode-direct').onclick=async()=>{if(!live.on)return;say('Switching to direct control…');
  try{const seed=Object.fromEntries(Object.keys(HEADER_NAMES).map(ch=>[ch,live.direct[ch]??live.headers[ch]?.duty??40]));applyStatus(await api('POST',{direct:seed}));say('Direct control · drag a slider and let go','ok')}
  catch(e){say(`Not changed · ${e.message}`,'bad')}};
const IDENTIFY_S=4;   // matches the fan service's pulse
identifyEl.onclick=async()=>{
  if(!live.on||!CONTROLLED.includes(sel)||identifyEl.classList.contains('running'))return;
  const g=sel;identifyEl.classList.add('running');identifyEl.disabled=true;identifyEl.textContent='Identifying…';
  identifyEl.style.setProperty('--dur',IDENTIFY_S+'s');say(`${GROUPS[g].name} at 100% · everything else stopped`);
  const done=()=>{identifyEl.classList.remove('running');identifyEl.textContent='Identify';identifyEl.disabled=!!(GROUPS[sel].readonly||GROUPS[sel].fixed);say(`${GROUPS[g].name} back on its curve`,'ok');poll()};
  try{await api('POST',{pulse:g});setTimeout(done,IDENTIFY_S*1000-1500)}   // the reply arrives about 1.5 s into the pulse
  catch(e){identifyEl.classList.remove('running');identifyEl.textContent='Identify';identifyEl.disabled=false;say(`Not changed · ${e.message}`,'bad')}
};
(async()=>{
  try{
    const s=await fetch('/api/session',{credentials:'same-origin'}).then(r=>r.json());
    if(!s?.user||!s.csrf)return;
    live.csrf=s.csrf;const st=await api('GET');
    live.on=true;ctlEl.hidden=false;identifyEl.hidden=false;applyStatus(st);
    live.timer=setTimeout(poll,3000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')poll()});
  }catch{}
})();
