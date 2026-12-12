/*
  Чит-код. Принимает строку команды, парсит и меняет состояние игры.

  Поддерживаемые команды:
    time <минуты>            — сдвинуть время (может перейти на следующий день);
    relation <npcId> <value> — установить отношение с NPC (0..100);
    additem <itemId> <N>     — добавить N предметов (из GAME_DATA.items
                               или GAME_DATA.equipment);
    additem F <N>            — добавить N денег (F — код валюты).

  Регистрирует в window.Game:
    Game.applyCheat(raw)

  Подключается после game-state.js (использует Game.getState / patchState / setState)
  и после загрузки UI (использует UI.showDialog).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    const UI = window.UI;
    if (!GAME_DATA) { console.error("game-cheats.js: window.GAME_DATA не найден."); return; }
    if (!UI) { console.error("game-cheats.js: window.UI не найден."); return; }

    function applyCheat(raw) {
        const state = Game.getState();
        const text = String(raw || "").trim();
        if (!text) return;

        // time <минуты>
        const timeAdd = text.match(/^time\s+(-?\d+)$/i);
        if (timeAdd) {
            const minutes = Number(timeAdd[1]) || 0;
            const before = Number(state.variables.minutes) || 0;
            const total = before + minutes;
            const daysPassed = Math.floor(total / 1440);
            const nextMinutes = ((total % 1440) + 1440) % 1440;
            const next = {
                ...state,
                variables: {
                    ...state.variables,
                    minutes: nextMinutes,
                    day: daysPassed > 0
                        ? (Number(state.variables.day) || 1) + daysPassed
                        : state.variables.day
                }
            };
            Game.setState(next);
            Game.pushLog([`Чит: время +${minutes} мин.`]);
            Game.render();
            UI.showDialog("Чит-код", `Время сдвинуто на ${minutes} мин.`, [{ label: "ОК", primary: true }]);
            return;
        }

        // relation <npcId> <value>
        const relSet = text.match(/^relation\s+(\w+)\s+(-?\d+)$/i);
        if (relSet) {
            const npcId = relSet[1];
            const value = Math.max(0, Math.min(100, Number(relSet[2]) || 0));
            const key = `relationship_${npcId}`;
            const npcs = (GAME_DATA.character && GAME_DATA.character.npcs) || {};
            if (!npcs[npcId]) {
                UI.showDialog("Чит-код", `Неизвестный NPC: ${npcId}`, [{ label: "Закрыть", primary: true }]);
                return;
            }
            Game.patchState({
                variables: { ...state.variables, [key]: value }
            });
            Game.pushLog([`Чит: отношение с ${npcs[npcId].name} = ${value}`]);
            UI.showDialog("Чит-код", `Отношение с ${npcs[npcId].name} установлено на ${value}.`, [{ label: "ОК", primary: true }]);
            Game.render();
            return;
        }

        // additem <itemId|F> [amount] — количество опционально, по умолчанию 1.
        const addMatch = text.match(/^additem\s+(\S+)(?:\s+(\d+))?$/i);
        if (!addMatch) {
            UI.showDialog(
                "Чит-код",
                "Неизвестная команда.",
                [{ label: "Закрыть", primary: true }]
            );
            return;
        }

        const id = addMatch[1];
        // Если количество не указано (addMatch[2] === undefined) — 1.
        const amount = addMatch[2] !== undefined
            ? Math.max(1, Number(addMatch[2]) || 1)
            : 1;

        // F — код валюты.
        if (id === "F" || id === "f") {
            const before = Number(state.variables.money) || 0;
            Game.patchState({
                variables: { ...state.variables, money: before + amount }
            });
            Game.pushLog([`Чит: добавлено ${amount} ¥`]);
            UI.showDialog("Чит-код", `Добавлено ${amount} ¥.`, [{ label: "ОК", primary: true }]);
            Game.render();
            return;
        }

        // Иначе — предмет из GAME_DATA.items или GAME_DATA.equipment.
        const isItem = !!GAME_DATA.items[id];
        const isEquip = !!(GAME_DATA.equipment && GAME_DATA.equipment[id]);
        if (!isItem && !isEquip) {
            UI.showDialog("Чит-код", `Неизвестный предмет: ${id}`, [{ label: "Закрыть", primary: true }]);
            return;
        }
        const displayName = isItem
            ? GAME_DATA.items[id].name
            : GAME_DATA.equipment[id].name;

        // Экипировка уникальна: нельзя иметь два одинаковых предмета
        // (ни в инвентаре, ни надетым). Расходники — можно стекать.
        if (isEquip) {
            const inInventory = state.inventory.includes(id);
            const equippedIds = Object.values(state.equipment || {}).filter(Boolean);
            const isEquipped = equippedIds.includes(id);
            if (inInventory || isEquipped) {
                const where = isEquipped ? "надет" : "в инвентаре";
                UI.showDialog(
                    "Чит-код",
                    `«${displayName}» уже ${where}. Экипировка уникальна.`,
                    [{ label: "ОК", primary: true }]
                );
                return;
            }
        }

        const inventory = [...state.inventory];
        for (let i = 0; i < amount; i++) inventory.push(id);
        Game.patchState({ inventory });
        Game.pushLog([`Чит: получено ${amount} × ${displayName}`]);
        UI.showDialog("Чит-код", `Добавлено ${amount} × ${displayName}.`, [{ label: "ОК", primary: true }]);
        Game.render();
    }

    Object.assign(window.Game, { applyCheat });
})();