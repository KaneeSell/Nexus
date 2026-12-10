import type { StepKind } from './types';

export function splitCommandLine(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;
  let escaping = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (escaping) {
      current += ch;
      escaping = false;
      continue;
    }

    if (ch === '\\' && !inSingle) {
      escaping = true;
      continue;
    }

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      continue;
    }

    if (!inSingle && !inDouble && /\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = '';
      }
      continue;
    }

    current += ch;
  }

  if (escaping) {
    current += '\\';
  }

  if (current.length > 0) {
    tokens.push(current);
  }

  return tokens;
}

export function isDirectCommandSource(source?: string | null): boolean {
  if (!source) return false;
  const trimmed = source.trim().toLowerCase();
  if (!trimmed) return false;
  return !trimmed.startsWith('package.json');
}

export function buildPackageManagerScriptCmd(
  packageManager: string,
  scriptName: string,
  extraArgs?: string | null,
  platform: NodeJS.Platform = process.platform
): string {
  const pm = packageManager.trim().toLowerCase();
  let base: string;
  switch (pm) {
    case 'pnpm':
      base = `pnpm run ${scriptName}`;
      break;
    case 'yarn':
      base = `yarn ${scriptName}`;
      break;
    case 'bun':
      base = `bun run ${scriptName}`;
      break;
    default:
      base = `${platform === 'win32' ? 'npm.cmd' : 'npm'} run ${scriptName}`;
      break;
  }

  const trimmedArgs = extraArgs?.trim();
  if (!trimmedArgs) {
    return base;
  }

  if (pm !== 'pnpm' && pm !== 'yarn' && pm !== 'bun') {
    if (trimmedArgs === '--' || trimmedArgs.startsWith('-- ')) {
      return `${base} ${trimmedArgs}`;
    }
    return `${base} -- ${trimmedArgs}`;
  }

  return `${base} ${trimmedArgs}`;
}

export function resolveExecutableStepCommand(params: {
  packageManager: string;
  name: string;
  command: string;
  kind?: StepKind;
  source?: string | null;
  extraArgs?: string | null;
  platform?: NodeJS.Platform;
}): { kind: StepKind; shellCommand: string } {
  if (params.kind === 'command' || isDirectCommandSource(params.source)) {
    const trimmedArgs = params.extraArgs?.trim();
    return {
      kind: 'command',
      shellCommand: trimmedArgs ? `${params.command} ${trimmedArgs}` : params.command
    };
  }

  return {
    kind: 'script',
    shellCommand: buildPackageManagerScriptCmd(
      params.packageManager,
      params.name,
      params.extraArgs,
      params.platform
    )
  };
}

export function levenshteinDistance(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();

  if (left === right) return 0;
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;

  const shorter = left.length <= right.length ? left : right;
  const longer = left.length <= right.length ? right : left;

  let prev = Array.from({ length: shorter.length + 1 }, (_, i) => i);
  let curr = new Array<number>(shorter.length + 1);

  for (let i = 1; i <= longer.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= shorter.length; j += 1) {
      const cost = longer[i - 1] === shorter[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[shorter.length];
}

export function suggestClosestTargets(
  query: string,
  candidates: string[],
  maxDistance = 3,
  limit = 3
): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle || candidates.length === 0 || limit <= 0) {
    return [];
  }

  const unique = Array.from(new Set(candidates.map((c) => c.trim()).filter(Boolean)));
  const scored: Array<{ name: string; score: number }> = [];

  for (const name of unique) {
    const lower = name.toLowerCase();
    if (lower === needle) {
      scored.push({ name, score: 0 });
      continue;
    }
    if (lower.startsWith(needle) || lower.includes(needle)) {
      scored.push({ name, score: 0.5 + Math.abs(lower.length - needle.length) * 0.01 });
      continue;
    }
    const dist = levenshteinDistance(needle, lower);
    if (dist <= maxDistance) {
      scored.push({ name, score: dist + 1 });
    }
  }

  scored.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name));
  return scored.slice(0, limit).map((item) => item.name);
}
