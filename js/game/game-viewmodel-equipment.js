/*
  Сборка view-модели вкладки «Экипировка».
  Регистрирует в window.Game:
    Game.buildEquipmentVM()

  Читает GAME_DATA.equipment (реестр экипировки), GAME_DATA.equipmentSlots.
  state.inventory — id экипировки, которая не надета (доступна).
  state.equipment — слот → id надетого | null.

  Возвращает:
    {
      type: "equipment",
      equipped: [{ slotId, slotLabel, item }],
      available: [{ item, slotId, slotLabel }]
    }
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    if (!GAME_DATA) { console.error("game-viewmodel-equipment.js: window.GAME_DATA не найден."); return; }

    function buildEquipmentVM() {
        const state = Game.getState();
        const slots = GAME_DATA.equipmentSlots || [];
        const registry = GAME_DATA.equipment || {};
        const equipment = state.equipment || {};

        // Надетые: по слотам, в порядке slots.
        const equipped = slots.map(slot => {
            const itemId = equipment[slot.id] || null;
            const item = itemId ? registry[itemId] : null;
            return {
                slotId: slot.id,
                slotLabel: slot.label,
                item: item ? {
                    id: itemId,
                    name: item.name,
                    icon: item.icon || "",
                    iconImage: item.iconImage || "",
                    description: item.description || ""
                } : null
            };
        }).filter(entry => entry.item);

        // Доступные: id из inventory, которые есть в реестре equipment и ещё не надеты.
        const equippedIds = new Set(Object.values(equipment).filter(Boolean));
        const available = [];
        const seen = new Set();
        (state.inventory || []).forEach(itemId => {
            if (seen.has(itemId)) return;
            const item = registry[itemId];
            if (!item) return;
            if (equippedIds.has(itemId)) return;
            const slot = slots.find(s => s.id === item.equipSlot);
            if (!slot) return;
            seen.add(itemId);
            available.push({
                item: {
                    id: itemId,
                    name: item.name,
                    icon: item.icon || "",
                    iconImage: item.iconImage || "",
                    description: item.description || ""
                },
                slotId: slot.id,
                slotLabel: slot.label
            });
        });

        return { type: "equipment", equipped, available };
    }

    Object.assign(window.Game, { buildEquipmentVM });
})();