/*
  UI — меню «Настройки».
  Регистрирует в window.UI:
    UI.openSettingsDialog()
    UI.closeSettingsDialog()

  Читает/пишет настройки через window.Settings (js/settings/settings.js).
  При изменении вызывает Game.applySettings (если доступен) —
  это реакция игры на изменения (например, включение режима выживания
  показывает пояснение, см. game-commands.js).

  Схема полей — Settings.SCHEMA. Типы:
    boolean  — чекбокс;
    string   — текстовый input с debounce;
    enum     — <select>, либо сетка превью для field.key === "avatar".

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-settings.js: window.UI не найден."); return; }

    const { $, escapeHtml } = UI;

    /* ---------- чтение/запись настроек ---------- */

    function readSettingsSafe() {
        if (window.Settings) return window.Settings.read();
        return {
            needsEnabled: false,
            scrollClickEnabled: false,
            showLinkActions: true,
            avatar: "hero",
            playerName: ""
        };
    }

    function writeSettingsSafe(settings) {
        if (window.Settings) window.Settings.write(settings);
    }

    function applySettingsNow(settings) {
        writeSettingsSafe(settings);
        if (settings && (settings.theme === "light" || settings.theme === "dark")) {
            if (typeof UI.applyTheme === "function") UI.applyTheme(settings.theme);
        }
        if (typeof Game !== "undefined" && typeof Game.applySettings === "function") {
            try { Game.applySettings(settings); } catch (e) { console.warn(e); }
        }
    }

    /* ---------- виджеты полей ---------- */

    // Строит один виджет настройки по описанию из Settings.SCHEMA.
    function buildSettingWidget(field, value, onChange) {
        const row = document.createElement("label");
        row.className = "settings-row";
        if (field.type === "string" || field.type === "enum") {
            row.classList.add("settings-row--stack");
        }

        if (field.type === "boolean") {
            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.id = "settings-" + field.key;
            cb.checked = value === true;
            cb.addEventListener("change", () => onChange(field.key, cb.checked));

            const text = document.createElement("span");
            text.className = "settings-text";
            text.innerHTML =
                `<span class="settings-label">${escapeHtml(field.label)}</span>` +
                (field.hint ? `<span class="settings-hint">${escapeHtml(field.hint)}</span>` : "");

            row.appendChild(cb);
            row.appendChild(text);
            return row;
        }

        if (field.type === "string") {
            const text = document.createElement("span");
            text.className = "settings-text";
            text.innerHTML =
                `<span class="settings-label">${escapeHtml(field.label)}</span>` +
                (field.hint ? `<span class="settings-hint">${escapeHtml(field.hint)}</span>` : "");

            const input = document.createElement("input");
            input.type = "text";
            input.id = "settings-" + field.key;
            input.className = "settings-input";
            input.value = value || "";
            input.maxLength = field.maxLength || 40;
            input.autocomplete = "off";
            input.placeholder = "Например, Акира";

            let timer = null;
            input.addEventListener("input", () => {
                if (timer) clearTimeout(timer);
                timer = setTimeout(() => {
                    timer = null;
                    onChange(field.key, input.value);
                }, 250);
            });
            input.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    if (timer) { clearTimeout(timer); timer = null; }
                    onChange(field.key, input.value);
                }
            });

            row.appendChild(text);
            row.appendChild(input);
            return row;
        }

        if (field.type === "enum") {
            const text = document.createElement("span");
            text.className = "settings-text";
            text.innerHTML =
                `<span class="settings-label">${escapeHtml(field.label)}</span>` +
                (field.hint ? `<span class="settings-hint">${escapeHtml(field.hint)}</span>` : "");

            // Для аватара — сетка превью вместо <select>.
            if (field.key === "avatar" && window.Settings && Array.isArray(window.Settings.AVATARS)) {
                const grid = document.createElement("div");
                grid.className = "settings-avatars";
                grid.setAttribute("role", "radiogroup");
                grid.setAttribute("aria-label", field.label || "Аватар");

                window.Settings.AVATARS.forEach(a => {
                    const label = document.createElement("label");
                    label.className = "settings-avatar" + (value === a.id ? " settings-avatar--active" : "");
                    label.title = a.label;

                    const radio = document.createElement("input");
                    radio.type = "radio";
                    radio.name = "settings-avatar-" + field.key;
                    radio.value = a.id;
                    radio.checked = value === a.id;
                    radio.addEventListener("change", () => {
                        if (!radio.checked) return;
                        grid.querySelectorAll(".settings-avatar").forEach(el => {
                            el.classList.toggle("settings-avatar--active", el === label);
                        });
                        onChange(field.key, a.id);
                    });

                    const img = document.createElement("img");
                    img.className = "settings-avatar__img";
                    img.src = a.src;
                    img.alt = a.label;
                    img.loading = "lazy";
                    img.onerror = () => { img.remove(); };

                    label.appendChild(radio);
                    label.appendChild(img);
                    grid.appendChild(label);
                });

                row.appendChild(text);
                row.appendChild(grid);
                return row;
            }

            // Фолбэк: обычный <select> для прочих enum-полей (в т.ч. theme).
            const select = document.createElement("select");
            select.id = "settings-" + field.key;
            select.className = "settings-select";

            (field.values || []).forEach(v => {
                const opt = document.createElement("option");
                opt.value = v;
                opt.textContent = (field.valueLabels && field.valueLabels[v]) || v;
                select.appendChild(opt);
            });

            select.value = value || field.default;
            select.addEventListener("change", () => onChange(field.key, select.value));

            row.appendChild(text);
            row.appendChild(select);
            return row;
        }

        // Неизвестный тип — не рендерим.
        return null;
    }

    /* ---------- диалог настроек ---------- */

    function openSettingsDialog() {
        const dlg = $("settings-dialog");
        const body = $("settings-body");
        if (!dlg || !body) {
            console.warn("ui-settings.js: #settings-dialog / #settings-body не найдены.");
            return;
        }

        const current = readSettingsSafe();

        // Полная перерисовка тела диалога по схеме.
        body.replaceChildren();
        const schema = (window.Settings && Array.isArray(window.Settings.SCHEMA))
            ? window.Settings.SCHEMA
            : [];

        const onChange = (key, value) => {
            const next = { ...readSettingsSafe(), [key]: value };
            applySettingsNow(next);
        };

        schema.forEach(field => {
            const widget = buildSettingWidget(field, current[field.key], onChange);
            if (widget) body.appendChild(widget);
        });

        const closeBtn = $("settings-close");
        if (closeBtn) {
            closeBtn.onclick = () => closeSettingsDialog();
        }

        if (typeof dlg.showModal === "function") {
            if (!dlg.open) dlg.showModal();
        } else {
            dlg.setAttribute("open", "");
        }
    }

    function closeSettingsDialog() {
        const dlg = $("settings-dialog");
        if (!dlg) return;
        if (typeof dlg.close === "function" && dlg.open) {
            dlg.close();
        } else {
            dlg.removeAttribute("open");
        }
    }

    Object.assign(UI, { openSettingsDialog, closeSettingsDialog });
})();