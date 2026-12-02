// Compacta dist-gd/ (index.html na raiz do zip, como o GameDistribution pede) em jigsaw-cards-gd-<versão>.zip.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const out = `jigsaw-cards-gd-${version}.zip`;
if (!existsSync('dist-gd/index.html')) throw new Error('rode "vite build --mode gd" antes');
rmSync(out, { force: true });
rmSync('dist-gd/images/contact-sheet.jpg', { force: true }); // só referência visual, o jogo não usa
if (process.platform === 'win32') {
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path dist-gd\\* -DestinationPath ${out}"`, { stdio: 'inherit' });
} else {
  execSync(`cd dist-gd && zip -qr ../${out} .`, { stdio: 'inherit' });
}
console.log(`ok: ${out}`);
