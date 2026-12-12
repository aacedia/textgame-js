/*
  UI — боковая панель.
  Регистрирует методы в window.UI:
    renderSide, renderTabs, renderInventory, renderQuests,
    renderCharacterPanel.
  Панель «Персонаж» — отдельное окно в правой колонке с тремя вкладками:
  «Персонаж», «Характеристики», «Экипировка».
  Зависит от window.UI.escapeHtml и window.UI.getHandlers.
  Должен подключаться после ui-core.js.
*/
(() => {
  "use strict";

  const UI = window.UI;
  if (!UI) { console.error("ui-side.js: window.UI не найден. Подключите ui-core.js раньше."); return; }

  const { escapeHtml, getHandlers } = UI;

  /* ---------- боковая панель: вкладки ---------- */

  function renderSide(side) {
    renderTabs(side.tabs, side.activeTab);
    const root = UI.$("side-content");
    root.replaceChildren();
    switch (side.content.type) {
      case "inventory": renderInventory(root, side.content); break;
      case "quests": renderQuests(root, side.content.quests); break;
    }
  }

  function renderTabs(tabs, activeId) {
    const root = UI.$("tabs");
    root.replaceChildren();
    tabs.forEach(tab => {
      const b = document.createElement("button");
      b.className = "tab" + (activeId === tab.id ? " active" : "");
      b.textContent = tab.label;
      b.setAttribute("aria-pressed", activeId === tab.id ? "true" : "false");
      b.addEventListener("click", () => getHandlers().onCommand("tab:" + tab.id));
      root.appendChild(b);
    });
  }

  /* ---------- вкладка «Инвентарь» ---------- */

  function renderInventory(root, content) {
    const items = content.items || [];
    const filter = content.filter || "all";
    const filters = content.filters || [];

    // Панель фильтров
    if (filters.length) {
      const bar = document.createElement("div");
      bar.className = "inv-filters";
      filters.forEach(f => {
        const b = document.createElement("button");
        b.className = "inv-filter" + (f.id === filter ? " active" : "");
        b.textContent = f.label;
        b.addEventListener("click", () => getHandlers().onCommand("inventory:filter:" + f.id));
        bar.appendChild(b);
      });
      root.appendChild(bar);
    }

    if (!items.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = filter === "all"
        ? "Пока пусто. Найденные предметы появятся здесь."
        : "В этой категории пусто.";
      root.appendChild(p);
      return;
    }

    const ul = document.createElement("ul");
    ul.className = "inventory";
    items.forEach(item => {
      const li = document.createElement("li");
      li.className = "item";

      const countHtml = item.count > 1
        ? `<span class="item-count">×${item.count}</span>`
        : "";

      const iconHtml = item.iconImage
        ? `<img class="itemicon-img" src="${escapeHtml(item.iconImage)}" alt="">`
        : escapeHtml(item.icon || "◆");

      const useHtml = item.usable
        ? `<button class="item-use" data-item="${escapeHtml(item.id)}"${item.useBlocked ? ' disabled title="' + escapeHtml(item.blockReason || "") + '"' : ""}>Использовать</button>`
        : "";

      li.innerHTML =
        `<span class="itemicon" aria-hidden="true">${iconHtml}</span>` +
        `<span class="item-body">` +
        `<span class="itemname">${escapeHtml(item.name)}${countHtml}</span><br>` +
        `<span class="itemnote">${escapeHtml(item.description || "")}</span>` +
        `</span>` +
        useHtml;

      const img = li.querySelector(".itemicon-img");
      if (img) {
        img.onerror = () => {
          img.parentElement.textContent = item.icon || "◆";
        };
      }

      const btn = li.querySelector(".item-use");
      if (btn) {
        btn.addEventListener("click", () => getHandlers().onAction("use:" + item.id));
      }

      ul.appendChild(li);
    });
    root.appendChild(ul);
  }

  /* ---------- вкладка «Задания» ---------- */

  function renderQuests(root, quests) {
    root.replaceChildren();
    if (!quests || !quests.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Пока заданий нет.";
      root.appendChild(p);
      return;
    }

    const ul = document.createElement("ul");
    ul.className = "quests";

    quests.forEach(q => {
      const li = document.createElement("li");
      li.className = "quest";
      if (q.done) li.classList.add("quest--done");
      else if (q.active) li.classList.add("quest--active");

      const mark = document.createElement("span");
      mark.className = "quest__mark";
      mark.setAttribute("aria-hidden", "true");
      if (q.iconImage) {
        const img = document.createElement("img");
        img.src = q.iconImage;
        img.alt = "";
        img.className = "quest__mark-icon";
        img.onerror = () => {
          mark.classList.remove("quest__mark--icon");
          mark.textContent = q.done ? "✓" : "";
        };
        mark.classList.add("quest__mark--icon");
        mark.appendChild(img);
      } else {
        mark.textContent = q.done ? "✓" : "";
      }
      li.appendChild(mark);

      const body = document.createElement("div");
      body.className = "quest__body";

      if (q.title) {
        const title = document.createElement("div");
        title.className = "quest__title";
        title.textContent = q.title;
        body.appendChild(title);
      }

      const text = document.createElement("div");
      text.className = "quest__text";
      text.textContent = q.text || "";
      body.appendChild(text);

      if (q.hint) {
        const hint = document.createElement("div");
        hint.className = "quest__hint";
        hint.textContent = q.hint;
        body.appendChild(hint);
      }

      li.appendChild(body);
      ul.appendChild(li);
    });

    root.appendChild(ul);
  }

  /* ---------- панель «Персонаж» (3 вкладки) ---------- */

  function renderCharacterPanel(side) {
    const root = UI.$("character-content");
    const tabsRoot = UI.$("character-tabs");
    if (!root || !side) return;

    const activeTab = (side.characterTab === "stats" || side.characterTab === "equipment")
      ? side.characterTab
      : "profile";
    const tabs = side.characterTabs || [
      { id: "profile", label: "Персонаж" },
      { id: "stats", label: "Характеристики" },
      { id: "equipment", label: "Экипировка" }
    ];

    // Вкладки
    if (tabsRoot) {
      tabsRoot.replaceChildren();
      tabs.forEach(tab => {
        const b = document.createElement("button");
        b.className = "tab" + (activeTab === tab.id ? " active" : "");
        b.textContent = tab.label;
        b.setAttribute("aria-pressed", activeTab === tab.id ? "true" : "false");
        b.addEventListener("click", () => getHandlers().onCommand("character:tab:" + tab.id));
        tabsRoot.appendChild(b);
      });
    }

    // Контент
    root.replaceChildren();
    // Центрирование только для «Персонаж»; «Характеристики» и «Экипировка» — на всю ширину.
    root.classList.toggle("character-content--profile", activeTab === "profile");

    const info = side.character;
    if (!info) return;

    if (activeTab === "profile") {
      renderCharacterProfile(root, info);
    } else if (activeTab === "stats") {
      renderCharacterStats(root, info);
    } else {
      renderCharacterEquipment(root, side.equipment);
    }
  }

  function renderCharacterProfile(root, info) {
    // Аватар
    const hasAvatar = !!info.avatar;
    const avatarEl = document.createElement("div");
    avatarEl.className = "character-avatar" + (hasAvatar ? "" : " character-avatar--empty");
    if (hasAvatar) {
      const img = document.createElement("img");
      img.id = "character-avatar-img";
      img.src = info.avatar;
      img.alt = info.avatarAlt || info.name || "Персонаж";
      img.onerror = () => {
        avatarEl.classList.add("character-avatar--empty");
        avatarEl.replaceChildren(document.createTextNode("?"));
      };
      avatarEl.appendChild(img);
    } else {
      avatarEl.textContent = "?";
      avatarEl.setAttribute("aria-hidden", "true");
    }
    root.appendChild(avatarEl);

    // Имя
    if (info.name) {
      const nameEl = document.createElement("div");
      nameEl.className = "character-name";
      nameEl.textContent = info.name;
      root.appendChild(nameEl);
    }

    // Описание
    if (info.description) {
      const descEl = document.createElement("p");
      descEl.className = "character-desc";
      descEl.textContent = info.description;
      root.appendChild(descEl);
    }

    // Ресурсы
    if (Array.isArray(info.resourceBars) && info.resourceBars.length) {
      root.appendChild(buildBarGroup("Ресурсы", info.resourceBars));
    }

    // Потребности
    if (Array.isArray(info.needBars) && info.needBars.length) {
      root.appendChild(buildBarGroup("Потребности", info.needBars));
    }
  }

  function renderCharacterStats(root, info) {
    if (Array.isArray(info.stats) && info.stats.length) {
      root.appendChild(buildStats(info.stats));
    } else {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Характеристики не заданы.";
      root.appendChild(p);
    }
  }

  function renderCharacterEquipment(root, content) {
    if (!content) return;
    const equipped = content.equipped || [];
    const available = content.available || [];

    // --- Надето ---
    const eqHeading = document.createElement("div");
    eqHeading.className = "equip-heading";
    eqHeading.textContent = "Надето";
    root.appendChild(eqHeading);

    if (!equipped.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Ничего не надето.";
      root.appendChild(p);
    } else {
      const ul = document.createElement("ul");
      ul.className = "equipment";
      equipped.forEach(entry => {
        ul.appendChild(buildEquipmentRow(entry, "unequip"));
      });
      root.appendChild(ul);
    }

    // --- Доступно ---
    const avHeading = document.createElement("div");
    avHeading.className = "equip-heading";
    avHeading.textContent = "Доступно";
    root.appendChild(avHeading);

    if (!available.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Нет предметов для надевания.";
      root.appendChild(p);
    } else {
      const ul = document.createElement("ul");
      ul.className = "equipment";
      available.forEach(entry => {
        ul.appendChild(buildEquipmentRow(entry, "equip"));
      });
      root.appendChild(ul);
    }
  }

  function buildEquipmentRow(entry, action) {
    const item = entry.item;
    const li = document.createElement("li");
    li.className = "equipment-row";

    const iconHtml = item.iconImage
      ? `<img class="equipment-row__icon-img" src="${escapeHtml(item.iconImage)}" alt="">`
      : escapeHtml(item.icon || "◆");

    const actionLabel = action === "equip" ? "Надеть" : "Снять";
    const actionData = action === "equip"
      ? `data-equip="${escapeHtml(item.id)}"`
      : `data-unequip="${escapeHtml(entry.slotId)}"`;

    li.innerHTML =
      `<span class="equipment-row__icon" aria-hidden="true">${iconHtml}</span>` +
      `<span class="equipment-row__body">` +
      `<span class="equipment-row__title">${escapeHtml(item.name)}</span>` +
      `<span class="equipment-row__type">${escapeHtml(entry.slotLabel || "")}</span>` +
      `<span class="equipment-row__desc">${escapeHtml(item.description || "")}</span>` +
      `</span>` +
      `<button class="equipment-row__action" ${actionData}>${actionLabel}</button>`;

    const img = li.querySelector(".equipment-row__icon-img");
    if (img) {
      img.onerror = () => { img.parentElement.textContent = item.icon || "◆"; };
    }

    const btn = li.querySelector(".equipment-row__action");
    if (btn) {
      btn.addEventListener("click", () => {
        if (action === "equip") {
          getHandlers().onCommand("equip:" + item.id);
        } else {
          getHandlers().onCommand("unequip:" + entry.slotId);
        }
      });
    }

    return li;
  }

  /* ---------- полоски и характеристики ---------- */

  function buildBars(bars) {
    const wrap = document.createElement("div");
    wrap.className = "character-bars";
    bars.forEach(bar => {
      const row = document.createElement("div");
      row.className = "char-bar char-bar--" + bar.color;
      if (bar.level && bar.level !== "normal") {
        row.classList.add("char-bar--" + bar.level);
      }
      if (bar.tooltip) {
        row.title = bar.tooltip;
        row.classList.add("char-bar--with-tooltip");
      }

      const label = document.createElement("div");
      label.className = "char-bar__label";
      label.textContent = bar.label;

      const track = document.createElement("div");
      track.className = "char-bar__track";
      const fill = document.createElement("div");
      fill.className = "char-bar__fill";
      const pct = Math.max(0, Math.min(100, (Number(bar.value) / Math.max(1, Number(bar.max))) * 100));
      fill.style.width = pct + "%";
      track.appendChild(fill);

      const value = document.createElement("div");
      value.className = "char-bar__value";
      value.textContent = `${Math.round(Number(bar.value) || 0)}/${bar.max}`;

      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(value);
      wrap.appendChild(row);
    });
    return wrap;
  }

  function buildBarGroup(heading, bars) {
    const wrap = document.createElement("div");
    wrap.className = "character-group";

    const h = document.createElement("div");
    h.className = "character-group__heading";
    h.textContent = heading;
    wrap.appendChild(h);

    wrap.appendChild(buildBars(bars));
    return wrap;
  }

  function buildStats(stats) {
    const wrap = document.createElement("div");
    wrap.className = "character-stats";

    const list = document.createElement("div");
    list.className = "character-stats__list";

    stats.forEach(stat => {
      const row = document.createElement("div");
      row.className = "character-stat";
      if (stat.description) {
        row.title = stat.description;
        row.classList.add("character-stat--with-tooltip");
      }

      const icon = document.createElement("span");
      icon.className = "character-stat__icon";
      icon.textContent = stat.icon || "•";
      icon.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.className = "character-stat__label";
      label.textContent = stat.label;

      const value = document.createElement("span");
      value.className = "character-stat__value";
      value.textContent = String(stat.value);

      row.appendChild(icon);
      row.appendChild(label);
      row.appendChild(value);
      list.appendChild(row);
    });

    wrap.appendChild(list);
    return wrap;
  }

  /* ---------- экспорт ---------- */

  Object.assign(UI, {
    renderSide,
    renderTabs,
    renderInventory,
    renderQuests,
    renderCharacterPanel
  });
})();
