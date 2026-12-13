import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { Chase } from '../src/portfolio-game/chase.ts';
import { exhibits } from '../src/portfolio-game/content.ts';
import { canStandAt, loadWorld, nearRect } from '../src/portfolio-game/model.ts';

const start = { x: 60, y: 164, facing: 'right' };

test('echoes replay positions and facing between samples without cutting corners', () => {
  const game = new Chase(start);
  game.update(500, { ...start, x: 120 }, false);
  game.update(1049, { x: 120, y: 230, facing: 'down' }, false);
  assert.deepEqual(game.echoes, []);
  game.update(1050, { x: 120, y: 230, facing: 'down' }, false);
  assert.deepEqual(game.echoes, [start]);
  game.update(1300, { x: 120, y: 260, facing: 'down' }, false);
  assert.deepEqual(game.echoes, [{ ...start, x: 90 }]);
  game.update(1824.5, { x: 120, y: 320, facing: 'down' }, false);
  assert.deepEqual(game.echoes, [{ x: 120, y: 197, facing: 'down' }]);
  assert.equal(game.caught, false);
});

test('a newly spawned echo gives the player time to escape, then freezes a caught run', () => {
  const game = new Chase(start);
  game.update(1200, start, true);
  assert.equal(game.round, 1);
  assert.equal(game.caught, false);
  game.update(1400, start, true);
  assert.equal(game.caught, true);
  game.update(5000, { ...start, ...game.shard }, false);
  assert.deepEqual(game.shard, { x: 136, y: 218 });
  assert.deepEqual(game.echoes, [start]);
});

test('a reversal crossing between slow frames is still caught', () => {
  const game = new Chase(start);
  game.update(1000, { ...start, x: 180 }, false);
  game.update(1400, { ...start, x: 132, facing: 'left' }, false);
  assert.equal(game.caught, false);
  game.update(1650, { ...start, x: 102, facing: 'left' }, false);
  assert.equal(game.caught, true);
});

test('walking a loop through the hallway can bank shards and keep all six echoes in play', async () => {
  const map = JSON.parse(await readFile(new URL('../src/portfolio-game/world/museum.tmj', import.meta.url), 'utf8'));
  const world = loadWorld(map, exhibits);
  const game = new Chase(start);
  const mirror = world.objects.find(object => object.exhibit?.id === 'linkedin');
  let now = 0;
  let { x, y } = start;
  function walk(tx, ty) {
    const duration = Math.hypot(x - tx, y - ty) / 0.12;
    const begin = now;
    while (now < begin + duration) {
      now = Math.min(now + 16, begin + duration);
      const t = (now - begin) / duration;
      const point = { x: x + (tx - x) * t, y: y + (ty - y) * t, facing: 'right' };
      assert.ok(canStandAt(point.x, point.y, world));
      game.update(now, point, nearRect(point.x, point.y, mirror.bodies[0], mirror.padding));
      assert.equal(game.caught, false, 'caught in round ' + game.round);
    }
    x = tx;
    y = ty;
  }
  for (let round = 1; round <= 8; round++) {
    const shard = game.shard;
    walk(148, 164);
    walk(148, shard.y);
    walk(shard.x, shard.y);
    assert.equal(game.shard, null);
    assert.equal(game.echoes.length, Math.min(round, 6));
    walk(shard.x, 340);
    walk(60, 340);
    walk(start.x, start.y);
    assert.equal(game.round, round + 1);
  }
});

test('a shard crossed during a slow frame counts and must be banked before the next one appears', () => {
  const game = new Chase(start);
  game.update(600, { ...start, x: 136 }, false);
  game.update(1300, { x: 136, y: 248, facing: 'down' }, false);
  assert.equal(game.shard, null);
  assert.equal(game.round, 1);
  game.update(1900, { ...start, y: 248, facing: 'left' }, false);
  game.update(2600, { ...start, facing: 'up' }, true);
  assert.equal(game.round, 2);
  game.update(2650, start, true);
  assert.equal(game.echoes.length, 2);
  assert.ok(game.shard);
  assert.equal(game.round, 2);
});
