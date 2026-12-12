/*
  Реестр предметов экипировки. Отдельно от GAME_DATA.items.
  У каждого — equipSlot (id слота из GAME_DATA.equipmentSlots).

  Публикует: window.GAME_DATA.equipment
  Подключается после equipment-slots.js, до game-viewmodel-equipment.js
  и до game-commands.js.
*/
window.GAME_DATA = window.GAME_DATA || {};

window.GAME_DATA.equipment = {
    autumn_coat: {
        name: "Осеннее пальто",
        icon: "🧥",
        iconImage: "assets/images/items/autumn_coat.png",
        description: "Тёплое пальто на осень. Пока без бонусов.",
        equipSlot: "outerwear"
    },
    student_uniform: {
        name: "Форма студента",
        icon: "👔",
        iconImage: "assets/images/items/student_uniform.png",
        description: "Стандартная форма университета. Пока без бонусов.",
        equipSlot: "clothing"
    },
    black_backpack: {
        name: "Чёрный городской рюкзак",
        icon: "🎒",
        iconImage: "assets/images/items/black_backpack.png",
        description: "Городской рюкзак. Пока без бонусов.",
        equipSlot: "bag"
    },
    hitori_usb: {
        name: "Флешка Хитори",
        icon: "💾",
        iconImage: "assets/images/items/hitori_usb.png",
        description: "Флешка с чем-то интересным. Пока без бонусов.",
        equipSlot: "accessory"
    },
    ritsu_notebook: {
        name: "Старый блокнот Рицу",
        icon: "📓",
        iconImage: "assets/images/items/ritsu_notebook.png",
        description: "Блокнот со стихами. Пока без бонусов.",
        equipSlot: "accessory"
    },
    yui_headphones: {
        name: "Наушники Юи",
        icon: "🎧",
        iconImage: "assets/images/items/yui_headphones.png",
        description: "Наушники, в которых Юи слушает музыку. Пока без бонусов.",
        equipSlot: "accessory"
    },
    niko_headband: {
        name: "Повязка Нико",
        icon: "🎽",
        iconImage: "assets/images/items/niko_headband.png",
        description: "Спортивная повязка. Пока без бонусов.",
        equipSlot: "accessory"
    },
    rin_lighter: {
        name: "Старая зажигалка Рин",
        icon: "🔥",
        iconImage: "assets/images/items/rin_lighter.png",
        description: "Потёртая зажигалка. Пока без бонусов.",
        equipSlot: "accessory"
    }
};