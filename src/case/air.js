// Airflow: smoke and wind streaks share one flow model. Air is drawn in by the intakes, steers round the parts,
// picks up heat at the GPU and CPU, and leaves through the roof and the radiator. The shell only lets it through where there is mesh.
import * as THREE from 'three';
import { W, D, H, BASE, HB, STRIP, MB, BZ, TRAY_Z, PUMP, GPU, RAD, RAM_Y, RAM_X, PSU, TOP_GRILLE, REAR_HEX } from './layout.js';
import { GROUPS, rpmOf, cfm } from './state.js';
import { light, RANGE } from './light-volume.js';
import { scene, small, whenResized, cam } from './stage.js';
import { canvasTex, rnd } from './textures.js';

const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
let fans=[],SOURCES=[],SINKS=[],simT=0;
export const useFans=list=>{fans=list};
function fanSpeed(group){return 0.7+rpmOf(group)/1500*1.9}
export function buildFlow(){
  SOURCES=[];SINKS=[];
  const add=(list,f,n,extra={})=>list.push(Object.assign({p:f.pos.clone(),n,r:f.size*0.42,group:f.group,w:cfm(rpmOf(f.group),f.size)},extra));
  fans.forEach(f=>{
    if(f.group==='floor')add(SOURCES,f,V(0,1,0));
    if(f.group==='top')add(SINKS,f,V(0,1,0));
    if(f.group==='rad')add(SINKS,f,V(1,0,0),{w:cfm(rpmOf('rad'),1.2)*0.65,rad:true});
    if(f.group==='rear'){const n=GROUPS.rear.flow==='in'?V(0,0,1):V(0,0,-1);f.aim(n);(GROUPS.rear.flow==='in'?SOURCES:SINKS).push({p:f.pos.clone(),n,r:f.size*0.42,group:'rear',w:cfm(rpmOf('rear'),1.2)})}
  });
}
const pickW=list=>{const tot=list.reduce((a,b)=>a+b.w,0);let r=Math.random()*tot;for(let i=0;i<list.length;i++){r-=list[i].w;if(r<=0)return i}return list.length-1};
function makeFlow(n,noise,fade){return{n,noise,fade,pos:new Float32Array(n*3),vel:new Float32Array(n*3),tmp:new Float32Array(n),age:new Float32Array(n),exitT:new Float32Array(n),seed:new Float32Array(n),stage:new Int8Array(n),sink:new Int16Array(n),src:new Int16Array(n),born:new Uint8Array(n),base:new Float32Array(n),wp:new Float32Array(n*3),hasWp:new Uint8Array(n)}}
/* solid parts the air has to go around (axis-aligned boxes: x0,x1,y0,y1,z0,z1) */
export const OBST=[
  {id:'board',b:[MB.x0-0.02,MB.x1+0.02,MB.y0-0.02,MB.y1+0.02,MB.z-0.04,BZ+0.05]},
  {id:'gpu',b:[GPU.x-0.5,GPU.x+0.1,GPU.y-GPU.len/2,GPU.y+GPU.len/2+0.04,BZ,BZ+GPU.h+0.08]},
  {id:'pump',b:[PUMP.x-0.38,PUMP.x+0.38,PUMP.y-0.38,PUMP.y+0.46,BZ,BZ+0.76]},
  {id:'ram',b:[RAM_X-0.7,RAM_X+0.7,RAM_Y[1]-0.05,RAM_Y[0]+0.05,BZ,BZ+0.6]},
  {id:'vrm',b:[MB.x1-1.55,MB.x1,MB.y1-0.68,MB.y1+0.1,BZ,BZ+0.42]},
  {id:'bay',b:[-1.83,0.05,MB.y1+0.12,HB,TRAY_Z,0.2]},
  {id:'psu',b:[PSU.x-PSU.w/2,PSU.x+PSU.w/2,0,PSU.y+PSU.h/2,PSU.z-PSU.d/2,PSU.z+PSU.d/2]},
  {id:'rad',b:[RAD.x-0.15,RAD.x+0.15,RAD.y-1.99,RAD.y+1.99,RAD.z-0.6,RAD.z+0.6]},
];
function pushOut(F,k,skipRad){
  let x=F.pos[k],y=F.pos[k+1],z=F.pos[k+2];
  for(const o of OBST){if(skipRad&&o.id==='rad')continue;const b=o.b;
    if(x>b[0]&&x<b[1]&&y>b[2]&&y<b[3]&&z>b[4]&&z<b[5]){
      const d=[x-b[0],b[1]-x,y-b[2],b[3]-y,z-b[4],b[5]-z];let m=0;for(let q=1;q<6;q++)if(d[q]<d[m])m=q;
      const ax=m>>1,sgn=m%2?1:-1,e=0.012;
      if(ax===0){x=sgn>0?b[1]+e:b[0]-e;F.vel[k]*=-0.15}else if(ax===1){y=sgn>0?b[3]+e:b[2]-e;F.vel[k+1]*=-0.15}else{z=sgn>0?b[5]+e:b[4]-e;F.vel[k+2]*=-0.15}
    }}
  F.pos[k]=x;F.pos[k+1]=y;F.pos[k+2]=z;
}
/* if the straight path to the target crosses the motherboard, detour around its nearest sensible edge */
function planRoute(F,i,x,y,z,tx,ty,tz){
  F.hasWp[i]=0;const zp=MB.z,behind=z<zp-0.02,tBehind=tz<zp-0.02;if(behind===tBehind)return;
  const u=(zp-z)/((tz-z)||1e-3),cx=x+(tx-x)*u,cy=y+(ty-y)*u,m=0.25;
  if(cx<MB.x0-m||cx>MB.x1+m||cy<MB.y0-m||cy>MB.y1+m)return;
  const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),j=(Math.random()-0.5)*0.4;
  const opts=[[MB.x0-0.22,cl(cy+j,MB.y0,MB.y1)],[MB.x1+0.2,cl(cy+j,MB.y0,MB.y1)],[cl(cx+j,MB.x0,MB.x1),Math.min(MB.y1+0.18,HB-0.12)],[cl(cx+j,MB.x0,MB.x1),MB.y0-0.28]];
  let best=null,bd=1e9;for(const[ex,ey]of opts){const ex2=cl(ex,-W/2+0.14,W/2-0.14);const d=Math.hypot(ex2-x,ey-y)+Math.hypot(tx-ex2,ty-ey)*0.6;if(d<bd){bd=d;best=[ex2,ey]}}
  F.wp[i*3]=best[0];F.wp[i*3+1]=best[1];F.wp[i*3+2]=zp;F.hasWp[i]=1;
}
const _a=V(0,0,0),_b=V(0,0,0),_c=V(0,0,0);
function spawnP(F,i,scatter){
  const si=pickW(SOURCES),s=SOURCES[si];F.src[i]=si;F.sink[i]=pickW(SINKS);
  if(Math.random()<0.09){   // warm air pushed out of the GPU's fin stack, along its front edge and top end; sparse on purpose
    const k=i*3,top=Math.random()<0.3,x=GPU.x-0.22+(Math.random()-0.5)*0.4,y=top?GPU.y+GPU.len/2+0.08:GPU.y+(Math.random()-0.5)*GPU.len*0.9,z=top?BZ+0.2+Math.random()*0.8:BZ+GPU.h+0.08;
    F.pos[k]=x;F.pos[k+1]=y;F.pos[k+2]=z;F.vel[k]=0;F.vel[k+1]=top?0.6:0.25;F.vel[k+2]=top?0.05:0.55;
    F.stage[i]=1;F.exitT[i]=0;F.tmp[i]=0.6+Math.random()*0.25;F.age[i]=scatter?-Math.random()*7:0;F.seed[i]=Math.random()*100;F.born[i]=1;
    const sk=SINKS[F.sink[i]];planRoute(F,i,x,y,z,sk.p.x,sk.p.y,sk.p.z);return;
  }
  let x,y,z;
  if(s.group==='floor'){const side=Math.random(),out=0.25+Math.random()*0.9;y=0.08+Math.random()*0.62;
    if(side<0.5){x=(Math.random()-0.5)*W;z=D/2+out}else{x=(side<0.75?-1:1)*(W/2+out);z=0.05+Math.random()*1.75}}   // front half of the base only, clear of the PSU
  else{_a.set(1,0,0);_b.crossVectors(s.n,_a).normalize();_c.crossVectors(s.n,_b).normalize();const ang=Math.random()*Math.PI*2,rad=Math.sqrt(Math.random())*s.r,back=0.35+Math.random()*1.2;
    x=s.p.x+_b.x*Math.cos(ang)*rad+_c.x*Math.sin(ang)*rad-s.n.x*back;y=s.p.y+_b.y*Math.cos(ang)*rad+_c.y*Math.sin(ang)*rad-s.n.y*back;z=s.p.z+_b.z*Math.cos(ang)*rad+_c.z*Math.sin(ang)*rad-s.n.z*back}
  const k=i*3;F.pos[k]=x;F.pos[k+1]=y;F.pos[k+2]=z;F.stage[i]=0;F.exitT[i]=0;
  const sp=fanSpeed(s.group)*0.5,dl=Math.hypot(s.p.x-x,s.p.y-y,s.p.z-z)||1;F.vel[k]=(s.p.x-x)/dl*sp;F.vel[k+1]=(s.p.y-y)/dl*sp;F.vel[k+2]=(s.p.z-z)/dl*sp;
  F.tmp[i]=Math.random()*0.04;F.age[i]=scatter?-Math.random()*7:0;F.seed[i]=Math.random()*100;F.born[i]=1;F.hasWp[i]=0;
}
/* the shell: air only crosses it where there is mesh (side strips, top panel, rear hex, the base); glass and solid panels bounce it back */
function meshAt(axis,side,x,y,z){
  if(axis===1)return side>0&&Math.abs(x)<TOP_GRILLE.x&&z>TOP_GRILLE.z0&&z<TOP_GRILLE.z1;      // top panel; nothing through the floor
  if(y<BASE)return !(axis===2&&side<0);                                  // base: slots front and sides, solid back
  if(y>HB)return false;                                                  // hood sides are solid
  if(axis===0)return side>0?z>D/2-STRIP:z<-D/2+STRIP;            // each side is glass except its perforated strip
  return side<0&&y>REAR_HEX.y0&&y<REAR_HEX.y1&&Math.abs(x)<REAR_HEX.x;                      // rear hex mesh; the front is all glass
}
const inShell=(x,y,z)=>Math.abs(x)<W/2&&Math.abs(z)<D/2&&y>0&&y<H;
function contain(F,k,px,py,pz){
  const x=F.pos[k],y=F.pos[k+1],z=F.pos[k+2],was=inShell(px,py,pz);if(was===inShell(x,y,z))return;
  const ox=was?x:px,oy=was?y:py,oz=was?z:pz;let axis,side,t;
  if(Math.abs(ox)>=W/2){axis=0;side=Math.sign(ox);t=(side*W/2-px)/((x-px)||1e-6)}
  else if(Math.abs(oz)>=D/2){axis=2;side=Math.sign(oz);t=(side*D/2-pz)/((z-pz)||1e-6)}
  else{axis=1;side=oy>=H?1:-1;t=((side>0?H:0)-py)/((y-py)||1e-6)}
  t=Math.max(0,Math.min(1,t));if(meshAt(axis,side,px+(x-px)*t,py+(y-py)*t,pz+(z-pz)*t))return;
  const back=was?-1:1,e=0.02;
  if(axis===0){F.pos[k]=side*(W/2+back*e);F.vel[k]*=-0.3}
  else if(axis===2){F.pos[k+2]=side*(D/2+back*e);F.vel[k+2]*=-0.3}
  else{F.pos[k+1]=(side>0?H:0)+side*back*e;F.vel[k+1]*=-0.3}
}
function heatAt(x,y,z){
  const gpuP=Math.max(0,(GROUPS.gpu.temp-28)/50),cpuP=Math.max(0,(GROUPS.rad.temp-35)/60);let h=0.012;
  const dg=Math.hypot(x-(GPU.x-0.2),(y-GPU.y)*0.55,z-(BZ+0.57));if(dg<1.2)h+=gpuP*1.15*(1-dg/1.2);
  const dc=Math.hypot(x-PUMP.x,y-(PUMP.y+0.4),z-(BZ+0.3));if(dc<0.9)h+=cpuP*0.35*(1-dc/0.9);
  return h;
}
function stepFlow(F,dt){
  const radHeat=0.3+0.65*Math.max(0,Math.min(1,(GROUPS.rad.temp-35)/45)),nz=F.noise,t=simT;
  for(let i=0;i<F.n;i++){
    F.age[i]+=dt;if(F.age[i]<0)continue;
    const k=i*3;let x=F.pos[k],y=F.pos[k+1],z=F.pos[k+2],vx=F.vel[k],vy=F.vel[k+1],vz=F.vel[k+2];const px=x,py=y,pz=z;
    const s=SINKS[F.sink[i]],src=SOURCES[F.src[i]];if(!s||!src){spawnP(F,i);continue}
    const sd=F.seed[i];
    if(F.stage[i]===0){            // drawn in toward its intake fan
      const ex=src.p.x-x,ey=src.p.y-y,ez=src.p.z-z,ed=Math.hypot(ex,ey,ez)||1e-3,isp=fanSpeed(src.group)*(0.45+Math.min(1,0.8/ed)*0.95),st=Math.min(1,2.4*dt);
      vx+=(ex/ed*isp-vx)*st;vy+=(ey/ed*isp-vy)*st;vz+=(ez/ed*isp-vz)*st;
      vx+=Math.sin(y*2.3+t+sd)*0.3*nz*dt;vz+=Math.cos(x*2.1-t*0.8+sd)*0.3*nz*dt;
      if(ed<src.r*0.75){F.stage[i]=1;const sp=fanSpeed(src.group);vx=src.n.x*sp;vy=src.n.y*sp;vz=src.n.z*sp;
        planRoute(F,i,x+src.n.x*0.4,y+src.n.y*0.4,z+src.n.z*0.4,s.p.x,s.p.y,s.p.z)}
    }else if(F.stage[i]===1){      // through the case, picking up heat, toward an exhaust (around the board if needed)
      let tx=s.p.x,ty=s.p.y,tz=s.p.z;
      if(F.hasWp[i]){tx=F.wp[i*3];ty=F.wp[i*3+1];tz=F.wp[i*3+2];if(Math.hypot(tx-x,ty-y,tz-z)<0.32){F.hasWp[i]=0;planRoute(F,i,x,y,z,s.p.x,s.p.y,s.p.z)}}
      const dx=tx-x,dy=ty-y,dz=tz-z,dist=Math.hypot(dx,dy,dz)||1e-3;
      const sDist=F.hasWp[i]?9:dist;
      const sp=fanSpeed(s.group)*(0.75+Math.min(1,1.6/dist)*0.5),st=Math.min(1,(F.hasWp[i]?1.8:0.9)*dt);
      vx+=(dx/dist*sp-vx)*st;vy+=(dy/dist*sp-vy)*st;vz+=(dz/dist*sp-vz)*st;
      vy+=F.tmp[i]*0.9*dt;
      vx+=Math.sin(y*1.9+t*0.9+sd)*0.6*nz*dt;vz+=Math.cos(x*1.7-t*0.7+sd*1.3)*0.6*nz*dt;vy+=Math.sin(z*2.1+t*1.1+sd*0.7)*0.28*nz*dt;
      if(y>BASE&&y<HB&&Math.abs(x)<W/2&&Math.abs(z)<D/2){F.tmp[i]=Math.min(1,F.tmp[i]+heatAt(x,y,z)*dt*1.6);
        const lim=W/2-0.1;if(Math.abs(x)>lim&&!s.rad){x=Math.sign(x)*lim;vx*=-0.3}if(Math.abs(z)>D/2-0.1&&s.n.z===0){z=Math.sign(z)*(D/2-0.1);vz*=-0.3}}
      if(sDist<s.r*0.9){F.stage[i]=2;F.exitT[i]=0;F.tmp[i]=Math.max(F.tmp[i],s.rad?Math.max(0.55,radHeat)*(0.85+Math.random()*0.3):0.4+Math.random()*0.2)}   // exhaust always leaves warmer
    }else{                          // pushed out of the exhaust and spreading
      F.exitT[i]+=dt;const sp=fanSpeed(s.group)*1.35,e=Math.min(1,2.5*dt);
      vx+=(s.n.x*sp-vx)*e;vy+=(s.n.y*sp-vy)*e;vz+=(s.n.z*sp-vz)*e;
      const spread=inShell(x,y,z)?0.15:1;
      vx+=Math.sin(sd+t*2)*0.9*nz*spread*dt;vz+=Math.cos(sd*1.7+t*1.6)*0.9*nz*spread*dt;vy+=Math.sin(sd*0.5+t*1.3)*0.5*nz*spread*dt;
      if(F.exitT[i]>F.fade){spawnP(F,i);continue}
    }
    x+=vx*dt;y+=vy*dt;z+=vz*dt;
    if(F.age[i]>18){spawnP(F,i);continue}
    F.pos[k]=x;F.pos[k+1]=y;F.pos[k+2]=z;F.vel[k]=vx;F.vel[k+1]=vy;F.vel[k+2]=vz;
    contain(F,k,px,py,pz);
    if(F.stage[i]===1||(F.stage[i]===2&&!s.rad))pushOut(F,k,F.stage[i]===2&&s.rad);   // slide around solid parts instead of passing through
  }
}
const SMOKE_N=small?70:120,TRACE_N=small?70:110,TRAIL=28;   // sparse on purpose: wisps and streaks, not fog
const smokeF=makeFlow(SMOKE_N,0.9,2.0),traceF=makeFlow(TRACE_N,0.5,1.3);
for(let i=0;i<SMOKE_N;i++)smokeF.base[i]=0.75+Math.random()*0.55;
// smoke: wisps drawn from warped noise, lit by the RGB around them and faded where they meet a surface
const NOISE=canvasTex(256,256,(g,w,h)=>{const im=g.createImageData(w,h),G=[...Array(4)].map((_,o)=>{const n=4<<o;return{n,v:Float32Array.from({length:n*n},rnd)}}),
  at=(x,y)=>{let s=0,a=0.5;for(const{n,v}of G){const X=x*n,Y=y*n,i=Math.floor(X),j=Math.floor(Y),f=X-i,q=Y-j,u=f*f*(3-2*f),t=q*q*(3-2*q),p=(a,b)=>v[((b%n+n)%n)*n+(a%n+n)%n];s+=a*((p(i,j)*(1-u)+p(i+1,j)*u)*(1-t)+(p(i,j+1)*(1-u)+p(i+1,j+1)*u)*t);a*=0.5}return s};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,q=at(u,v),r=at(u+0.31+q*0.35,v+0.17-q*0.3),c=255*Math.max(0,Math.min(1,at(u+r*0.55,v+q*0.5)*1.25)),k=(y*w+x)*4;im.data[k]=im.data[k+1]=im.data[k+2]=c;im.data[k+3]=255}g.putImageData(im,0,0)},{color:false,rep:[1,1]});
