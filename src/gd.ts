// Integração com o SDK HTML5 do GameDistribution (https://github.com/GameDistribution/GD-HTML5).
// Só entra no build `--mode gd`. O script vem do CDN do GD; se não carregar
// (bloqueador, offline), o jogo segue normal e os anúncios viram nada.

declare const __GD_GAME_ID__: string;

interface GdSdk {
  showAd(type?: string): Promise<unknown>;
  preloadAd?(type?: string): Promise<unknown>;
}

interface GdEvent { name: string; message?: string }

const sdk = (): GdSdk | undefined => (window as unknown as { gdsdk?: GdSdk }).gdsdk;

let onPause: (paused: boolean) => void = () => {};
/** O jogo pausa e silencia enquanto o GD mostra um anúncio. */
export function onAdPause(fn: (paused: boolean) => void) { onPause = fn; }



function preloadRewarded() {
  const s = sdk();
  if (!s?.preloadAd) return;
  s.preloadAd('rewarded').catch(() => {});
}

/** Carrega o SDK. Sempre resolve: o jogo começa mesmo se o GD falhar ou demorar. */
export function initSdk(): Promise<void> {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    (window as unknown as { GD_OPTIONS: unknown }).GD_OPTIONS = {
      gameId: __GD_GAME_ID__,
      onEvent(event: GdEvent) {
        switch (event.name) {
          case 'SDK_READY':
            finish();
            preloadRewarded();
            break;
          case 'SDK_GAME_PAUSE':
            onPause(true);
            break;
          case 'SDK_GAME_START':
            onPause(false);
            break;
        }
      },
    };
    const id = 'gamedistribution-jssdk';
    if (!document.getElementById(id)) {
      const js = document.createElement('script');
      js.id = id;
      js.src = 'https://html5.api.gamedistribution.com/main.min.js';
      js.onerror = finish;
      document.head.appendChild(js);
    }
    setTimeout(finish, 3000);
  });
}

/** Anúncio entre níveis (o GD controla a frequência). Resolve quando o jogo pode seguir. */
export async function adBreak(): Promise<void> {
  const s = sdk();
  if (!s) return;
  try { await s.showAd(); } catch { /* sem anúncio: segue o jogo */ }
  onPause(false);
}

/** Há anúncio premiado disponível para oferecer ao jogador? */
export function canReward(): boolean {
  return !!sdk();
}

/** Mostra um anúncio premiado; true só se o jogador assistiu até o fim. */
export async function rewardedAd(): Promise<boolean> {
  const s = sdk();
  if (!s) return false;
  let ok = false;
  try {
    await s.showAd('rewarded');
    ok = true;
  } catch { ok = false; }
  onPause(false);
  preloadRewarded();
  return ok;
}

// O GD não usa estes eventos; ficam vazios para o jogo chamar o mesmo código nas duas plataformas.
export function loadingFinished() {}
export function gameplayStart() {}
export function gameplayStop() {}
export function measure(_category: string, _what: string | number, _action: string) {}

