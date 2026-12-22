/* Homebase case view: a 3D model of prox's Tower 500 with fan curves and airflow. */
import { select } from './panel.js';
import { canvas, render, resize, firstLight, warmUp } from './stage.js';
import { resetAir, setAir, setTint, stepAir } from './air.js';
import { animate, lightReady, paintRgb, rgb, setHeat, setPanels, showCpuTemp } from './scene.js';
import { hover, moveCamera, placeLabels, setLabels, whenReadings } from './view.js';

/* inside the overview panel: report the page height to the dashboard and take the window height from it */
if (document.documentElement.classList.contains('embed')) {
  addEventListener('message', e => { if (e.origin === location.origin && e.source === parent && e.data?.type === 'homebase-viewport' && e.data.height > 200 && e.data.height < 5000) document.documentElement.style.setProperty('--host-vh', Math.round(e.data.height) + 'px'); });
  const wrap = document.querySelector('.wrap'), post = () => parent.postMessage({ type: 'homebase-case-height', height: Math.ceil(wrap.getBoundingClientRect().height) }, location.origin); new ResizeObserver(post).observe(wrap); addEventListener('load', post); post();
}

const $ = id => document.getElementById(id);
const choice = (prefix, keys, apply) => { const set = k => { keys.forEach(n => $(prefix + n).setAttribute('aria-pressed', n === k)); apply(k); }; keys.forEach(k => { $(prefix + k).onclick = () => set(k); }); return set; };
const toggle = (id, apply) => { const b = $(id); b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); apply(on); }; };
const air = choice('air-', ['smoke', 'streaks', 'both', 'off'], setAir);
choice('pan-', ['on', 'ghost', 'off'], setPanels);
toggle('tog-tint', setTint); toggle('tog-heat', setHeat); toggle('tog-lbl', setLabels);

const SWATCHES = [['#2f5bff', 'Blue'], ['#00c2ff', 'Cyan'], ['#7a3cff', 'Purple'], ['#ff2fa8', 'Pink'], ['#ff3b30', 'Red'], ['#ff8a1f', 'Amber'], ['#2bd96b', 'Green'], ['#ffffff', 'White']];
const swatches = $('rgb-sw'), picker = $('rgb-color');
swatches.innerHTML = SWATCHES.map(([hex, name]) => `<button data-c="${hex}" title="${name}" aria-label="${name}" aria-pressed="false" style="background:${hex}"></button>`).join('');
const power = choice('rgb-', ['off', 'on'], k => { rgb.on = k === 'on'; paintRgb(); const hex = '#' + rgb.color.getHexString(); swatches.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === hex)); picker.value = hex; });
const setColor = hex => { rgb.color.set(hex); power('on'); };   // picking a colour turns the lights on
swatches.querySelectorAll('button').forEach(b => { b.onclick = () => setColor(b.dataset.c); }); picker.addEventListener('input', e => setColor(e.target.value));

resetAir(); air('both'); power('on'); select('rad', true); whenReadings(showCpuTemp);
new ResizeObserver(resize).observe(canvas); resize();
// nothing is drawn while the case is scrolled out of view, in the dashboard or on its own page
let onScreen = true; new IntersectionObserver(e => { onScreen = e.at(-1).isIntersecting; }).observe(canvas);
await Promise.all([warmUp(), lightReady]); await firstLight();
let last = performance.now();
requestAnimationFrame(function frame(now) {
  const ms = now - last, dt = Math.min(0.05, ms / 1000); last = now; if (!onScreen) return requestAnimationFrame(frame);
  moveCamera(now, dt); animate(now / 1000, dt, hover); stepAir(dt); render(ms); placeLabels(); requestAnimationFrame(frame);
});
