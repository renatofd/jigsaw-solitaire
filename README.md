# Jigsaw Cards (webgame)

Protótipo do passo 1: grade de cartas, arrastar para trocar, grupos que se movem juntos, encaixe em cadeia e vitória.

- `src/logic.ts`: regras puras (tabuleiro, grupos, movimento, embaralhar).
- `src/images.ts`: ilustrações geradas por código (sem fotos com direitos).
- `src/main.ts`: renderização PixiJS, arrastar com mouse/toque, fases.

## Rodar
    npm install
    npm run dev        # ou: npx vite
    npx vite build     # site estático em dist/
    npx vite build -c vite.artifact.config.ts   # arquivo único em dist-single/

Teste automático (resolve a fase 1 no PC e no celular): `npx vite preview` e depois `node tests/playtest.mjs`.

## Poki
O SDK do Poki vem de `game-cdn.poki.com` no `<head>` (`src/poki.ts`). Se não carregar (bloqueador, offline), o jogo segue normal.
- `init()` antes de montar a tela inicial; `gameLoadingFinished()` quando ela aparece.
- `gameplayStart()` ao abrir um nível (sempre por toque do jogador); `gameplayStop()` na vitória e ao voltar para o menu. Nunca repete o mesmo evento seguido.
- Setas, espaço e roda do mouse não rolam a página do Poki. Ainda sem anúncios (`commercialBreak`).

Game events (`measure(categoria, o quê, ação)`):

| categoria | o quê | ações |
|---|---|---|
| `level` | id da imagem (`paisagens-01`) | `start`, `resume` (partida salva), `complete`, `quit` |
| `tutorial` | `first-move` | `start`, `complete`, `fail` (saiu antes do primeiro encaixe) |
| `button` | `hint` | `visible` (a cada nível), `interact` (usou dica) |
| `button` | `theme-next`, `theme-prev`, `settings`, `collection` | `interact` |
| `hint` | `empty` | `tap` (tocou sem dicas) |
| `difficulty` | `grid-3` … `grid-7` | `moves-up-to-1x/2x/3x`, `moves-over-3x` (movimentos ÷ cartas), `hints-0` … `hints-4-plus` |
| `progress` | `levels-1`, `levels-2`, `levels-3`, `levels-5`, `levels-10` … `levels-70` | `reached` |
| `theme` | id do tema | `complete` |
| `collection` | `picture` | `view` |
| `settings` | `music`, `sfx` / `language` / `reset-progress` | `on`/`off` / código do idioma / `confirm` |

Teste com SDK falso (tutorial + ordem dos eventos): `npx vite preview` e `node tests/poki.mjs`.

## GameDistribution
Build separado, sem o SDK do Poki: `npm run build:gd` gera `dist-gd/` e `jigsaw-cards-gd-<versão>.zip` (index.html na raiz, pronto para a aba Upload do painel do GD).
- `src/platform.ts` escolhe o SDK no build: `vite build` = Poki, `vite build --mode gd` = GameDistribution (`src/gd.ts`). O ID do jogo no GD fica em `vite.config.ts`.
- Anúncio (`gdsdk.showAd()`) ao abrir um nível; o GD controla a frequência. Durante o anúncio a música e os efeitos ficam mudos (`SDK_GAME_PAUSE` / `SDK_GAME_START`).
- Dica premiada: sem dicas, o selo do botão vira ▶ e o jogador pode assistir a um anúncio premiado (`showAd('rewarded')`) para ganhar +1 dica. Se o anúncio falhar ou for bloqueado, nada muda.
- Se o SDK não carregar (bloqueador, offline), o jogo segue normal.
- Capas do painel (512x384, 512x512, 200x120, 1280x720, 1280x550) feitas com GPT image (sprite-gen) a partir do ícone `marketing/icone-jardim-encantado.png`: `marketing/gamedistribution/`.

Teste com SDK falso: `npx vite build --mode gd && npx vite preview --outDir dist-gd` e `node tests/gd.mjs`.

## Playgama
Build separado, sem o SDK do Poki: `npm run build:playgama` gera `dist-playgama/` e `jigsaw-cards-playgama-<versão>.zip` (index.html e `playgama-bridge-config.json` na raiz).
- `src/playgama.ts` usa o [Playgama Bridge](https://wiki.playgama.com/playgama/bridge-sdk/getting-started) do CDN (`bridge.playgama.com/v2/stable`). O Bridge inicia antes de o jogo ler ou desenhar algo (top-level await), e o progresso vai pelo Storage do Bridge (as três chaves `jigsaw-solitaire:*` lidas de uma vez na abertura). Nos outros builds continua o localStorage.
- Mensagens: `game_ready` com a tela inicial pronta, `gameplay_started/stopped`, `level_started/level_completed`. Intersticial (`level_start`) ao abrir um nível; premiado (`extra_hint`) = +1 dica quando acabam as dicas. Som pausa durante anúncio, pausa da plataforma ou áudio desligado pela plataforma. Idioma inicial vem da plataforma.
- Teste: `npm run build:playgama && npx vite preview --outDir dist-playgama --port 4180` e `node tests/playgama.mjs` (SDK real do npm em modo mock + Bridge falso).
