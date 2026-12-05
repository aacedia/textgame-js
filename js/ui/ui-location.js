/*
  UI — панель «Описание локации».
  Регистрирует в window.UI:
    UI.renderLocation(loc)
    UI.renderLocationImage(loc)   — внутренняя, но экспортируется

  loc: {
    name, notice?,
    description: [{ type: "text", text } | { type: "parts", parts: [{ text } | { link: { action, text } }] }],
    image?, imageAlt?, imageCaption?,
    survivalIcons: [{ key, src, alt, title, level? }]
  }

  Зависит от UI.getHandlers() (для инлайн-ссылок в описании).
  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-location.js: window.UI не найден."); return; }

    const { $, getHandlers } = UI;

    /* ---------- иконки выживания ---------- */

    function renderSurvivalIcons(loc) {
        let iconsRoot = $("survival-icons");
        if (!iconsRoot) {
            iconsRoot = document.createElement("div");
            iconsRoot.id = "survival-icons";
            iconsRoot.className = "survival-icons";
            iconsRoot.hidden = true;

            // Вставляем после названия локации, но до правого бургера
            const title = document.querySelector(".location-title");
            const nameEl = $("location-name");
            if (title && nameEl && nameEl.parentElement === title) {
                title.insertBefore(iconsRoot, nameEl.nextSibling);
            } else if (nameEl && nameEl.parentElement) {
                nameEl.parentElement.appendChild(iconsRoot);
            }
        }

        iconsRoot.replaceChildren();
        const icons = Array.isArray(loc.survivalIcons) ? loc.survivalIcons : [];
        if (icons.length) {
            icons.forEach(icon => {
                const img = document.createElement("img");
                img.className = "survival-icon" + (icon.level && icon.level !== "normal" ? " survival-icon--" + icon.level : "");
                img.src = icon.src;
                img.alt = icon.alt || icon.key || "";
                img.title = icon.title || img.alt;
                img.onerror = () => img.remove();
                iconsRoot.appendChild(img);
            });
            iconsRoot.hidden = false;
        } else {
            iconsRoot.hidden = true;
        }
    }

    /* ---------- локация ---------- */

    function renderLocation(loc) {
        $("location-name").textContent = loc.name;

        renderSurvivalIcons(loc);

        // --- Notice ---
        const noticeEl = $("location-notice");
        if (loc.notice) {
            noticeEl.textContent = loc.notice;
            noticeEl.hidden = false;
        } else {
            noticeEl.textContent = "";
            noticeEl.hidden = true;
        }

        // --- Описание ---
        const descRoot = $("description");
        descRoot.replaceChildren();
        (loc.description || []).forEach(item => {
            if (item.type === "parts" && Array.isArray(item.parts)) {
                const p = document.createElement("p");
                item.parts.forEach(part => {
                    if (part.link) {
                        const a = document.createElement("a");
                        a.href = "#";
                        a.className = "inline-action";
                        a.dataset.action = part.link.action;
                        a.textContent = part.link.text;
                        a.addEventListener("click", e => {
                            e.preventDefault();
                            getHandlers().onAction(part.link.action);
                        });
                        p.appendChild(a);
                    } else {
                        p.appendChild(document.createTextNode(part.text || ""));
                    }
                });
                descRoot.appendChild(p);
            } else {
                const p = document.createElement("p");
                p.textContent = item.text || "";
                descRoot.appendChild(p);
            }
        });

        renderLocationImage(loc);
    }

    function renderLocationImage(loc) {
        const figure = $("location-image");
        const img = $("location-image-img");
        const caption = $("location-image-caption");
        if (!figure || !img || !caption) return;

        const nextSrc = loc.image || "";

        // Ничего не изменилось — не трогаем DOM (убирает мигание при повторных рендерах).
        if (figure.dataset.src === nextSrc) return;

        figure.dataset.src = nextSrc;

        if (!nextSrc) {
            img.removeAttribute("src");
            img.alt = "";
            caption.textContent = "";
            caption.hidden = true;
            figure.hidden = true;
            return;
        }

        // Прячем, пока грузится новая.
        figure.hidden = true;

        const loader = new Image();
        loader.onload = () => {
            // Проверяем, что всё ещё нужна эта картинка.
            if (figure.dataset.src !== nextSrc) return;
            img.src = nextSrc;
            img.alt = loc.imageAlt || `Изображение локации: ${loc.name}`;
            caption.textContent = loc.imageCaption || "";
            caption.hidden = !loc.imageCaption;
            figure.hidden = false;
        };
        loader.onerror = () => {
            if (figure.dataset.src !== nextSrc) return;
            img.removeAttribute("src");
            caption.hidden = true;
            figure.hidden = true;
        };
        loader.src = nextSrc;
    }

    Object.assign(UI, { renderLocation, renderLocationImage });
})();