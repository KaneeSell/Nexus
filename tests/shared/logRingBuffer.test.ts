import { describe, expect, it } from 'vitest';
import {
  appendEventsToLogEntries,
  filterLogEntries,
  sliceLogWindow
} from '../../src/shared/logRingBuffer';
import type { RunLogEvent } from '../../src/shared/types';

function makeEvent(stream: RunLogEvent['stream'], chunk: string): RunLogEvent {
  return {
    runId: 'run-1',
    stepIndex: 0,
    stream,
    chunk,
    timestamp: '2026-12-10T10:00:00.000Z'
  };
}

describe('logRingBuffer', () => {
  it('splits events into log entries and evicts old lines beyond maxLines', () => {
    const events = [
      makeEvent('system', 'line 1\n\nline 2\r\n'),
      makeEvent('stdout', 'line 3\nline 4\n'),
      makeEvent('stderr', 'err 5\n')
    ];

    const full = appendEventsToLogEntries(events, 10);
    expect(full.evicted).toBe(0);
    expect(full.entries.map((e) => e.text)).toEqual([
      'line 1',
      'line 2',
      'line 3',
      'line 4',
      'err 5'
    ]);

    const capped = appendEventsToLogEntries(events, 2);
    expect(capped.evicted).toBe(3);
    expect(capped.entries.map((e) => e.text)).toEqual(['line 4', 'err 5']);
  });

  it('filters log entries by stream and search query', () => {
    const { entries } = appendEventsToLogEntries([
      makeEvent('system', 'Starting build\n'),
      makeEvent('stdout', 'Compiled 12 modules\n'),
      makeEvent('stderr', 'Warning: unused variable\n')
    ]);

    expect(filterLogEntries(entries)).toHaveLength(3);
    expect(filterLogEntries(entries, { stream: 'stderr' })).toHaveLength(1);
    expect(filterLogEntries(entries, { query: 'compiled' })).toHaveLength(1);
    expect(filterLogEntries(entries, { stream: 'stdout', query: 'missing' })).toEqual([]);
  });

  it('slices log window with clamped scrollback offset', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];

    expect(sliceLogWindow(items, 3, 0)).toEqual({
      visible: ['c', 'd', 'e'],
      clampedOffset: 0,
      total: 5
    });

    expect(sliceLogWindow(items, 3, 1)).toEqual({
      visible: ['b', 'c', 'd'],
      clampedOffset: 1,
      total: 5
    });

    expect(sliceLogWindow(items, 3, 99)).toEqual({
      visible: ['a', 'b', 'c'],
      clampedOffset: 2,
      total: 5
    });

    expect(sliceLogWindow(['only'], 5, 3)).toEqual({
      visible: ['only'],
      clampedOffset: 0,
      total: 1
    });
  });
});
