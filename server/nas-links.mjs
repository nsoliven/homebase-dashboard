// Deep links into the TrueNAS web UI. Pages are a fixed list, and pool or dataset
// names must match the current NAS reading, so this can never become an open redirect.
const PAGES = {
  dashboard: () => '/ui/dashboard',
  storage: () => '/ui/storage',
  disks: () => '/ui/storage/disks',
  scrubs: () => '/ui/data-protection',
  config: () => '/ui/system/general',
  boot: () => '/ui/system/boot/status',
  reports: () => '/ui/reportsdashboard/disk',
  pool: (nas, name) => { const p = nas?.pools?.find(p => p.name === name); return p && Number.isInteger(p.id) ? `/ui/storage/${p.id}/devices` : null; },
  dataset: (nas, name) => {
    const [pool, ...rest] = String(name || '').split('/'), child = rest.join('/');
    return child && nas?.pools?.find(p => p.name === pool)?.datasets?.some(d => d.name === child) ? `/ui/datasets/${encodeURIComponent(`${pool}/${child}`)}` : null;
  },
};
export const NAS_PAGES = Object.keys(PAGES);

export function nasLink(base, nas, page, name) {
  if (!base || !Object.hasOwn(PAGES, page)) return null;
  let origin;
  try { const u = new URL(base); if (u.protocol !== 'https:') return null; origin = u.origin; } catch { return null; }
  const path = PAGES[page](nas, name);
  return path ? origin + path : null;
}
