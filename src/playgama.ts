// Integração com o Playgama Bridge SDK (https://wiki.playgama.com/playgama/bridge-sdk/getting-started).
// Só entra no build `--mode playgama`. O script vem do CDN da Playgama no <head>; se não carregar
// (bloqueador, offline), o jogo segue com o localStorage e sem anúncios.
//
// Regras da Playgama atendidas aqui:
// - o Bridge inicia antes de o jogo ler ou desenhar qualquer coisa (await no topo do módulo);
// - o progresso é salvo pelo Storage do Bridge, e a leitura inicial pega todas as chaves de uma vez;
// - `game_ready` só quando a tela inicial já está interativa;
// - som começa mudo se a plataforma pedir e respeita pausa/áudio da plataforma.

type State = string;
interface Bridge {
  initialize(): Promise<void>;
  setGameLoadingProgress(percent: number): void;
  on(event: string, fn: (state: State) => void): void;
  off(event: string, fn: (state: State) => void): void;
  platform: {
    language: string;
    isAudioEnabled: boolean;
    isPaused: boolean;
    sendMessage(message: string, options?: Record<string, unknown>): Promise<unknown>;
  };
  storage: {
    get(keys: string[], tryParseJson?: boolean): Promise<unknown>;
    set(keys: string[], values: unknown[]): Promise<void>;
  };
  advertisement: {
    isInterstitialSupported: boolean;
    isRewardedSupported: boolean;
    interstitialState: State;
    rewardedState: State;
    showInterstitial(placement?: string | null): void;
    showRewarded(placement?: string | null): void;
  };
}

const PG = import.meta.env.MODE === 'playgama';
const sdk = (): Bridge | undefined => (window as unknown as { bridge?: Bridge }).bridge;

/** Chaves salvas pelo jogo. Ficam num cache em memória preenchido antes do jogo começar. */
export const STORAGE_KEYS = ['jigsaw-solitaire:save:v2', 'jigsaw-solitaire:settings', 'jigsaw-solitaire:tutorial'];
const cache = new Map<string, string>();
let ready = false;

function safe<T>(fn: () => T, fallback: T): T {
  try { return fn(); } catch { return fallback; }
}

async function boot() {
  const b = sdk();
  if (!b) return;
  try {
    // Nunca trava o jogo: se o Bridge não responder em 8 s, segue sem ele.
    await Promise.race([b.initialize(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))]);
    ready = true;
  } catch {
    return;
  }
  try {
    const values = (await b.storage.get(STORAGE_KEYS, false)) as unknown[];
    STORAGE_KEYS.forEach((k, i) => {
      const v = values?.[i];
      if (typeof v === 'string' && v !== '') cache.set(k, v);
    });
  } catch { /* sem armazenamento: começa do zero */ }
  b.on('pause_state_changed', () => syncPause());
  b.on('audio_state_changed', () => syncPause());
  b.on('interstitial_state_changed', (s) => { adPlaying = s === 'opened'; syncPause(); });
  b.on('rewarded_state_changed', (s) => {
    if (s === 'opened') adPlaying = true;
    if (s === 'closed' || s === 'failed') adPlaying = false;
    syncPause();
  });
}

// Top-level await: o main.ts importa este módulo, então ele só roda depois do Bridge pronto.
// Nos outros builds a condição é constante e o bloco some.
if (PG) await boot();

const bridge = (): Bridge | undefined => (ready ? sdk() : undefined);

// ---------- Armazenamento ----------

export function getItem(key: string): string | null {
  if (bridge()) return cache.get(key) ?? null;
  return safe(() => localStorage.getItem(key), null);
}

export function setItem(key: string, value: string) {
  const b = bridge();
  if (!b) { safe(() => localStorage.setItem(key, value), undefined); return; }
  cache.set(key, value);
  b.storage.set([key], [value]).catch(() => {});
}

/** Idioma que a plataforma informa (código de 2 letras), se houver. */
export function platformLanguage(): string | undefined {
  return safe(() => bridge()?.platform.language, undefined) || undefined;
}

// ---------- Pausa e som ----------

let adPlaying = false;
let onPause: (paused: boolean) => void = () => {};
export function onAdPause(fn: (paused: boolean) => void) {
  onPause = fn;
  syncPause();
}
function syncPause() {
  const b = bridge();
  const muted = !!b && (!b.platform.isAudioEnabled || b.platform.isPaused);
  onPause(adPlaying || muted);
}

// ---------- Ciclo de vida ----------

function send(message: string, options?: Record<string, unknown>) {
  const b = bridge();
  if (!b) return;
  safe(() => b.platform.sendMessage(message, options).catch(() => {}), undefined);
}

/** O Bridge já foi iniciado no topo do módulo. */
export function initSdk(): Promise<void> { return Promise.resolve(); }

let loadingDone = false;
export function loadingFinished() {
  if (loadingDone) return;
  loadingDone = true;
  safe(() => bridge()?.setGameLoadingProgress(100), undefined);
  send('game_ready');
}

let playing = false;
export function gameplayStart() {
  if (playing) return;
  playing = true;
  send('gameplay_started');
}
export function gameplayStop() {
  if (!playing) return;
  playing = false;
  send('gameplay_stopped');
}

/** Eventos de progresso: início e fim de nível viram level_started / level_completed. */
export function measure(category: string, what: string | number, action: string) {
  if (category !== 'level') return;
  if (action === 'start' || action === 'resume') send('level_started', { level: String(what) });
  else if (action === 'complete') send('level_completed', { level: String(what) });
}

// ---------- Anúncios ----------

/** Espera o anúncio terminar (closed/failed) ou desistir se ele nem abrir. */
function waitAd(kind: 'interstitial' | 'rewarded', show: () => void): Promise<State[]> {
  const b = bridge()!;
  return new Promise((resolve) => {
    const seen: State[] = [];
    let done = false;
    const event = `${kind}_state_changed`;
    const listener = (s: State) => {
      seen.push(s);
      if (s === 'closed' || s === 'failed') finish();
    };
    const finish = () => {
      if (done) return;
      done = true;
      safe(() => b.off(event, listener), undefined);
      resolve(seen);
    };
    b.on(event, listener);
    // sem anúncio aberto a tempo: segue o jogo em vez de travar o botão
    setTimeout(() => { if (!seen.includes('opened')) finish(); }, kind === 'rewarded' ? 10000 : 4000);
    safe(show, undefined);
  });
}

/** Anúncio entre níveis. A frequência mínima é controlada pelo Bridge (config + plataforma). */
export async function adBreak(): Promise<void> {
  const b = bridge();
  if (!b || !b.advertisement.isInterstitialSupported) return;
  await waitAd('interstitial', () => b.advertisement.showInterstitial('level_start'));
  adPlaying = false;
  syncPause();
}

export function canReward(): boolean {
  const b = bridge();
  return !!b && safe(() => b.advertisement.isRewardedSupported, false);
}

/** Anúncio premiado; true só se a plataforma confirmou a recompensa. */
export async function rewardedAd(): Promise<boolean> {
  const b = bridge();
  if (!b) return false;
  const seen = await waitAd('rewarded', () => b.advertisement.showRewarded('extra_hint'));
  adPlaying = false;
  syncPause();
  return seen.includes('rewarded');
}
