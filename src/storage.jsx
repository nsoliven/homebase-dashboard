import React from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Check, ExternalLink, CircleCheck, Database, HardDrive, OctagonAlert, ShieldCheck, TriangleAlert } from 'lucide-react';
import { age, bytes, duration, fmt, isNumber, percentage } from './api.js';
import { Chart, Empty, Panel } from './components.jsx';
import { RefreshButton } from './refresh.jsx';

const LAYOUT = { mirror: 'Mirror', raidz1: 'RAIDZ1', raidz2: 'RAIDZ2', raidz3: 'RAIDZ3', stripe: 'Stripe', 'single disk': 'Single disk', mixed: 'Mixed' };
const PVE_TYPE = { zfspool: 'ZFS pool', dir: 'Directory', nfs: 'NFS share', cifs: 'SMB share', lvmthin: 'LVM-thin', lvm: 'LVM', pbs: 'Backup server', rbd: 'Ceph', cephfs: 'CephFS' };
const day = ms => isNumber(ms) ? new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '—';

const nasHref = (page, name) => `/api/nas/open?page=${page}${name ? `&name=${encodeURIComponent(name)}` : ''}`;
/** Opens a fixed TrueNAS page in a new tab; plain text when no NAS address is configured. */
function NasLink({ links, page, name, className = '', children, title }) {
  return links ? <a className={`nas-link ${className}`} href={nasHref(page, name)} target="_blank" rel="noopener noreferrer" title={title || 'Open in TrueNAS'}>{children}</a> : <span className={className}>{children}</span>;
}
const errors = p => (p.readErrors || 0) + (p.writeErrors || 0) + (p.checksumErrors || 0);
const fill = p => percentage(p.used, p.total);
const free = p => isNumber(p.free) ? p.free : isNumber(p.total) && isNumber(p.used) ? p.total - p.used : null;
const damaged = p => p.statusCode === 'CORRUPT_DATA';
const unhealthy = p => p.status !== 'ONLINE' || p.healthy === false || (p.statusCode && p.statusCode !== 'OK') || errors(p) > 0;
/** One tone per pool: red for health problems, amber for space, accent when fine. */
export const poolTone = p => unhealthy(p) ? 'red' : fill(p) >= 85 ? 'amber' : 'accent';
const poolStatus = p => damaged(p) ? 'Damaged data' : p.status !== 'ONLINE' ? p.status.toLowerCase() : errors(p) ? 'Disk errors' : fill(p) >= 85 ? 'Nearly full' : 'Healthy';
const layout = p => p.layout ? `${LAYOUT[p.layout.kind] || p.layout.kind}${p.layout.disks > 1 ? ` · ${p.layout.disks} disks` : ''}` : 'ZFS pool';

