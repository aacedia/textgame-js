/*
  Механика «стипендия» — специфична для этой игры.
  Регистрирует команду "stipend:claim" через движковый реестр команд:
    Game.registerCommand("stipend:claim", handler)

  Команда:
    "stipend:claim" — забрать накопленную стипендию, если >= порога.

  Конфиг (см. js/data/data.js):
    stipend: {
      threshold: 500,
      currency: "¥",
      title: "Стипендия",
      tooEarlyText: "Пока рано. Минимум для получения — {threshold} {currency}. Накоплено: {pending} {currency}."
    }

  В фэнтези-игре этот файл не подключается — команда "stipend:claim"
  просто не существует (если её нет в диалогах, она и не вызывается).

  Зависит от:
    window.Game      — getState, patchState, pushLog, setInfo, render, registerCommand;
    window.GAME_DATA — stipend (конфиг);
    window.UI        — showDialog.

  Подключается после game-commands.js (там определяется registerCommand).
*/
(() => {
    "use strict";

    const Game = window.Game;
    const GAME_DATA = window.GAME_DATA;
    const UI = window.UI;
    if (!Game) { console.error("mechanics/stipend.js: window.Game не найден."); return; }
    if (!GAME_DATA) { console.error("mechanics/stipend.js: window.GAME_DATA не найден."); return; }
    if (!UI) { console.error("mechanics/stipend.js: window.UI не найден."); return; }

    if (typeof Game.registerCommand !== "function") {
        console.error("mechanics/stipend.js: Game.registerCommand не найден — подключите game-commands.js раньше.");
        return;
    }

    function claimStipend() {
        const state = Game.getState();
        const pending = Number(state.variables.pendingStipend) || 0;

        const cfg = GAME_DATA.stipend || {};
        const threshold = Number(cfg.threshold ?? 500);
        const currency = String(cfg.currency || "¥");
        const title = String(cfg.title || "Стипендия");

        if (pending < threshold) {
            const template = String(
                cfg.tooEarlyText ||
                "Пока рано. Минимум для получения — {threshold} {currency}. Накоплено: {pending} {currency}."
            );
            const text = template
                .replace(/\{threshold\}/g, String(threshold))
                .replace(/\{pending\}/g, String(pending))
                .replace(/\{currency\}/g, currency);

            UI.showDialog(title, text, [{ label: "Понятно", primary: true }]);
            return;
        }

        Game.patchState({
            variables: {
                ...state.variables,
                money: (Number(state.variables.money) || 0) + pending,
                pendingStipend: 0
            }
        });
        Game.pushLog([`Стипендия: +${pending} ${currency}`]);
        Game.setInfo([{ kind: "text", text: `Вы получили накопленную стипендию: ${pending} ${currency}.` }]);
        Game.render();
        UI.showDialog(
            title,
            `Вы получили ${pending} ${currency}.`,
            [{ label: "Спасибо", primary: true }]
        );
    }

    Game.registerCommand("stipend:claim", claimStipend);
})();