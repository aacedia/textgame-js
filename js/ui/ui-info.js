/*
  UI — панель «Информация»: результат последнего осмысленного действия.
  Регистрирует в window.UI:
    UI.renderInfo(info)

  info: { visible, entries: [{ kind: "text" | "rich" | "image", ... }] }

  В панель рендерятся только text/rich-записи. Картинки уходят наверх,
  в блок описания локации (это делает game-viewmodel.js → buildLocationVM).

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-info.js: window.UI не найден."); return; }

    function renderInfo(info) {
        const panel = UI.$("info-panel");
        const list = UI.$("info-list");
        if (!panel || !list) return;

        if (!info || !info.visible) {
            panel.hidden = true;
            list.replaceChildren();
            return;
        }

        // Если в "Информации" только картинка (без текста) — панель не нужна:
        // картинка уходит наверх, в описание локации.
        const textEntries = (info.entries || []).filter(
            e => e.kind === "text" || e.kind === "rich"
        );
        if (!textEntries.length) {
            panel.hidden = true;
            list.replaceChildren();
            return;
        }

        panel.hidden = false;
        list.replaceChildren();
        textEntries.forEach(entry => {
            list.appendChild(buildInfoText(entry));
        });
    }

    function buildInfoText(entry) {
        if (entry.kind === "rich") {
            const p = document.createElement("p");
            p.className = "infoentry infoentry--text";
            (entry.parts || []).forEach(part => {
                if (part.link) {
                    const a = document.createElement("a");
                    a.href = part.link.href;
                    a.target = "_blank";
                    a.rel = "noopener noreferrer";
                    a.className = "inline-action";
                    a.textContent = part.link.text;
                    p.appendChild(a);
                } else {
                    p.appendChild(document.createTextNode(part.text || ""));
                }
            });
            return p;
        }
        const p = document.createElement("p");
        p.className = "infoentry infoentry--text";
        p.textContent = entry.text || "";
        return p;
    }

    function buildInfoImage(entry) {
        const figure = document.createElement("figure");
        figure.className = "infoentry infoentry--image";
        const img = document.createElement("img");
        img.className = "infoentry-img";
        img.src = entry.src;
        img.alt = entry.alt || "";
        img.loading = "lazy";
        img.onerror = () => { figure.hidden = true; };
        figure.appendChild(img);
        if (entry.caption) {
            const cap = document.createElement("figcaption");
            cap.className = "infoentry-caption";
            cap.textContent = entry.caption;
            figure.appendChild(cap);
        }
        return figure;
    }

    Object.assign(UI, { renderInfo });
})();