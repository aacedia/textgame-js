/*
  Характеристики персонажа. Чистые функции без DOM и без побочных эффектов.
  Регистрирует в window.Rules:
    Rules.getStatBase(state, gameData, key)     — базовое значение
    Rules.getStatModifier(state, gameData, key) — сумма модификаторов
    Rules.getStat(state, gameData, key)         — итоговое значение
    Rules.getStats(state, gameData)             — объект { key: value }

  Модификаторы:
    1. state.stats.equipment[].stats[key]       — «плоские» статы предмета
    2. state.stats.effects[].amount (stat===key) — «плоские» временные эффекты
    3. Rules.getStatModifiers(state, gameData, key) — enchant + active effects
       (из rules-magic.js: item.enchant.effects + state.effects)

  Пункты 1–2 — «старая» модель (stats.base + stats.effects в state.stats).
  Пункт 3 — «новая» модель (magic effects через rules-magic.js).
  Они не пересекаются: если предмет имеет .stats — используется п.1;
  если .enchant — п.3. Оба могут сосуществовать.

  Подключается после rules.js (deepClone) и rules-effects.js (registerEffect —
  не используется здесь, но rules-magic.js подключается после rules-stats.js).
  До rules-magic.js (там getStatModifiers ссылается на getStatBase / getStat).
*/
(() => {
    "use strict";

    const Rules = window.Rules;
    if (!Rules) { console.error("rules-stats.js: window.Rules не найден."); return; }

    function getStatsMeta(gameData) {
        return (gameData && gameData.character && gameData.character.stats) || [];
    }

    function getStatBase(state, gameData, key) {
        const base = state && state.stats && state.stats.base;
        if (base && typeof base[key] === "number") return base[key];
        const meta = getStatsMeta(gameData).find(m => m.key === key);
        return meta ? Number(meta.base ?? 0) : 0;
    }

    function getStatModifier(state, gameData, key) {
        if (!state || !state.stats) return 0;
        let sum = 0;

        // 1. Экипировка (плоские статы предмета: item.stats[key])
        const equipment = Array.isArray(state.stats.equipment) ? state.stats.equipment : [];
        const items = (gameData && gameData.items) || {};
        equipment.forEach(itemId => {
            const item = items[itemId];
            if (!item || !item.stats) return;
            const v = Number(item.stats[key]);
            if (Number.isFinite(v)) sum += v;
        });

        // 2. Временные эффекты (плоские: state.stats.effects[].amount)
        const effects = Array.isArray(state.stats.effects) ? state.stats.effects : [];
        effects.forEach(effect => {
            if (!effect || effect.stat !== key) return;
            const v = Number(effect.amount);
            if (Number.isFinite(v)) sum += v;
        });

        // 3. Magic effects (enchant + active effects) через rules-magic.js
        if (typeof Rules.getStatModifiers === "function") {
            sum += Rules.getStatModifiers(state, gameData, key);
        }

        return sum;
    }

    function getStat(state, gameData, key) {
        return getStatBase(state, gameData, key) + getStatModifier(state, gameData, key);
    }

    function getStats(state, gameData) {
        const result = {};
        getStatsMeta(gameData).forEach(meta => {
            result[meta.key] = getStat(state, gameData, meta.key);
        });
        return result;
    }

    Object.assign(window.Rules, {
        getStatBase,
        getStatModifier,
        getStat,
        getStats
    });
})();