const sGeo=new THREE.BufferGeometry();
const sCol=new Float32Array(SMOKE_N*3),sAlp=new Float32Array(SMOKE_N),sSiz=new Float32Array(SMOKE_N),sRot=new Float32Array(SMOKE_N),sSeed=Float32Array.from({length:SMOKE_N},()=>Math.random());
sGeo.setAttribute('position',new THREE.BufferAttribute(smokeF.pos,3));sGeo.setAttribute('pcolor',new THREE.BufferAttribute(sCol,3));sGeo.setAttribute('seed',new THREE.BufferAttribute(sSeed,1));
sGeo.setAttribute('alpha',new THREE.BufferAttribute(sAlp,1));sGeo.setAttribute('psize',new THREE.BufferAttribute(sSiz,1));sGeo.setAttribute('prot',new THREE.BufferAttribute(sRot,1));
const uRoom={value:1};
const LIT=`uniform highp sampler3D lvRgbT;uniform vec3 lvMin,lvSize,lvColor;uniform float uRoom;vec3 lvAir(vec3 p){vec3 u=(p-lvMin)/lvSize;float e=step(0.0,u.x)*step(0.0,u.y)*step(0.0,u.z)*step(u.x,1.0)*step(u.y,1.0)*step(u.z,1.0);float s=texture(lvRgbT,clamp(u,0.0,1.0)).x;return vec3(uRoom)+lvColor*s*s*${(RANGE.rgb*3).toFixed(1)}*e;}`;
const sMat=new THREE.ShaderMaterial({uniforms:{uScale:{value:600},uTex:{value:NOISE},uTime:{value:0},uRoom,...light},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:`attribute vec3 pcolor;attribute float alpha,psize,prot,seed;varying vec3 vC;varying float vA,vR,vS;uniform float uScale;${LIT}
    void main(){vC=pcolor*lvAir(position);vA=alpha;vR=prot;vS=seed;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=min(psize*uScale/-mv.z,700.0);gl_Position=projectionMatrix*mv;vA*=smoothstep(0.6,2.2,-mv.z);}`,
  fragmentShader:`uniform sampler2D uTex;uniform float uTime;varying vec3 vC;varying float vA,vR,vS;
    void main(){vec2 p=gl_PointCoord-0.5;float c=cos(vR),s=sin(vR);vec2 q=mat2(c,-s,s,c)*p;q.y*=1.5;float r=length(q)*2.0;if(r>1.0)discard;
      vec2 w=vec2(texture2D(uTex,q*0.35+vS+uTime*0.012).r,texture2D(uTex,q*0.35-vS*1.7).r)-0.5;float n=texture2D(uTex,q*0.55+w*0.5+vec2(vS*3.1,-uTime*0.03)).r;
      float a=smoothstep(0.36,0.78,n)*pow(1.0-r,1.4)*vA*2.4;if(a<0.002)discard;gl_FragColor=vec4(vC*a,1.0);}`});
