/*
  Характеристики персонажа — единственный источник истины.

  Здесь объявляются:
    - метаданные характеристик (key, label, icon, base, description);
    - дефолтные значения base;
    - пустые equipment / effects.

  Дописывает в GAME_DATA:
    GAME_DATA.character.stats  — [{ key, label, icon, base, description }]
                                 (для view-модели и UI)
    GAME_DATA.statsDefaults    — { base: { [key]: number }, equipment: [], effects: [] }
                                 (для freshState и validateSnapshot)

  Мутирует:
    GAME_DATA.initialState.stats — если его нет, создаёт из statsDefaults.
                                   Если есть — дополняет недостающие ключи base.

  Менять характеристики (добавить, убрать, поменять base) — только здесь.
  Остальные файлы (rules-stats.js, game-state.js, game-save.js,
  game-viewmodel-character.js, ui-side.js) читают GAME_DATA.character.stats
  и GAME_DATA.statsDefaults и не хардкодят значения.

  Подключается после js/data/data.js (нужен GAME_DATA.initialState)
  и до js/game/game-state.js (freshState использует statsDefaults).
*/
(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    if (!GAME_DATA) { console.error("stats.js: window.GAME_DATA не найден."); return; }

    // ---------- Метаданные характеристик ----------

    const STATS = [
        // {
        //     key: "charisma",
        //     label: "Харизма",
        //     icon: "💬",
        //     base: 0,
        //     description: "Отношения с персонажами растут быстрее."
        // },
        {
            key: "vitality",
            label: "Живучесть",
            icon: "❤️",
            base: 0,
            description: "Увеличивает запас здоровья."
        },
        // {
        //     key: "intelligence",
        //     label: "Интеллект",
        //     icon: "🧠",
        //     base: 0,
        //     description: "Повышает опыт учёбы."
        // },
        {
            key: "endurance",
            label: "Выносливость",
            icon: "⚡",
            base: 0,
            description: "Используется для подработок и энергозатратных действий."
        },
        // {
        //     key: "luck",
        //     label: "Удача",
        //     icon: "🍀",
        //     base: 0,
        //     description: "Шанс на дополнительную добычу: чаевые, предметы из автоматов."
        // }
    ];

    // ---------- Дефолты ----------

    const base = {};
    STATS.forEach(meta => {
        base[meta.key] = Number(meta.base ?? 0);
    });

    const statsDefaults = {
        base,
        equipment: [],
        effects: []
    };

    // ---------- Запись в GAME_DATA ----------

    // Метаданные для view-модели и UI.
    if (!GAME_DATA.character) GAME_DATA.character = {};
    GAME_DATA.character.stats = STATS;

    // Дефолты для freshState / validateSnapshot.
    GAME_DATA.statsDefaults = statsDefaults;

    // initialState.stats — если нет, создаём; если есть — дополняем недостающие base.
    if (!GAME_DATA.initialState) GAME_DATA.initialState = {};
    if (!GAME_DATA.initialState.stats || typeof GAME_DATA.initialState.stats !== "object") {
        GAME_DATA.initialState.stats = {
            base: { ...statsDefaults.base },
            equipment: [],
            effects: []
        };
    } else {
        const initStats = GAME_DATA.initialState.stats;
        if (!initStats.base || typeof initStats.base !== "object") {
            initStats.base = {};
        }
        STATS.forEach(meta => {
            if (initStats.base[meta.key] == null) {
                initStats.base[meta.key] = Number(meta.base ?? 0);
            }
        });
        if (!Array.isArray(initStats.equipment)) initStats.equipment = [];
        if (!Array.isArray(initStats.effects)) initStats.effects = [];
    }
})();