/*
  Команды UI: диспетчер onCommand, применение настроек, стипендия,
  рестарт, справка.

  Всё, что связано с сохранениями / валидацией / главным меню,
  вынесено в game-save.js. Чит-код — в game-cheats.js.
  Диалоги NPC — в game-dialogue.js.

  Публичный API:
    Game.onCommand(command)
    Game.applySettings(settings)
    Game.claimStipend()
    Game.restart()
    Game.showHelp()

  Команды, которые обрабатывает onCommand:
    "tab:<id>"                   — переключить вкладку боковой панели
    "inventory:filter:<id>"      — установить фильтр инвентаря
    "controls:toggle"            — свернуть/развернуть «Управление»
    "log:toggle"                 — свернуть/развернуть «Историю событий»
    "save"                       — сохранить (Game.saveGame)
    "load"                       — загрузить (Game.loadGame)
    "export"                     — экспорт сохранения в файл (Game.exportSave)
    "import"                     — импорт сохранения из файла (Game.importSave)
    "menu"                       — выйти в главное меню (Game.showMainMenu)
    "restart"                    — начать заново
    "help"                       — справка
    "cheat:apply:<command>"      — чит-код (Game.applyCheat)
    "dialogue:choose:<index>"    — выбрать вариант в диалоге (Game.chooseDialogue)
    "dialogue:close"             — закрыть диалог (Game.closeDialogue)
    "stipend:claim"              — забрать накопленную стипендию

  Примечание: переключение темы обрабатывается в ui-theme.js,
  меню «Настройки» — в ui-settings.js; оно вызывает Game.applySettings,
  чтобы применить изменения к текущей игре.
*/
window.Game = window.Game || {};

