/*
  Механика «оценка за занятие» — специфична для этой игры.
  Регистрирует в Rules эффект "gradeClass":
    Rules.registerEffect("gradeClass", handler)

  Эффект:
    - читает знания из state.variables.knowledge;
    - считает оценку по формуле из GAME_DATA.gradeClass;
    - начисляет награду в GAME_DATA.gradeClass.rewardVariable;
    - пишет сообщение по шаблону GAME_DATA.gradeClass.message.

  Конфиг (см. js/data/data.js):
    gradeClass: {
      base: 3,
      knowledgeStep: 50,
      minGrade: 1,
      maxGrade: 5,
      rewardByGrade: { 5: 200, 4: 100, 3: 50, 2: 50, 1: 50, default: 0 },
      rewardVariable: "pendingStipend",
      message: "Оценка: {grade}. Накопленная стипендия: +{reward} ¥."
    }

  В фэнтези-игре этот файл не подключается — эффект "gradeClass"
  просто не существует, движок о нём не знает.

  Зависит от:
    window.Rules     — registerEffect, deepClone;
    window.GAME_DATA — gradeClass (конфиг).

  Подключается после rules-effects.js (там определяется registerEffect).
*/
(() => {
    "use strict";

    const Rules = window.Rules;
    const GAME_DATA = window.GAME_DATA;
    if (!Rules) { console.error("mechanics/grading.js: window.Rules не найден."); return; }
    if (!GAME_DATA) { console.error("mechanics/grading.js: window.GAME_DATA не найден."); return; }

    if (typeof Rules.registerEffect !== "function") {
        console.error("mechanics/grading.js: Rules.registerEffect не найден — подключите rules-effects.js раньше.");
        return;
    }

    // Handler эффекта gradeClass.
    // Возвращает { state, messages } — как встроенные эффекты в rules-effects.js.
    function handleGradeClass(effect, state, gameData) {
        const next = Rules.deepClone(state);
        const messages = [];

        const cfg = (gameData.gradeClass) || {};
        const knowledge = Math.max(0, Number(next.variables.knowledge) || 0);

        // Формула оценки: base + floor(knowledge / step), зажатая в [min, max].
        const base = Number(cfg.base ?? 3);
        const step = Math.max(1, Number(cfg.knowledgeStep ?? 50));
        const minGrade = Number(cfg.minGrade ?? 1);
        const maxGrade = Number(cfg.maxGrade ?? 5);
        const grade = Math.max(
            minGrade,
            Math.min(maxGrade, base + Math.floor(knowledge / step))
        );

        next.variables.knowledge = 0;
        next.variables.lastGrade = grade;

        // Награда: таблица rewardByGrade из gameData.gradeClass.
        const rewardByGrade = cfg.rewardByGrade || {};
        const reward = Number(rewardByGrade[grade] ?? rewardByGrade.default ?? 0);
        const rewardVar = cfg.rewardVariable || "pendingStipend";

        if (reward > 0) {
            next.variables[rewardVar] = (Number(next.variables[rewardVar]) || 0) + reward;
        }

        // Сообщение — из конфига (подстановка {grade}, {reward}, {rewardVar}).
        const msgTemplate = cfg.message || "Оценка: {grade}.";
        const text = String(msgTemplate)
            .replace(/\{grade\}/g, String(grade))
            .replace(/\{reward\}/g, String(reward))
            .replace(/\{rewardVar\}/g, String(rewardVar));
        messages.push({ kind: "infoExtra", text });

        return { state: next, messages };
    }

    Rules.registerEffect("gradeClass", handleGradeClass);
})();