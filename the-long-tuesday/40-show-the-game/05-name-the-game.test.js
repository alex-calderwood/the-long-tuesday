import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAME_NAME } from './05-name-the-game.js';

test('the game has one name, a plain non-empty string', () => {
  assert.equal(typeof GAME_NAME, 'string');
  assert.ok(GAME_NAME.trim().length > 0);
});
