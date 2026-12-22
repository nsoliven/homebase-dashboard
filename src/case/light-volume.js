// Path-traced light for the case, baked by scripts/bake-case-light.mjs and read by every surface in the scene.
// All the RGB in the build is one colour, so its light is stored without colour and tinted at runtime: any
// swatch gets real bounce light, soft shadows and glow through the grilles for the cost of a 3D texture read.
import * as THREE from 'three';

export const GRID = { min: [-2.72, -0.24, -2.72], size: [5.44, 6.88, 5.44], n: [36, 46, 36] };
export const DESK = { min: [-7, -3.3], size: [14, 9], n: [224, 144] };
export const SPILL = 9;   // a camera exposes for the room, not the LEDs: spilled light is lifted against the parts that emit it
export const RANGE = { rgb: 6, sky: 1.5 };   // brightest value the 8-bit encoding can hold

export const light = {
  lvRgbT: { value: null }, lvSkyT: { value: null }, lvDeskT: { value: null },
  lvMin: { value: new THREE.Vector3(...GRID.min) }, lvSize: { value: new THREE.Vector3(...GRID.size) },
  lvColor: { value: new THREE.Color(0, 0, 0) },      // RGB colour × brightness
  lvAmbient: { value: new THREE.Color(0, 0, 0) },    // room light that reaches the inside of the case
};

const tex3d = (data) => {
  const t = new THREE.Data3DTexture(data, ...GRID.n);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
};
const emptyLight = () => { const v = GRID.n[0] * GRID.n[1] * GRID.n[2]; return new Uint8Array(v * 8 + DESK.n[0] * DESK.n[1] * 2); };
export function setLight(bytes) {
  const v = GRID.n[0] * GRID.n[1] * GRID.n[2] * 4;
  light.lvRgbT.value = tex3d(bytes.slice(0, v)); light.lvSkyT.value = tex3d(bytes.slice(v, v * 2));
  const d = new THREE.DataTexture(bytes.slice(v * 2), ...DESK.n, THREE.RGFormat, THREE.UnsignedByteType);
  d.minFilter = d.magFilter = THREE.LinearFilter; d.unpackAlignment = 1; d.needsUpdate = true; light.lvDeskT.value = d;
}
setLight(emptyLight());

