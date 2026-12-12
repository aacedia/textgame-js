/*
  ДАННЫЕ ИГРЫ. Каркас: стартовое состояние и константы.
  Локации, связи, предметы и персонаж подмешиваются отдельными файлами.
*/
window.GAME_DATA = {
  meta: {
    title: "Жизнь студента",
    logo: "",
    logoAlt: "Жизнь студента"
  },
  intro: {
    title: "Добро пожаловать",
    body: [
      "Это история о студенте, который переехал в небольшой город, чтобы начать самостоятельную жизнь.",
      "Отец оплачивает только аренду — **всё остальное придётся зарабатывать самому**. Это шанс доказать, что ты можешь позаботиться о себе.",
      "Начни с университета: там проходят занятия, а в библиотеке можно подготовиться — **от этого зависит оценка и стипендия**. Загляни и к другим студентам, с ними можно подружиться.",
      "**Деньги можно заработать в разных заведениях города.** А ещё по городу можно встретить персонажей — они появляются в разное время и в разных местах. **Дружба с ними открывает полезные особенности**: помощь с оценками, хорошее настроение, уникальные события и предметы.",
      "Купленные **предметы**, такие как бутылка воды, попадают в **инвентарь**, доступный **в левом меню**. Некоторые вещи не попадают в инвентарь, а **требуются для других действий**, например, продукты для готовки или телевизор.",
      "Если играешь с телефона: **кнопка слева открывает меню и инвентарь**, **кнопка справа — состояние персонажа**. Над действиями видно время, дату и деньги.",
      "Удачи! Изучай город в своём темпе."
    ]
  },
  help: {
    title: "Справка",
    body: [
      "**Университет.** Занятия проходят в университете. В библиотеке можно подготовиться — от этого зависит оценка и стипендия. С другими студентами можно познакомиться и подружиться.",
      "**Работа и персонажи.** Деньги зарабатывают в разных заведениях города. По городу встречаются персонажи — в разное время и в разных местах. Дружба с ними открывает полезное: помощь с оценками, хорошее настроение, уникальные события и предметы.",
      "**Интерфейс.** С телефона: кнопка слева — меню и инвентарь, кнопка справа — состояние персонажа. Над действиями видно время, дату и деньги.",
      "**Режим выживания.** Следи за потребностями: голод, жажда и усталость растут со временем, на максимуме отнимают здоровье. Еда и питьё их снижают, сон убирает усталость и восстанавливает здоровье. Выносливость тратится на подработку, настроение падает, если запустить потребности. Когда на что-то стоит обратить внимание, в правом верхнем углу появляется иконка-подсказка."
    ]
  },
  survivalIntro: {
    title: "Режим выживания",
    body: [
      "В режиме выживания нужно следить за потребностями. **Голод, жажда и усталость** растут со временем, а на максимуме отнимают здоровье.",
      "**Еда и питьё** снижают голод и жажду, **сон** убирает усталость и восстанавливает здоровье. **Выносливость** тратится на подработку, **настроение** падает, если запустить потребности.",
      "Когда на что-то стоит обратить внимание, в правом верхнем углу появляется **иконка-подсказка**."
    ]
  },
  start: "apartment",
  startDate: { year: 2026, month: 9, day: 1 },
  weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  initialState: {
    location: "apartment",
    inventory: [],
    equipment: {
      outerwear: null,
      clothing: null,
      shoes: null,
      bag: null,
      accessory: null
    },
    dialogue: null,
    flags: {
      tvAtHome: false
    },
    variables: {
      day: 1,
      minutes: 510,
      money: 50,
      lastClassDay: 0,
      lastOrderDay: 0,
      lastShiftDay: 0,
      lastElectronicsShiftDay: 0,
      lastTvDay: 0,
      lastShowerDay: 0,
      lastTrainDay: 0,
      classesAttended: 0,
      knowledge: 0,
      lastGrade: 0,
      bookUsesToday: 0,
      rinBookUsesToday: 0,
      lastRinBookDay: 0,
      gymTrainingsTotal: 0,
      nikoTrainingsTotal: 0,
      parkSkatesTotal: 0,
      health: 50,
      healthMax: 50,
      stamina: 50,
      staminaMax: 50,
      hunger: 10,
      thirst: 5,
      fatigue: 10,
      mood: 70,
      foodPortions: 5,
      pendingStipend: 1000,
      lastSkatingDay: 0,
      lastRinDay: 0,
      relationship_rin: 0,
      lastYuiDay: 0,
      relationship_yui: 10,
      lastHinakoDay: 0,
      lastHinakoStudyDay: 0,
      relationship_hinako: 0,
      lastNikoDay: 0,
      lastNikoTrainDay: 0,
      relationship_niko: 0,
      lastHitoriDay: 0,
      relationship_hitori: 0,
      lastRitsuDay: 0,
      lastRitsuBookDay: 0,
      relationship_ritsu: 0,
      lastMusicDay: 0,
      musicUsesToday: 0,
      lastVendingDay: 0,
      orderType: null
    },
    uiTab: "quests",
    characterTab: "profile",
    inventoryFilter: "all",
    controlsOpen: false,
    logOpen: false,
    lastVariant: {}
  },
  items: {},
  equipment: {},
  character: {},
  locations: {},
  links: {},
  needsRates: {
    hunger: 100 / 1080,
    thirst: 100 / 720,
    fatigue: 100 / 1920
  },
  needsMax: 100,
  damagePerHour: 10,
  moodMax: 100,
  moodRates: {
    passive: 6,
    perHighNeed: 5,
    highNeedThreshold: 80,
    lowMoodMultiplier: 1.5
  },
  // Настройки эффекта gradeClass (посещение занятия).
  // Читаются механикой js/mechanics/grading.js.
  gradeClass: {
    base: 3,
    knowledgeStep: 50,
    minGrade: 1,
    maxGrade: 5,
    rewardByGrade: {
      5: 200,
      4: 100,
      3: 50,
      2: 50,
      1: 50,
      default: 0
    },
    rewardVariable: "pendingStipend",
    message: "Оценка: {grade}. Накопленная стипендия: +{reward} ¥."
  },
  // Настройки стипендии. Читаются механикой js/mechanics/stipend.js
  // и квестом «Стипендия» (game-viewmodel-quests.js).
  stipend: {
    threshold: 500,
    currency: "¥",
    title: "Стипендия",
    tooEarlyText: "Пока рано. Минимум для получения — {threshold} {currency}. Накоплено: {pending} {currency}."
  },
  variableLabels: {
    money: { name: "деньги", suffix: " ¥" },
    stamina: { name: "выносливость", suffix: " выносливости" },
    staminaMax: { name: "макс. выносливость", suffix: " выносливости (макс.)" },
    health: { name: "здоровье", suffix: " здоровья" },
    healthMax: { name: "макс. здоровье", suffix: " здоровья (макс.)" },
    hunger: { name: "голод", suffix: " голода" },
    thirst: { name: "жажда", suffix: " жажды" },
    fatigue: { name: "усталость", suffix: " усталости" },
    mood: { name: "настроение", suffix: " настроения" },
    foodPortions: { name: "порции еды", suffix: " порций еды" },
    knowledge: {
      name: "знаний",
      suffix: " знаний",
      forNot: "Полностью подготовлен"
    },
    day: { name: "день", suffix: "" },
    minutes: { name: "время", suffix: "" },
    classesAttended: { name: "посещённые занятия", suffix: "" },
    pendingStipend: { name: "накопленная стипендия", suffix: " ¥" }
  },
};
