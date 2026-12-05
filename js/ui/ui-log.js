/*
  UI — панель «История событий».
  Регистрирует в window.UI:
    UI.renderLog(entries, open)

  entries — массив строк (последние записи сверху).
  open    — boolean, развёрнута ли панель.

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-log.js: window.UI не найден."); return; }

    function renderLog(entries, open) {
        const toggle = UI.$("log-toggle");
        const body = UI.$("log-body");
        if (toggle && body) {
            const isOpen = !!open;
            toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
            body.hidden = !isOpen;
        }

        const root = UI.$("log");
        if (!root) return;
        root.replaceChildren();
        entries.slice(0, 10).forEach(entry => {
            const div = document.createElement("div");
            div.className = "logentry";
            div.textContent = entry;
            root.appendChild(div);
        });
    }

    Object.assign(UI, { renderLog });
})();