// encoded texel: x = sqrt(mean light / range), yzw = direction / 3.2 + 0.5
const PARS = /* glsl */`
#ifdef LV_IN
  #define LV_GLINT 0.45   // inside, most lamps would be hidden by the case
#else
  #define LV_GLINT 1.1
#endif
uniform sampler3D lvRgbT, lvSkyT; uniform sampler2D lvDeskT; uniform vec3 lvMin, lvSize, lvColor, lvAmbient; uniform float lvBias, lvTrans, lvGrain; varying vec3 vLvPos;
float lvRead(sampler3D t, vec3 p, vec3 n, float range){
  vec3 u=(p-lvMin)/lvSize; vec4 s=texture(t,clamp(u,0.0,1.0)); vec3 d=(s.yzw-0.5)*3.2;
  return s.x*s.x*range*max(0.0,1.0+dot(d,n));
}
float lvHash(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float lvNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(lvHash(i),lvHash(i+vec3(1,0,0)),f.x),mix(lvHash(i+vec3(0,1,0)),lvHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(lvHash(i+vec3(0,0,1)),lvHash(i+vec3(1,0,1)),f.x),mix(lvHash(i+vec3(0,1,1)),lvHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
#ifdef LV_GLOW
varying float vGlow; uniform float uGlow;
#endif
`;
const GRAIN = /* glsl */`
if(lvGrain>0.0){ vec3 q=vLvPos*lvGrain; float fade=1.0-smoothstep(0.35,1.2,length(fwidth(q)));
  if(fade>0.01){ vec3 g=vec3(lvNoise(q),lvNoise(q+17.3),lvNoise(q+41.7))-0.5; normal=normalize(normal+g*0.04*fade); } }
`;
const APPLY = /* glsl */`
// A lamp mirrored in a small shiny part is a pinpoint hundreds of times brighter than white. The glow pass would swell it into a
// white ball that blinks as the camera turns, so highlights stop below the point where glow starts.
reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(LV_GLINT));
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect=min(clearcoatSpecularDirect,vec3(LV_GLINT));
#endif
{
  vec3 lvN=inverseTransformDirection(geometryNormal,viewMatrix), lvV=inverseTransformDirection(geometryViewDir,viewMatrix), lvR=reflect(-lvV,lvN);
  #ifdef LV_DESK
    vec2 du=(vLvPos.xz-vec2(${DESK.min.map(v => v.toFixed(2))}))/vec2(${DESK.size.map(v => v.toFixed(2))}); vec2 ds=texture(lvDeskT,du).rg; ds*=ds;
    float lvSky=ds.g*${RANGE.sky.toFixed(1)}, lvRgb=ds.r*${(RANGE.rgb * 12).toFixed(1)}; float lvSpec=lvSky;
  #else
    vec3 lp=vLvPos+lvN*lvBias;
    float lvSky=lvRead(lvSkyT,lp,lvN,${RANGE.sky.toFixed(1)}), lvRgb=lvRead(lvRgbT,lp,lvN,${RANGE.rgb.toFixed(1)});
    float lvSpec=clamp(lvRead(lvSkyT,lp,lvR,${RANGE.sky.toFixed(1)})*1.3,0.0,1.0);
    if(lvTrans>0.0) lvRgb+=lvTrans*lvRead(lvRgbT,vLvPos-lvN*0.16,-lvN,${RANGE.rgb.toFixed(1)});
  #endif
  #ifdef LV_GLOW
    lvRgb*=0.28;   // parts that hold LEDs are lit from within; their own glow would otherwise flatten them
  #endif
  irradiance+=PI*lvRgb*lvColor*${SPILL.toFixed(1)};
  #ifdef LV_IN
    iblIrradiance*=0.0; irradiance+=PI*lvSky*lvAmbient;   // inside, the reflections come from a capture of the case itself
  #else
    iblIrradiance*=lvSky; radiance*=lvSpec;
    #ifdef USE_CLEARCOAT
      clearcoatRadiance*=lvSpec;
    #endif
  #endif
}
`;
function patch(shader) {
  Object.assign(shader.uniforms, light, this.userData.uniforms || {});
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vLvPos;\n#ifdef LV_GLOW\nattribute float aGlow;varying float vGlow;\n#endif')
    .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 lvP=vec4(transformed,1.0);
      #ifdef USE_INSTANCING
        lvP=instanceMatrix*lvP;
      #endif
      vLvPos=(modelMatrix*lvP).xyz; }
      #ifdef LV_GLOW
        vGlow=aGlow;
      #endif`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\n' + PARS)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GRAIN)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef LV_GLOW\ntotalEmissiveRadiance+=lvColor*vGlow*uGlow;\n#endif')
    .replace('#include <lights_fragment_end>', APPLY + '#include <lights_fragment_end>');
}

/* A standard material that is lit by the baked volume.
   zone: 'in' (inside the case), 'out' (its shell), 'desk'. trans: how much light comes through from behind.
   grain: powder-coat texture scale. glow: the geometry carries an aGlow attribute that lights up with the RGB. */
export function lit({ zone = 'in', bias = zone === 'in' ? 0.09 : 0.17, trans = 0, grain = 0, glow = 0, bake, ...params }) {
  const physical = 'clearcoat' in params || 'sheen' in params || 'anisotropy' in params;
  const m = new (physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(params);
  m.defines = { ...m.defines }; m.userData.uniforms = { lvBias: { value: bias }, lvTrans: { value: trans }, lvGrain: { value: grain } };   // uniforms, not defines: every define is another shader to compile
  if (zone === 'in') m.defines.LV_IN = 1;
  if (zone === 'desk') m.defines.LV_DESK = 1;
  if (glow) { m.defines.LV_GLOW = 1; m.userData.uniforms.uGlow = { value: glow }; }
  m.userData.zone = zone; m.userData.bake = bake || {};
  m.onBeforeCompile = patch;
  return m;
}
