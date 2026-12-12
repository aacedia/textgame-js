/*
  UI — ядро. Базовые утилиты, инициализация, диспетчер рендера.

  Этот файл подключается ПЕРВЫМ среди ui-*.js. Он создаёт window.UI
  с базовыми методами ($, escapeHtml, getHandlers, init, render).
  Остальные ui-*.js дописывают в window.UI свои методы через
  Object.assign(UI, { ... }) и подключаются после этого файла.

  Публичный API:
    UI.init({ onAction, onCommand })
    UI.render(viewModel)
    UI.escapeHtml(value)
    UI.$(id)
    UI.getHandlers()

  Методы, которые подключаются соседними файлами (см. js/ui/*.js):
    applyTheme                   — ui-theme.js
    renderGameOver               — ui-gameover.js
    renderLog                    — ui-log.js
    renderStatus, buildBadge     — ui-status.js
    showDialog, openCheatDialog  — ui-dialog.js
    renderInfo                   — ui-info.js
    renderActions, openChoice    — ui-actions.js
    renderLocation               — ui-location.js
    renderDialogue               — ui-dialogue.js
    openSettingsDialog,
    closeSettingsDialog          — ui-settings.js
    renderSide, renderTabs,
    renderInventory, renderQuests,
    renderCharacterPanel,
    renderEquipmentPanel         — ui-side.js
    renderControls               — ui-controls.js
    initDrawer, initDrawers,
    initDrawerSwipe              — ui-drawer.js
    initWheelClick               — ui-wheel-click.js
    showMainMenu, hideMainMenu,
    renderMainMenu,
    setMainMenuHandlers          — ui-mainmenu.js
*/
window.UI = (() => {
  "use strict";

  const $ = id => document.getElementById(id);

  let handlers = { onAction: () => { }, onCommand: () => { } };

  /* ---------- инициализация ---------- */

  function init(opts) {
    handlers = Object.assign(handlers, opts || {});

    // Тема применяется до всего остального, чтобы не было мигания.
    // applyTheme живёт в ui-theme.js; к моменту вызова init() он уже
    // зарегистрирован (game.js вызывает init после загрузки всех скриптов).
    const savedTheme = (window.Settings && typeof window.Settings.get === "function")
      ? window.Settings.get("theme")
      : "dark";
    if (typeof UI.applyTheme === "function") {
      UI.applyTheme(savedTheme === "light" ? "light" : "dark");
    }

    // Кнопки панели «Управление»: сохранить, загрузить, экспорт, импорт,
    // справка, чит-код, настройки, выход в меню.
    document.querySelectorAll("[data-command]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.command;
        if (cmd === "cheat") {
          if (typeof UI.openCheatDialog === "function") UI.openCheatDialog();
        } else if (cmd === "import") {
          // Импорт из файла: кликаем по скрытому input.
          // Если input отсутствует — падаем обратно на команду.
          const input = $("import-file-input");
          if (input) {
            input.click();
          } else {
            handlers.onCommand(cmd);
          }
        } else if (cmd === "settings") {
          // Настройки игры: чисто UI-диалог (ui-settings.js).
          // Состояние игры трогает только через Game.applySettings.
          if (typeof UI.openSettingsDialog === "function") UI.openSettingsDialog();
        } else {
          handlers.onCommand(cmd);
        }
      });
    });

    // Импорт из файла: change на скрытом input.
    const importInput = $("import-file-input");
    if (importInput) {
      importInput.addEventListener("change", () => {
        const file = importInput.files && importInput.files[0];
        // Сброс, чтобы можно было выбрать тот же файл снова.
        importInput.value = "";
        if (!file) return;
        if (typeof Game !== "undefined" && typeof Game.importSaveFromFile === "function") {
          Game.importSaveFromFile(file);
        } else {
          console.warn("ui-core.js: Game.importSaveFromFile не найден.");
        }
      });
    }

    // Заголовок «Управление» — сворачивание/разворачивание.
    const controlsToggle = $("controls-toggle");
    if (controlsToggle) {
      controlsToggle.addEventListener("click", () => handlers.onCommand("controls:toggle"));
    }

    // Заголовок «История событий» — сворачивание/разворачивание.
    const logToggle = $("log-toggle");
    if (logToggle) {
      logToggle.addEventListener("click", () => handlers.onCommand("log:toggle"));
    }

    // Кнопка в оверлее «Игра окончена» — ведёт в главное меню.
    const gameOverRestart = $("game-over-restart");
    if (gameOverRestart) {
      gameOverRestart.addEventListener("click", () => handlers.onCommand("menu"));
    }

    // Закрытие диалога с NPC по Esc: сообщаем наружу.
    const dlg = $("dialogue-dialog");
    if (dlg) {
      dlg.addEventListener("close", () => handlers.onCommand("dialogue:close"));
    }

    // Закрытие диалога настроек по Esc: просто закрываем (без побочных эффектов).
    const settingsDlg = $("settings-dialog");
    if (settingsDlg) {
      settingsDlg.addEventListener("close", () => {
        // Настройки уже применены в onchange/oninput; здесь только страховка.
      });
    }

    // Делегируем инициализацию соседним модулям, если они есть.
    if (typeof UI.initSide === "function") UI.initSide(handlers);
    if (typeof UI.initControls === "function") UI.initControls(handlers);
  }

  function getHandlers() { return handlers; }

  /* ---------- утилиты ---------- */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[c]);
  }

  /* ---------- главный рендер ---------- */

  function render(vm) {
    if (typeof UI.renderStatus === "function") UI.renderStatus(vm.status);
    if (typeof UI.renderLocation === "function") UI.renderLocation(vm.location);
    if (typeof UI.renderInfo === "function") UI.renderInfo(vm.info);
    if (typeof UI.renderActions === "function") UI.renderActions(vm.actions);
    if (typeof UI.renderLog === "function") UI.renderLog(vm.log, vm.logOpen);
    if (typeof UI.renderCharacterPanel === "function") UI.renderCharacterPanel(vm.side);
    if (typeof UI.renderSide === "function") UI.renderSide(vm.side);
    if (typeof UI.renderControls === "function") UI.renderControls(vm.controlsOpen);
    if (typeof UI.renderGameOver === "function") UI.renderGameOver(vm.gameOver);
    if (typeof UI.renderDialogue === "function") UI.renderDialogue(vm.dialogue);
  }

  /* ---------- экспорт ---------- */

  return {
    init,
    render,
    escapeHtml,
    $,
    getHandlers
  };
})();
