import { signal } from '@preact/signals';

/**
 * Keeping the installed app up to date. An installed PWA has no refresh button and is
 * usually resumed rather than reopened, so it would otherwise only notice a new version
 * when the phone happens to restart it.
 *
 * We look for a new version every so often and whenever the app comes back to the front.
 * A new version downloads in the background and waits, so the running game never has its
 * files swapped underneath it. The player can restart into it straight away (Update), and
 * if they leave the app and come back it applies itself; closing the app fully does too.
 */
export type UpdateState = 'idle' | 'checking' | 'latest' | 'ready' | 'offline';

export const updateState = signal<UpdateState>('idle');

/** commit and build time, stamped in by vite.config.ts */
export const BUILD_ID: string = __BUILD_ID__;
export const BUILD_TIME: string = __BUILD_TIME__;

const CHECK_EVERY_MS = 20 * 60 * 1000;

let reg: ServiceWorkerRegistration | undefined;
let save: () => void = () => {};
let onReady: () => void = () => {};
let hiddenAt = 0;

export function initUpdates(opts: { save: () => void; onReady: () => void }): void {
  save = opts.save;
  onReady = opts.onReady;
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // the new version took over because we asked it to: load it
    if (applying) window.location.reload();
  });
  const base = import.meta.env.BASE_URL;
  navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).then((r) => {
    reg = r;
    watch(r);
    setInterval(() => { void check(); }, CHECK_EVERY_MS);
  }).catch(() => { /* no service worker: the site still works, just not offline */ });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    // coming back to the app: if an update is waiting, apply it now, while nothing is happening
    if (updateState.value === 'ready' && Date.now() - hiddenAt > 1500) { applyUpdate(); return; }
    void check();
  });
}

let applying = false;

/** A new version is ready once it has installed and is waiting behind the running one. */
function watch(r: ServiceWorkerRegistration): void {
  const consider = (sw: ServiceWorker | null) => {
    if (!sw || !navigator.serviceWorker.controller) return; // first install: nothing to replace
    if (sw.state === 'installed') markReady();
    else sw.addEventListener('statechange', () => { if (sw.state === 'installed') markReady(); });
  };
  consider(r.waiting);
  consider(r.installing);
  r.addEventListener('updatefound', () => consider(r.installing));
}

function markReady(): void {
  if (updateState.value === 'ready') return;
  updateState.value = 'ready';
  onReady();
}

/** Ask the server for a newer version. Resolves once it's known whether there is one. */
export async function check(): Promise<UpdateState> {
  if (!reg) return updateState.value;
  if (updateState.value === 'ready' || reg.waiting) { if (reg.waiting) markReady(); return 'ready'; }
  updateState.value = 'checking';
  try {
    await reg.update();
  } catch {
    updateState.value = 'offline';
    return 'offline';
  }
  const sw = reg.installing;
  if (sw) {
    // a new version is downloading: give it a moment to finish (watch() marks it ready)
    await new Promise<void>((done) => {
      const t = setTimeout(done, 20000);
      sw.addEventListener('statechange', () => { if (sw.state !== 'installing') { clearTimeout(t); done(); } });
    });
  }
  if (reg.waiting) markReady();
  if ((updateState.value as UpdateState) !== 'ready') updateState.value = 'latest';
  return updateState.value;
}

/** Save, then restart into the new version. */
export function applyUpdate(): void {
  save();
  const w = reg?.waiting;
  if (!w) { window.location.reload(); return; }
  applying = true;
  w.postMessage({ type: 'SKIP_WAITING' });
  // controllerchange reloads; if it never comes, reload anyway
  setTimeout(() => window.location.reload(), 4000);
}

export function fmtBuild(): string {
  const d = new Date(BUILD_TIME);
  const when = Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `${BUILD_ID}${when ? ` · ${when}` : ''}`;
}
