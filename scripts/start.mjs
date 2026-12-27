// Startet den Server und öffnet den Browser. Läuft der Mathematics Explorer schon, öffnet sich nur der Browser.
// --ohne-browser unterdrückt das Öffnen.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const url = `http://127.0.0.1:${process.env.PORT ?? 4373}`;
const laeuft = () => fetch(url, { signal: AbortSignal.timeout(2000) }).then(async (r) => (await r.text()).includes('<title>Mathematics Explorer'), () => false);
const oeffne = () => {
  if (process.argv.includes('--ohne-browser')) return;
  const [befehl, args] = process.platform === 'win32' ? ['explorer.exe', [url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
  spawn(befehl, args, { detached: true, stdio: 'ignore' }).on('error', () => console.log(`Bitte im Browser öffnen: ${url}`)).unref();
};

if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error(`Node.js ${process.versions.node} ist zu alt. Benötigt wird Version 22 oder neuer.`);
  process.exit(1);
}
if (!existsSync(fileURLToPath(new URL('../dist/index.html', import.meta.url)))) {
  console.error('Der Ordner "dist" fehlt. Wie man ihn erzeugt, steht in README.md unter "Installation".');
  process.exit(1);
}
if (await laeuft()) {
  console.log('Der Mathematics Explorer läuft bereits. Der Browser wird geöffnet.');
  oeffne();
} else {
  await import('../backend/server.mjs');
  for (let i = 0; i < 20 && !(await laeuft()); i++) await new Promise((r) => setTimeout(r, 250));
  console.log('\nDieses Fenster offen lassen. Beenden mit Strg+C oder durch Schließen des Fensters.');
  oeffne();
}
