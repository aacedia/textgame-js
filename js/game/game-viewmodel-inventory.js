/*
  Сборка view-модели вкладки «Инвентарь».
  Регистрирует в window.Game:
    Game.buildInventoryVM()

  Зависит от:
    window.GAME_DATA — items (описания, флаги consumable / electronics / book);
    Game.getState    — inventory, inventoryFilter, variables (счётчики книг, money).

  Приватные:
    resolveDescription(description, state) — если description — функция,
                                            вызывает её с state.

  Виртуальный предмет «Деньги»:
    Не лежит в state.inventory. Всегда первым в списке, во всех фильтрах.
    Количество = state.variables.money. Не расходуется, не используется.

  Подключается после game-state.js,
  до game-viewmodel.js (там buildSideContentVM вызывает Game.buildInventoryVM).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    if (!GAME_DATA) { console.error("game-viewmodel-inventory.js: window.GAME_DATA не найден."); return; }

    function buildInventoryVM() {
        const state = Game.getState();
        const filter = state.inventoryFilter || "all";
        const counts = {};

        state.inventory.forEach(id => {
            const item = GAME_DATA.items[id];
            if (!item) return;
            if (filter === "consumable" && !item.consumable) return;
            if (filter === "electronics" && !item.electronics) return;
            if (filter === "other" && (item.consumable || item.electronics)) return;
            counts[id] = (counts[id] || 0) + 1;
        });

        // Виртуальный предмет «Деньги» — всегда первым, во всех фильтрах.
        // Не лежит в state.inventory, не расходуется, не используется.
        const virtualMoney = {
            id: "__money__",
            name: "Деньги",
            icon: "💰",
            iconImage: "assets/images/items/money.png",
            count: Math.max(0, Number(state.variables.money) || 0),
            consumable: false,
            usable: false,
            useBlocked: false,
            blockReason: "",
            electronics: false
        };

        // Отдельные счётчики для книг Рицу и книг Рин.
        const bookUses = Number(state.variables.bookUsesToday) || 0;
        const rinBookUses = Number(state.variables.rinBookUsesToday) || 0;

        const items = Object.entries(counts)
            .map(([id, count]) => {
                const item = GAME_DATA.items[id];
                if (!item) return null;

                let useBlocked = false;
                let blockReason = "";
                if (item.book) {
                    const counter = item.bookCounter || "bookUsesToday";
                    const used = counter === "rinBookUsesToday" ? rinBookUses : bookUses;
                    if (used >= 3) {
                        useBlocked = true;
                        blockReason = counter === "rinBookUsesToday"
                            ? "Книга Рин уже прочитана сегодня. Возьми другую у неё."
                            : "Книга уже прочитана. Возьми другую у Рицу.";
                    }
                }

                return {
                    id,
                    name: item.name,
                    icon: item.icon,
                    iconImage: item.iconImage || "",
                    description: resolveDescription(item.description, state),
                    count,
                    consumable: !!item.consumable,
                    usable: !!(item.consumable || item.use),
                    useBlocked,
                    blockReason,
                    electronics: !!item.electronics
                };
            })
            .filter(Boolean);

        // «Деньги» — всегда первым элементом списка.
        if (filter === "all" || filter === "other") {
            items.unshift(virtualMoney);
        }

        // Считаем количество по категориям (без учёта текущего фильтра),
        // чтобы скрыть пустые фильтры.
        const categoryCounts = {
            all: 0,
            consumable: 0,
            electronics: 0,
            other: 0
        };

        state.inventory.forEach(id => {
            const item = GAME_DATA.items[id];
            if (!item) return;
            categoryCounts.all += 1;
            if (item.consumable) categoryCounts.consumable += 1;
            if (item.electronics) categoryCounts.electronics += 1;
            if (!item.consumable && !item.electronics) categoryCounts.other += 1;
        });

        if (state.variables.money > 0) {
            categoryCounts.all += 1;
            categoryCounts.other += 1;
        }

        const filters = [
            { id: "all", label: "Все" },
            { id: "consumable", label: "Расходуемые" },
            { id: "electronics", label: "Электроника" },
            { id: "other", label: "Прочее" }
        ].filter(f => f.id === "all" || categoryCounts[f.id] > 0);

        return {
            type: "inventory",
            items,
            filter,
            filters
        };
    }

    function resolveDescription(description, state) {
        if (typeof description === "function") {
            try { return String(description(state) || ""); }
            catch (e) { console.warn(`Ошибка в описании предмета:`, e); return ""; }
        }
        return String(description || "");
    }

    Object.assign(window.Game, { buildInventoryVM });
})();