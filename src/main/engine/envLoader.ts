import fs from 'fs';
import path from 'path';

export interface LoadedEnvProfile {
  loadedFile: string | null;
  loadedFiles: string[];
  vars: Record<string, string>;
}

export interface LoadEnvProfileOptions {
  findUp?: boolean;
  stopAtDir?: string;
}

function stripInlineComment(rawValue: string): string {
  const hashIndex = rawValue.indexOf(' #');
  if (hashIndex >= 0) {
    return rawValue.slice(0, hashIndex).trim();
  }
  return rawValue;
}

function parseDotEnvContent(content: string): Record<string, string> {
  const vars: Record<string, string> = {};
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const withoutExport = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIndex = withoutExport.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = withoutExport.slice(0, eqIndex).trim();
    let value = withoutExport.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      value = stripInlineComment(value);
    }

    vars[key] = value;
  }

  return vars;
}

function collectAncestorEnvFiles(projectPath: string, stopAtDir?: string): string[] {
  const resolvedProject = path.resolve(projectPath);
  const resolvedStop = stopAtDir ? path.resolve(stopAtDir) : null;
  const ancestors: string[] = [];
  let cursor = path.dirname(resolvedProject);

  while (cursor && cursor !== path.dirname(cursor)) {
    const envPath = path.join(cursor, '.env');
    if (fs.existsSync(envPath)) {
      ancestors.push(envPath);
    }
    if (resolvedStop && cursor === resolvedStop) {
      break;
    }
    cursor = path.dirname(cursor);
  }

  return ancestors.reverse();
}

export function loadEnvProfile(
  projectPath: string,
  envProfile?: string | null,
  options?: LoadEnvProfileOptions
): LoadedEnvProfile {
  if (!envProfile || !envProfile.trim()) {
    return { loadedFile: null, loadedFiles: [], vars: {} };
  }

  const profileName = envProfile.trim();
  const mergedVars: Record<string, string> = {};
  const loadedFiles: string[] = [];

  if (options?.findUp) {
    for (const ancestorFile of collectAncestorEnvFiles(projectPath, options.stopAtDir)) {
      try {
        const content = fs.readFileSync(ancestorFile, 'utf-8');
        Object.assign(mergedVars, parseDotEnvContent(content));
        loadedFiles.push(path.relative(projectPath, ancestorFile));
      } catch {
        // ignore unreadable ancestor .env
      }
    }
  }

  const orderedNames = ['.env'];
  if (profileName.toLowerCase() !== 'test') {
    orderedNames.push('.env.local');
  }
  orderedNames.push(`.env.${profileName}`);
  orderedNames.push(`.env.${profileName}.local`);

  for (const fileName of orderedNames) {
    const fullPath = path.join(projectPath, fileName);
    if (!fs.existsSync(fullPath)) continue;
    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      Object.assign(mergedVars, parseDotEnvContent(content));
      loadedFiles.push(fileName);
    } catch {
      // ignore unreadable layer
    }
  }

  return {
    loadedFile: loadedFiles.length > 0 ? loadedFiles[loadedFiles.length - 1] : null,
    loadedFiles,
    vars: mergedVars
  };
}
