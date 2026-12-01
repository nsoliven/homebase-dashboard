#!/usr/bin/env python3
"""Read-only TrueNAS probe. Runs on the NAS as a read-only administrator over SSH.

Reports pool capacity, health, scrub state, per-disk error counters, the largest
top-level datasets, logical I/O counters, and TrueNAS's own active alerts.
It never changes anything and never reads file contents or share settings.
"""
import json, subprocess

def call(method, *args):
    out = subprocess.run(['midclt', 'call', method, *[json.dumps(a) for a in args]], capture_output=True, text=True, timeout=20, check=True).stdout
    return json.loads(out)

def when(value):
    return value.get('$date') if isinstance(value, dict) else None

def scan(s):
    if not s: return None
    return {'function': s.get('function'), 'state': s.get('state'), 'percentage': s.get('percentage'), 'startedAt': when(s.get('start_time')),
            'endedAt': when(s.get('end_time')), 'paused': bool(s.get('pause')), 'errors': s.get('errors'), 'secondsLeft': s.get('total_secs_left')}

def disks(topology):
    out = []
    for group, vdevs in (topology or {}).items():
        for v in vdevs or []:
            for d in (v.get('children') or [v]):
                st = d.get('stats') or {}
                out.append({'name': d.get('disk') or d.get('name'), 'group': group, 'layout': v.get('type'), 'status': d.get('status'),
                            'readErrors': st.get('read_errors'), 'writeErrors': st.get('write_errors'), 'checksumErrors': st.get('checksum_errors')})
    return out

def layout(topology):
    data = (topology or {}).get('data') or []
    if not data: return None
    kinds = {v.get('type') for v in data}
    count = sum(len(v.get('children') or []) or 1 for v in data)
    kind = kinds.pop().lower() if len(kinds) == 1 else 'mixed'
    return {'kind': 'single disk' if kind == 'disk' and count == 1 else kind, 'disks': count, 'vdevs': len(data)}

def iostats(pool):
    values = {}
    try:
        for line in open(f'/proc/spl/kstat/zfs/{pool}/iostats'):
            parts = line.split()
            if len(parts) == 3 and parts[2].isdigit(): values[parts[0]] = int(parts[2])
    except OSError:
        return None, None
    read = values.get('arc_read_bytes', 0) + values.get('direct_read_bytes', 0)
    write = values.get('arc_write_bytes', 0) + values.get('direct_write_bytes', 0)
    return (read, write) if values else (None, None)

def datasets():
    out = subprocess.run(['/usr/sbin/zfs', 'list', '-Hp', '-d1', '-o', 'name,used', '-t', 'filesystem,volume'], capture_output=True, text=True, timeout=20, check=True).stdout
    by_pool = {}
    for line in out.splitlines():
        name, used = line.split('\t')
        if '/' in name:
            pool, child = name.split('/', 1)
            by_pool.setdefault(pool, []).append({'name': child, 'used': int(used)})
    return {k: sorted(v, key=lambda d: -d['used'])[:6] for k, v in by_pool.items()}

def pool(p, children):
    read, write = iostats(p['name'])
    all_disks = disks(p.get('topology'))
    total = lambda key: sum(d[key] or 0 for d in all_disks) if all_disks else None
    return {'id': p.get('id'), 'name': p['name'], 'status': p.get('status'), 'statusCode': p.get('status_code'), 'statusDetail': p.get('status_detail'), 'healthy': p.get('healthy'),
            'used': p.get('allocated'), 'total': p.get('size'), 'free': p.get('free'), 'fragmentation': p.get('fragmentation'),
            'layout': layout(p.get('topology')), 'disks': all_disks, 'scan': scan(p.get('scan')),
            'readErrors': total('readErrors'), 'writeErrors': total('writeErrors'), 'checksumErrors': total('checksumErrors'),
            'readBytes': read, 'writeBytes': write, 'datasets': children.get(p['name'], [])}

def main():
    info = call('system.info')
    children = datasets()
    boot = call('boot.get_state')
    alerts, seen = [], set()
    for a in call('alert.list'):
        if a.get('dismissed') or a.get('level') not in ('WARNING', 'ERROR', 'CRITICAL', 'ALERT', 'EMERGENCY'): continue
        text = ' '.join((a.get('formatted') or a.get('klass') or '').split())[:240]
        if (a.get('klass'), text) in seen: continue
        seen.add((a.get('klass'), text))
        alerts.append({'level': a.get('level'), 'kind': a.get('klass'), 'text': text})
    print(json.dumps({
        'hostname': info.get('hostname'), 'version': info.get('version'), 'uptime': info.get('uptime_seconds'),
        'pools': [pool(p, children) for p in call('pool.query')],
        'boot': {**pool(boot, {}), 'datasets': []},
        'alerts': alerts,
    }))

main()
