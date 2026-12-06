import { describe, expect, it } from 'vitest';
import {
  applyRuleOverrides,
  evaluateRule,
  evaluateRules,
  hasBreachedRules,
} from '../src/core/rules.js';
import type { RuleDefinition, TelemetrySample } from '../src/core/types.js';

const sampleBase: TelemetrySample = {
  id: 'sample-1',
  timestamp: '2026-11-24T12:00:00.000Z',
  hostname: 'test-host',
  platform: 'linux',
  arch: 'x64',
  uptimeSeconds: 3600,
  cpu: { usagePercent: 45, coreCount: 4, loadAvg: [1.2, 1.0, 0.8] },
  memory: {
    totalBytes: 16 * 1024 ** 3,
    usedBytes: 14 * 1024 ** 3,
    freeBytes: 2 * 1024 ** 3,
    usedPercent: 87.5,
  },
  processes: [],
};

describe('rules evaluator', () => {
  const rules: RuleDefinition[] = [
    {
      id: 'cpu',
      name: 'CPU',
      metric: 'cpu.usagePercent',
      operator: 'gte',
      warn: 70,
      critical: 90,
      enabled: true,
    },
    {
      id: 'mem',
      name: 'Memory',
      metric: 'memory.usedPercent',
      operator: 'gte',
      warn: 80,
      critical: 92,
      enabled: true,
    },
  ];

  it('evaluates healthy vs warning thresholds and supports overrides', () => {
    const cpuRes = evaluateRule(rules[0]!, sampleBase);
    expect(cpuRes.status).toBe('ok');

    const evals = evaluateRules(rules, sampleBase);
    expect(evals[1]?.status).toBe('warn');
    expect(hasBreachedRules(evals)).toBe(true);

    const overridden = applyRuleOverrides(rules, { warn: 40, critical: 85 });
    const overriddenEvals = evaluateRules(overridden, sampleBase);
    expect(overriddenEvals[0]?.status).toBe('warn');
    expect(overriddenEvals[1]?.status).toBe('critical');
    expect(() => applyRuleOverrides(rules, { warn: 95, critical: 50 })).toThrow();
  });
});

describe('disk.usedPercent threshold rule', () => {
  it('evaluates disk usage against warn and critical thresholds', () => {
    const sample = {
      id: 'disk-test-1',
      timestamp: '2026-12-06T08:00:00.000Z',
      hostname: 'test-host',
      platform: 'linux' as const,
      arch: 'x64',
      uptimeSeconds: 500,
      cpu: { usagePercent: 15, coreCount: 4, loadAvg: [0.2, 0.2, 0.1] },
      memory: { totalBytes: 8000, usedBytes: 4000, freeBytes: 4000, usedPercent: 50 },
      disk: {
        mountPath: '/',
        totalBytes: 100000,
        usedBytes: 85000,
        freeBytes: 15000,
        usedPercent: 85,
      },
      processes: [],
    };

    const warnResult = evaluateRule(
      {
        id: 'disk-warn',
        name: 'Root Disk',
        metric: 'disk.usedPercent',
        operator: 'gte',
        warn: 80,
        critical: 90,
        enabled: true,
      },
      sample,
    );
    expect(warnResult.status).toBe('warn');

    const critResult = evaluateRule(
      {
        id: 'disk-crit',
        name: 'Root Disk',
        metric: 'disk.usedPercent',
        operator: 'gte',
        warn: 70,
        critical: 85,
        enabled: true,
      },
      sample,
    );
    expect(critResult.status).toBe('critical');
  });
});