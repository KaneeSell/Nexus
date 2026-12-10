import type { RunLogEvent } from './types';

export interface LogLineEntry {
  seq: number;
  stream: RunLogEvent['stream'];
  text: string;
  timestamp: string;
}

export function appendEventsToLogEntries(
  events: RunLogEvent[],
  maxLines = 500
): { entries: LogLineEntry[]; evicted: number } {
  const limit = Math.max(1, maxLines);
  const all: LogLineEntry[] = [];
  let seq = 1;

  for (const event of events) {
    const lines = event.chunk.split(/\r?\n/);
    for (const line of lines) {
      if (line.trim().length > 0) {
        all.push({
          seq,
          stream: event.stream,
          text: line,
          timestamp: event.timestamp
        });
        seq += 1;
      }
    }
  }

  if (all.length <= limit) {
    return { entries: all, evicted: 0 };
  }

  const evicted = all.length - limit;
  return {
    entries: all.slice(evicted),
    evicted
  };
}

export function filterLogEntries(
  entries: LogLineEntry[],
  options?: {
    stream?: 'all' | RunLogEvent['stream'];
    query?: string;
  }
): LogLineEntry[] {
  const streamFilter = options?.stream ?? 'all';
  const query = options?.query?.trim().toLowerCase() ?? '';

  return entries.filter((entry) => {
    if (streamFilter !== 'all' && entry.stream !== streamFilter) {
      return false;
    }
    if (query && !entry.text.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });
}

export function sliceLogWindow<T>(
  items: T[],
  windowSize: number,
  scrollOffsetFromBottom: number
): { visible: T[]; clampedOffset: number; total: number } {
  const total = items.length;
  const safeWindow = Math.max(1, windowSize);
  const maxOffset = Math.max(0, total - safeWindow);
  const clampedOffset = Math.max(0, Math.min(maxOffset, Math.floor(scrollOffsetFromBottom)));
  const end = total - clampedOffset;
  const start = Math.max(0, end - safeWindow);

  return {
    visible: items.slice(start, end),
    clampedOffset,
    total
  };
}
