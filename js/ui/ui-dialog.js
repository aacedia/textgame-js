/*
  UI — диалоги общего назначения.
  Регистрирует в window.UI:
    UI.showDialog(title, body, buttons)
    UI.openCheatDialog()
    UI.formatDialogText(text)   — внутренняя утилита, но экспортируется
                                   на случай переиспользования

  showDialog:
    title   — строка заголовка;
    body    — строка (один абзац) или массив абзацев;
              поддерживает **жирный** через двойные звёздочки;
    buttons — [{ label, primary?, action? }].
              action вызывается после закрытия диалога.

  openCheatDialog:
    Показывает #cheat-dialog, по «Применить» отправляет
    onCommand("cheat:apply:<текст>").

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-dialog.js: window.UI не найден."); return; }

    /* ---------- диалог общего назначения ---------- */

    // Экранирует HTML, затем разворачивает **жирный** в <b>.
    function formatDialogText(text) {
        const escaped = UI.escapeHtml(String(text || ""));
        return escaped.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    }

    // body: string | string[] — строка (один абзац) или массив абзацев.
    // Поддерживает **жирный** через двойные звёздочки.
    // buttons: [{ label, primary?, action? }]
    function showDialog(title, body, buttons) {
        const dialog = UI.$("dialog");
        const titleEl = UI.$("dialog-title");
        const bodyEl = UI.$("dialog-body");
        const actionsEl = UI.$("dialog-actions");
        if (!dialog || !titleEl || !bodyEl || !actionsEl) return;

        titleEl.textContent = title || "";

        bodyEl.replaceChildren();
        const paragraphs = Array.isArray(body) ? body : [String(body || "")];
        paragraphs.forEach(text => {
            const p = document.createElement("p");
            p.innerHTML = formatDialogText(text);
            bodyEl.appendChild(p);
        });

        actionsEl.replaceChildren();
        (buttons || [{ label: "OK", primary: true }]).forEach(cfg => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = cfg.label || "OK";
            if (cfg.primary) btn.className = "primary";
            btn.addEventListener("click", () => {
                dialog.close();
                if (typeof cfg.action === "function") {
                    try { cfg.action(); } catch (e) { console.warn("showDialog action:", e); }
                }
            });
            actionsEl.appendChild(btn);
        });

        if (!dialog.open && typeof dialog.showModal === "function") {
            dialog.showModal();
        }
    }

    /* ---------- чит-диалог ---------- */

    function openCheatDialog() {
        const dialog = UI.$("cheat-dialog");
        const input = UI.$("cheat-input");
        const apply = UI.$("cheat-apply");
        const cancel = UI.$("cheat-cancel");
        if (!dialog || !input || !apply || !cancel) return;

        input.value = "";

        let submitted = false;
        const onSubmit = () => {
            if (submitted) return;
            submitted = true;
            const command = input.value.trim();
            dialog.close();
            if (command) {
                setTimeout(() => UI.getHandlers().onCommand("cheat:apply:" + command), 0);
            }
        };

        apply.onclick = e => {
            e.preventDefault();
            onSubmit();
        };
        cancel.onclick = e => {
            e.preventDefault();
            dialog.close();
        };
        input.onkeydown = e => {
            if (e.key === "Enter") {
                e.preventDefault();
                onSubmit();
            } else if (e.key === "Escape") {
                e.preventDefault();
                dialog.close();
            }
        };

        dialog.showModal();
        input.focus();
    }

    Object.assign(UI, { showDialog, openCheatDialog, formatDialogText });
})();