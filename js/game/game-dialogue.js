/*
  Диалоги NPC. Принимает индекс выбранного варианта и переводит
  state.dialogue на следующий узел (или закрывает диалог).

  Регистрирует в window.Game:
    Game.chooseDialogue(index)
    Game.closeDialogue()

  Подключается после game-state.js (использует Game.getState / setState / render)
  и после загрузки rules (Rules.checkCondition, Rules.applyEffects).
*/
window.Game = window.Game || {};

(() => {
    "use strict";

    const GAME_DATA = window.GAME_DATA;
    const Rules = window.Rules;
    if (!GAME_DATA) { console.error("game-dialogue.js: window.GAME_DATA не найден."); return; }
    if (!Rules) { console.error("game-dialogue.js: window.Rules не найден."); return; }

    // Выбор варианта в текущем узле диалога по индексу.
    function chooseDialogue(index) {
        const state = Game.getState();
        if (!state.dialogue) return;

        const dlg = (GAME_DATA.dialogues || {})[state.dialogue.id];
        if (!dlg) return;

        const node = dlg.nodes[state.dialogue.nodeId];
        if (!node || !Array.isArray(node.choices)) return;

        const choice = node.choices[index];
        if (!choice) return;

        // Условие выбора: если не выполнено — игнорируем клик.
        if (choice.condition && !Rules.checkCondition(choice.condition, state, GAME_DATA)) return;

        // Применяем эффекты выбора.
        let next = state;
        if (Array.isArray(choice.effects) && choice.effects.length) {
            const result = Rules.applyEffects(choice.effects, state, GAME_DATA);
            next = result.state;
        }

        // Команда-действие вместо перехода — закрываем диалог и вызываем onCommand.
        if (choice.command) {
            Game.setState({ ...next, dialogue: null });
            Game.render();
            Game.onCommand(choice.command);
            return;
        }

        if (choice.close) {
            Game.setState({ ...next, dialogue: null });
            Game.render();
            return;
        }

        if (choice.next && dlg.nodes[choice.next]) {
            Game.setState({ ...next, dialogue: { id: state.dialogue.id, nodeId: choice.next } });
            Game.render();
        }
    }

    function closeDialogue() {
        const state = Game.getState();
        if (!state.dialogue) return;
        Game.setState({ ...state, dialogue: null });
        Game.render();
    }

    Object.assign(window.Game, { chooseDialogue, closeDialogue });
})();