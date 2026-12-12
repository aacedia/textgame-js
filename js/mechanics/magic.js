/*
  Механика «spells → характеристики → производные статы».

  Регистрирует:
    Rules.registerEffect("castSpell", handler) — применяет spell через Rules.applySpell.
    Rules.recalcDerived(state, gameData)       — пересчёт staminaMax / healthMax.

  Формулы производных:
    staminaMax = initialState.variables.staminaMax
               + endurance * ENDURANCE_PER_STAMINA
               + Σ(equipment stats.staminaMax)
               + Σ(active effects для staminaMax)
    healthMax  = initialState.variables.healthMax
               + vitality * VITALITY_PER_HEALTH
               + Σ(equipment stats.healthMax)
               + Σ(active effects для healthMax)

  Потолков нет (нет GAME_DATA.staminaMax / healthMax).
  Максимум — «естественный»: база + характеристики + экипировка + эффекты.

  Подключается после rules-effects.js (registerEffect),
  rules-stats.js (getStat / getStatBase / getStatModifier)
  и rules-magic.js (applySpell / getStatModifiers).
  До game-actions.js (там applyEffects вызывает applyEffect, который
  через registerEffect диспатчит castSpell).
*/
(() => {
    "use strict";

    const Rules = window.Rules;
    const GAME_DATA = window.GAME_DATA;
    if (!Rules) { console.error("mechanics/magic.js: window.Rules не найден."); return; }
    if (!GAME_DATA) { console.error("mechanics/magic.js: window.GAME_DATA не найден."); return; }

    if (typeof Rules.registerEffect !== "function") {
        console.error("mechanics/magic.js: Rules.registerEffect не найден — подключите rules-effects.js раньше.");
        return;
    }
    if (typeof Rules.applySpell !== "function") {
        console.error("mechanics/magic.js: Rules.applySpell не найден — подключите rules-magic.js раньше.");
        return;
    }

    const ENDURANCE_PER_STAMINA = 2;
    const VITALITY_PER_HEALTH = 2;

    // База — стартовые значения из initialState.variables (не глобальные константы).
    const initialStateVars = (GAME_DATA.initialState && GAME_DATA.initialState.variables) || {};
    const STAMINA_BASE = Number(initialStateVars.staminaMax ?? 50);
    const HEALTH_BASE = Number(initialStateVars.healthMax ?? 50);

    // Пересчёт staminaMax / healthMax из характеристик + модификаторов.
    function recalcDerived(state, gameData) {
        const endurance = (typeof Rules.getStat === "function")
            ? Rules.getStat(state, gameData, "endurance")
            : (Number(state.stats && state.stats.base && state.stats.base.endurance) || 0);
        const vitality = (typeof Rules.getStat === "function")
            ? Rules.getStat(state, gameData, "vitality")
            : (Number(state.stats && state.stats.base && state.stats.base.vitality) || 0);

        const modStamina = (typeof Rules.getStatModifiers === "function")
            ? Rules.getStatModifiers(state, gameData, "staminaMax")
            : 0;
        const modHealth = (typeof Rules.getStatModifiers === "function")
            ? Rules.getStatModifiers(state, gameData, "healthMax")
            : 0;

        const nextStaminaMax = Math.max(0, STAMINA_BASE + endurance * ENDURANCE_PER_STAMINA + modStamina);
        const nextHealthMax = Math.max(0, HEALTH_BASE + vitality * VITALITY_PER_HEALTH + modHealth);

        state.variables.staminaMax = nextStaminaMax;
        state.variables.healthMax = nextHealthMax;

        const curStamina = Number(state.variables.stamina) || 0;
        if (curStamina > nextStaminaMax) state.variables.stamina = nextStaminaMax;
        const curHealth = Number(state.variables.health) || 0;
        if (curHealth > nextHealthMax) state.variables.health = nextHealthMax;
    }

    // Эффект "castSpell": применяет spell по id.
    function castSpell(effect, state, gameData) {
        const spellId = effect && effect.spell;
        if (!spellId) {
            return { state, messages: [{ kind: "info", text: "castSpell без поля spell." }] };
        }
        return Rules.applySpell(state, gameData, spellId);
    }

    Rules.registerEffect("castSpell", castSpell);
    Rules.recalcDerived = recalcDerived;

    // При старте пересчитываем производные (на случай, если initialState
    // не соответствует формуле — например, после миграции старых сохранений).
    // Не мутируем state здесь, потому что state ещё не создан; пересчёт
    // произойдёт при первом applySpell / при изменении характеристик.
})();