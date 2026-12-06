/*
  Сборка view-модели диалога с NPC.
  Регистрирует в window.Game:
    Game.buildDialogueVM()

  Зависит от:
    window.GAME_DATA — dialogues (узлы), character.npcs (имя/аватар/статус NPC,
                       флаг showRelation);
    window.Rules     — checkCondition (фильтр вариантов по условиям);
    Game.getState    — dialogue { id, nodeId }, variables (relationship_<npcId>).

  Возвращает null, если диалог не открыт или данные не найдены.
  Приватная утилита interpolate(text, state) подставляет {varName}.

  Подключается после game-state.js,
  до game-viewmodel.js (там buildViewModel вызывает Game.buildDialogueVM).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    const Rules = window.Rules;
    if (!GAME_DATA) { console.error("game-viewmodel-dialogue.js: window.GAME_DATA не найден."); return; }
    if (!Rules) { console.error("game-viewmodel-dialogue.js: window.Rules не найден."); return; }

    // Подставляет {varName} из state.variables в строку.
    function interpolate(text, state) {
        return String(text).replace(/\{(\w+)\}/g, (_, key) => {
            const v = state.variables[key];
            return v != null ? String(v) : `{${key}}`;
        });
    }

    function buildDialogueVM() {
        const state = Game.getState();
        if (!state.dialogue) return null;

        const dlg = (GAME_DATA.dialogues || {})[state.dialogue.id];
        if (!dlg) return null;
        const node = dlg.nodes[state.dialogue.nodeId];
        if (!node) return null;

        const choices = (node.choices || [])
            .map((c, i) => ({
                ...c,
                index: i,
                iconImage: c.iconImage || "",
                icon: c.icon || ""
            }))
            .filter(c => !c.condition || Rules.checkCondition(c.condition, state, GAME_DATA));

        const npcId = dlg.npc || state.dialogue.id;
        const npc = (GAME_DATA.character && GAME_DATA.character.npcs && GAME_DATA.character.npcs[npcId]) || {};
        const relationRaw = Number(state.variables[`relationship_${npcId}`]) || 0;
        const relationMax = 100;
        const relationPct = Math.max(0, Math.min(100, (relationRaw / relationMax) * 100));

        return {
            text: interpolate(node.text || "", state),
            choices,
            npc: {
                name: npc.name || npcId,
                status: npc.status || "",
                showRelation: npc.showRelation !== false,
                avatar: npc.avatar || "",
                avatarAlt: npc.avatarAlt || npc.name || "NPC"
            },
            relationship: {
                value: relationRaw,
                max: relationMax,
                pct: relationPct
            }
        };
    }

    Object.assign(window.Game, { buildDialogueVM });
})();