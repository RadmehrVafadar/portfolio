import type { Direction } from './input.ts';

type Position = { x: number; y: number };
export type Point = Position & { facing: Direction };
type Sample = Point & { time: number };

const delays = [1050, 1600, 2150, 2700, 3250, 3800];
const grace = 300;
const shards = [
  { x: 136, y: 218 }, { x: 88, y: 266 }, { x: 144, y: 250 },
  { x: 64, y: 294 }, { x: 112, y: 196 }, { x: 136, y: 290 },
];

function interpolate(from: Sample, to: Sample, time: number): Point {
  const t = from.time === to.time ? 1 : (time - from.time) / (to.time - from.time);
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    facing: t === 0 ? from.facing : to.facing,
  };
}

// Closest approach during a frame, in the target's moving coordinate system.
function touches(a: Position, b: Position, start: Position, end: Position, radius: number) {
  const x = a.x - start.x, y = a.y - start.y;
  const dx = b.x - end.x - x, dy = b.y - end.y - y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared ? Math.min(1, Math.max(0, -(x * dx + y * dy) / lengthSquared)) : 0;
  return Math.hypot(x + t * dx, y + t * dy) <= radius;
}

export class Chase {
  round = 1;
  caught = false;
  shard: Position | null = shards[0];
  readonly echoes: Point[] = [];
  private readonly trail: Sample[];
  private readonly spawned = [delays[0]];

  constructor(origin: Point) {
    this.trail = [{ ...origin, time: 0 }];
  }

  update(nowMs: number, player: Point, atMirror: boolean) {
    const previous = this.trail[this.trail.length - 1];
    if (this.caught || nowMs < previous.time) return;
    const current = { ...player, time: nowMs };
    if (nowMs === previous.time) this.trail.pop();
    this.trail.push(current);

    // Retain one sample just before the oldest replay time for interpolation.
    const cutoff = previous.time - delays[delays.length - 1];
    while (this.trail.length > 1 && this.trail[1].time <= cutoff) this.trail.shift();

    for (let i = 0; i < this.spawned.length; i++) {
      if (nowMs < this.spawned[i]) break;
      const delay = delays[i];
      const replay = nowMs - delay;
      let index = this.trail.length - 1;
      while (index > 0 && this.trail[index - 1].time > replay) index--;
      const echo = interpolate(this.trail[index - 1], this.trail[index], replay);
      this.echoes[i] = echo;

      // A slow frame can span a corner in the recorded path. Check each segment
      // separately so the echo cannot cut through furniture or skip the player.
      const liveFrom = Math.max(previous.time, this.spawned[i] + grace);
      let end = current, other = echo;
      while (index > 0 && end.time > liveFrom) {
        const from = this.trail[index - 1];
        const time = Math.max(liveFrom, from.time + delay);
        const start = { ...interpolate(previous, current, time), time };
        const earlier = interpolate(from, this.trail[index], time - delay);
        if (touches(start, end, earlier, other, 9)) this.caught = true;
        end = start;
        other = earlier;
        index--;
      }
    }

    if (this.caught) return;
    if (this.shard) {
      if (touches(previous, current, this.shard, this.shard, 12)) this.shard = null;
    } else if (atMirror) {
      this.round++;
      this.shard = shards[(this.round - 1) % shards.length];
      if (this.spawned.length < delays.length) {
        this.spawned.push(Math.max(nowMs, delays[this.spawned.length]));
      }
    }
  }
}
