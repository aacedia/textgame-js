/*
  Spells — носители magic effects с конкретной magnitude и правилами.

  Публикует: window.GAME_DATA.spells

  Поля:
    id          — уникальный ключ (используется в effect: { type: "castSpell", spell: "..." })
    name        — человекочитаемое имя
    effects     — [{ effect: magicEffectId, magnitude: number }]
    limit       — (опционально) { counter: variableName, max: number }
                  Лимит применений за игру. counter — переменная в state.variables.
    applyTo     — "base" (постоянный прирост в stats.base) | "effects" (временный, в state.effects)
    message     — шаблон сообщения. Подстановки: {magnitude}, {used}, {max}, {newMax}
    duration    — (опционально) для applyTo: "effects" — длительность в минутах.
                  Если задано, эффект добавляется с until = state.variables.minutes + duration.

  Используется:
    - gym.js / park.js — { type: "castSpell", spell: "gymTraining" }
    - Rules.applySpell (rules-magic.js)
    - mechanics/magic.js — Rules.registerEffect("castSpell", ...)

  Подключается после js/data/magic-effects.js (spells ссылаются на effects по id).
  До js/data/locations/*.js (локации ссылаются на spells по id).
*/
window.GAME_DATA = window.GAME_DATA || {};

window.GAME_DATA.spells = {
    gymTraining: {
        id: "gymTraining",
        name: "Тренировка в спортзале",
        effects: [
            { effect: "fortifyEndurance", magnitude: 1 }
        ],
        limit: { counter: "gymTrainingsTotal", max: 25 },
        applyTo: "base",
        message: "Выносливость +{magnitude}. Ещё доступно тренировок: {remaining}."
    },
    nikoTraining: {
        id: "nikoTraining",
        name: "Тренировка с Нико",
        effects: [
            { effect: "fortifyEndurance", magnitude: 1 }
        ],
        limit: { counter: "nikoTrainingsTotal", max: 25 },
        applyTo: "base",
        message: "Выносливость +{magnitude}. Ещё доступно тренировок с Нико: {remaining}."
    },
    parkSkating: {
        id: "parkSkating",
        name: "Катание на роликах",
        effects: [
            { effect: "fortifyVitality", magnitude: 1 }
        ],
        limit: { counter: "parkSkatesTotal", max: 25 },
        applyTo: "base",
        message: "Живучесть +{magnitude}. Ещё доступно катаний: {remaining}."
    }
};