function Bar({ value, tone, label, size = 'md' }) {
  return <div className={`capacity-bar ${tone} ${size}`} role="meter" aria-label={label} aria-valuenow={isNumber(value) ? Math.round(value) : undefined} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${isNumber(value) ? Math.min(100, value) : 0}%` }} /></div>;
}
function Chip({ tone, children }) { return <span className={`state-chip ${tone}`}>{children}</span>; }
function scrubText(scan) {
  if (!scan?.function) return 'Never';
  if (scan.state === 'SCANNING') return scan.paused ? `Paused at ${Math.floor(scan.percentage ?? 0)}%` : `Running · ${Math.floor(scan.percentage ?? 0)}%${isNumber(scan.secondsLeft) ? ` · ${duration(scan.secondsLeft)} left` : ''}`;
  if (scan.state === 'FINISHED') return `${day(scan.endedAt)}${scan.errors ? ` · ${scan.errors} repaired` : ''}`;
  return scan.state ? scan.state.toLowerCase() : '—';
}

/** Plain-language explanations for the problems the NAS reports. */
export function storageProblems(nas, host) {
  const out = [];
  for (const p of nas?.pools || []) {
    const counts = [p.checksumErrors && `${p.checksumErrors.toLocaleString()} checksum`, p.readErrors && `${p.readErrors.toLocaleString()} read`, p.writeErrors && `${p.writeErrors.toLocaleString()} write`].filter(Boolean).join(', ');
    const sameOnAll = p.disks?.length > 1 && p.disks.every(d => d.checksumErrors === p.disks[0].checksumErrors && d.checksumErrors > 0);
    if (damaged(p)) out.push({ id: `${p.name}:damaged`, tone: 'red', title: `${p.name} has damaged data`,
      text: `ZFS read blocks that failed their checksum${sameOnAll ? ' on every disk of the mirror, so it had no good copy to repair from' : ''}. Some files on this pool may be damaged.${counts ? ` Recorded: ${counts} errors. Each read of a damaged block counts again, so this can be a few files.` : ''}`,
      actions: [{ label: 'Pool devices', page: 'pool', name: p.name }, { label: 'Scrub tasks', page: 'scrubs' }],
      steps: [p.scan?.paused ? 'Resume the paused scrub in TrueNAS → Storage so ZFS checks every block.' : 'Run a scrub in TrueNAS → Storage so ZFS checks every block.', `Then run zpool status -v ${p.name} on the NAS to list the affected files, and restore those from a backup.`, sameOnAll ? 'Errors equal on both disks usually point to memory, a controller or cabling rather than one failing disk.' : 'Check SMART results for the disks with errors.'] });
    else if (unhealthy(p)) out.push({ id: `${p.name}:health`, tone: 'red', title: `${p.name}: ${poolStatus(p)}`, text: p.statusDetail || `Recorded: ${counts} errors.`, actions: [{ label: 'Pool devices', page: 'pool', name: p.name }, { label: 'Disks', page: 'disks' }], steps: ['Open the pool in TrueNAS → Storage and check each disk.'] });
    if (p.scan?.paused && !damaged(p)) out.push({ id: `${p.name}:scrub`, tone: 'amber', title: `${p.name} scrub is paused`, text: `Stopped at ${Math.floor(p.scan.percentage ?? 0)}%. Until it finishes, ZFS hasn't verified the rest of the pool.`, actions: [{ label: 'Pool', page: 'pool', name: p.name }, { label: 'Scrub tasks', page: 'scrubs' }], steps: ['Resume it in TrueNAS → Storage.'] });
    if (fill(p) >= 85) out.push({ id: `${p.name}:space`, tone: fill(p) >= 95 ? 'red' : 'amber', title: `${p.name} is ${fmt(fill(p), 0)}% full`, text: `${bytes(free(p))} left of ${bytes(p.total)}. ZFS gets slower and fragments more above about 80–90% full.`, actions: p.datasets?.[0] ? [{ label: p.datasets[0].name, page: 'dataset', name: `${p.name}/${p.datasets[0].name}` }] : [], steps: [p.datasets?.[0] ? `The largest dataset is ${p.datasets[0].name} at ${bytes(p.datasets[0].used)}.` : 'Free up space or add disks to the pool.'] });
  }
  const b = nas?.boot;
  if (b && unhealthy(b)) out.push({ id: 'boot', tone: 'red', title: 'The NAS boot drive has errors', text: `It holds the TrueNAS system, not your files.${b.checksumErrors ? ` ${b.checksumErrors.toLocaleString()} checksum errors recorded.` : ''}`, actions: [{ label: 'Boot pool status', page: 'boot' }, { label: 'Download config backup', page: 'config' }], steps: ['Download a configuration backup in TrueNAS → System → General.', 'Check the drive\'s SMART results. If they are clean, test the memory before replacing the drive.'] });
  for (const s of host?.storage || []) if (percentage(s.used, s.total) >= 85) out.push({ id: `pve:${s.name}`, tone: percentage(s.used, s.total) >= 95 ? 'red' : 'amber', title: `${s.name} is ${fmt(percentage(s.used, s.total), 0)}% full`, text: `${bytes(s.total - s.used)} left of ${bytes(s.total)} on the Proxmox host (${PVE_TYPE[s.type] || s.type}).`, steps: ['Move or delete old VM disks, snapshots or backups on this storage.'] });
  return out;
}

export function AlertList({ alerts, limit, navigate, acknowledge }) {
  const shown = alerts.slice(0, limit), hidden = alerts.length - shown.length;
  return <div className="alert-stack" aria-label="Infrastructure attention">
    {shown.map(a => { const Icon = a.severity === 'error' ? OctagonAlert : TriangleAlert; return <div className={`alert-card ${a.severity}`} key={a.id}>
      <span className="alert-glyph"><Icon size={16} /></span>
      <button className="alert-text" onClick={() => navigate(a.target)}><strong>{a.title}</strong><span>{a.detail}</span></button>
      <div className="alert-actions">
        <button className="alert-open" onClick={() => navigate(a.target)}>Open <ArrowRight size={13} /></button>
        <button className="alert-ack" title="Hide until this changes" onClick={() => acknowledge(a.id)}><Check size={13} />Acknowledge</button>
      </div>
    </div>; })}
    {hidden > 0 && <button className="alert-more" onClick={() => navigate('agents')}>{hidden} more {hidden === 1 ? 'signal' : 'signals'} <ArrowRight size={13} /></button>}
  </div>;
}

function PoolRow({ p, open }) {
  const tone = poolTone(p);
  return <button className="pool-row" onClick={open}>
    <div className="pool-row-head"><div><strong>{p.name}</strong><span>{layout(p)}</span></div><div className="pool-row-free"><strong>{bytes(free(p))}</strong><span>free</span></div></div>
    <Bar value={fill(p)} tone={tone} label={`${p.name} capacity used`} />
    <div className="pool-row-foot"><span>{fmt(fill(p), 0)}% used · {bytes(p.used)} of {bytes(p.total)}</span><Chip tone={tone === 'accent' ? 'green' : tone}>{poolStatus(p)}</Chip></div>
  </button>;
}

