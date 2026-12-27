import { defineConfig } from '@playwright/test';
import { rmSync } from 'node:fs';

const port = Number(process.env.E2E_PORT ?? 4399);

const daten = `.cache/tmp/e2e-fortschritt-${port}.json`;
// Nur der Hauptprozess räumt auf, jeder Lauf beginnt ohne gespeicherten Fortschritt.
if (process.env.TEST_WORKER_INDEX === undefined) rmSync(daten, { force: true });

// Mit Grafikkarte legt deren Treiber einen Shader-Cache auf C: an. Deshalb rechnet normalerweise der Prozessor.
const gpu = process.env.E2E_GPU === '1';

/** Nutzt das vorhandene Chrome, es wird kein Browser heruntergeladen. Profile liegen über TEMP in .cache/tmp. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: `.cache/playwright/${port}`,
  timeout: gpu ? 45_000 : 90_000,
  workers: 4,
  fullyParallel: true,
  reporter: [['list']],
  // Ohne Grafikkarte teilen sich mehrere Chrome-Fenster den Prozessor, daher mehr Geduld.
  expect: { timeout: gpu ? 5_000 : 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: 'chrome',
    viewport: { width: 1360, height: 860 },
    launchOptions: { args: gpu ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'node backend/server.mjs',
    url: `http://127.0.0.1:${port}/api/fortschritt`,
    env: { PORT: String(port), MATHEMATICS_DATA_FILE: daten },
    reuseExistingServer: false,
  },
});
