import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { buildInfo } from './build-info';

// ID do jogo no painel do GameDistribution (aba Upload).
const GD_GAME_ID = 'bae6f227ebaa4525b5e9df8a4eb40a6b';

/** No build do GD o SDK do Poki não pode ir junto: tira a tag dele do index.html. */
const stripPoki = (): Plugin => ({
  name: 'strip-poki-sdk',
  transformIndexHtml: (html) => html.replace(/\s*<script src="https:\/\/game-cdn\.poki\.com[^"]*"><\/script>/, ''),
});

/** Build da Playgama: Bridge SDK do CDN no <head> e playgama-bridge-config.json ao lado do index.html. */
const playgama = (): Plugin => ({
  name: 'playgama-bridge',
  transformIndexHtml: (html) =>
    html.replace('<title>', '<script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>\n    <title>'),
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'playgama-bridge-config.json', source: readFileSync('playgama-bridge-config.json', 'utf8') });
  },
});

const OUT: Record<string, string> = { gd: 'dist-gd', playgama: 'dist-playgama' };

// `vite build` = Poki (dist/), `--mode gd` = GameDistribution (dist-gd/), `--mode playgama` = Playgama (dist-playgama/).
export default defineConfig(({ mode }) => ({
  base: './',
  build: { target: 'es2022', outDir: OUT[mode] ?? 'dist' },
  plugins: mode === 'gd' ? [stripPoki()] : mode === 'playgama' ? [stripPoki(), playgama()] : [],
  define: {
    __BUILD__: JSON.stringify(buildInfo()),
    __GD_GAME_ID__: JSON.stringify(GD_GAME_ID),
  },
}));
