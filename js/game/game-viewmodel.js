/*
  Сборка view-модели. Только чтение состояния.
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
    return {
      status: buildStatusVM(),
      location: buildLocationVM(loc),
      info: buildInfoVM(),
      actions: buildActionsVM(loc),
      log: Game.getLog().slice(0, Game.LOG_LIMIT),
      side: buildSideVM(),
      controlsOpen: !!state.controlsOpen,
      logOpen: !!state.logOpen,
      gameOver: !!state.gameOver,
      dialogue: buildDialogueVM()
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
    const backActions = [];
    const normalActions = [];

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

      const vm = {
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
        itemIconImage
      };

      if (action.type === "back") {
        backActions.push(vm);
      } else {
        normalActions.push(vm);
      }
    });

    return [...backActions, ...normalActions];
  }

  /* ---------- боковая панель ---------- */

  function buildSideVM() {
    const state = Game.getState();
    return {
      activeTab: state.uiTab,
      tabs: [
        { id: "quests", label: "Задания" },
        { id: "inventory", label: "Инвентарь" }
      ],
      content: buildSideContentVM(),
      character: buildCharacterVM()
    };
  }

  function buildSideContentVM() {
    const state = Game.getState();
    switch (state.uiTab) {
      case "inventory": return buildInventoryVM();
      case "quests":
      default: return buildQuestsVM();
    }
  }

  /* ---------- инвентарь ---------- */

  function buildInventoryVM() {
    const state = Game.getState();
    const filter = state.inventoryFilter || "all";
    const counts = {};

    state.inventory.forEach(id => {
      const item = GAME_DATA.items[id];
      if (!item) return;
      if (filter === "consumable" && !item.consumable) return;
      if (filter === "electronics" && !item.electronics) return;
      if (filter === "other" && (item.consumable || item.electronics)) return;
      counts[id] = (counts[id] || 0) + 1;
    });

    // CHANGED: отдельные счётчики для книг Рицу и книг Рин.
    const bookUses = Number(state.variables.bookUsesToday) || 0;
    const rinBookUses = Number(state.variables.rinBookUsesToday) || 0;

    const items = Object.entries(counts)
      .map(([id, count]) => {
        const item = GAME_DATA.items[id];
        if (!item) return null;

        let useBlocked = false;
        let blockReason = "";
        if (item.book) {
          const counter = item.bookCounter || "bookUsesToday";
          const used = counter === "rinBookUsesToday" ? rinBookUses : bookUses;
          if (used >= 3) {
            useBlocked = true;
            blockReason = counter === "rinBookUsesToday"
              ? "Книга Рин уже прочитана сегодня. Возьми другую у неё."
              : "Книга уже прочитана. Возьми другую у Рицу.";
          }
        }

        return {
          id,
          name: item.name,
          icon: item.icon,
          iconImage: item.iconImage || "",
          description: resolveDescription(item.description, state),
          count,
          consumable: !!item.consumable,
          usable: !!(item.consumable || item.use),
          useBlocked,
          blockReason,
          electronics: !!item.electronics
        };
      })
      .filter(Boolean);

    return {
      type: "inventory",
      items,
      filter,
      filters: [
        { id: "all", label: "Все" },
        { id: "consumable", label: "Расходуемые" },
        { id: "electronics", label: "Электроника" },
        { id: "other", label: "Прочее" }
      ]
    };
  }

  function resolveDescription(description, state) {
    if (typeof description === "function") {
      try { return String(description(state) || ""); }
      catch (e) { console.warn(`Ошибка в описании предмета:`, e); return ""; }
    }
    return String(description || "");
  }

  /* ---------- задания ---------- */

  function buildQuestsVM() {
    const state = Game.getState();
    const classDoneToday = state.variables.lastClassDay === state.variables.day;
    const notebookDone = Rules.hasItem(state, "notebook");
    const pending = Number(state.variables.pendingStipend) || 0;
    const date = Rules.formatDate(state.variables.day, GAME_DATA);
    const isWeekend = date.weekdayIndex === 5 || date.weekdayIndex === 6;
    const quests = [];

    const knowledge = Number(state.variables.knowledge) || 0;
    const previewGrade = Math.min(5, 3 + Math.floor(knowledge / 50));
    const lastGrade = Number(state.variables.lastGrade) || 0;

    if (pending >= 500) {
      quests.push({
        done: false,
        active: true,
        title: "Стипендия",
        text: `Забери накопленное в офисе администрации (${pending} ¥).`,
        hint: "Университет · офис администрации"
      });
    }

    const orderType = state.variables.orderType;
    if (orderType) {
      const orderInfo = {
        easy: { title: "Заказ: реферат", text: "Выполни обычный заказ в библиотеке (60 ¥).", hint: "Библиотека · 1 час" },
        hard: { title: "Заказ: срочная курсовая", text: "Выполни срочный заказ в библиотеке (200 ¥).", hint: "Библиотека · 2 часа · риск" },
        creative: { title: "Заказ: музыка для клуба", text: "Подбери музыку для вечеринки в библиотеке (100 ¥).", hint: "Библиотека · 1 час" }
      }[orderType];
      if (orderInfo) {
        quests.push({
          done: false,
          active: true,
          title: orderInfo.title,
          text: orderInfo.text,
          hint: orderInfo.hint
        });
      }
    }

    if (!notebookDone) {
      quests.push({
        done: false,
        active: true,
        title: "Блокнот",
        text: "Купи блокнот в магазине — без него не пустят на занятие.",
        hint: "Магазин · 100 ¥"
      });
    }

    if (isWeekend) {
      quests.push({
        done: true,
        active: false,
        title: "Занятие",
        text: "Сегодня занятий нет.",
        hint: `Ооценка знаний: ${previewGrade}`
      });
    } else {
      quests.push({
        done: classDoneToday,
        active: !classDoneToday,
        title: "Занятие",
        text: classDoneToday
          ? `Занятие посещено. Оценка: ${lastGrade || "—"}.`
          : "Посети занятие в университете.",
        hint: classDoneToday
          ? "Готово"
          : `Университет · один раз в день · оценка знаний: ${previewGrade}`
      });
    }

    // Иконка для заданий: активным — info, выполненным — done.
    quests.forEach(q => {
      q.iconImage = q.done
        ? "assets/images/ui/done.png"
        : "assets/images/ui/info.png";
    });

    return { type: "quests", quests };
  }

  /* ---------- персонаж ---------- */

  function buildCharacterVM() {
    const state = Game.getState();
    const ch = GAME_DATA.character || {};
    const v = state.variables;
    const needsMax = GAME_DATA.needsMax ?? 100;
    const moodMax = GAME_DATA.moodMax ?? 100;
    const needsEnabled = state.needsEnabled !== false;

    // direction: "high" — плохо при высоких значениях (потребности);
    //            "low"  — плохо при низких значениях (health, stamina, mood).
    function level(value, direction) {
      if (direction === "high") {
        if (value >= 100) return "critical";
        if (value >= 80) return "warning";
        return "normal";
      } else {
        if (value <= 0) return "critical";
        if (value <= 20) return "warning";
        return "normal";
      }
    }

    const health = v.health ?? 0;
    const stamina = v.stamina ?? 0;
    const hunger = v.hunger ?? 0;
    const thirst = v.thirst ?? 0;
    const fatigue = v.fatigue ?? 0;
    const mood = v.mood ?? 0;
    const staminaMax = v.staminaMax ?? GAME_DATA.staminaMax ?? 100;
    // Максимум здоровья может расти (тренировки в парке), поэтому берём его
    // из состояния, а GAME_DATA.healthMax — только фолбэк.
    const healthMax = v.healthMax ?? GAME_DATA.healthMax ?? 100;

    const bars = [];

    // Здоровье — показываем всегда (это про гейм-овер).
    bars.push({
      key: "health", label: "Здоровье",
      value: health, max: healthMax, color: "health",
      level: level(health, "low"),
      tooltip: "При 0 — конец игры. Восстанавливается сном. Максимум можно повысить, катаясь на роликах в парке."
    });

    // Остальные бары — только при включённых потребностях.
    if (needsEnabled) {
      bars.push(
        {
          key: "stamina", label: "Выносливость",
          value: stamina, max: staminaMax, color: "stamina",
          level: level(stamina, "low"),
          tooltip: "Тратится на подработку. Растёт от тренировок в спортзале."
        },
        {
          key: "mood", label: "Настроение",
          value: mood, max: moodMax, color: "mood",
          level: level(mood, "low"),
          tooltip: "Падает со временем, быстрее при высоких потребностях. При 0 потребности растут вдвое быстрее."
        },
        {
          key: "hunger", label: "Голод",
          value: hunger, max: needsMax, color: "hunger",
          level: level(hunger, "high"),
          tooltip: "Растёт со временем. На 100 наносит урон здоровью. Снижается едой."
        },
        {
          key: "thirst", label: "Жажда",
          value: thirst, max: needsMax, color: "thirst",
          level: level(thirst, "high"),
          tooltip: "Растёт со временем. На 100 наносит урон здоровью. Снижается питьём."
        },
        {
          key: "fatigue", label: "Усталость",
          value: fatigue, max: needsMax, color: "fatigue",
          level: level(fatigue, "high"),
          tooltip: "Растёт со временем. На 100 наносит урон здоровью. Снижается сном и отдыхом."
        }
      );
    }

    // Имя: пользовательское из настроек, иначе — из GAME_DATA.character.name,
    // иначе — «Студент». trim() убирает случайные пробелы по краям.
    const customName = typeof state.playerName === "string" ? state.playerName.trim() : "";
    const displayName = customName || ch.name || "Студент";

    return {
      name: displayName,
      avatar: ch.avatar || "",
      avatarAlt: ch.avatarAlt || "",
      description: ch.description || "",
      bars
    };
  }

  /* ---------- диалог ---------- */

  function buildDialogueVM() {
    const state = Game.getState();
    if (!state.dialogue) return null;

    const dlg = (GAME_DATA.dialogues || {})[state.dialogue.id];
    if (!dlg) return null;
    const node = dlg.nodes[state.dialogue.nodeId];
    if (!node) return null;

    const choices = (node.choices || [])
      .map((c, i) => ({
        ...c,
        index: i,
        iconImage: c.iconImage || "",
        icon: c.icon || ""
      }))
      .filter(c => !c.condition || Rules.checkCondition(c.condition, state, GAME_DATA));

    const npcId = dlg.npc || state.dialogue.id;
    const npc = (GAME_DATA.character && GAME_DATA.character.npcs && GAME_DATA.character.npcs[npcId]) || {};
    const relationRaw = Number(state.variables[`relationship_${npcId}`]) || 0;
    const relationMax = 100;
    const relationPct = Math.max(0, Math.min(100, (relationRaw / relationMax) * 100));

    return {
      text: interpolate(node.text || "", state),
      choices,
      npc: {
        name: npc.name || npcId,
        avatar: npc.avatar || "",
        avatarAlt: npc.avatarAlt || npc.name || "NPC"
      },
      relationship: {
        value: relationRaw,
        max: relationMax,
        pct: relationPct
      }
    };
  }

  /* ---------- экспорт ---------- */

  Object.assign(window.Game, {
    buildViewModel,
    buildStatusVM,
    buildLocationVM,
    buildInfoVM,
    buildActionsVM,
    buildSideVM,
    buildSideContentVM,
    buildInventoryVM,
    buildQuestsVM,
    buildCharacterVM,
    buildDialogueVM
  });
})();
