// Compacta dist-playgama/ (index.html e playgama-bridge-config.json na raiz) em jigsaw-cards-playgama-<versão>.zip.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const out = `jigsaw-cards-playgama-${version}.zip`;
if (!existsSync('dist-playgama/index.html')) throw new Error('rode "vite build --mode playgama" antes');
rmSync(out, { force: true });
rmSync('dist-playgama/images/contact-sheet.jpg', { force: true }); // só referência visual, o jogo não usa
if (process.platform === 'win32') {
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path dist-playgama\\* -DestinationPath ${out}"`, { stdio: 'inherit' });
} else {
  execSync(`cd dist-playgama && zip -qr ../${out} .`, { stdio: 'inherit' });
}
console.log(`ok: ${out}`);