const smoke=new THREE.Points(sGeo,sMat);smoke.frustumCulled=false;smoke.renderOrder=5;smoke.userData.fx=true;scene.add(smoke);
// wind streaks: tapered ribbons with soft edges trailing each tracer, so they read as motion blur
const trailHist=new Float32Array(TRACE_N*TRAIL*3);let trailClock=0;
const SEG=TRAIL-1,QV=TRACE_N*SEG*4;
const rPos=new Float32Array(QV*3),rOth=new Float32Array(QV*3),rSide=new Float32Array(QV),rAcr=new Float32Array(QV),rT=new Float32Array(QV),rA=new Float32Array(QV),rCol=new Float32Array(QV*3),rIdx=new Uint32Array(TRACE_N*SEG*6);
for(let q=0;q<TRACE_N*SEG;q++){const v=q*4,o=q*6;rIdx.set([v,v+1,v+2,v+1,v+3,v+2],o);rSide.set([-1,1,1,-1],v);rAcr.set([-1,1,-1,1],v)}
const lGeo=new THREE.BufferGeometry();
lGeo.setAttribute('position',new THREE.BufferAttribute(rPos,3));lGeo.setAttribute('aOther',new THREE.BufferAttribute(rOth,3));lGeo.setAttribute('aSide',new THREE.BufferAttribute(rSide,1));
lGeo.setAttribute('aAcross',new THREE.BufferAttribute(rAcr,1));lGeo.setAttribute('aT',new THREE.BufferAttribute(rT,1));lGeo.setAttribute('aA',new THREE.BufferAttribute(rA,1));lGeo.setAttribute('aCol',new THREE.BufferAttribute(rCol,3));
lGeo.setIndex(new THREE.BufferAttribute(rIdx,1));
const lMat=new THREE.ShaderMaterial({uniforms:{uRes:{value:new THREE.Vector2(800,600)},uW:{value:3.2},uRoom,...light},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:`attribute vec3 aOther;attribute float aSide;attribute float aAcross;attribute float aT;attribute float aA;attribute vec3 aCol;uniform vec2 uRes;uniform float uW;varying vec3 vC;${LIT}varying float vA;varying float vX;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vec4 p=projectionMatrix*mv;vec4 o=projectionMatrix*modelViewMatrix*vec4(aOther,1.0);
      vec2 d=(o.xy/o.w-p.xy/p.w)*uRes;float l=length(d);vec2 dir=l>1e-4?d/l:vec2(1.0,0.0);vec2 n=vec2(-dir.y,dir.x);
      float w=uW*(1.0-aT*0.82)*clamp(9.0/-mv.z,0.55,1.8);p.xy+=n*aSide*w*2.0/uRes*p.w;
      vC=aCol*min(lvAir(position)*1.4,vec3(1.6));vA=aA*pow(1.0-aT,1.25)*smoothstep(-0.02,0.10,aT)*smoothstep(0.4,1.6,-mv.z);vX=aAcross;gl_Position=p;}`,
  fragmentShader:`varying vec3 vC;varying float vA;varying float vX;void main(){float e=1.0-abs(vX);float a=vA*e*e*(3.0-2.0*e);if(a<0.003)discard;gl_FragColor=vec4(vC*a,1.0);}`});
