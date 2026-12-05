/*
  UI — ядро. Базовые утилиты, инициализация, диспетчер рендера.
  Публикует window.UI с общими методами и вызывает соседние модули
  (ui-side.js, ui-controls.js) через тот же объект UI.

  Этот файл подключается первым среди ui-*.js, ui.js — последним.

  Публичный API:
    UI.init({ onAction, onCommand })
    UI.render(viewModel)
    UI.showDialog(title, body, buttons)
    UI.escapeHtml(value)
    UI.$(id)
    UI.getHandlers()
    UI.applyTheme(theme)
    UI.openSettingsDialog()
    UI.closeSettingsDialog()

  viewModel:
    {
      status: { day, time, money, date, timeOfDay, timeIcon },
      location: { name, notice?, description[], image?, imageAlt?, imageCaption? },
      info: { visible, entries: [{ kind: "text" | "image", ... }] },
      actions: [{ id, label, hint, available, unavailableReason?, accent?, recent?, count?, type?, choices? }],
      log: [ "строка", ... ],
      logOpen: boolean,
      side: { activeTab, tabs: [{ id, label }], content: { type, ... }, character: {...} },
      controlsOpen: boolean,
      gameOver: boolean,
      dialogue: { text, choices: [{ text, index }] } | null
    }
*/
window.UI = (() => {
  "use strict";

  const $ = id => document.getElementById(id);

  let handlers = { onAction: () => { }, onCommand: () => { } };

  /* ---------- инициализация ---------- */

  function init(opts) {
    handlers = Object.assign(handlers, opts || {});

    // Тема применяется до всего остального, чтобы не было мигания.
    const savedTheme = (window.Settings && typeof window.Settings.get === "function")
      ? window.Settings.get("theme")
      : "dark";
    applyTheme(savedTheme === "light" ? "light" : "dark");

    // Кнопки панели «Управление»: сохранить, загрузить, экспорт, импорт,
    // справка, чит-код, настройки, тема, выход в меню.
    document.querySelectorAll("[data-command]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cmd = btn.dataset.command;
        if (cmd === "cheat") {
          openCheatDialog();
        } else if (cmd === "import") {
          // Импорт из файла: кликаем по скрытому input.
          // Если input отсутствует — падаем обратно на команду.
          const input = $("import-file-input");
          if (input) {
            input.click();
          } else {
            handlers.onCommand(cmd);
          }
        } else if (cmd === "settings") {
          // Настройки игры: чисто UI-диалог, состояние игры трогает
          // только через Game.applySettings (если он есть).
          openSettingsDialog();
        } else {
          handlers.onCommand(cmd);
        }
      });
    });

    // Импорт из файла: change на скрытом input.
    const importInput = $("import-file-input");
    if (importInput) {
      importInput.addEventListener("change", () => {
        const file = importInput.files && importInput.files[0];
        // Сброс, чтобы можно было выбрать тот же файл снова.
        importInput.value = "";
        if (!file) return;
        if (typeof Game !== "undefined" && typeof Game.importSaveFromFile === "function") {
          Game.importSaveFromFile(file);
        } else {
          console.warn("ui-core.js: Game.importSaveFromFile не найден.");
        }
      });
    }

    // Заголовок «Управление» — сворачивание/разворачивание.
    const controlsToggle = $("controls-toggle");
    if (controlsToggle) {
      controlsToggle.addEventListener("click", () => handlers.onCommand("controls:toggle"));
    }

    // Заголовок «История событий» — сворачивание/разворачивание.
    const logToggle = $("log-toggle");
    if (logToggle) {
      logToggle.addEventListener("click", () => handlers.onCommand("log:toggle"));
    }

    // Кнопка в оверлее «Игра окончена» — ведёт в главное меню.
    const gameOverRestart = $("game-over-restart");
    if (gameOverRestart) {
      gameOverRestart.addEventListener("click", () => handlers.onCommand("menu"));
    }

    // Закрытие диалога с NPC по Esc: сообщаем наружу.
    const dlg = $("dialogue-dialog");
    if (dlg) {
      dlg.addEventListener("close", () => handlers.onCommand("dialogue:close"));
    }

    // Закрытие диалога настроек по Esc: просто закрываем (без побочных эффектов).
    const settingsDlg = $("settings-dialog");
    if (settingsDlg) {
      settingsDlg.addEventListener("close", () => {
        // Настройки уже применены в onchange/oninput; здесь только страховка.
      });
    }

    // Делегируем инициализацию соседним модулям, если они есть.
    if (typeof UI.initSide === "function") UI.initSide(handlers);
    if (typeof UI.initControls === "function") UI.initControls(handlers);
  }

  function getHandlers() { return handlers; }

  /* ---------- тема ---------- */

  function applyTheme(theme) {
    if (theme === "light") {
      document.documentElement.dataset.theme = "light";
    } else {
      delete document.documentElement.dataset.theme;
    }
  }

  /* ---------- настройки игры ---------- */

  /* ---------- настройки игры ---------- */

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
      applyTheme(settings.theme);
    }
    if (typeof Game !== "undefined" && typeof Game.applySettings === "function") {
      try { Game.applySettings(settings); } catch (e) { console.warn(e); }
    }
  }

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

  function openSettingsDialog() {
    const dlg = $("settings-dialog");
    const body = $("settings-body");
    if (!dlg || !body) {
      console.warn("ui-core.js: #settings-dialog / #settings-body не найдены.");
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

  /* ---------- утилиты ---------- */

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[c]);
  }

  /* ---------- главный рендер ---------- */

  function render(vm) {
    renderStatus(vm.status);
    renderLocation(vm.location);
    renderInfo(vm.info);
    renderActions(vm.actions);
    renderLog(vm.log, vm.logOpen);
    if (typeof UI.renderCharacterPanel === "function") UI.renderCharacterPanel(vm.side.character);
    if (typeof UI.renderSide === "function") UI.renderSide(vm.side);
    if (typeof UI.renderControls === "function") UI.renderControls(vm.controlsOpen);
    renderGameOver(vm.gameOver);
    renderDialogue(vm.dialogue);
  }

  /* ---------- статус ---------- */

  function renderStatus(status) {
    const root = $("actions-status");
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

  /* ---------- локация ---------- */

  function renderLocation(loc) {
    $("location-name").textContent = loc.name;

    // --- Иконки выживания в шапке локации ---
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
              handlers.onAction(part.link.action);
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

  /* ---------- информация ---------- */

  function renderInfo(info) {
    const panel = $("info-panel");
    const list = $("info-list");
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

  /* ---------- действия ---------- */

  // Диалог выбора (например, длительность сна).
  // action: { id, label, choices: [{ label, minutes }] }
  function openChoice(action) {
    const dialog = $("dialog");
    if (!dialog) {
      console.warn("ui-core.js: #dialog не найден.");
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
        handlers.onAction(action.id + ":" + choice.minutes);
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

  function renderActions(actions) {
    const root = $("actions");
    root.replaceChildren();
    actions.forEach(action => {
      const button = document.createElement("button");

      // Кнопка «назад»: компактная, на всю ширину, без описания.
      if (action.type === "back") {
        button.className = "action action--back";
        button.disabled = !action.available;
        button.innerHTML = `<span class="action-title">${escapeHtml(action.label)}</span>`;
        button.title = action.label;
        if (action.available) {
          button.addEventListener("click", () => handlers.onAction(action.id));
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
            handlers.onAction(action.id);
          }
        });
      }

      root.appendChild(button);
    });
  }

  /* ---------- история событий ---------- */

  function renderLog(entries, open) {
    const toggle = $("log-toggle");
    const body = $("log-body");
    if (toggle && body) {
      const isOpen = !!open;
      toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      body.hidden = !isOpen;
    }

    const root = $("log");
    if (!root) return;
    root.replaceChildren();
    entries.slice(0, 10).forEach(entry => {
      const div = document.createElement("div");
      div.className = "logentry";
      div.textContent = entry;
      root.appendChild(div);
    });
  }

  /* ---------- «Игра окончена» ---------- */

  function renderGameOver(active) {
    const root = $("game-over");
    if (!root) return;
    root.hidden = !active;
  }

  /* ---------- диалог с NPC ---------- */

  function renderDialogue(dialogue) {
    const dlg = $("dialogue-dialog");
    const body = $("dialogue-body");
    const actions = $("dialogue-actions");
    const nameEl = $("dialogue-name");
    const avatarWrap = $("dialogue-avatar");
    const avatarImg = $("dialogue-avatar-img");
    const relationValue = $("dialogue-relation-value");
    const relationFill = $("dialogue-relation-fill");
    if (!dlg || !body || !actions) return;

    if (!dialogue) {
      if (dlg.open) dlg.close();
      return;
    }

    // Шапка с аватаром и отношением.
    if (dialogue.npc) {
      if (nameEl) nameEl.textContent = dialogue.npc.name || "";

      if (avatarWrap && avatarImg) {
        const src = dialogue.npc.avatar || "";
        const alt = dialogue.npc.avatarAlt || dialogue.npc.name || "";

        if (!src) {
          avatarImg.removeAttribute("src");
          avatarImg.alt = "";
          avatarImg.style.display = "none";
          avatarImg.dataset.loaded = "";
          avatarWrap.classList.add("dialogue-avatar--empty");
          avatarWrap.replaceChildren(document.createTextNode("?"));
        } else {
          avatarWrap.classList.remove("dialogue-avatar--empty");

          // Если это тот же аватар и он уже показан — не мигаем.
          const alreadyShown =
            avatarImg.getAttribute("src") === src &&
            avatarImg.style.display !== "none" &&
            avatarImg.dataset.loaded === "1";

          if (!alreadyShown) {
            // Показываем заглушку, пока грузится настоящий аватар.
            const placeholder = document.createElement("img");
            placeholder.className = "dialogue-avatar__loading";
            placeholder.src = "assets/images/ui/loading.gif";
            placeholder.alt = "";
            avatarWrap.replaceChildren(placeholder);

            const loader = new Image();
            loader.onload = () => {
              // Диалог мог уже смениться/закрыться — проверяем актуальность.
              const state = Game.getState();
              const cur = state.dialogue;
              if (!cur) return;
              const curData = (window.GAME_DATA.dialogues || {})[cur.id];
              const curNpcId = curData && curData.npc ? curData.npc : cur.id;
              const curNpc = window.GAME_DATA.character &&
                window.GAME_DATA.character.npcs &&
                window.GAME_DATA.character.npcs[curNpcId];
              if (!curNpc || curNpc.avatar !== src) return;

              avatarImg.src = src;
              avatarImg.alt = alt;
              avatarImg.style.display = "";
              avatarImg.dataset.loaded = "1";
              avatarWrap.classList.remove("dialogue-avatar--empty");
              avatarWrap.replaceChildren(avatarImg);
            };
            loader.onerror = () => {
              avatarImg.removeAttribute("src");
              avatarImg.alt = "";
              avatarImg.style.display = "none";
              avatarImg.dataset.loaded = "";
              avatarWrap.classList.add("dialogue-avatar--empty");
              avatarWrap.replaceChildren(document.createTextNode("?"));
            };
            loader.src = src;
          } else {
            avatarImg.alt = alt;
          }
        }
      }

      if (relationValue && dialogue.relationship) {
        relationValue.textContent = `${dialogue.relationship.value}/${dialogue.relationship.max}`;
      }
      if (relationFill && dialogue.relationship) {
        relationFill.style.width = dialogue.relationship.pct + "%";
      }
    }

    body.textContent = dialogue.text || "";
    actions.replaceChildren();
    (dialogue.choices || []).forEach(choice => {
      const b = document.createElement("button");
      b.className = "dialogue-choice";
      if (choice.iconImage) {
        const img = document.createElement("img");
        img.className = "dialogue-choice__icon";
        img.src = choice.iconImage;
        img.alt = "";
        img.onerror = () => img.remove();
        b.appendChild(img);
      } else if (choice.icon) {
        const span = document.createElement("span");
        span.className = "dialogue-choice__icon-emoji";
        span.textContent = choice.icon;
        b.appendChild(span);
      }
      const label = document.createElement("span");
      label.className = "dialogue-choice__label";
      label.textContent = choice.text;
      b.appendChild(label);
      b.addEventListener("click", () => {
        handlers.onCommand("dialogue:choose:" + choice.index);
      });
      actions.appendChild(b);
    });

    if (!dlg.open) dlg.showModal();
  }

  /* ---------- диалог общего назначения ---------- */

  // Экранирует HTML, затем разворачивает **жирный** в <b>.
  function formatDialogText(text) {
    const escaped = escapeHtml(String(text || ""));
    return escaped.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }

  // body: string | string[] — строка (один абзац) или массив абзацев.
  // Поддерживает **жирный** через двойные звёздочки.
  // buttons: [{ label, primary?, action? }]
  function showDialog(title, body, buttons) {
    const dialog = $("dialog");
    const titleEl = $("dialog-title");
    const bodyEl = $("dialog-body");
    const actionsEl = $("dialog-actions");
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
    const dialog = $("cheat-dialog");
    const input = $("cheat-input");
    const apply = $("cheat-apply");
    const cancel = $("cheat-cancel");
    if (!dialog || !input || !apply || !cancel) return;

    input.value = "";

    let submitted = false;
    const onSubmit = () => {
      if (submitted) return;
      submitted = true;
      const command = input.value.trim();
      dialog.close();
      if (command) {
        setTimeout(() => handlers.onCommand("cheat:apply:" + command), 0);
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

  /* ---------- экспорт ---------- */

  return {
    init,
    render,
    showDialog,
    escapeHtml,
    $,
    getHandlers,
    applyTheme,
    openSettingsDialog,
    closeSettingsDialog
  };
})();
