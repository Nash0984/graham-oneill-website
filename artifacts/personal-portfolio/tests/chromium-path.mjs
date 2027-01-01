import { existsSync } from 'node:fs';

export function resolveChromiumExecutablePath(env = process.env, fileExists = existsSync) {
  const configuredPath =
    env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || env.CHROMIUM_PATH;

  if (configuredPath && !fileExists(configuredPath)) {
    throw new Error(`Configured Chromium executable does not exist: ${configuredPath}`);
  }

  if (configuredPath) {
    return configuredPath;
  }

  const defaultShell = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  if (fileExists(defaultShell)) {
    return defaultShell;
  }

  return undefined;
}

export const chromiumExecutablePath = resolveChromiumExecutablePath();