function Summary({ nas, problems }) {
  const totals = nas.pools.reduce((t, p) => ({ used: t.used + (p.used || 0), total: t.total + (p.total || 0) }), { used: 0, total: 0 });
  const red = problems.filter(p => p.tone === 'red').length;
  return <div className="storage-summary">
    <div><span className="eyebrow">Free on the NAS</span><strong>{bytes(totals.total - totals.used)}</strong><small>of {bytes(totals.total)} across {nas.pools.length} {nas.pools.length === 1 ? 'pool' : 'pools'}</small></div>
    <div className={problems.length ? (red ? 'red' : 'amber') : 'green'}>{problems.length ? <OctagonAlert size={18} /> : <CircleCheck size={18} />}<span><strong>{problems.length ? `${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} attention` : 'All pools healthy'}</strong><small>{red ? `${red} health ${red === 1 ? 'problem' : 'problems'}` : problems.length ? 'Space or maintenance' : 'No errors recorded'}</small></span></div>
  </div>;
}

function PoolCard({ p, links }) {
  const tone = poolTone(p), largest = p.datasets?.[0]?.used || 1;
  return <article className={`pool-card ${tone}`}>
    <header><NasLink links={links} page="pool" name={p.name} className="pool-card-title" title={`Open ${p.name} in TrueNAS`}><HardDrive size={16} /><h3>{p.name}</h3>{links && <ExternalLink size={13} />}</NasLink><Chip tone={tone === 'accent' ? 'green' : tone}>{poolStatus(p)}</Chip></header>
    <div className="pool-card-capacity"><strong>{bytes(free(p))}</strong><span>free of {bytes(p.total)}</span></div>
    <Bar value={fill(p)} tone={tone} label={`${p.name} capacity used`} size="lg" />
    <dl className="pool-facts">
      <div><dt>Used</dt><dd>{fmt(fill(p), 0)}%</dd></div>
      <div><dt>Layout</dt><dd>{layout(p)}</dd></div>
      <div><dt>Last scrub</dt><dd className={p.scan?.paused ? 'amber' : ''}><NasLink links={links} page="scrubs" title="Open scrub tasks in TrueNAS">{scrubText(p.scan)}</NasLink></dd></div>
      <div><dt>Errors</dt><dd className={errors(p) ? 'red' : ''}>{errors(p) ? errors(p).toLocaleString() : 'None'}</dd></div>
    </dl>
    {p.disks?.length > 0 && <div className="pool-section"><NasLink links={links} page="disks" className="eyebrow" title="Open disks in TrueNAS">Disks</NasLink>{p.disks.map(d => <div className="disk-row" key={d.name}><span><i className={`dot ${d.status === 'ONLINE' ? (d.checksumErrors || d.readErrors || d.writeErrors ? 'red' : 'green') : 'red'}`} />{d.name}</span><span className={d.checksumErrors || d.readErrors || d.writeErrors ? 'red' : ''}>{d.checksumErrors || d.readErrors || d.writeErrors ? `${(d.checksumErrors || 0).toLocaleString()} checksum · ${d.readErrors || 0} read · ${d.writeErrors || 0} write` : d.status.toLowerCase()}</span></div>)}</div>}
    {p.datasets?.length > 0 && <div className="pool-section"><span className="eyebrow">Largest datasets</span>{p.datasets.slice(0, 5).map(d => <div className="dataset-row" key={d.name}><NasLink links={links} page="dataset" name={`${p.name}/${d.name}`} title={`Open ${d.name} in TrueNAS`}>{d.name}</NasLink><div className="dataset-bar"><span style={{ width: `${Math.max(2, d.used / largest * 100)}%` }} /></div><b>{bytes(d.used)}</b></div>)}</div>}
  </article>;
}

function Problems({ problems, links }) {
  if (!problems.length) return null;
  return <section className="storage-section"><h3>Needs attention</h3><div className="problem-list">{problems.map(p => <article className={`problem-card ${p.tone}`} key={p.id}>
    <span className="alert-glyph">{p.tone === 'red' ? <OctagonAlert size={17} /> : <TriangleAlert size={17} />}</span>
    <div><h4>{p.title}</h4><p>{p.text}</p>{p.steps?.length > 0 && <ol>{p.steps.map(s => <li key={s}>{s}</li>)}</ol>}{links && p.actions?.length > 0 && <div className="problem-actions">{p.actions.map(a => <NasLink key={a.label} links page={a.page} name={a.name} className="problem-action">{a.label}<ExternalLink size={12} /></NasLink>)}</div>}</div>
  </article>)}</div></section>;
}

