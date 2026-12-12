/*
  Magic effects, spells, object effects. Чистые функции без DOM.

  Регистрирует в window.Rules:
    Rules.getMagicEffect(id, gameData)
    Rules.getSpell(id, gameData)
    Rules.getSpellEffects(spell, gameData)      — [{ effectId, target, kind, magnitude }]
    Rules.getObjectEffects(item, gameData)      — то же для item.enchant
    Rules.getActiveEffects(state)               — state.effects (временные)
    Rules.getStatModifiers(state, gameData, key) — сумма модификаторов от экипировки + активных эффектов
    Rules.applySpell(state, gameData, spellId)  — применить spell (с учётом limit)
    Rules.addActiveEffect(state, gameData, {...}) — добавить временный эффект
    Rules.tickActiveEffects(state, gameData)    — убрать просроченные (по until)

  Формула итоговой характеристики (см. rules-stats.js):
    итог = stats.base[key]              (постоянные, уже агрегированы)
         + Σ(enchant эффектов)          (экипировка)
         + Σ(active effects)            (временные)

  Производные (staminaMax / healthMax) пересчитываются в mechanics/magic.js
  через Rules.recalcDerived (registerDerived).

  Подключается после rules.js (deepClone), rules-stats.js (getStat / getStatBase)
  и rules-effects.js (registerEffect — нужен mechanics/magic.js, но не этому файлу).
  До mechanics/magic.js (там registerEffect("castSpell") использует applySpell)
  и до game-actions.js (там applyEffects вызывает applyEffect, который
  через registerEffect диспатчит castSpell).
*/
(() => {
    "use strict";

    const Rules = window.Rules;
    if (!Rules) { console.error("rules-magic.js: window.Rules не найден."); return; }

    function getMagicEffect(id, gameData) {
        return (gameData.magicEffects || {})[id] || null;
    }

    function getSpell(id, gameData) {
        return (gameData.spells || {})[id] || null;
    }

    // Разворачивает [{ effect, magnitude }] в [{ effectId, target, kind, magnitude }].
    function resolveEffects(entries, gameData) {
        if (!Array.isArray(entries)) return [];
        const result = [];
        entries.forEach(e => {
            const me = getMagicEffect(e.effect, gameData);
            if (!me) return;
            result.push({
                effectId: me.id,
                target: me.target,
                kind: me.kind,
                magnitude: Number(e.magnitude) || 0
            });
        });
        return result;
    }

    function getSpellEffects(spell, gameData) {
        if (!spell) return [];
        return resolveEffects(spell.effects, gameData);
    }

    function getObjectEffects(item, gameData) {
        if (!item || !item.enchant || !Array.isArray(item.enchant.effects)) return [];
        return resolveEffects(item.enchant.effects, gameData);
    }

    function getActiveEffects(state) {
        return Array.isArray(state.effects) ? state.effects : [];
    }

    // Сумма модификаторов для характеристики key:
    //   экипировка (item.enchant.effects) + активные эффекты (state.effects).
    function getStatModifiers(state, gameData, key) {
        let sum = 0;

        // Экипировка
        const equipment = Array.isArray(state.stats && state.stats.equipment)
            ? state.stats.equipment : [];
        const items = gameData.items || {};
        equipment.forEach(itemId => {
            const item = items[itemId];
            if (!item) return;
            getObjectEffects(item, gameData).forEach(e => {
                if (e.target === key) sum += e.magnitude;
            });
        });

        // Активные эффекты
        getActiveEffects(state).forEach(e => {
            if (e.target === key) sum += Number(e.magnitude) || 0;
        });

        return sum;
    }

    // Применить spell к state. Учитывает limit (counter / max).
    // Возвращает { state, messages }.
    function applySpell(state, gameData, spellId) {
        const next = Rules.deepClone(state);
        const messages = [];

        const spell = getSpell(spellId, gameData);
        if (!spell) {
            messages.push({ kind: "info", text: `Spell "${spellId}" не найден.` });
            return { state: next, messages };
        }

        // Лимит
        if (spell.limit) {
            const counter = spell.limit.counter;
            const max = Number(spell.limit.max) || 0;
            const used = Number(next.variables[counter]) || 0;
            if (used >= max) {
                messages.push({
                    kind: "info",
                    text: `${spell.name || spellId}: лимит исчерпан (${used}/${max}).`
                });
                return { state: next, messages };
            }
            next.variables[counter] = used + 1;
        }

        // Эффекты
        const effects = getSpellEffects(spell, gameData);
        if (!next.stats) next.stats = { base: {}, equipment: [], effects: [] };
        if (!next.stats.base) next.stats.base = {};

        const applyTo = spell.applyTo || "base";
        const until = (applyTo === "effects" && spell.duration)
            ? (Number(next.variables.minutes) || 0) + Number(spell.duration)
            : null;

        effects.forEach(e => {
            if (applyTo === "base") {
                next.stats.base[e.target] = (Number(next.stats.base[e.target]) || 0) + e.magnitude;
            } else if (applyTo === "effects") {
                if (!Array.isArray(next.effects)) next.effects = [];
                next.effects.push({
                    spellId: spell.id,
                    effectId: e.effectId,
                    target: e.target,
                    kind: e.kind,
                    magnitude: e.magnitude,
                    until
                });
            }
        });

        // Пересчёт производных (staminaMax / healthMax), если механика зарегистрировала.
        if (typeof Rules.recalcDerived === "function") {
            Rules.recalcDerived(next, gameData);
        }

        const first = effects[0] || {};
        const counter = spell.limit ? spell.limit.counter : null;
        const used = counter ? (Number(next.variables[counter]) || 0) : 0;
        const max = spell.limit ? spell.limit.max : 0;
        const remaining = Math.max(0, max - used);
        const newMax = Number(next.variables.staminaMax ?? next.variables.healthMax ?? 0);
        const template = spell.message || `${spell.name || spellId}: применён.`;
        const text = String(template)
            .replace(/\{magnitude\}/g, String(first.magnitude ?? ""))
            .replace(/\{used\}/g, String(used))
            .replace(/\{max\}/g, String(max))
            .replace(/\{remaining\}/g, String(remaining))
            .replace(/\{newMax\}/g, String(newMax));
        messages.push({ kind: "infoExtra", text });

        return { state: next, messages };
    }

    function addActiveEffect(state, gameData, { spellId, effectId, target, kind, magnitude, until }) {
        const next = Rules.deepClone(state);
        if (!Array.isArray(next.effects)) next.effects = [];
        next.effects.push({
            spellId, effectId, target, kind,
            magnitude: Number(magnitude) || 0,
            until: until || null
        });
        if (typeof Rules.recalcDerived === "function") Rules.recalcDerived(next, gameData);
        return next;
    }

    function tickActiveEffects(state, gameData) {
        if (!Array.isArray(state.effects) || !state.effects.length) return state;
        const now = Number(state.variables.minutes) || 0;
        const next = Rules.deepClone(state);
        next.effects = next.effects.filter(e => e.until == null || Number(e.until) > now);
        return next;
    }

    Object.assign(window.Rules, {
        getMagicEffect,
        getSpell,
        getSpellEffects,
        getObjectEffects,
        getActiveEffects,
        getStatModifiers,
        applySpell,
        addActiveEffect,
        tickActiveEffects
    });
})();