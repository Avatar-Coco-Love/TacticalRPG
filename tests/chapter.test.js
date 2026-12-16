// § Chapter flow (src/core/chapter.js, D-017).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../story/chapters.js';
import { createRun, currentStep, upcomingBattle, battleNumber, battleSeed, finishStep } from '../src/core/chapter.js';

const first = Object.values(CHAPTERS)[0];
const allSteps = Object.values(CHAPTERS).flatMap((c) => c.steps);

test('a run starts at the first step of the first chapter', () => {
  const run = createRun(5);
  assert.deepEqual(run, { seed: 5, chapterId: first.id, step: 0, attempt: 0, done: false });
  assert.deepEqual(currentStep(run), first.steps[0]);
});

test('winning every battle walks every step once, then the run is done', () => {
  const run = createRun(1);
  const seen = [];
  let guard = 0;
  while (currentStep(run) && guard++ < 100) {
    seen.push(currentStep(run));
    finishStep(run, 'win');
  }
  assert.deepEqual(seen, allSteps);
  assert.equal(run.done, true);
  assert.equal(currentStep(run), null);
  assert.equal(finishStep(run, 'win'), 'done');
});

test('losing a battle keeps the step, with a new seed for the next try', () => {
  const run = createRun(1, 'battle-2');
  const before = battleSeed(run);
  assert.equal(finishStep(run, 'lose'), 'retry');
  assert.equal(currentStep(run).battle, 'battle-2');
  assert.notEqual(battleSeed(run), before);
  assert.equal(finishStep(run, 'win'), 'next');
  assert.equal(run.attempt, 0);
});

test('battle seeds differ per battle and repeat for the same run seed', () => {
  const a = createRun(9, 'battle-1');
  const b = createRun(9, 'battle-2');
  assert.notEqual(battleSeed(a), battleSeed(b));
  assert.equal(battleSeed(createRun(9, 'battle-1')), battleSeed(a));
});

test('battle numbers and the upcoming battle', () => {
  const run = createRun(1);
  const total = first.steps.filter((s) => s.battle).length;
  const firstBattle = first.steps.find((s) => s.battle).battle;
  assert.equal(upcomingBattle(run), firstBattle);
  const r2 = createRun(1, firstBattle);
  assert.deepEqual(battleNumber(r2), { n: 1, of: total });
});

test('starting at a battle nobody plays is an error', () => {
  assert.throws(() => createRun(1, 'no-such-battle'), /no-such-battle/);
});
