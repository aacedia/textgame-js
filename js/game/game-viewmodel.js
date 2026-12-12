/*
  Сборка view-модели. Только чтение состояния.

  «Умеренный» вариант: квесты, инвентарь, экипировка, персонаж и диалог
  вынесены в отдельные game-viewmodel-*.js. Здесь остаются:
    - buildViewModel (диспетчер),
    - buildStatusVM,
    - buildLocationVM + buildSurvivalIconsVM + interpolate,
    - buildInfoVM,
    - buildActionsVM,
    - buildSideVM + buildSideContentVM.

  Регистрирует в window.Game:
    Game.buildViewModel()
    Game.buildStatusVM()
    Game.buildLocationVM()
    Game.buildInfoVM()
    Game.buildActionsVM()
    Game.buildSideVM()
    Game.buildSideContentVM()

  Вынесенные (регистрируются в соседних файлах):
    Game.buildQuestsVM()     — game-viewmodel-quests.js
    Game.buildInventoryVM()  — game-viewmodel-inventory.js
    Game.buildEquipmentVM()  — game-viewmodel-equipment.js
    Game.buildCharacterVM()  — game-viewmodel-character.js
    Game.buildDialogueVM()   — game-viewmodel-dialogue.js

  В buildViewModel:
    side       — левая колонка: вкладки «Задания» / «Инвентарь» + character
    equipment  — правая колонка: панель «Экипировка» (отдельно от side)

  Подключается после game-state.js и всех game-viewmodel-*.js,
  до game-actions.js (там buildViewModel не используется, но порядок такой же)
  и до game.js (точка входа вызывает Game.buildViewModel).
*/
window.Game = window.Game || {};

