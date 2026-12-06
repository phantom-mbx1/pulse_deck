import { describe, expect, it } from 'vitest';
import {
  computeSnapshotDiff,
  createSnapshotRecord,
  formatSnapshotDiffMarkdown,
} from '../src/core/snapshot.js';
import type { TelemetrySample } from '../src/core/types.js';

function buildSample(cpu: number, memUsed: number, uptime: number): TelemetrySample {
  return {
    id: `id-${uptime}`,
    timestamp: '2026-11-24T12:00:00.000Z',
    hostname: 'local-host',
    platform: 'linux',
    arch: 'x64',
    uptimeSeconds: uptime,
    cpu: { usagePercent: cpu, coreCount: 4, loadAvg: [1, 1, 1] },
    memory: {
      totalBytes: 2000,
      usedBytes: memUsed,
      freeBytes: 2000 - memUsed,
      usedPercent: Number(((memUsed / 2000) * 100).toFixed(2)),
    },
    processes: [],
  };
}

describe('snapshot helpers', () => {
  it('validates snapshot names, calculates diffs, and formats Markdown', () => {
    expect(() => createSnapshotRecord('invalid name!', buildSample(10, 500, 10))).toThrow();

    const s1 = createSnapshotRecord('snap-1', buildSample(20, 500, 100));
    const s2 = createSnapshotRecord('snap-2', buildSample(35, 900, 145));
    const diff = computeSnapshotDiff(s1, s2);

    expect(diff.cpuUsageDeltaPercent).toBe(15);
    expect(diff.memoryUsedBytesDelta).toBe(400);
    expect(diff.memoryUsedPercentDelta).toBe(20);
    expect(diff.uptimeDeltaSeconds).toBe(45);

    const md = formatSnapshotDiffMarkdown(diff);
    expect(md).toContain('## Snapshot Diff: `snap-1` -> `snap-2`');
    expect(md).toContain('| CPU Usage | +15% |');
    expect(md).toContain('| Memory Used (%) | +20% |');
  });
});

describe('v0.3.0 snapshot disk delta and init command', () => {
  it('computes diskUsedPercentDelta when both snapshots have disk telemetry', () => {
    const baseSnap = createSnapshotRecord('base-disk', {
      id: 's1',
      timestamp: '2026-12-05T10:00:00.000Z',
      hostname: 'host-a',
      platform: 'linux',
      arch: 'x64',
      uptimeSeconds: 100,
      cpu: { usagePercent: 20, coreCount: 4, loadAvg: [0.1, 0.1, 0.1] },
      memory: { usedPercent: 50, usedBytes: 4 * 1024 ** 3, totalBytes: 8 * 1024 ** 3 },
      disk: { mountPath: '/', usedPercent: 40, usedBytes: 40 * 1024 ** 3, totalBytes: 100 * 1024 ** 3 },
      processes: [],
    });

    const targetSnap = createSnapshotRecord('target-disk', {
      id: 's2',
      timestamp: '2026-12-05T10:05:00.000Z',
      hostname: 'host-a',
      platform: 'linux',
      arch: 'x64',
      uptimeSeconds: 400,
      cpu: { usagePercent: 35, coreCount: 4, loadAvg: [0.2, 0.2, 0.1] },
      memory: { usedPercent: 60, usedBytes: 4800 * 1024 ** 2, totalBytes: 8 * 1024 ** 3 },
      disk: { mountPath: '/', usedPercent: 45.5, usedBytes: 45.5 * 1024 ** 3, totalBytes: 100 * 1024 ** 3 },
      processes: [],
    });

    const diff = computeSnapshotDiff(baseSnap, targetSnap);
    expect(diff.diskUsedPercentDelta).toBe(5.5);
  });

  it('omits diskUsedPercentDelta when disk telemetry is unavailable', () => {
    const baseSnap = createSnapshotRecord('base-nodisk', {
      id: 's3',
      timestamp: '2026-12-05T10:00:00.000Z',
      hostname: 'host-a',
      platform: 'linux',
      arch: 'x64',
      uptimeSeconds: 100,
      cpu: { usagePercent: 20, coreCount: 4, loadAvg: [0.1, 0.1, 0.1] },
      memory: { usedPercent: 50, usedBytes: 4 * 1024 ** 3, totalBytes: 8 * 1024 ** 3 },
      processes: [],
    });

    const targetSnap = createSnapshotRecord('target-nodisk', {
      id: 's4',
      timestamp: '2026-12-05T10:05:00.000Z',
      hostname: 'host-a',
      platform: 'linux',
      arch: 'x64',
      uptimeSeconds: 200,
      cpu: { usagePercent: 25, coreCount: 4, loadAvg: [0.1, 0.1, 0.1] },
      memory: { usedPercent: 52, usedBytes: 4200 * 1024 ** 2, totalBytes: 8 * 1024 ** 3 },
      processes: [],
    });

    const diff = computeSnapshotDiff(baseSnap, targetSnap);
    expect(diff.diskUsedPercentDelta).toBeUndefined();
  });

  it('initializes config.json and data directory via CLI init with --data-dir', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { execFileSync } = await import('node:child_process');

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsedeck-init-'));
    try {
      const cliEntry = path.resolve('dist/cli/index.js');
      execFileSync(process.execPath, [cliEntry, '--data-dir', tempDir, 'init'], {
        stdio: 'pipe',
      });
      expect(fs.existsSync(path.join(tempDir, 'config.json'))).toBe(true);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
describe('DEFAULT_RULES disk-high initialization', () => {
  it('creates config.json with default disk.usedPercent rule in a fresh --data-dir', async () => {
    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const { execFileSync } = await import('node:child_process');

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pulsedeck-disk-rule-'));
    try {
      const cliEntry = path.resolve('dist/cli/index.js');
      execFileSync(process.execPath, [cliEntry, '--data-dir', tempDir, 'init'], {
        stdio: 'pipe',
      });

      const cfgPath = path.join(tempDir, 'config.json');
      expect(fs.existsSync(cfgPath)).toBe(true);

      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        rules?: Array<{
          id: string;
          metric: string;
          operator: string;
          warn: number;
          critical: number;
          enabled: boolean;
        }>;
      };

      const diskRule = parsed.rules?.find((r) => r.id === 'disk-high');
      expect(diskRule).toBeDefined();
      expect(diskRule).toMatchObject({
        id: 'disk-high',
        metric: 'disk.usedPercent',
        operator: 'gte',
        warn: 80,
        critical: 90,
        enabled: true,
      });
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});