function ProxmoxStorage({ storage, open }) {
  return <section className="storage-section"><h3>Proxmox storage <small>On the host. Several entries can share one physical pool.</small></h3><div className="pve-table" role="table">
    <div className="pve-head" role="row"><span>Storage</span><span>Used</span><span>Free</span></div>
    {storage.map(s => { const pct = percentage(s.used, s.total), tone = pct >= 95 ? 'red' : pct >= 85 ? 'amber' : 'neutral'; return <button className="pve-row" role="row" key={s.name} onClick={() => open({ type: 'host-storage', name: s.name })}>
      <span className="pve-name"><strong>{s.name}</strong><small>{PVE_TYPE[s.type] || s.type}{s.status && s.status !== 'available' ? ` · ${s.status}` : ''}</small></span>
      <span className="pve-usage"><Bar value={pct} tone={tone} label={`${s.name} capacity used`} size="sm" /><small>{fmt(pct, 0)}% · {bytes(s.used)} of {bytes(s.total)}</small></span>
      <span className={`pve-free ${tone}`}>{bytes(s.total - s.used)}</span>
    </button>; })}
  </div></section>;
}

function NasAlerts({ nas, links }) {
  if (!nas.alerts?.length) return null;
  return <section className="storage-section"><h3>From TrueNAS <small>{nas.hostname} · TrueNAS {nas.version} · up {duration(nas.uptime)}</small>{links && <NasLink links page="dashboard" className="section-link">Open TrueNAS<ExternalLink size={12} /></NasLink>}</h3><ul className="nas-alerts">{nas.alerts.map((a, i) => <li key={i}><Chip tone={['CRITICAL', 'ALERT', 'EMERGENCY', 'ERROR'].includes(a.level) ? 'red' : 'amber'}>{a.level.toLowerCase()}</Chip><span>{a.text}</span></li>)}</ul></section>;
}

export function Storage({ data, history, open, navigate, full, action }) {
  const nas = data.nas, links = Boolean(data.nasLinks && nas), problems = storageProblems(nas, full ? data.host : null);
  const heading = <>{links && <NasLink links page="storage" className="panel-link">TrueNAS<ExternalLink size={12} /></NasLink>}{action}</>;
  const refresh = <RefreshButton sources={full ? ['nas', 'proxmox'] : ['nas']} label="Refresh storage readings" />;
  if (!full) return <Panel id="storage" title="NAS & storage" icon={Database} logo={data.integrations.branding?.nas} className="storage-panel" refresh={refresh} action={heading}>
    {nas ? <>
      {problems.some(p => p.tone === 'red') && <button className="storage-callout" onClick={() => navigate('storage')}><OctagonAlert size={15} /><span>{problems.filter(p => p.tone === 'red').map(p => p.title).join(' · ')}</span><ArrowRight size={14} /></button>}
      <div className="pool-rows">{nas.pools.map(p => <PoolRow key={p.name} p={p} open={() => navigate('storage')} />)}</div>
      <div className="nas-io"><span><ArrowDownLeft size={14} />Read <strong>{bytes(nas.readRate)}/s</strong></span><span><ArrowUpRight size={14} />Write <strong>{bytes(nas.writeRate)}/s</strong></span></div>
    </> : <Empty title="Bring your NAS into view" text={data.sources.find(s => s.id === 'nas')?.message} />}
  </Panel>;
  return <div className="storage-page">
    <Panel id="storage" title="NAS & storage" icon={Database} logo={data.integrations.branding?.nas} className="storage-panel full-panel" refresh={refresh} action={heading}>
      {nas ? <><Summary nas={nas} problems={problems} /><div className="pool-grid">{nas.pools.map(p => <PoolCard key={p.name} p={p} links={links} />)}</div></> : <Empty title="Bring your NAS into view" text={data.sources.find(s => s.id === 'nas')?.message} />}
    </Panel>
    <Problems problems={problems} links={links} />
    {data.host?.storage?.length > 0 && <ProxmoxStorage storage={data.host.storage} open={open} />}
    {nas && <section className="storage-section"><h3>NAS activity <small>Logical reads and writes across all pools</small></h3><div className="panel storage-chart"><Chart statistics={history.statistics} points={history.points} loading={history.loading} metric="nas.read" secondary="nas.write" scale={1e6} unit=" MB/s" title="NAS read and write" height={150} /></div></section>}
    {nas && <NasAlerts nas={nas} links={links} />}
    <p className="storage-footnote"><ShieldCheck size={14} />Read-only view. Homebase never clears errors, resumes scrubs or changes pools. Last NAS reading {age(data.sources.find(s => s.id === 'nas')?.observedAt)}.</p>
  </div>;
}
