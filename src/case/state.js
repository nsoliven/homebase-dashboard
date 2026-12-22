// Fan groups and readings shared by the 3D scene and the side panel. Defaults are prox at 19:00 on 2026-10-15.
export const HEADERS = [   // BIOS names, confirmed by the owner 2026-10-15. System Fan 1 and 6 are empty.
  { id: 'CPU Fan 1', rpm: 1118, group: 'rad' },
  { id: 'Pump Sys Fan 1', rpm: 3200, group: 'pump' },
  { id: 'System Fan 2', rpm: 813, group: 'top' },
  { id: 'System Fan 3', rpm: 1101, group: 'rear' },
  { id: 'System Fan 4', rpm: 1114, group: 'rear' },
  { id: 'System Fan 5', rpm: 852, group: 'floor' },
];
export const GROUPS = {
  rad: { name: 'Radiator', count: '3 × 120 mm', dir: 'Exhaust · right grille', color: '#4a5fd6', src: 'tctl', temp: 61, duty: 38, curve: [[50, 20], [80, 45], [95, 60], [100, 100]] },
  top: { name: 'Top', count: '2 × 120 mm', dir: 'Exhaust · up', color: '#e0832f', src: 'system', temp: 39, duty: 42, curve: [[50, 40], [60, 55], [65, 70], [68, 100]] },
  floor: { name: 'Floor intake', count: '2 × 140 mm', dir: 'Intake · from below', color: '#2f9a62', src: 'system', temp: 39, duty: 32, curve: [[50, 40], [60, 55], [65, 80], [68, 100]] },
  rear: { name: 'Back', count: '2 × 120 mm', dir: '', flow: 'in', color: '#9b59c9', src: 'system', temp: 39, duty: 40, curve: [[50, 40], [60, 55], [65, 70], [68, 100]] },
  pump: { name: 'AIO pump', count: 'Galahad II', dir: 'Coolant loop', color: '#3f8fd8', src: 'tctl', temp: 61, duty: 100, curve: [[30, 100], [100, 100]], fixed: true },
  gpu: { name: 'GPU fans', count: '3 × 80 mm · driver', dir: 'Read-only', color: '#8d95a7', src: 'gpu', temp: 41, duty: 0, curve: [[50, 0], [60, 30], [75, 55], [85, 80]], readonly: true },
};
export const rearDir = () => GROUPS.rear.flow === 'in' ? 'Intake · from the back' : 'Exhaust · out the back';
GROUPS.rear.dir = rearDir();

export const liveRpm = {};   // filled from prox when fan control is connected
export const rpmOf = g => {
  if (liveRpm[g] != null) return liveRpm[g];
  const h = HEADERS.filter(h => h.group === g);
  return h.length ? Math.round(h.reduce((a, b) => a + b.rpm, 0) / h.length) : 0;
};
// rough fan airflow: ~60 CFM for a 120 mm fan at 1,500 rpm, scaling with rpm and diameter³; radiators restrict ~35%
export const cfm = (rpm, size) => 60 * (rpm / 1500) * Math.pow(size / 1.2, 3);

export const selection = { group: 'rad', at: -1 };   // `at` is when it was picked, in seconds; -1 means nothing is ringed yet
