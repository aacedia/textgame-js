/*
  Magic effects — шаблоны эффектов (Skyrim-style).
  Каждый magic effect не имеет «магнитуды» — только цель (target)
  и тип (kind). Конкретное значение задаётся в spell / object effect.

  Публикует: window.GAME_DATA.magicEffects

  Поля:
    id          — уникальный ключ
    name        — человекочитаемое имя (для отладки / сообщений)
    target      — ключ характеристики из GAME_DATA.character.stats
                  (charisma, vitality, intelligence, endurance, luck)
    kind        — "fortify" (повышает), "drain" (понижает), "restore" (восстанавливает)
    description — (опционально) описание для UI

  Используется:
    - spells.js        — { effect: "fortifyEndurance", magnitude: 1 }
    - items.js         — item.enchant = { effects: [{ effect: "...", magnitude: 2 }] }
    - Rules.getSpellEffects / Rules.getObjectEffects (rules-magic.js)
    - Rules.applySpell (rules-magic.js)

  Подключается после js/data/stats.js (там определены target-характеристики).
  До js/data/spells.js (spells ссылаются на effects по id).
*/
window.GAME_DATA = window.GAME_DATA || {};

window.GAME_DATA.magicEffects = {
    fortifyEndurance: {
        id: "fortifyEndurance",
        name: "Укрепление выносливости",
        target: "endurance",
        kind: "fortify",
        description: "Повышает выносливость."
    },
    fortifyVitality: {
        id: "fortifyVitality",
        name: "Укрепление живучести",
        target: "vitality",
        kind: "fortify",
        description: "Повышает живучесть."
    }
};