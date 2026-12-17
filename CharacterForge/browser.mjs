import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function existing(paths) {
  return paths.find(p => p && fs.existsSync(p));
}

export function findLocalBrowser() {
  const envCandidates = [
    process.env.CHARACTER_FORGE_BROWSER,
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    process.env.BROWSER_PATH,
  ].filter(Boolean);
  const home = os.homedir();
  const candidates = process.platform === 'win32' ? [
    ...envCandidates,
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.LocalAppData && path.join(process.env.LocalAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
  ] : [
    ...envCandidates,
    '/usr/bin/microsoft-edge', '/usr/bin/microsoft-edge-stable',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    path.join(home, '.local', 'bin', 'chromium'),
  ];
  return existing(candidates);
}

export async function launchBrowser() {
  const browserPath = findLocalBrowser();
  if (!browserPath) {
    throw new Error('No local Chromium-based browser was found. Install Chromium, Chrome, or Edge, or set CHARACTER_FORGE_BROWSER to the browser executable path.');
  }
  let playwright;
  try {
    playwright = await import('playwright-core');
  } catch (e) {
    throw new Error(`playwright-core is not installed. Run npm install in the Character Forge folder. (${e.message})`);
  }
  return playwright.chromium.launch({
    executablePath: browserPath,
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
    ],
  });
}
