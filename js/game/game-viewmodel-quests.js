/*
  Сборка view-модели вкладки «Задания».
  Регистрирует в window.Game:
    Game.buildQuestsVM()

  Зависит от:
    window.GAME_DATA — дата (Rules.formatDate), Rules.hasItem, порог стипендии
                       (GAME_DATA.stipend.threshold), character.npcs
                       (для квеста «Завести друзей»);
    window.Rules     — formatDate, hasItem;
    window.QUESTS    — декларативные описания квестов (js/data/quests.js);
    Game.getState    — текущее состояние.

  Приватные:
    interpolateQuest(text, vars) — подстановка {varName} из vars.

  Порядок квестов в панели задаётся полем priority в quests.js:
  чем больше значение, тем позже квест. Сортировка стабильная.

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

        // «Завести друзей»: считаем NPC с отношением >= threshold.
        const friendsCfg = Q.friends || {};
        const friendsRequired = Number(friendsCfg.required ?? 6);
        const friendsThreshold = Number(friendsCfg.threshold ?? 20);
        const npcIds = Object.keys((GAME_DATA.character && GAME_DATA.character.npcs) || {});
        const friendsCount = npcIds.reduce((acc, id) => {
            const value = Number(state.variables[`relationship_${id}`]) || 0;
            return acc + (value >= friendsThreshold ? 1 : 0);
        }, 0);

        // Ключи для подстановки {varName} в текстах квестов.
        const vars = {
            pending,
            previewGrade,
            lastGrade,
            friendsRequired,
            friendsThreshold,
            friendsCount
        };

        // 1. Найти подработку — одноразовое, исчезает после выполнения.
        if (Q.findJob && !state.flags.findJob_done) {
            quests.push({
                done: false,
                active: true,
                title: Q.findJob.title,
                text: interpolateQuest(Q.findJob.text, vars),
                hint: interpolateQuest(Q.findJob.hint, vars),
                priority: Number(Q.findJob.priority ?? 0)
            });
        }

        // 2. Стипендия.
        if (Q.stipend && pending >= stipendThreshold) {
            quests.push({
                done: false,
                active: true,
                title: Q.stipend.title,
                text: interpolateQuest(Q.stipend.text, vars),
                hint: interpolateQuest(Q.stipend.hint, vars),
                priority: Number(Q.stipend.priority ?? 0)
            });
        }

        // 3. Заказы в библиотеке.
        const orderType = state.variables.orderType;
        if (orderType && Q.orders && Q.orders[orderType]) {
            const order = Q.orders[orderType];
            quests.push({
                done: false,
                active: true,
                title: order.title,
                text: interpolateQuest(order.text, vars),
                hint: interpolateQuest(order.hint, vars),
                priority: Number(order.priority ?? 0)
            });
        }

        // 4. Блокнот.
        if (Q.notebook && !Rules.hasItem(state, Q.notebook.requiredItem)) {
            quests.push({
                done: false,
                active: true,
                title: Q.notebook.title,
                text: interpolateQuest(Q.notebook.text, vars),
                hint: interpolateQuest(Q.notebook.hint, vars),
                priority: Number(Q.notebook.priority ?? 0)
            });
        }

        // 5. Занятие (всегда, с разным текстом).
        if (Q.class) {
            const c = Q.class;
            if (isWeekend) {
                quests.push({
                    done: true,
                    active: false,
                    title: c.title,
                    text: interpolateQuest(c.weekend.text, vars),
                    hint: interpolateQuest(c.weekend.hint, vars),
                    priority: Number(c.priority ?? 0)
                });
            } else if (classDoneToday) {
                quests.push({
                    done: true,
                    active: false,
                    title: c.title,
                    text: interpolateQuest(c.done.text, vars),
                    hint: interpolateQuest(c.done.hint, vars),
                    priority: Number(c.priority ?? 0)
                });
            } else {
                quests.push({
                    done: false,
                    active: true,
                    title: c.title,
                    text: interpolateQuest(c.todo.text, vars),
                    hint: interpolateQuest(c.todo.hint, vars),
                    priority: Number(c.priority ?? 0)
                });
            }
        }

        // 6. Завести друзей — одноразовое, исчезает после выполнения.
        if (Q.friends && friendsCount < friendsRequired) {
            quests.push({
                done: false,
                active: true,
                title: Q.friends.title,
                text: interpolateQuest(Q.friends.text, vars),
                hint: interpolateQuest(Q.friends.hint, vars),
                priority: Number(Q.friends.priority ?? 0)
            });
        }

        // Сортировка по priority: чем больше, тем позже в списке.
        // Array.prototype.sort в современном JS стабильна, поэтому
        // при равных priority порядок добавления сохраняется.
        quests.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

        // Иконки: активным — info, выполненным — done.
        quests.forEach(q => {
            q.iconImage = q.done
                ? "assets/images/ui/done.png"
                : "assets/images/ui/info.png";
        });

        return { type: "quests", quests };
    }

    // Подставляет {varName} из vars в строку. Используется для текстов квестов,
    // где нужны значения вроде pendingStipend, previewGrade, lastGrade,
    // friendsCount, friendsRequired, friendsThreshold.
    function interpolateQuest(text, vars) {
        return String(text || "").replace(/\{(\w+)\}/g, (_, key) => {
            return vars[key] != null ? String(vars[key]) : `{${key}}`;
        });
    }

    Object.assign(window.Game, { buildQuestsVM });
})();