(() => {
  "use strict";

  const GAME_DATA = window.GAME_DATA;
  const Rules = window.Rules;
  if (!GAME_DATA) { console.error("game-viewmodel.js: window.GAME_DATA не найден."); return; }
  if (!Rules) { console.error("game-viewmodel.js: window.Rules не найден."); return; }

  /* ---------- главный сборщик ---------- */

  function buildViewModel() {
    const state = Game.getState();
    const loc = GAME_DATA.locations[state.location];
    const side = buildSideVM();
    return {
      status: buildStatusVM(),
      location: buildLocationVM(loc),
      info: buildInfoVM(),
      actions: buildActionsVM(loc),
      log: Game.getLog().slice(0, Game.LOG_LIMIT),
      side,
      equipment: side.equipment,
      controlsOpen: !!state.controlsOpen,
      logOpen: !!state.logOpen,
      gameOver: !!state.gameOver,
      dialogue: (typeof Game.buildDialogueVM === "function")
        ? Game.buildDialogueVM()
        : null
    };
  }

  /* ---------- статус ---------- */

  function buildStatusVM() {
    const state = Game.getState();
    const timeOfDay = Rules.getTimeOfDay(state.variables.minutes);
    const date = Rules.formatDate(state.variables.day, GAME_DATA);
    return {
      day: state.variables.day,
      date,
      time: Rules.formatTime(state.variables.minutes),
      timeOfDay,
      timeIcon: Rules.describeTimeOfDay(timeOfDay),
      money: state.variables.money
    };
  }

  /* ---------- локация ---------- */

  // Подставляет {varName} из state.variables в строку.
  function interpolate(text, state) {
    return String(text).replace(/\{(\w+)\}/g, (_, key) => {
      const v = state.variables[key];
      return v != null ? String(v) : `{${key}}`;
    });
  }

  function buildLocationVM(loc) {
    const state = Game.getState();
    const openNow = Rules.isLocationOpen(GAME_DATA, state.location, state.variables.minutes, state.variables.day);
    let notice = "";
    if (loc.hours && !openNow) {
      notice = `${loc.name} закрыт. Откроется в ${Rules.formatTime(loc.hours.from)}.`;
    }

    const description = [];

    (loc.description || []).forEach(p => {
      if (p) description.push({ type: "text", text: p });
    });

    if (Array.isArray(loc.extraDescription)) {
      loc.extraDescription.forEach(rule => {
        if (rule.condition && !Rules.checkCondition(rule.condition, state, GAME_DATA)) return;
        if (Array.isArray(rule.parts)) {
          description.push({ type: "parts", parts: rule.parts });
        } else if (rule.text) {
          description.push({ type: "text", text: interpolate(rule.text, state) });
        }
      });
    }

    // Картинка: если в "Информации" есть изображение — показываем его вместо
    // картинки локации (сверху). Иначе — картинку локации.
    const infoEntries = Game.getInfo();
    const infoImage = infoEntries.find(e => e.kind === "image");
    let image = "";
    let imageAlt = "";
    let imageCaption = "";

    if (infoImage) {
      image = infoImage.src;
      imageAlt = infoImage.alt || "";
      imageCaption = infoImage.caption || "";
    } else if (loc.image) {
      image = loc.image;
      imageAlt = loc.imageAlt || "";
      imageCaption = loc.imageCaption || "";
    }

    return {
      name: loc.name,
      notice,
      description,
      image,
      imageAlt,
      imageCaption,
      survivalIcons: buildSurvivalIconsVM(state)
    };
  }

  /* ---------- иконки выживания ---------- */

  function buildSurvivalIconsVM(state) {
    // Потребности отключены — иконки не имеют смысла: ни одна из них
    // не будет меняться. Скрываем весь ряд.
    if (state.needsEnabled === false) return [];

    const v = state.variables;
    const needsMax = Number(GAME_DATA.needsMax ?? 100);
    const moodMax = Number(GAME_DATA.moodMax ?? 100);
    const healthMax = Number(v.healthMax ?? GAME_DATA.healthMax ?? 100);

    // direction: "high" — плохо при высоких значениях (потребности);
    //            "low"  — плохо при низких значениях (health, mood).
    function level(value, max, direction) {
      if (!max || max <= 0) return "normal";
      const pct = (Number(value) || 0) / max * 100;

      if (direction === "high") {
        if (pct >= 90) return "crit";
        if (pct >= 60) return "warn";
        return "normal";
      }
      // "low": критично при низком значении
      if (pct <= 10) return "crit";
      if (pct <= 30) return "warn";
      return "normal";
    }

    const icons = [];

    // 1. health
    {
      const lvl = level(v.health, healthMax, "low");
      if (lvl !== "normal") {
        icons.push({
          key: "health",
          src: "assets/images/ui/survival_health.png",
          alt: "Здоровье",
          title: `Здоровье: ${Math.round(Number(v.health) || 0)}/${healthMax}`,
          level: lvl
        });
      }
    }

    // 2. mood
    {
      const lvl = level(v.mood, moodMax, "low");
      if (lvl !== "normal") {
        icons.push({
          key: "mood",
          src: "assets/images/ui/survival_mood.png",
          alt: "Настроение",
          title: `Настроение: ${Math.round(Number(v.mood) || 0)}/${moodMax}`,
          level: lvl
        });
      }
    }

    // 3. hunger
    {
      const lvl = level(v.hunger, needsMax, "high");
      if (lvl !== "normal") {
        icons.push({
          key: "hunger",
          src: "assets/images/ui/survival_hunger.png",
          alt: "Голод",
          title: `Голод: ${Math.round(Number(v.hunger) || 0)}/${needsMax}`,
          level: lvl
        });
      }
    }

    // 4. thirst
    {
      const lvl = level(v.thirst, needsMax, "high");
      if (lvl !== "normal") {
        icons.push({
          key: "thirst",
          src: "assets/images/ui/survival_thirst.png",
          alt: "Жажда",
          title: `Жажда: ${Math.round(Number(v.thirst) || 0)}/${needsMax}`,
          level: lvl
        });
      }
    }

    // 5. fatigue
    {
      const lvl = level(v.fatigue, needsMax, "high");
      if (lvl !== "normal") {
        icons.push({
          key: "fatigue",
          src: "assets/images/ui/survival_sleep.png",
          alt: "Усталость",
          title: `Усталость: ${Math.round(Number(v.fatigue) || 0)}/${needsMax}`,
          level: lvl
        });
      }
    }

    return icons;
  }

  /* ---------- информация ---------- */

  function buildInfoVM() {
    const entries = Game.getInfo();
    // В "Информации" рендерится только текст (в т.ч. rich-записи со ссылками).
    // Картинки уходят наверх, в блок описания локации.
    const textEntries = entries.filter(e => e.kind === "text" || e.kind === "rich");
    return { visible: textEntries.length > 0, entries };
  }

  /* ---------- действия ---------- */

  function buildActionsVM(loc) {
    const state = Game.getState();
    const last = state.lastAction;
    const result = [];

    loc.actions.forEach(action => {
      // link-действия показываются в панели, если включена настройка
      // «Отображать действия по ссылке». Иначе — только инлайн-ссылки
      // в описании локации (они рендерятся отдельно, в renderLocation).
      if (action.type === "link" && state.showLinkActions === false) return;

      if (action.once && state.flags[action.id + "_done"]) return;
      if (action.hiddenWhen && Rules.checkCondition(action.hiddenWhen, state, GAME_DATA)) return;

      const available = Rules.checkCondition(action.condition, state, GAME_DATA);
      const isRecent = !!(last && last.id === action.id && last.location === state.location);
      const count = isRecent ? (state.streakCount || 0) : 0;

      // Иконка: сначала собственная иконка действия, иначе — предмет из giveItem.
      let itemIcon = action.icon || "";
      let itemIconImage = action.iconImage || "";
      if (!itemIconImage) {
        (action.effects || []).forEach(e => {
          if (itemIconImage || !e || e.type !== "giveItem") return;
          const item = GAME_DATA.items[e.item];
          if (!item) return;
          itemIcon = item.icon || "";
          itemIconImage = item.iconImage || "";
        });
      }

      result.push({
        id: action.id,
        label: action.label,
        hint: action.hint || "",
        available,
        unavailableReason: available
          ? ""
          : (Rules.describeConditionFailure(action.condition, state, GAME_DATA) || ""),
        accent: Rules.classifyAction(action),
        count,
        recent: isRecent,
        type: action.type || "action",
        choices: action.choices || null,
        itemIcon,
        itemIconImage,
        isMove: (action.effects || []).some(e => e && e.type === "move")
      });
    });

    return result;
  }

  /* ---------- боковая панель ---------- */

  function buildSideVM() {
    const state = Game.getState();
    const charTab = (state.characterTab === "stats" || state.characterTab === "equipment")
      ? state.characterTab
      : "profile";
    return {
      activeTab: state.uiTab,
      tabs: [
        { id: "quests", label: "Задания" },
        { id: "inventory", label: "Инвентарь" }
      ],
      content: buildSideContentVM(),
      characterTab: charTab,
      characterTabs: [
        { id: "profile", label: "Персонаж" },
        { id: "stats", label: "Характеристики" },
        { id: "equipment", label: "Экипировка" }
      ],
      character: (typeof Game.buildCharacterVM === "function")
        ? Game.buildCharacterVM()
        : { name: "Студент", avatar: "", avatarAlt: "Студент", description: "", bars: [], stats: [] },
      equipment: (typeof Game.buildEquipmentVM === "function")
        ? Game.buildEquipmentVM()
        : { type: "equipment", equipped: [], available: [] }
    };
  }

  function buildSideContentVM() {
    const state = Game.getState();
    switch (state.uiTab) {
      case "inventory":
        return (typeof Game.buildInventoryVM === "function")
          ? Game.buildInventoryVM()
          : { type: "inventory", items: [], filter: "all", filters: [] };
      case "quests":
      default:
        return (typeof Game.buildQuestsVM === "function")
          ? Game.buildQuestsVM()
          : { type: "quests", quests: [] };
    }
  }

  /* ---------- экспорт ---------- */

  Object.assign(window.Game, {
    buildViewModel,
    buildStatusVM,
    buildLocationVM,
    buildInfoVM,
    buildActionsVM,
    buildSideVM,
    buildSideContentVM
  });
})();