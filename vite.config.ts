import { defineConfig, type Plugin } from 'vite';
import { buildInfo } from './build-info';

// ID do jogo no painel do GameDistribution (aba Upload).
const GD_GAME_ID = 'bae6f227ebaa4525b5e9df8a4eb40a6b';

/** No build do GD o SDK do Poki não pode ir junto: tira a tag dele do index.html. */
const stripPoki = (): Plugin => ({
  name: 'strip-poki-sdk',
  transformIndexHtml: (html) => html.replace(/\s*<script src="https:\/\/game-cdn\.poki\.com[^"]*"><\/script>/, ''),
});

// `vite build` = Poki (dist/), `vite build --mode gd` = GameDistribution (dist-gd/).
export default defineConfig(({ mode }) => ({
  base: './',
  build: { target: 'es2022', outDir: mode === 'gd' ? 'dist-gd' : 'dist' },
  plugins: mode === 'gd' ? [stripPoki()] : [],
  define: {
    __BUILD__: JSON.stringify(buildInfo()),
    __GD_GAME_ID__: JSON.stringify(GD_GAME_ID),
  },
}));
