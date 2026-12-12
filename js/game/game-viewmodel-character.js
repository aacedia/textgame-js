/*
  Сборка view-модели панели «Персонаж».
  Регистрирует в window.Game:
    Game.buildCharacterVM()

  Зависит от:
    window.GAME_DATA — character (имя/аватар/описание, метаданные характеристик),
                       needsMax, moodMax, staminaMax, healthMax;
    window.Rules     — getStat (итоговое значение характеристики);
    window.Settings  — avatarSrc(id) — путь к картинке аватара;
    Game.getState    — variables, needsEnabled, playerName, avatar, stats.

  Возвращает:
    {
      name, avatar, avatarAlt, description,
      resourceBars: [{ key, label, value, max, color, level, tooltip }],
      needBars:     [{ key, label, value, max, color, level, tooltip }],
      stats:        [{ key, label, icon, description, value }]
    }

  resourceBars — «Ресурсы»: health, stamina, mood.
  needBars     — «Потребности»: hunger, thirst, fatigue.
  При needsEnabled === false: resourceBars = [health], needBars = [].

  Подключается после game-state.js,
  до game-viewmodel.js (там buildSideVM вызывает Game.buildCharacterVM).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    if (!GAME_DATA) { console.error("game-viewmodel-character.js: window.GAME_DATA не найден."); return; }

    function buildCharacterVM() {
        const state = Game.getState();
        const ch = GAME_DATA.character || {};
        const v = state.variables;
        const needsMax = GAME_DATA.needsMax ?? 100;
        const moodMax = GAME_DATA.moodMax ?? 100;
        const needsEnabled = state.needsEnabled !== false;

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
        const healthMax = v.healthMax ?? GAME_DATA.healthMax ?? 100;

        // ---------- Ресурсы: health, stamina, mood ----------
        const resourceBars = [];

        resourceBars.push({
            key: "health", label: "Здоровье",
            value: health, max: healthMax, color: "health",
            level: level(health, "low"),
            tooltip: "При 0 — конец игры. Восстанавливается сном. Максимум можно повысить, катаясь на роликах в парке."
        });

        if (needsEnabled) {
            resourceBars.push(
                {
                    key: "stamina", label: "Запас сил",
                    value: stamina, max: staminaMax, color: "stamina",
                    level: level(stamina, "low"),
                    tooltip: "Тратится на подработку. Растёт от тренировок в спортзале."
                },
                {
                    key: "mood", label: "Настроение",
                    value: mood, max: moodMax, color: "mood",
                    level: level(mood, "low"),
                    tooltip: "Падает со временем, быстрее при высоких потребностях. При 0 потребности растут вдвое быстрее."
                }
            );
        }

        // ---------- Потребности: hunger, thirst, fatigue ----------
        const needBars = [];

        if (needsEnabled) {
            needBars.push(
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

        // Имя: пользовательское из настроек, иначе — из GAME_DATA, иначе «Студент».
        const customName = typeof state.playerName === "string" ? state.playerName.trim() : "";
        const displayName = customName || ch.name || "Студент";

        // Аватар: пользовательский из настроек (по id), иначе — из GAME_DATA.
        let avatar = ch.avatar || "";
        if (state.avatar && window.Settings && typeof window.Settings.avatarSrc === "function") {
            const src = window.Settings.avatarSrc(state.avatar);
            if (src) avatar = src;
        }

        // Характеристики: метаданные из GAME_DATA.character.stats,
        // итоговые значения — через Rules.getStat (учитывает экипировку и эффекты).
        const statsMeta = (GAME_DATA.character && GAME_DATA.character.stats) || [];
        const stats = statsMeta.map(meta => ({
            key: meta.key,
            label: meta.label,
            icon: meta.icon || "",
            description: meta.description || "",
            value: (typeof Rules.getStat === "function")
                ? Rules.getStat(state, GAME_DATA, meta.key)
                : (Number(state.stats && state.stats.base && state.stats.base[meta.key]) || 0)
        }));

        return {
            name: displayName,
            avatar,
            avatarAlt: ch.avatarAlt || displayName,
            description: ch.description || "",
            resourceBars,
            needBars,
            stats
        };
    }

    Object.assign(window.Game, { buildCharacterVM });
})();