const streaks=new THREE.Mesh(lGeo,lMat);streaks.frustumCulled=false;streaks.renderOrder=6;streaks.userData.fx=true;scene.add(streaks);
const cool=new THREE.Color('#5fb0ff'),mid=new THREE.Color('#e3ecff'),warm=new THREE.Color('#ffa868'),neutral=new THREE.Color('#e8edf6'),tc=new THREE.Color();
let tintOn=true,airMode='both';
export const setTint=on=>{tintOn=on;if(reduce)drawSmoke()};
export const setRoom=v=>{uRoom.value=v};   // how much room light the air catches, on top of the RGB
export function setAir(m){airMode=m;smoke.visible=m==='smoke'||m==='both';streaks.visible=m==='streaks'||m==='both'}
export function stepAir(dt){if(reduce||airMode==='off')return;simT+=dt;if(smoke.visible){stepFlow(smokeF,dt);drawSmoke()}if(streaks.visible){stepFlow(traceF,dt);drawStreaks(dt)}}
whenResized((r,dpr)=>{sMat.uniforms.uScale.value=r.height*dpr/(2*Math.tan(cam.fov*Math.PI/360));lMat.uniforms.uRes.value.set(r.width*dpr,r.height*dpr);lMat.uniforms.uW.value=3.2*dpr});
function tempColor(T,out){if(!tintOn)return out.copy(neutral);if(T<0.5)return out.copy(cool).lerp(mid,T*2);return out.copy(mid).lerp(warm,(T-0.5)*2)}
function drawSmoke(){
  const F=smokeF,aBase=0.05*(airMode==='both'?0.75:1);sMat.uniforms.uTime.value=simT;
  for(let i=0;i<F.n;i++){
    if(F.age[i]<0){sAlp[i]=0;continue}
    const fin=Math.min(1,F.age[i]/0.9),fout=F.stage[i]===2?Math.max(0,1-F.exitT[i]/F.fade):1;
    sAlp[i]=aBase*fin*fout;sSiz[i]=F.base[i]*(1+F.age[i]*0.05+(F.stage[i]===2?F.exitT[i]*0.9:0));
    sRot[i]=F.seed[i]+F.age[i]*(F.seed[i]%2<1?0.35:-0.35);
    tempColor(F.stage[i]===0?0:F.tmp[i],tc);sCol[i*3]=tc.r;sCol[i*3+1]=tc.g;sCol[i*3+2]=tc.b;
  }
  sGeo.attributes.position.needsUpdate=sGeo.attributes.pcolor.needsUpdate=sGeo.attributes.alpha.needsUpdate=sGeo.attributes.psize.needsUpdate=sGeo.attributes.prot.needsUpdate=true;
}
function drawStreaks(dt){
  const F=traceF,aBase=0.62;trailClock+=dt;const sample=trailClock>=1/60;if(sample)trailClock=0;
  for(let i=0;i<F.n;i++){
    const hb=i*TRAIL*3,k=i*3;
    if(F.born[i]){for(let j=0;j<TRAIL;j++){trailHist[hb+j*3]=F.pos[k];trailHist[hb+j*3+1]=F.pos[k+1];trailHist[hb+j*3+2]=F.pos[k+2]}F.born[i]=0}
    else if(sample){trailHist.copyWithin(hb+3,hb,hb+(TRAIL-1)*3);trailHist[hb]=F.pos[k];trailHist[hb+1]=F.pos[k+1];trailHist[hb+2]=F.pos[k+2]}
    const fin=F.age[i]<0?0:Math.min(1,F.age[i]/0.6),fout=F.stage[i]===2?Math.max(0,1-F.exitT[i]/F.fade):1,a=aBase*fin*fout;
    tempColor(F.stage[i]===0?0:F.tmp[i],tc);
    for(let j=0;j<SEG;j++){
      const q=(i*SEG+j)*4;
      const ax=j===0?F.pos[k]:trailHist[hb+j*3],ay=j===0?F.pos[k+1]:trailHist[hb+j*3+1],az=j===0?F.pos[k+2]:trailHist[hb+j*3+2];
      const bx=trailHist[hb+(j+1)*3],by=trailHist[hb+(j+1)*3+1],bz=trailHist[hb+(j+1)*3+2];
      for(let c=0;c<4;c++){const v=(q+c)*3,isA=c<2;
        rPos[v]=isA?ax:bx;rPos[v+1]=isA?ay:by;rPos[v+2]=isA?az:bz;
        rOth[v]=isA?bx:ax;rOth[v+1]=isA?by:ay;rOth[v+2]=isA?bz:az;
        rT[q+c]=(isA?j:j+1)/SEG;rA[q+c]=a;rCol[v]=tc.r;rCol[v+1]=tc.g;rCol[v+2]=tc.b}
    }
  }
  const at=lGeo.attributes;at.position.needsUpdate=at.aOther.needsUpdate=at.aT.needsUpdate=at.aA.needsUpdate=at.aCol.needsUpdate=true;
}
export function resetAir(){buildFlow();for(let i=0;i<SMOKE_N;i++)spawnP(smokeF,i,true);for(let i=0;i<TRACE_N;i++)spawnP(traceF,i,true);
  if(reduce){for(let n=0;n<320;n++){simT+=1/30;stepFlow(smokeF,1/30);stepFlow(traceF,1/30);drawStreaks(1/30)}drawSmoke()}}
