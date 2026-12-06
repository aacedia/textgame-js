Object.assign(window.GAME_DATA.locations, {
    center: {
        name: "Центр",
        image: "assets/images/locations/center.jpg",
        imageAlt: "Центр города: высотки, магазины, кафе",
        description: [
            "Деловая часть города. Высотки, витрины магазинов, спешащие прохожие. В воздухе пахнет кофе и бензином.",
            "Здесь находятся университет, кафе и магазин электроники."
        ],
        actions: [
            {
                id: "center_to_residential",
                label: "Пойти в спальный район",
                hint: "Дома, магазин, парк",
                iconImage: "assets/images/actions/move/residential.png",
                effects: [{ type: "move", to: "residential" }]
            },
            {
                id: "center_to_university",
                label: "Пойти в университет",
                hint: "Занятия и знакомые лица",
                iconImage: "assets/images/actions/move/university.png",
                condition: { locationOpen: "university" },
                effects: [{ type: "move", to: "university" }]
            },
            {
                id: "center_to_cafe",
                label: "Зайти в кафе",
                hint: "Перекусить и подработать",
                iconImage: "assets/images/actions/move/cafe.png",
                condition: { locationOpen: "cafe" },
                effects: [{ type: "move", to: "cafe" }]
            },
            {
                id: "center_to_shop",
                label: "Зайти в магазин",
                hint: "Продукты",
                iconImage: "assets/images/actions/move/shop.png",
                condition: { locationOpen: "shop-center" },
                effects: [{ type: "move", to: "shop-center" }]
            },
            {
                id: "center_to_electronics",
                label: "Зайти в магазин электроники",
                hint: "Техника и гаджеты",
                iconImage: "assets/images/actions/move/electronics.png",
                condition: { locationOpen: "electronics" },
                effects: [{ type: "move", to: "electronics" }]
            },
            {
                id: "center_to_glitch",
                label: "Пойти на Глитч-стрит",
                hint: "Неоновая улица с клубом и раменной",
                iconImage: "assets/images/actions/move/glitch.png",
                effects: [{ type: "move", to: "glitch-street" }]
            }
        ]
    }
});

Object.assign(window.GAME_DATA.links, {
    center: ["university", "cafe", "electronics", "shop-center", "glitch-street"]
});
