/*
  Слоты экипировки. Фиксированный список, порядок = порядок отображения.
  У предмета поле equipSlot ссылается на id слота.

  Публикует: window.GAME_DATA.equipmentSlots
  Подключается после data.js, до equipment.js и items.js.
*/
window.GAME_DATA = window.GAME_DATA || {};

window.GAME_DATA.equipmentSlots = [
    { id: "outerwear", label: "Верхняя одежда" },
    { id: "clothing", label: "Одежда" },
    { id: "shoes", label: "Обувь" },
    { id: "bag", label: "Сумка" },
    { id: "accessory", label: "Аксессуар" }
];