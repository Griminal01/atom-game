import '@fontsource/chakra-petch/500.css';
import '@fontsource/chakra-petch/600.css';
import '@fontsource/chakra-petch/700.css';
import { h, render } from 'preact';
import { game } from './game';
import { App } from './ui/App';
import './ui/styles.css';

async function boot(): Promise<void> {
  const stage = document.getElementById('stage')!;
  const ui = document.getElementById('ui')!;
  try {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* fonts are optional */ }
  await game.start(stage);
  render(h(App, {}), ui);
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f88;padding:16px;white-space:pre-wrap">Nucleosynth failed to start:\n${String(err?.stack ?? err)}</pre>`);
});
