import { it, expect } from 'vitest';
import {
  analytics,
  reconcile,
  summarize,
  type StoredEvent,
  type ReportFilter
} from '../packages/shared/src';

const from = '2026-09-08T00:00:00.000Z',
  to = '2026-09-09T00:00:00.000Z';
const filter: ReportFilter = { projectId: crypto.randomUUID(), from, to };

const event = (
  kind: string,
  id: string,
  extra: Record<string, unknown> = {}
): StoredEvent =>
  ({
    schemaVersion: 1,
    eventId: crypto.randomUUID(),
    kind: kind as any,
    invocationId: id,
    tool: 'test',
    environment: 'test',
    source: 'manual',
    clientAt: '2026-09-08T01:00:00.000Z',
    receivedAt: '2026-09-08T01:00:01.000Z',
    ...extra
  } as StoredEvent);

it('10 starts, 6 successes, 2 failures, 1 cancellation, 1 incomplete gives 75%; median 450 and nearest rank p95 800', () => {
  const es: StoredEvent[] = [];
  for (let i = 0; i < 10; i++) {
    const id = crypto.randomUUID();
    es.push(event('tool_started', id));
    if (i < 9)
      es.push(
        event('tool_finished', id, {
          outcome: i < 6 ? 'success' : i < 8 ? 'failure' : 'cancellation',
          durationMs: (i + 1) * 100
        })
      );
  }
  const r = analytics(es.reverse(), filter);
  expect(r.summary).toMatchObject({
    callsStarted: 10,
    success: 6,
    failure: 2,
    cancellation: 1,
    incomplete: 1,
    successRate: .75,
    medianMs: 450,
    p95Ms: 800,
    latencySamples: 8
  });
});

it('excludes finishes without starts from direct outcome and latency summaries', () => {
  const finish = event('tool_finished', crypto.randomUUID(), {
    outcome: 'success',
    durationMs: 5
  });
  expect(summarize(reconcile([finish]))).toMatchObject({
    callsStarted: 0,
    success: 0,
    successRate: null,
    medianMs: null,
    p95Ms: null,
    latencySamples: 0
  });
});

it('duplicates do not inflate, conflicts are excluded and missing starts stay separate', () => {
  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  const start = event('tool_started', a),
    end = event('tool_finished', a, { outcome: 'success', durationMs: 5 });
  const r = analytics(
    [
      start,
      start,
      end,
      end,
      event('tool_finished', a, { outcome: 'failure', durationMs: 5 }),
      event('tool_finished', b, { outcome: 'success', durationMs: 2 })
    ],
    filter
  );
  expect(r.summary).toMatchObject({
    callsStarted: 1,
    conflicted: 1,
    successRate: null
  });
  expect(r.missingStarts.count).toBe(1);
});

it('unknown, empty periods and late terminals retain start cohort and filter consistently', () => {
  const id = crypto.randomUUID();
  const es = [
    event('tool_started', id, { release: 'v1' }),
    event('tool_finished', id, {
      release: 'v1',
      outcome: 'success',
      durationMs: 10,
      clientAt: to,
      receivedAt: to
    })
  ];
  expect(analytics(es, filter).summary.success).toBe(1);
  expect(
    analytics(es, { ...filter, release: 'v2' }).summary.successRate
  ).toBeNull();
  expect(
    analytics(
      [
        event('tool_started', id),
        event('tool_finished', id, { outcome: 'unknown', durationMs: 10 })
      ],
      filter
    ).summary.unknown
  ).toBe(1);
});

it('workflows deduplicate, mature by window, preserve open and missing-start observations', () => {
  const w = (kind: string, id: string, at: string) => ({
    ...event(kind, '', {
      workflowId: id,
      workflowName: 'checkout',
      workflowVersion: 1,
      workflowWindowMs: 1800000,
      clientAt: at
    }),
    invocationId: undefined,
    tool: undefined
  });
  const a = crypto.randomUUID(),
    b = crypto.randomUUID(),
    c = crypto.randomUUID();
  const s = w('workflow_started', a, '2026-09-08T01:00:00.000Z'),
    done = w('workflow_completed', a, '2026-09-08T01:10:00.000Z');
  const r = analytics(
    [
      s,
      s,
      done,
      done,
      w('workflow_started', b, '2026-09-08T01:50:00.000Z'),
      w('workflow_completed', c, '2026-09-08T01:50:00.000Z')
    ],
    filter,
    new Date('2026-09-08T02:00:00.000Z')
  );
  expect(r.workflow).toMatchObject({
    matured: 1,
    completed: 1,
    rate: 1,
    open: 1,
    missingStarts: 1
  });
});
