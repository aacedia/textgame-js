/*
  Данные квестов. Декларативные описания того, что показывать
  в панели «Задания».

  Формат каждого квеста:
    id        — уникальный идентификатор (для отладки)
    type      — "stipend" | "order" | "notebook" | "class" | "findJob"
                (тип определяет, как buildQuestsVM его обрабатывает)
    title     — заголовок квеста
    text      — описание (может содержать {varName} для подстановки из state.variables)
    hint      — подсказка (локация, стоимость и т.п.), тоже с {varName}
    icon      — иконка (info для активных, done для выполненных)
    condition — (опционально) функция (state, GAME_DATA) => boolean
                или объект-условие для Rules.checkCondition

  Как это читает buildQuestsVM (js/game/game-viewmodel-quests.js):
    - для каждого квеста из window.QUESTS проверяется condition;
    - если condition не задан — квест считается активным всегда;
    - для class-квеста есть особая логика «сегодня занятие / выходной»,
      она остаётся в buildQuestsVM (завязана на дату и lastClassDay).

  Порог стипендии (stipend.threshold) живёт в GAME_DATA.stipend (data.js),
  а не здесь — чтобы не дублировать значение в нескольких местах
  (buildQuestsVM и mechanics/stipend.js читают его оттуда).
*/

window.QUESTS = {
    // Квест «Стипендия»: показывается, когда накоплено >= threshold
    // (порог берётся из GAME_DATA.stipend.threshold, см. data.js).
    stipend: {
        id: "stipend",
        type: "stipend",
        title: "Стипендия",
        text: "Забери стипендию в офисе администрации: ({pending} ¥)",
        hint: "Центр города, университет · офис администрации",
        icon: "info"
    },

    // Квест «Заказ в библиотеке»: показывается, когда orderType задан.
    orders: {
        easy: {
            id: "order-easy",
            type: "order",
            title: "Заказ: реферат",
            text: "Выполни обычный заказ в библиотеке (60 ¥)",
            hint: "Библиотека · 1 час",
            icon: "info"
        },
        hard: {
            id: "order-hard",
            type: "order",
            title: "Заказ: срочная курсовая",
            text: "Выполни срочный заказ в библиотеке (200 ¥)",
            hint: "Библиотека · 2 часа · риск",
            icon: "info"
        },
        creative: {
            id: "order-creative",
            type: "order",
            title: "Заказ: музыка для клуба",
            text: "Подбери музыку для вечеринки в библиотеке (100 ¥)",
            hint: "Библиотека · 1 час",
            icon: "info"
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
        requiredItem: "notebook"
    },

    // Квест «Занятие»: показывается всегда, но с разным текстом
    // в зависимости от «сегодня занятие / уже посещено / выходной».
    class: {
        id: "class",
        type: "class",
        title: "Занятие",
        // Тексты для трёх состояний.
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
        iconDone: "done"
    },

    // Квест «Найти подработку»: одноразовый.
    findJob: {
        id: "findJob",
        type: "findJob",
        title: "Найти подработку",
        text: "Пора найти способ зарабатывать",
        hint: "Выполни любую работу в заведениях города",
        icon: "info",
        iconDone: "done"
    },
};