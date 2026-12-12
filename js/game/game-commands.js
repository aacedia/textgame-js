/*
  Команды UI: диспетчер onCommand, реестр пользовательских команд,
  применение настроек, рестарт, справка.

  Всё, что связано с сохранениями / валидацией / главным меню,
  вынесено в game-save.js. Чит-код — в game-cheats.js.
  Диалоги NPC — в game-dialogue.js.
  Специфичные для игры механики (стипендия и т.п.) — в js/mechanics/*.js,
  они регистрируют свои команды через Game.registerCommand.

  Публичный API:
    Game.onCommand(command)
    Game.registerCommand(name, handler)
    Game.applySettings(settings)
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
    <любая из customCommands>    — команда, зарегистрированная механикой
                                   (например, "stipend:claim" из mechanics/stipend.js)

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

  // Реестр пользовательских команд: command -> handler(state) -> void.
  // Позволяет игровым механикам (js/mechanics/*.js) регистрировать команды
  // без правки движка.
  const customCommands = new Map();

  function registerCommand(name, handler) {
    if (typeof name !== "string" || !name) return;
    if (typeof handler !== "function") return;
    customCommands.set(name, handler);
  }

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

    // Пользовательские команды (js/mechanics/*.js) — до switch,
    // чтобы механики могли расширять набор команд без правки движка.
    if (customCommands.has(command)) {
      const handler = customCommands.get(command);
      try { handler(Game.getState()); }
      catch (e) { console.warn(`Команда "${command}" упала:`, e); }
      return;
    }

    if (command.startsWith("equip:")) {
      equipItem(command.slice("equip:".length));
      return;
    }
    if (command.startsWith("unequip:")) {
      unequipSlot(command.slice("unequip:".length));
      return;
    }

    if (command.startsWith("character:tab:")) {
      const tab = command.slice("character:tab:".length);
      if (tab === "profile" || tab === "stats" || tab === "equipment") {
        Game.patchState({ characterTab: tab });
        Game.render();
      }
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

  function equipItem(itemId) {
    const state = Game.getState();
    const item = GAME_DATA.equipment[itemId];
    if (!item || !item.equipSlot) return;
    if (!state.inventory.includes(itemId)) return;

    const slotId = item.equipSlot;
    if (!GAME_DATA.equipmentSlots.some(s => s.id === slotId)) return;

    // Если в слоте уже что-то надето — возвращаем в инвентарь.
    const current = state.equipment && state.equipment[slotId];
    const inv = [...state.inventory];
    if (current && !inv.includes(current)) {
      inv.push(current);
    }

    // Убираем ровно один экземпляр itemId из инвентаря.
    // (filter удалял все вхождения — при дубликатах терялись.)
    const nextInv = [...inv];
    const idx = nextInv.indexOf(itemId);
    if (idx !== -1) nextInv.splice(idx, 1);

    Game.patchState({
      inventory: nextInv,
      equipment: { ...(state.equipment || {}), [slotId]: itemId }
    });
    Game.pushLog([`Надето: ${item.name}`]);
    Game.render();
  }

  function unequipSlot(slotId) {
    const state = Game.getState();
    if (!state.equipment || !state.equipment[slotId]) return;
    const itemId = state.equipment[slotId];
    const item = GAME_DATA.equipment[itemId];

    const inv = [...state.inventory];
    if (!inv.includes(itemId)) inv.push(itemId);

    Game.patchState({
      inventory: inv,
      equipment: { ...state.equipment, [slotId]: null }
    });
    Game.pushLog([`Снято: ${item ? item.name : itemId}`]);
    Game.render();
  }

  /* ---------- экспорт ---------- */

  Object.assign(window.Game, {
    onCommand,
    registerCommand,
    applySettings,
    restart,
    showHelp
  });
})();