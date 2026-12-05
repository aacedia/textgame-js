/*
  UI — оверлей «Игра окончена».
  Регистрирует в window.UI:
    UI.renderGameOver(active)

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-gameover.js: window.UI не найден."); return; }

    function renderGameOver(active) {
        const root = UI.$("game-over");
        if (!root) return;
        root.hidden = !active;
    }

    Object.assign(UI, { renderGameOver });
})();