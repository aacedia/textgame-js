/*
  UI — статус игры: время/дата и деньги в шапке панели действий.
  Регистрирует в window.UI:
    UI.renderStatus(status)
    UI.buildBadge({ main, sub, modifier })

  status: { day, time, money, date, timeOfDay, timeIcon }

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-status.js: window.UI не найден."); return; }

    function renderStatus(status) {
        const root = UI.$("actions-status");
        if (!root) return;
        root.replaceChildren();

        const dateText = status.date && status.date.text ? status.date.text : `день ${status.day}`;

        const timeBadge = buildBadge({
            main: `${status.timeIcon ? status.timeIcon + " " : ""}${status.time}`,
            sub: dateText,
            modifier: "badge--time" + (status.timeOfDay ? " badge--time--" + status.timeOfDay : "")
        });
        root.appendChild(timeBadge);

        const moneyBadge = buildBadge({
            main: `${status.money} ¥`,
            modifier: "badge--money"
        });
        root.appendChild(moneyBadge);
    }

    function buildBadge({ main, sub, modifier }) {
        const badge = document.createElement("span");
        badge.className = "badge" + (modifier ? " " + modifier : "");
        const mainEl = document.createElement("span");
        mainEl.className = "badge__main";
        mainEl.textContent = main || "";
        badge.appendChild(mainEl);
        if (sub) {
            const subEl = document.createElement("span");
            subEl.className = "badge__sub";
            subEl.textContent = sub;
            badge.appendChild(subEl);
        }
        return badge;
    }

    Object.assign(UI, { renderStatus, buildBadge });
})();