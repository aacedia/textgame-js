/*
  UI — тема. Применяет светлую/тёмную тему к <html data-theme>.
  Тёмная — дефолт (атрибут снимается). Светлая — data-theme="light".

  Регистрирует в window.UI:
    UI.applyTheme(theme)

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-theme.js: window.UI не найден."); return; }

    function applyTheme(theme) {
        if (theme === "light") {
            document.documentElement.dataset.theme = "light";
        } else {
            delete document.documentElement.dataset.theme;
        }
    }

    Object.assign(UI, { applyTheme });
})();