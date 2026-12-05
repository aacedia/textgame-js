/*
  Сборка view-модели вкладки «Задания».
  Регистрирует в window.Game:
    Game.buildQuestsVM()

  Зависит от:
    window.GAME_DATA — нужен для даты (Rules.formatDate), Rules.hasItem,
                       порога стипендии (GAME_DATA.stipend.threshold);
    window.Rules     — formatDate, hasItem;
    window.QUESTS    — декларативные описания квестов (js/data/quests.js);
    Game.getState    — текущее состояние.

  Приватные:
    interpolateQuest(text, vars) — подстановка {varName} из vars.

  Подключается после game-state.js и после data/quests.js,
  до game-viewmodel.js (там buildViewModel вызывает Game.buildQuestsVM).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    const Rules = window.Rules;
    if (!GAME_DATA) { console.error("game-viewmodel-quests.js: window.GAME_DATA не найден."); return; }
    if (!Rules) { console.error("game-viewmodel-quests.js: window.Rules не найден."); return; }

    function buildQuestsVM() {
        const state = Game.getState();
        const Q = window.QUESTS || {};
        const quests = [];

        const classDoneToday = state.variables.lastClassDay === state.variables.day;
        const pending = Number(state.variables.pendingStipend) || 0;
        const date = Rules.formatDate(state.variables.day, GAME_DATA);
        const isWeekend = date.weekdayIndex === 5 || date.weekdayIndex === 6;

        const knowledge = Number(state.variables.knowledge) || 0;
        const previewGrade = Math.min(5, 3 + Math.floor(knowledge / 50));
        const lastGrade = Number(state.variables.lastGrade) || 0;

        // Порог стипендии — из GAME_DATA.stipend (единственный источник истины,
        // чтобы не дублировать его в quests.js и mechanics/stipend.js).
        const stipendThreshold = Number((GAME_DATA.stipend && GAME_DATA.stipend.threshold) || 0);

        const vars = {
            pending,
            previewGrade,
            lastGrade
        };

        // 0. Найти подработку — одноразовое, исчезает после выполнения.
        if (Q.findJob && !state.flags.findJob_done) {
            quests.push({
                done: false,
                active: true,
                title: Q.findJob.title,
                text: interpolateQuest(Q.findJob.text, vars),
                hint: interpolateQuest(Q.findJob.hint, vars)
            });
        }

        // 1. Стипендия.
        if (Q.stipend && pending >= stipendThreshold) {
            quests.push({
                done: false,
                active: true,
                title: Q.stipend.title,
                text: interpolateQuest(Q.stipend.text, vars),
                hint: interpolateQuest(Q.stipend.hint, vars)
            });
        }

        // 2. Заказы в библиотеке.
        const orderType = state.variables.orderType;
        if (orderType && Q.orders && Q.orders[orderType]) {
            const order = Q.orders[orderType];
            quests.push({
                done: false,
                active: true,
                title: order.title,
                text: interpolateQuest(order.text, vars),
                hint: interpolateQuest(order.hint, vars)
            });
        }

        // 3. Блокнот.
        if (Q.notebook && !Rules.hasItem(state, Q.notebook.requiredItem)) {
            quests.push({
                done: false,
                active: true,
                title: Q.notebook.title,
                text: interpolateQuest(Q.notebook.text, vars),
                hint: interpolateQuest(Q.notebook.hint, vars)
            });
        }

        // 4. Занятие (всегда, с разным текстом).
        if (Q.class) {
            const c = Q.class;
            if (isWeekend) {
                quests.push({
                    done: true,
                    active: false,
                    title: c.title,
                    text: interpolateQuest(c.weekend.text, vars),
                    hint: interpolateQuest(c.weekend.hint, vars)
                });
            } else if (classDoneToday) {
                quests.push({
                    done: true,
                    active: false,
                    title: c.title,
                    text: interpolateQuest(c.done.text, vars),
                    hint: interpolateQuest(c.done.hint, vars)
                });
            } else {
                quests.push({
                    done: false,
                    active: true,
                    title: c.title,
                    text: interpolateQuest(c.todo.text, vars),
                    hint: interpolateQuest(c.todo.hint, vars)
                });
            }
        }

        // Иконки: активным — info, выполненным — done.
        quests.forEach(q => {
            q.iconImage = q.done
                ? "assets/images/ui/done.png"
                : "assets/images/ui/info.png";
        });

        return { type: "quests", quests };
    }

    // Подставляет {varName} из vars в строку. Используется для текстов квестов,
    // где нужны значения вроде pendingStipend, previewGrade, lastGrade.
    function interpolateQuest(text, vars) {
        return String(text || "").replace(/\{(\w+)\}/g, (_, key) => {
            return vars[key] != null ? String(vars[key]) : `{${key}}`;
        });
    }

    Object.assign(window.Game, { buildQuestsVM });
})();