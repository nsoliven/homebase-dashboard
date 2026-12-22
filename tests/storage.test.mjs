import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeFeed, deriveAlerts } from '../server/model.mjs';

const TiB = 1024 ** 4;
const pool = (over = {}) => ({ name: 'Tank', status: 'ONLINE', statusCode: 'OK', healthy: true, used: 5 * TiB, total: 10 * TiB, free: 5 * TiB, readErrors: 0, writeErrors: 0, checksumErrors: 0, disks: [], datasets: [], ...over });
const snapshot = nas => ({ host: null, vms: [], sources: [], nas });

test('the NAS feed keeps pool health, disks and alerts, and drops anything unexpected', () => {
  const clean = sanitizeFeed('nas', { hostname: 'nas', secret: 'x', pools: [pool({ token: 'x', disks: [{ name: 'sda', status: 'ONLINE', checksumErrors: 3, path: '/dev/sda' }], scan: { state: 'SCANNING', paused: true, percentage: 17, extra: 1 }, datasets: [{ name: 'media', used: 7, mountpoint: '/mnt' }] })], boot: pool({ name: 'boot-pool' }), alerts: [{ level: 'WARNING', kind: 'ScrubPaused', text: 'Paused', uuid: 'x' }] });
  assert.equal(clean.secret, undefined);
  assert.equal(clean.pools[0].token, undefined);
  assert.deepEqual(clean.pools[0].disks[0], { name: 'sda', group: '', layout: '', status: 'ONLINE', readErrors: null, writeErrors: null, checksumErrors: 3 });
  assert.equal(clean.pools[0].scan.paused, true);
  assert.equal(clean.pools[0].scan.extra, undefined);
  assert.deepEqual(clean.pools[0].datasets, [{ name: 'media', used: 7 }]);
  assert.equal(clean.boot.name, 'boot-pool');
  assert.deepEqual(clean.alerts, [{ level: 'WARNING', kind: 'ScrubPaused', text: 'Paused' }]);
});

test('damaged data, paused scrubs and a nearly full pool become plain alerts, errors first', () => {
  const alerts = deriveAlerts(snapshot({ pools: [pool({ used: 8.6 * TiB, free: 1.4 * TiB, statusCode: 'CORRUPT_DATA', healthy: false, checksumErrors: 936, scan: { paused: true, percentage: 16.8 } })], boot: pool({ name: 'boot-pool', checksumErrors: 5 }) }));
  assert.deepEqual(alerts.map(a => [a.severity, a.title]), [
    ['error', 'Tank has damaged data'], ['error', 'NAS boot drive recorded disk errors'],
    ['warning', 'Tank is 86% full'], ['warning', 'Tank scrub is paused'],
  ]);
  assert.match(alerts[0].detail, /936 checksum errors/);
  assert.match(alerts[2].detail, /1\.4 TiB free of 10\.0 TiB/);
});

test('an acknowledged capacity alert stays hidden while free space drifts, and returns at the next step', () => {
  const sig = used => deriveAlerts(snapshot({ pools: [pool({ used: used * TiB })], boot: null })).find(a => a.id === 'nas:Tank:capacity')?.signature;
  assert.equal(sig(8.6), sig(8.7));
  assert.notEqual(sig(8.6), sig(9.1));
  assert.equal(sig(8.0), undefined);
});

test('NAS deep links only reach fixed pages and names from the current reading', async () => {
  const { nasLink } = await import('../server/nas-links.mjs');
  const nas = { pools: [{ id: 2, name: 'Tank', datasets: [{ name: 'media' }] }] };
  const base = 'https://nas.example/anything?x=1';
  assert.equal(nasLink(base, nas, 'pool', 'Tank'), 'https://nas.example/ui/storage/2/devices');
  assert.equal(nasLink(base, nas, 'dataset', 'Tank/media'), 'https://nas.example/ui/datasets/Tank%2Fmedia');
  assert.equal(nasLink(base, nas, 'boot'), 'https://nas.example/ui/system/boot/status');
  assert.equal(nasLink(base, nas, 'pool', 'Other'), null);
  assert.equal(nasLink(base, nas, 'dataset', 'Tank/../../evil'), null);
  assert.equal(nasLink(base, nas, 'constructor'), null);
  assert.equal(nasLink(base, nas, '../ui'), null);
  assert.equal(nasLink('http://nas.example', nas, 'storage'), null);
  assert.equal(nasLink(undefined, nas, 'storage'), null);
});
