/*
  Данные квестов. Декларативные описания того, что показывать
  в панели «Задания».

  Формат каждого квеста:
    id        — уникальный идентификатор (для отладки)
    type      — "stipend" | "order" | "notebook" | "class" | "findJob" | "friends"
                (тип определяет, как buildQuestsVM его обрабатывает)
    title     — заголовок квеста
    text      — описание (может содержать {varName} для подстановки из state.variables)
    hint      — подсказка (локация, стоимость и т.п.), тоже с {varName}
    icon      — иконка (info для активных, done для выполненных)
    priority  — число; чем больше, тем позже квест в списке.
                Равные приоритеты сохраняют порядок добавления.
    condition — (опционально) функция (state, GAME_DATA) => boolean
                или объект-условие для Rules.checkCondition

  Как это читает buildQuestsVM (js/game/game-viewmodel-quests.js):
    - для каждого квеста из window.QUESTS проверяется condition;
    - если condition не задан — квест считается активным всегда;
    - для class-квеста есть особая логика «сегодня занятие / выходной»,
      она остаётся в buildQuestsVM (завязана на дату и lastClassDay);
    - для friends-квеста есть особая логика: считается количество NPC
      с relationship_<npcId> >= threshold; квест исчезает, когда набрано
      required. Значения required / threshold — из самого квеста;
    - после сбора все квесты сортируются по priority (по возрастанию),
      сортировка стабильная: при равных priority порядок добавления
      сохраняется.

  Порог стипендии (stipend.threshold) живёт в GAME_DATA.stipend (data.js),
  а не здесь — чтобы не дублировать значение в нескольких местах
  (buildQuestsVM и mechanics/stipend.js читают его оттуда).
*/

window.QUESTS = {
    // Квест «Найти подработку»: одноразовый.
    findJob: {
        id: "findJob",
        type: "findJob",
        title: "Найти подработку",
        text: "Пора найти способ зарабатывать",
        hint: "Выполни любую работу в заведениях города",
        icon: "info",
        iconDone: "done",
        priority: 10
    },

    // Квест «Стипендия»: показывается, когда накоплено >= threshold
    // (порог берётся из GAME_DATA.stipend.threshold, см. data.js).
    stipend: {
        id: "stipend",
        type: "stipend",
        title: "Стипендия",
        text: "Забери стипендию в офисе администрации: ({pending} ¥)",
        hint: "Центр города, университет · офис администрации",
        icon: "info",
        priority: 20
    },

    // Квест «Заказ в библиотеке»: показывается, когда orderType задан.
    orders: {
        easy: {
            id: "order-easy",
            type: "order",
            title: "Заказ: реферат",
            text: "Выполни обычный заказ в библиотеке (60 ¥)",
            hint: "Библиотека · 1 час",
            icon: "info",
            priority: 30
        },
        hard: {
            id: "order-hard",
            type: "order",
            title: "Заказ: срочная курсовая",
            text: "Выполни срочный заказ в библиотеке (200 ¥)",
            hint: "Библиотека · 2 часа · риск",
            icon: "info",
            priority: 30
        },
        creative: {
            id: "order-creative",
            type: "order",
            title: "Заказ: музыка для клуба",
            text: "Подбери музыку для вечеринки в библиотеке (100 ¥)",
            hint: "Библиотека · 1 час",
            icon: "info",
            priority: 30
        }
    },

    // Квест «Блокнот»: показывается, пока нет предмета notebook.
    notebook: {
        id: "notebook",
        type: "notebook",
        title: "Блокнот",
        text: "Купи блокнот в магазине, он нужен для занятий",
        hint: "Магазин · 100 ¥",
        icon: "info",
        requiredItem: "notebook",
        priority: 40
    },

    // Квест «Занятие»: показывается всегда, но с разным текстом
    // в зависимости от «сегодня занятие / уже посещено / выходной».
    class: {
        id: "class",
        type: "class",
        title: "Занятие",
        weekend: {
            text: "Сегодня занятий нет",
            hint: "Оценка знаний: {previewGrade}"
        },
        done: {
            text: "Занятие посещено. Оценка: {lastGrade}",
            hint: "Выполнено"
        },
        todo: {
            text: "Посещай занятия в университете, чтобы получать стипендию",
            hint: "Центр города, университет · оценка знаний: {previewGrade}"
        },
        icon: "info",
        iconDone: "done",
        priority: 50
    },

    // Квест «Завести друзей»: одноразовый, исчезает после выполнения.
    // Показывается, пока не набрано required NPC с отношением >= threshold.
    friends: {
        id: "friends",
        type: "friends",
        title: "Завести друзей",
        text: "Знакомься с персонажами в разных местах города и общайся с ними",
        hint: "Подружись с {friendsRequired} разными персонажами: достигни отношения {friendsThreshold} или больше с каждым. Сейчас: {friendsCount}/{friendsRequired}",
        icon: "info",
        iconDone: "done",
        required: 6,
        threshold: 20,
        priority: 60
    },
};