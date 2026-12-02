// Escolhe o SDK da plataforma no build: `vite build` = Poki, `vite build --mode gd` = GameDistribution.
// O lado não usado sai do pacote (a condição é constante no build).
import * as poki from './poki';
import * as gd from './gd';

const GD = import.meta.env.MODE === 'gd';

export const PLATFORM = GD ? 'gd' : 'poki';
export const initSdk = GD ? gd.initSdk : poki.initPoki;
export const loadingFinished = GD ? gd.loadingFinished : poki.loadingFinished;
export const gameplayStart = GD ? gd.gameplayStart : poki.gameplayStart;
export const gameplayStop = GD ? gd.gameplayStop : poki.gameplayStop;
export const measure = GD ? gd.measure : poki.measure;
/** Anúncio entre níveis. No Poki ainda não há anúncios. */
export const adBreak: () => Promise<void> = GD ? gd.adBreak : () => Promise.resolve();
/** Anúncio premiado (dica extra). Só no GD por enquanto. */
export const canReward: () => boolean = GD ? gd.canReward : () => false;
export const rewardedAd: () => Promise<boolean> = GD ? gd.rewardedAd : () => Promise.resolve(false);
export const onAdPause: (fn: (paused: boolean) => void) => void = GD ? gd.onAdPause : () => {};