(() => {
  "use strict";

  const GAME_DATA = window.GAME_DATA;
  const Rules = window.Rules;
  const Save = window.Save;
  const UI = window.UI;
  if (!GAME_DATA) { console.error("game-commands.js: window.GAME_DATA не найден."); return; }
  if (!Rules) { console.error("game-commands.js: window.Rules не найден."); return; }
  if (!Save) { console.error("game-commands.js: window.Save не найден."); return; }
  if (!UI) { console.error("game-commands.js: window.UI не найден."); return; }

  const VALID_FILTERS = ["all", "consumable", "electronics", "other"];

  /* ---------- диспетчер команд ---------- */

  function onCommand(command) {
    if (command.startsWith("tab:")) {
      Game.patchState({ uiTab: command.slice(4) });
      Game.render();
      return;
    }

    if (command.startsWith("inventory:filter:")) {
      const filter = command.slice("inventory:filter:".length);
      if (VALID_FILTERS.includes(filter)) {
        Game.patchState({ inventoryFilter: filter });
        Game.render();
      }
      return;
    }

    if (command === "controls:toggle") {
      const state = Game.getState();
      Game.patchState({ controlsOpen: !state.controlsOpen });
      Game.render();
      return;
    }
    if (command === "log:toggle") {
      const state = Game.getState();
      Game.patchState({ logOpen: !state.logOpen });
      Game.render();
      return;
    }

    if (command.startsWith("cheat:apply:")) {
      const raw = command.slice("cheat:apply:".length);
      if (typeof Game.applyCheat === "function") Game.applyCheat(raw);
      return;
    }

    if (command.startsWith("dialogue:choose:")) {
      const idx = Number(command.slice("dialogue:choose:".length));
      if (typeof Game.chooseDialogue === "function") Game.chooseDialogue(idx);
      return;
    }
    if (command === "dialogue:close") {
      if (typeof Game.closeDialogue === "function") Game.closeDialogue();
      return;
    }

    if (command === "stipend:claim") {
      claimStipend();
      return;
    }

    switch (command) {
      case "save": if (typeof Game.saveGame === "function") Game.saveGame(); break;
      case "load": if (typeof Game.loadGame === "function") Game.loadGame(); break;
      case "export": if (typeof Game.exportSave === "function") Game.exportSave(); break;
      case "import": if (typeof Game.importSave === "function") Game.importSave(); break;
      case "menu": if (typeof Game.showMainMenu === "function") Game.showMainMenu(); break;
      case "restart": restart(); break;
      case "help": showHelp(); break;
    }
  }

  /* ---------- настройки игры ---------- */

  // Применяет настройки к текущей игре.
  // Вызывается из ui-settings.js при каждом изменении чекбоксов в меню «Настройки».
  // Сохранение в localStorage делает сам UI (Settings.write), здесь —
  // только реакция на изменение state и перерисовка.
  function applySettings(settings) {
    const current = Game.getState();
    if (!current) return;
    const s = settings || {};

    const patch = {};

    const needsEnabled = s.needsEnabled === true;
    const needsJustEnabled = (current.needsEnabled !== true) && needsEnabled;

    if (current.needsEnabled !== needsEnabled) {
      patch.needsEnabled = needsEnabled;
      if (!needsEnabled) {
        const staminaMax = Number(current.variables.staminaMax ?? GAME_DATA.staminaMax ?? 100);
        const moodMax = Number(GAME_DATA.moodMax ?? 100);
        patch.variables = {
          ...current.variables,
          hunger: 0,
          thirst: 0,
          fatigue: 0,
          mood: moodMax,
          stamina: staminaMax
        };
      }
    }

    const playerName = typeof s.playerName === "string" ? s.playerName.trim().slice(0, 40) : "";
    if ((current.playerName || "") !== playerName) {
      patch.playerName = playerName;
    }

    const showLinkActions = s.showLinkActions !== false;
    if (current.showLinkActions !== showLinkActions) {
      patch.showLinkActions = showLinkActions;
    }

    const avatar = (window.Settings && s.avatar && window.Settings.findAvatar(s.avatar).id) || "hero";
    if ((current.avatar || "hero") !== avatar) {
      patch.avatar = avatar;
    }

    if (Object.keys(patch).length === 0) return;

    Game.patchState(patch);
    Game.render();

    // Режим выживания только что включили (было выключено → стало включено) —
    // показываем пояснение отдельным окном.
    if (needsJustEnabled && GAME_DATA.survivalIntro) {
      UI.showDialog(
        GAME_DATA.survivalIntro.title,
        GAME_DATA.survivalIntro.body,
        [{ label: "Понятно", primary: true }]
      );
    }
  }

  /* ---------- стипендия ---------- */

  function claimStipend() {
    const state = Game.getState();
    const pending = Number(state.variables.pendingStipend) || 0;
    const STIPEND_THRESHOLD = 500;

    if (pending < STIPEND_THRESHOLD) {
      UI.showDialog(
        "Стипендия",
        `Пока рано. Минимум для получения — ${STIPEND_THRESHOLD} ¥. Накоплено: ${pending} ¥.`,
        [{ label: "Понятно", primary: true }]
      );
      return;
    }

    Game.patchState({
      variables: {
        ...state.variables,
        money: (Number(state.variables.money) || 0) + pending,
        pendingStipend: 0
      }
    });
    Game.pushLog([`Стипендия: +${pending} ¥`]);
    Game.setInfo([{ kind: "text", text: `Вы получили накопленную стипендию: ${pending} ¥.` }]);
    Game.render();
    UI.showDialog("Стипендия", `Вы получили ${pending} ¥.`, [{ label: "Спасибо", primary: true }]);
  }

  /* ---------- рестарт ---------- */

  function restart() {
    UI.showDialog(
      "Начать заново?",
      "Текущий прогресс будет сброшен. Сохранение в браузере останется без изменений.",
      [
        { label: "Отмена" },
        {
          label: "Начать заново", primary: true, action: () => {
            Game.setState(Game.freshState());
            Game.resetLog();
            Game.clearInfo();
            Game.render();
          }
        }
      ]
    );
  }

  /* ---------- справка ---------- */

  function showHelp() {
    const help = GAME_DATA.help || {
      title: "Справка",
      body: ["Справка недоступна."]
    };
    UI.showDialog(
      help.title,
      help.body,
      [{ label: "Понятно", primary: true }]
    );
  }

  /* ---------- экспорт ---------- */

  Object.assign(window.Game, {
    onCommand,
    applySettings,
    claimStipend,
    restart,
    showHelp
  });
})();