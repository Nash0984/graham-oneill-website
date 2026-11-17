import { existsSync } from 'node:fs';

export function resolveChromiumExecutablePath(env = process.env, fileExists = existsSync) {
  const configuredPath =
    env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || env.CHROMIUM_PATH;

  if (configuredPath && !fileExists(configuredPath)) {
    throw new Error(`Configured Chromium executable does not exist: ${configuredPath}`);
  }

  return configuredPath || undefined;
}

export const chromiumExecutablePath = resolveChromiumExecutablePath();
