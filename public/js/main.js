import { Game } from './game.js';
import { UI } from './ui.js';
import { audio } from './audio.js';

const ui = new UI();
const game = new Game(ui);
window.__game = game;
window.__ui = ui;
window.__audio = audio;

(async () => {
  try {
    await game.boot();
    ui.attach(game);
    const nameEl = document.getElementById('nameInput');
    if (nameEl) nameEl.value = game.state.name || '한윤';
    document.getElementById('startOverlay').classList.remove('hidden');
    window.__api = game.debug();
    window.__ready = true;
  } catch (err) {
    console.error('[boot]', err);
    window.__bootError = String(err && err.stack || err);
    const el = document.getElementById('startOverlay');
    if (el) {
      el.innerHTML = '<div class="startCard"><h1>불러오지 못했어요</h1><p class="sub">잠시 후 다시 열어 주세요 🌿</p></div>';
    }
  }
})();
