/*
  Настройки игры — единая точка правды.
  Схема, дефолты, нормализация, чтение/запись в localStorage.

  Публичный API:
    Settings.SCHEMA                — описание полей (для UI и валидации)
    Settings.DEFAULTS              — объект дефолтов
    Settings.read()                — все настройки с гарантированными полями
    Settings.write(partial)        — мержит partial с текущими и пишет
    Settings.get(key)              — одно значение
    Settings.set(key, value)       — записать одно значение
    Settings.reset()               — сбросить к дефолтам
    Settings.normalize(raw)        — привести произвольный объект к схеме
    Settings.KEY                   — ключ в localStorage
    Settings.AVATARS               — список доступных аватаров

  Схема поля:
    {
      key: "needsEnabled",
      type: "boolean",             // boolean | string | enum
      default: false,
      values: [...]                // только для enum
      valueLabels: {...}           // только для enum — человекочитаемые подписи
      maxLength: 40                // только для string
    }
*/
window.Settings = (() => {
    "use strict";

    const KEY = "textgame-settings";
    const LEGACY_THEME_KEY = "textgame-theme";

    // Список доступных аватаров. Первый — дефолтный (совпадает с
    // GAME_DATA.character.avatar, если поле avatar не задано).
    const AVATARS = [
        { id: "hero", src: "assets/images/characters/hero.jpg", label: "Вариант 1" },
        { id: "hero-alt-1", src: "assets/images/characters/hero-alt-1.jpg", label: "Вариант 2" },
        { id: "hero-alt-2", src: "assets/images/characters/hero-alt-2.jpg", label: "Вариант 3" },
        { id: "hero-alt-3", src: "assets/images/characters/hero-alt-3.jpg", label: "Вариант 4" },
        { id: "hero-alt-4", src: "assets/images/characters/hero-alt-4.jpg", label: "Вариант 5" }
    ];

    // Схема. Порядок = порядок рендера в диалоге настроек.
    const SCHEMA = [
        {
            key: "theme",
            type: "enum",
            default: "dark",
            values: ["dark", "light"],
            valueLabels: { dark: "Тёмная", light: "Светлая" },
            label: "Тема оформления",
            hint: "Тёмная — по умолчанию, светлая — для дневного чтения"
        },
        {
            key: "avatar",
            type: "enum",
            default: "hero",
            values: AVATARS.map(a => a.id),
            label: "Аватар персонажа",
            hint: "Внешний вид героя в окне персонажа и в диалогах"
        },
        {
            key: "playerName",
            type: "string",
            default: "",
            maxLength: 40,
            label: "Имя персонажа",
            hint: "Отображается под аватаром в окне персонажа. Пусто — используется имя по умолчанию."
        },
        {
            key: "needsEnabled",
            type: "boolean",
            default: false,
            label: "Режим выживания",
            hint: "Голод, жажда, усталость, выносливость, настроение и их влияние на игру"
        },
        {
            key: "scrollClickEnabled",
            type: "boolean",
            default: false,
            label: "Прокрутка вниз колёсиком = левый клик",
            hint: "Крутите колесо над действием или ссылкой — сработает как нажатие левой кнопкой мыши"
        },
        {
            key: "showLinkActions",
            type: "boolean",
            default: true,
            label: "Отображать действия по ссылке",
            hint: "Дублировать действия по ссылке из текста (например, разговор с персонажем) в списке доступных действий"
        }
    ];

    const DEFAULTS = SCHEMA.reduce((acc, field) => {
        acc[field.key] = field.default;
        return acc;
    }, {});

    /* ---------- нормализация ---------- */

    function normalizeBoolean(raw, def) {
        if (typeof raw === "boolean") return raw;
        if (raw === "true") return true;
        if (raw === "false") return false;
        return def;
    }

    function normalizeString(raw, def, maxLength) {
        if (typeof raw !== "string") return def;
        const trimmed = raw.trim();
        return maxLength ? trimmed.slice(0, maxLength) : trimmed;
    }

    function normalizeEnum(raw, values, def) {
        if (typeof raw === "string" && values.includes(raw)) return raw;
        return def;
    }

    // Приводит произвольный объект к схеме: все поля есть, типы верные.
    function normalize(raw) {
        const source = (raw && typeof raw === "object") ? raw : {};
        const result = {};
        SCHEMA.forEach(field => {
            const value = source[field.key];
            switch (field.type) {
                case "boolean":
                    result[field.key] = normalizeBoolean(value, field.default);
                    break;
                case "string":
                    result[field.key] = normalizeString(value, field.default, field.maxLength);
                    break;
                case "enum":
                    result[field.key] = normalizeEnum(value, field.values, field.default);
                    break;
                default:
                    result[field.key] = value !== undefined ? value : field.default;
            }
        });
        return result;
    }

    /* ---------- миграция старой темы ---------- */

    function readLegacyTheme() {
        try {
            const value = localStorage.getItem(LEGACY_THEME_KEY);
            return value === "light" || value === "dark" ? value : null;
        } catch (e) {
            return null;
        }
    }

    function clearLegacyTheme() {
        try {
            localStorage.removeItem(LEGACY_THEME_KEY);
        } catch (e) {
            // ignore
        }
    }

    /* ---------- localStorage ---------- */

    function read() {
        let raw;
        try {
            raw = localStorage.getItem(KEY);
        } catch (e) {
            return { ...DEFAULTS };
        }

        // Совсем нет настроек — проверяем старый ключ темы.
        if (!raw) {
            const legacyTheme = readLegacyTheme();
            if (legacyTheme) {
                const initial = { ...DEFAULTS, theme: legacyTheme };
                try {
                    localStorage.setItem(KEY, JSON.stringify(initial));
                } catch (e) {
                    // ignore
                }
                clearLegacyTheme();
                return initial;
            }
            return { ...DEFAULTS };
        }

        // Есть настройки — нормализуем.
        try {
            const parsed = JSON.parse(raw);
            const normalized = normalize(parsed);

            // Если в новом ключе темы нет, но в старом есть — подхватываем.
            if (parsed && parsed.theme === undefined) {
                const legacyTheme = readLegacyTheme();
                if (legacyTheme) {
                    normalized.theme = legacyTheme;
                    try {
                        localStorage.setItem(KEY, JSON.stringify(normalized));
                    } catch (e) {
                        // ignore
                    }
                    clearLegacyTheme();
                }
            }

            return normalized;
        } catch (e) {
            return { ...DEFAULTS };
        }
    }

    function writeAll(settings) {
        try {
            localStorage.setItem(KEY, JSON.stringify(normalize(settings)));
            return { ok: true };
        } catch (e) {
            return { ok: false, error: "unknown", cause: e };
        }
    }

    // Мержит partial с текущими настройками и пишет.
    function write(partial) {
        const current = read();
        const next = normalize({ ...current, ...(partial || {}) });
        return writeAll(next);
    }

    function get(key) {
        const all = read();
        return all[key];
    }

    function set(key, value) {
        return write({ [key]: value });
    }

    function reset() {
        return writeAll({ ...DEFAULTS });
    }

    /* ---------- аватары ---------- */

    function findAvatar(id) {
        return AVATARS.find(a => a.id === id) || AVATARS[0];
    }

    function avatarSrc(id) {
        return findAvatar(id).src;
    }

    return {
        KEY,
        SCHEMA,
        DEFAULTS,
        AVATARS,
        normalize,
        read,
        write,
        get,
        set,
        reset,
        findAvatar,
        avatarSrc
    };
})();
