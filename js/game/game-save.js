/*
  Сохранения и главное меню.
  Регистрирует в window.Game:
    Game.buildSnapshot()
    Game.validateSnapshot(snapshot)
    Game.applyLoadedSnapshot(data)
    Game.saveGame()
    Game.loadGame()
    Game.exportSave()
    Game.importSave()
    Game.importSaveFromFile(file)
    Game.showMainMenu()
    Game.mainMenuModel()

  Приватные (внутри модуля):
    messageForLoadError(error)
    messageForValidationError(reason)

  Зависит от:
    window.Save   — localStorage + файлы (js/save/save.js)
    window.UI     — showDialog / showMainMenu / setMainMenuHandlers / hideMainMenu
    window.Game   — state / log / info / render / freshState
    window.Rules  — не используется напрямую, но GAME_DATA должен быть загружен
    window.Settings — опционально (текущие настройки для слияния снимка)

  Константы SAVE_VERSION / LOG_LIMIT / INFO_LIMIT / VALID_TABS / VALID_FILTERS
  живут здесь, потому что используются только в этом модуле.

  Подключается после game-state.js (использует Game.getState и т.п.),
  после game-actions.js (не обязательно, но порядок такой же),
  до game-commands.js (там onCommand вызывает Game.saveGame и т.п.)
  и до game.js (точка входа).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    const Rules = window.Rules;
    const Save = window.Save;
    const UI = window.UI;
    if (!GAME_DATA) { console.error("game-save.js: window.GAME_DATA не найден."); return; }
    if (!Rules) { console.error("game-save.js: window.Rules не найден."); return; }
    if (!Save) { console.error("game-save.js: window.Save не найден."); return; }
    if (!UI) { console.error("game-save.js: window.UI не найден."); return; }

    const SAVE_VERSION = 2;
    const LOG_LIMIT = Game.LOG_LIMIT;
    const INFO_LIMIT = Game.INFO_LIMIT;

    const VALID_TABS = ["quests", "inventory"];
    const VALID_FILTERS = ["all", "consumable", "electronics", "other"];

    /* ---------- снимок состояния ---------- */

    function buildSnapshot() {
        return {
            version: SAVE_VERSION,
            state: Game.getState(),
            logEntries: Game.getLog(),
            infoEntries: Game.getInfo()
        };
    }

    function validateSnapshot(snapshot) {
        if (!snapshot || typeof snapshot !== "object") return { ok: false, reason: "format" };
        if (snapshot.version !== SAVE_VERSION) return { ok: false, reason: "version" };
        const s = snapshot.state;
        if (!s || typeof s !== "object") return { ok: false, reason: "format" };
        if (!GAME_DATA.locations[s.location]) return { ok: false, reason: "location" };

        const base = Game.freshState();
        const merged = Object.assign(base, s);
        merged.inventory = Array.isArray(merged.inventory)
            ? merged.inventory.filter(id => GAME_DATA.items[id])
            : [];
        merged.flags = Object.assign({}, base.flags, merged.flags || {});
        merged.variables = Object.assign({}, base.variables, merged.variables || {});

        if (merged.variables.healthMax == null) {
            merged.variables.healthMax = base.variables.healthMax ?? 50;
        }
        if (merged.variables.health == null) {
            merged.variables.health = base.variables.health ?? 50;
        }

        // Настройки: если поля нет в снимке — берём текущую глобальную настройку.
        // Явные значения из снимка сохраняем (снимок самодостаточен).
        const settings = (window.Settings && typeof window.Settings.read === "function")
            ? window.Settings.read()
            : {};

        if (typeof merged.needsEnabled !== "boolean") {
            merged.needsEnabled = settings.needsEnabled === true;
        }

        if (typeof merged.showLinkActions !== "boolean") {
            merged.showLinkActions = settings.showLinkActions !== false;
        }

        if (typeof merged.playerName !== "string") {
            merged.playerName = typeof settings.playerName === "string" ? settings.playerName : "";
        }
        merged.playerName = merged.playerName.trim().slice(0, 40);

        // Аватар: id из списка Settings.AVATARS. Невалидный → глобальная настройка.
        const validAvatar = (window.Settings && typeof window.Settings.findAvatar === "function")
            ? window.Settings.findAvatar
            : null;
        const isAvatarValid = validAvatar && typeof merged.avatar === "string"
            && validAvatar(merged.avatar).id === merged.avatar;
        if (!isAvatarValid) {
            merged.avatar = validAvatar
                ? validAvatar(settings.avatar || "hero").id
                : "hero";
        }

        if (!VALID_TABS.includes(merged.uiTab)) {
            merged.uiTab = "quests";
        }
        if (!VALID_FILTERS.includes(merged.inventoryFilter)) {
            merged.inventoryFilter = "all";
        }

        // Диалог не сохраняем — при загрузке он закрыт.
        merged.dialogue = null;

        const logs = Array.isArray(snapshot.logEntries)
            ? snapshot.logEntries.slice(0, LOG_LIMIT)
            : ["Сохранение загружено."];

        const infos = Array.isArray(snapshot.infoEntries)
            ? snapshot.infoEntries.filter(Game.isInfoEntry).slice(0, INFO_LIMIT)
            : [];

        return { ok: true, data: { state: merged, logEntries: logs, infoEntries: infos } };
    }

    // Применяет провалидированный снимок к игре.
    // Используется и loadGame(), и импортом из файла, и главным меню.
    function applyLoadedSnapshot(data) {
        Game.setState(data.state);
        Game.resetLog(data.logEntries);
        Game.setInfo(data.infoEntries);
        Game.render();
    }

    /* ---------- сохранение ---------- */

    function saveGame() {
        const result = Save.write(buildSnapshot());
        if (result.ok) {
            UI.showDialog("Сохранение", "Игра сохранена в этом браузере.", [
                { label: "Продолжить", primary: true }
            ]);
            return;
        }
        UI.showDialog(
            "Ошибка сохранения",
            "Не удалось сохранить игру. Возможно, браузер запрещает локальное хранилище или оно переполнено.",
            [{ label: "Закрыть", primary: true }]
        );
    }

    /* ---------- загрузка ---------- */

    function loadGame() {
        const result = Save.read();
        if (!result.ok) {
            UI.showDialog("Не удалось загрузить", messageForLoadError(result.error), [
                { label: "Понятно", primary: true }
            ]);
            return;
        }

        const validation = validateSnapshot(result.snapshot);
        if (!validation.ok) {
            UI.showDialog(
                "Несовместимое сохранение",
                messageForValidationError(validation.reason),
                [{ label: "Закрыть", primary: true }]
            );
            return;
        }

        applyLoadedSnapshot(validation.data);
        UI.showDialog("Загрузка", "Сохранение успешно загружено.", [
            { label: "Продолжить", primary: true }
        ]);
    }

    /* ---------- экспорт в файл ---------- */

    function exportSave() {
        const result = Save.download(buildSnapshot());
        if (result.ok) {
            UI.showDialog("Экспорт", "Сохранение скачано как файл.", [
                { label: "Продолжить", primary: true }
            ]);
            return;
        }
        UI.showDialog(
            "Ошибка экспорта",
            "Не удалось создать файл сохранения. Возможно, браузер блокирует скачивание.",
            [{ label: "Закрыть", primary: true }]
        );
    }

    /* ---------- импорт из файла ---------- */

    // Вызывается UI, когда пользователь выбрал файл.
    // file — File из <input type="file">.
    function importSaveFromFile(file) {
        Save.readFile(file).then(result => {
            if (!result.ok) {
                UI.showDialog(
                    "Не удалось прочитать файл",
                    messageForLoadError(result.error),
                    [{ label: "Понятно", primary: true }]
                );
                return;
            }

            const validation = validateSnapshot(result.snapshot);
            if (!validation.ok) {
                UI.showDialog(
                    "Несовместимое сохранение",
                    messageForValidationError(validation.reason),
                    [{ label: "Закрыть", primary: true }]
                );
                return;
            }

            // Подтверждение перед перезаписью текущего прогресса.
            UI.showDialog(
                "Загрузить сохранение из файла?",
                "Текущий прогресс будет заменён содержимым файла. Сохранение в браузере останется без изменений.",
                [
                    { label: "Отмена" },
                    {
                        label: "Загрузить", primary: true, action: () => {
                            applyLoadedSnapshot(validation.data);
                            UI.showDialog("Загрузка", "Сохранение из файла успешно загружено.", [
                                { label: "Продолжить", primary: true }
                            ]);
                        }
                    }
                ]
            );
        });
    }

    // Импорт через системный диалог выбора файла.
    // Если в index.html есть статический #import-file-input, UI может
    // кликнуть по нему сам и вызвать importSaveFromFile напрямую.
    function importSave() {
        Save.pickFile(file => {
            if (!file) return; // пользователь отменил
            importSaveFromFile(file);
        }, "application/json,.json");
    }

    /* ---------- главное меню ---------- */

    function showMainMenu() {
        UI.setMainMenuHandlers({
            onNew: () => {
                Game.setState(Game.freshState());
                Game.resetLog();
                Game.clearInfo();
                UI.hideMainMenu();
                Game.render();

                const intro = GAME_DATA.intro || {
                    title: "Добро пожаловать",
                    body: ["Добро пожаловать!"]
                };

                // Сначала настройки, после «Готово» — приветствие,
                // после приветствия — пояснение режима выживания (если включён).
                const showSurvivalIntro = () => {
                    if (Game.getState().needsEnabled === true && GAME_DATA.survivalIntro) {
                        UI.showDialog(
                            GAME_DATA.survivalIntro.title,
                            GAME_DATA.survivalIntro.body,
                            [{ label: "Понятно", primary: true }]
                        );
                    }
                };

                const showIntro = () => {
                    UI.showDialog(intro.title, intro.body, [
                        {
                            label: "Начать",
                            primary: true,
                            action: showSurvivalIntro
                        }
                    ]);
                };

                if (typeof UI.openSettingsDialog === "function") {
                    const dlg = document.getElementById("settings-dialog");
                    if (dlg) {
                        const onceClose = () => {
                            dlg.removeEventListener("close", onceClose);
                            showIntro();
                        };
                        dlg.addEventListener("close", onceClose);
                        UI.openSettingsDialog();
                        return;
                    }
                }

                // Фолбэк: если диалога настроек нет — сразу приветствие.
                showIntro();
            },
            onLoad: () => {
                const result = Save.read();
                if (!result.ok) {
                    UI.showMainMenu({
                        ...mainMenuModel(),
                        message: messageForLoadError(result.error)
                    });
                    return;
                }
                const validation = validateSnapshot(result.snapshot);
                if (!validation.ok) {
                    UI.showMainMenu({
                        ...mainMenuModel(),
                        message: messageForValidationError(validation.reason)
                    });
                    return;
                }
                applyLoadedSnapshot(validation.data);
                UI.hideMainMenu();
                Game.render();
            },
            onLoadFile: () => {
                Save.pickFile(file => {
                    if (!file) return;
                    Save.readFile(file).then(read => {
                        if (!read.ok) {
                            UI.showMainMenu({
                                ...mainMenuModel(),
                                message: messageForLoadError(read.error)
                            });
                            return;
                        }
                        const validation = validateSnapshot(read.snapshot);
                        if (!validation.ok) {
                            UI.showMainMenu({
                                ...mainMenuModel(),
                                message: messageForValidationError(validation.reason)
                            });
                            return;
                        }
                        applyLoadedSnapshot(validation.data);
                        UI.hideMainMenu();
                        Game.render();
                    });
                }, "application/json,.json");
            }
        });

        // Пересобираем модель при каждом показе: состав сохранения мог измениться.
        UI.showMainMenu(mainMenuModel());
    }

    function mainMenuModel() {
        return {
            hasSave: Save.exists(),
            message: "",
            logo: GAME_DATA.meta?.logo || "",
            logoAlt: GAME_DATA.meta?.logoAlt || "",
            title: GAME_DATA.meta?.title || "Игра"
        };
    }

    /* ---------- тексты ошибок ---------- */

    function messageForLoadError(error) {
        switch (error) {
            case "empty": return "Сохранение для этой игры не найдено в этом браузере.";
            case "parse": return "Файл сохранения повреждён и не может быть прочитан.";
            default: return "Не удалось получить доступ к локальному хранилищу браузера.";
        }
    }

    function messageForValidationError(reason) {
        switch (reason) {
            case "version": return "Сохранение создано в другой версии игры и не может быть загружено.";
            case "location": return "Локация из сохранения больше не существует в текущей версии игры.";
            case "format":
            default: return "Сохранение имеет неподдерживаемый формат.";
        }
    }

    /* ---------- экспорт ---------- */

    Object.assign(window.Game, {
        buildSnapshot,
        validateSnapshot,
        applyLoadedSnapshot,
        saveGame,
        loadGame,
        exportSave,
        importSave,
        importSaveFromFile,
        showMainMenu,
        mainMenuModel
    });
})();