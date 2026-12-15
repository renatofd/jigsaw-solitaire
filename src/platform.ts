// Escolhe o SDK da plataforma no build: `vite build` = Poki, `vite build --mode gd` = GameDistribution,
// `vite build --mode playgama` = Playgama. O lado não usado sai do pacote (a condição é constante no build).
import * as poki from './poki';
import * as gd from './gd';
import * as pg from './playgama';

const GD = import.meta.env.MODE === 'gd';
const PG = import.meta.env.MODE === 'playgama';

export const PLATFORM = PG ? 'playgama' : GD ? 'gd' : 'poki';
export const initSdk = PG ? pg.initSdk : GD ? gd.initSdk : poki.initPoki;
export const loadingFinished = PG ? pg.loadingFinished : GD ? gd.loadingFinished : poki.loadingFinished;
export const gameplayStart = PG ? pg.gameplayStart : GD ? gd.gameplayStart : poki.gameplayStart;
export const gameplayStop = PG ? pg.gameplayStop : GD ? gd.gameplayStop : poki.gameplayStop;
export const measure = PG ? pg.measure : GD ? gd.measure : poki.measure;
/** Anúncio entre níveis. No Poki ainda não há anúncios. */
export const adBreak: () => Promise<void> = PG ? pg.adBreak : GD ? gd.adBreak : () => Promise.resolve();
/** Anúncio premiado (dica extra). GD e Playgama. */
export const canReward: () => boolean = PG ? pg.canReward : GD ? gd.canReward : () => false;
export const rewardedAd: () => Promise<boolean> = PG ? pg.rewardedAd : GD ? gd.rewardedAd : () => Promise.resolve(false);
export const onAdPause: (fn: (paused: boolean) => void) => void = PG ? pg.onAdPause : GD ? gd.onAdPause : () => {};

/** Progresso salvo. Na Playgama vai pelo Storage do Bridge; nas outras, localStorage. */
const lsGet = (key: string): string | null => { try { return localStorage.getItem(key); } catch { return null; } };
const lsSet = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ } };
export const getItem: (key: string) => string | null = PG ? pg.getItem : lsGet;
export const setItem: (key: string, value: string) => void = PG ? pg.setItem : lsSet;
/** Idioma informado pela plataforma (só Playgama por enquanto). */
export const platformLanguage: () => string | undefined = PG ? pg.platformLanguage : () => undefined;
