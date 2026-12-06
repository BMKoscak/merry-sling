// Copies the web game into dist-web/ so the Tauri build bundles only the game files.
import { cpSync, rmSync, mkdirSync } from 'node:fs';

rmSync('dist-web', { recursive: true, force: true });
mkdirSync('dist-web');
for (const p of ['index.html', 'css', 'js', 'fonts', 'assets']) {
  cpSync(p, `dist-web/${p}`, { recursive: true });
}
console.log('Staged web build in dist-web/');
