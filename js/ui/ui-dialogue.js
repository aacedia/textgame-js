/*
  UI — диалог с NPC.
  Регистрирует в window.UI:
    UI.renderDialogue(dialogue)

  dialogue: {
    text,
    choices: [{ text, index, icon?, iconImage? }],
    npc: { name, status?, showRelation?, avatar, avatarAlt },
    relationship: { value, max, pct }
  } | null

  Если dialogue === null — диалог закрывается.
  Кнопки выбора шлют onCommand("dialogue:choose:<index>").

  Шапка диалога: аватар, имя, статус (если задан), отношение.
  Если npc.showRelation === false — блок отношения (подпись + шкала)
  скрывается через hidden.

  Подключается после ui-core.js.
*/
(() => {
    "use strict";

    const UI = window.UI;
    if (!UI) { console.error("ui-dialogue.js: window.UI не найден."); return; }

    const { $, getHandlers } = UI;

    function renderDialogue(dialogue) {
        const dlg = $("dialogue-dialog");
        const body = $("dialogue-body");
        const actions = $("dialogue-actions");
        const nameEl = $("dialogue-name");
        const statusEl = $("dialogue-status");
        const avatarWrap = $("dialogue-avatar");
        const avatarImg = $("dialogue-avatar-img");
        const relationValue = $("dialogue-relation-value");
        const relationFill = $("dialogue-relation-fill");
        const relationEl = dlg ? dlg.querySelector(".dialogue-relation") : null;
        if (!dlg || !body || !actions) return;

        if (!dialogue) {
            if (dlg.open) dlg.close();
            return;
        }

        // Шапка с аватаром, именем, статусом и отношением.
        if (dialogue.npc) {
            if (nameEl) nameEl.textContent = dialogue.npc.name || "";

            // Статус NPC: показываем, если задан, иначе скрываем.
            if (statusEl) {
                const status = dialogue.npc.status || "";
                if (status) {
                    statusEl.textContent = status;
                    statusEl.hidden = false;
                } else {
                    statusEl.textContent = "";
                    statusEl.hidden = true;
                }
            }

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

            // Отношение: показываем, если NPC не помечен showRelation: false.
            const showRelation = dialogue.npc.showRelation !== false;
            if (relationEl) {
                relationEl.hidden = !showRelation;
            }
            if (showRelation) {
                if (relationValue && dialogue.relationship) {
                    relationValue.textContent = `${dialogue.relationship.value}/${dialogue.relationship.max}`;
                }
                if (relationFill && dialogue.relationship) {
                    relationFill.style.width = dialogue.relationship.pct + "%";
                }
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
                getHandlers().onCommand("dialogue:choose:" + choice.index);
            });
            actions.appendChild(b);
        });

        if (!dlg.open) dlg.showModal();
    }

    Object.assign(UI, { renderDialogue });
})();