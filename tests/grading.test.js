const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadGrading() {
    const context = {
        console: { warn() { }, error() { } },
        Date,
        Math,
        JSON
    };
    context.window = context;

    const GAME_DATA = {
        needsMax: 100,
        healthMax: 100,
        moodMax: 100,
        needsRates: { hunger: 0, thirst: 0, fatigue: 0 },
        damagePerHour: 0,
        locations: {},
        items: {},
        gradeClass: {
            base: 3,
            knowledgeStep: 50,
            minGrade: 1,
            maxGrade: 5,
            rewardByGrade: { 5: 200, 4: 100, 3: 50, 2: 50, 1: 50, default: 0 },
            rewardVariable: "pendingStipend",
            message: "Оценка: {grade}. Накопленная стипендия: +{reward} ¥."
        }
    };
    context.GAME_DATA = GAME_DATA;

    vm.createContext(context);
    for (const file of [
        'js/rules/rules.js',
        'js/rules/rules-effects.js',
        'js/mechanics/grading.js'
    ]) {
        const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        vm.runInContext(source, context, { filename: file });
    }
    return { Rules: context.Rules, GAME_DATA };
}

function makeState(overrides = {}) {
    return {
        location: 'home',
        inventory: [],
        flags: {},
        sleeping: false,
        gameOver: false,
        variables: {
            minutes: 600,
            day: 1,
            knowledge: 0,
            lastGrade: 0,
            pendingStipend: 0,
            ...overrides
        }
    };
}

test('gradeClass counts grade from knowledge and rewards into pendingStipend', () => {
    const { Rules, GAME_DATA } = loadGrading();
    const result = Rules.applyEffect(
        { type: 'gradeClass' },
        makeState({ knowledge: 100, pendingStipend: 0 }),
        GAME_DATA
    );
    // knowledge=100, base=3, step=50 → grade = 3 + 2 = 5; reward = 200.
    assert.equal(result.state.variables.lastGrade, 5);
    assert.equal(result.state.variables.knowledge, 0);
    assert.equal(result.state.variables.pendingStipend, 200);
    assert.ok(result.messages.some(m => /Оценка: 5/.test(m.text)));
});

test('gradeClass clamps grade to min/max and uses default reward', () => {
    const { Rules, GAME_DATA } = loadGrading();
    const result = Rules.applyEffect(
        { type: 'gradeClass' },
        makeState({ knowledge: 0 }),
        GAME_DATA
    );
    // knowledge=0 → grade = 3; reward = 50.
    assert.equal(result.state.variables.lastGrade, 3);
    assert.equal(result.state.variables.pendingStipend, 50);
});

test('gradeClass reads rewardVariable from config', () => {
    const { Rules, GAME_DATA } = loadGrading();
    const result = Rules.applyEffect(
        { type: 'gradeClass' },
        makeState({ knowledge: 250 }), // grade = 5, reward = 200
        GAME_DATA
    );
    assert.equal(result.state.variables.pendingStipend, 200);
});

test('gradeClass respects custom rewardVariable', () => {
    const { Rules, GAME_DATA } = loadGrading();
    // Подменяем конфиг: награда идёт в другую переменную.
    const custom = {
        ...GAME_DATA,
        gradeClass: {
            ...GAME_DATA.gradeClass,
            rewardVariable: "experience",
            message: "Оценка: {grade}. Опыт: +{reward} XP."
        }
    };
    const result = Rules.applyEffect(
        { type: 'gradeClass' },
        makeState({ knowledge: 100, experience: 0 }),
        custom
    );
    assert.equal(result.state.variables.lastGrade, 5);
    assert.equal(result.state.variables.experience, 200);
    assert.equal(result.state.variables.pendingStipend, 0);
    assert.ok(result.messages.some(m => /Оценка: 5/.test(m.text) && /Опыт: \+200 XP/.test(m.text)));
});