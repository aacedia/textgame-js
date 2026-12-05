/*
  UI — панель «Доступные действия».
  Регистрирует в window.UI:
    UI.renderActions(actions)
    UI.openChoice(action)   — диалог выбора (сон и т.п.)

  actions: [{
    id, label, hint, available, unavailableReason?,
    accent?, recent?, count?, type?, choices?,
    itemIcon?, itemIconImage?
  }]

  Разметка кнопки действия:
    <button class="action action--<accent>">
      <span class="action-title">…</span>
      <span class="hint">…</span>
      <span class="action-head"><img|span class="action-icon-…"></span>
    </button>
  Кнопка «назад» — только .action-title, без .hint и .action-head.

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-actions.js: window.UI не найден."); return; }

    const { $, escapeHtml, getHandlers } = UI;

    /* ---------- диалог выбора ---------- */

    // action: { id, label, choices: [{ label, minutes }] }
    function openChoice(action) {
        const dialog = $("dialog");
        if (!dialog) {
            console.warn("ui-actions.js: #dialog не найден.");
            return;
        }
        $("dialog-title").textContent = action.label;
        $("dialog-body").replaceChildren();

        const wrap = document.createElement("div");
        wrap.className = "choice-list";
        action.choices.forEach(choice => {
            const b = document.createElement("button");
            b.textContent = choice.label;
            b.className = "choice-item";
            b.addEventListener("click", () => {
                dialog.close();
                getHandlers().onAction(action.id + ":" + choice.minutes);
            });
            wrap.appendChild(b);
        });
        $("dialog-body").appendChild(wrap);

        const actionsEl = $("dialog-actions");
        actionsEl.replaceChildren();
        const cancel = document.createElement("button");
        cancel.textContent = "Отмена";
        cancel.addEventListener("click", () => dialog.close());
        actionsEl.appendChild(cancel);

        dialog.showModal();
    }

    /* ---------- действия ---------- */

    function renderActions(actions) {
        const root = $("actions");
        root.replaceChildren();
        actions.forEach(action => {
            const button = document.createElement("button");

            // Кнопка «назад»: без описания и иконки.
            if (action.type === "back") {
                button.className = "action action--back";
                button.disabled = !action.available;
                button.innerHTML = `<span class="action-title">${escapeHtml(action.label)}</span>`;
                button.title = action.label;
                if (action.available) {
                    button.addEventListener("click", () => getHandlers().onAction(action.id));
                }
                root.appendChild(button);
                return;
            }

            button.disabled = !action.available;
            button.classList.add("action");
            if (action.accent) button.classList.add("action--" + action.accent);
            if (action.recent) button.classList.add("action--recent");

            const countHtml = action.count > 1
                ? `<span class="action-count" title="Нажато раз: ${action.count}">${action.count}</span>`
                : "";

            // Иконка: картинка или эмодзи.
            const iconHtml = action.itemIconImage
                ? `<img class="action-icon-img" src="${escapeHtml(action.itemIconImage)}" alt="">`
                : (action.itemIcon
                    ? `<span class="action-icon-emoji" aria-hidden="true">${escapeHtml(action.itemIcon)}</span>`
                    : "");

            const hintText = action.available
                ? (action.hint || "")
                : (action.unavailableReason || "Сейчас недоступно");

            // Структура как в styles-actions.css:
            // .action-title и .hint — прямые дети .action (grid-области title/hint),
            // .action-head содержит только иконку (grid-область icon).
            button.innerHTML =
                `<span class="action-title">${escapeHtml(action.label)}${countHtml}</span>` +
                `<span class="hint">${escapeHtml(hintText)}</span>` +
                `<span class="action-head">` +
                iconHtml +
                `</span>`;

            button.title = action.available ? action.label : hintText;

            const img = button.querySelector(".action-icon-img");
            if (img) {
                img.onerror = () => {
                    if (action.itemIcon) {
                        const span = document.createElement("span");
                        span.className = "action-icon-emoji";
                        span.textContent = action.itemIcon;
                        img.replaceWith(span);
                    } else {
                        img.remove();
                    }
                };
            }

            if (action.available) {
                button.addEventListener("click", () => {
                    if (action.type === "choice" && Array.isArray(action.choices)) {
                        openChoice(action);
                    } else {
                        getHandlers().onAction(action.id);
                    }
                });
            }

            root.appendChild(button);
        });
    }

    Object.assign(UI, { renderActions, openChoice });
})();