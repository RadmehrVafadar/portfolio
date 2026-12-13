import type Phaser from 'phaser';
import { Chase } from './chase.ts';
import { MirrorArt } from './mirror-art.ts';
import { nearRect, type PlacedObject } from './model.ts';
import type { Direction, HeldInput } from './input.ts';

const recordKey = 'museum-mirror-best';

export class MirrorRun {
  private chase: Chase;
  private art: MirrorArt;
  private elapsed = 0;
  private best = 0;
  private running = false;
  private canvas: HTMLCanvasElement;
  private strip = document.querySelector<HTMLElement>('.chase-strip')!;
  private objective = this.strip.querySelector<HTMLElement>('[role=status]')!;
  private arrow = this.strip.querySelector<HTMLElement>('.compass')!;
  private score = this.strip.querySelector<HTMLElement>('.score')!;
  private retry = this.strip.querySelector<HTMLButtonElement>('.retry')!;
  private controls = new AbortController();
  private origin;

  constructor(scene: Phaser.Scene, private mirror: PlacedObject, private player: Phaser.Physics.Arcade.Sprite,
    private input: HeldInput, exit: () => void) {
    this.canvas = scene.game.canvas;
    const base = mirror.bodies[0];
    this.origin = { x: base.x + base.width + 12, y: base.y + base.height / 2, facing: 'right' as const };
    this.chase = new Chase(this.origin);
    this.art = new MirrorArt(scene, mirror);
    try { this.best = Number(localStorage.getItem(recordKey)) || 0; } catch { /* Session only. */ }
    const options = { signal: this.controls.signal };
    this.retry.addEventListener('click', () => this.restart(), options);
    this.strip.querySelector('.leave')!.addEventListener('click', exit, options);
    this.strip.hidden = false;
    this.reset();
    // A drag on the hallway supplies the same four directions on standalone touchscreens.
    let anchor: { id: number; x: number; y: number } | undefined;
    this.canvas.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      this.canvas.setPointerCapture(event.pointerId);
      anchor = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }, options);
    this.canvas.addEventListener('pointermove', event => {
      if (anchor?.id !== event.pointerId) return;
      const dx = event.clientX - anchor.x, dy = event.clientY - anchor.y;
      if (Math.hypot(dx, dy) < 8) this.input.release('drag');
      else this.input.press('drag', Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up');
    }, options);
    this.canvas.addEventListener('lostpointercapture', event => {
      if (anchor?.id !== event.pointerId) return;
      anchor = undefined;
      this.input.release('drag');
    }, options);
  }

  private reset() {
    this.elapsed = 0;
    this.running = false;
    this.player.setVelocity(0);
    this.player.body!.reset(this.origin.x, this.origin.y);
    this.input.clear();
    this.canvas.dataset.chase = 'ready';
    this.art.draw(this.chase, 0, this.player);
    this.retry.hidden = true;
    this.arrow.hidden = false;
    this.arrow.style.transform = 'rotate(36deg)';
    this.objective.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to move' : 'Move to start';
    this.score.textContent = 'Best ' + this.best;
  }

  restart() {
    if (!this.chase.caught) return;
    this.chase = new Chase(this.origin);
    this.reset();
  }

  get caught() { return this.chase.caught; }

  update(delta: number, facing: Direction) {
    if (this.caught) return;
    if (!this.running && !this.input.direction) return;
    this.running = true;
    const { x, y } = this.player;
    const base = this.mirror.bodies[0];
    this.elapsed += Math.min(delta, 250);
    this.chase.update(this.elapsed, { x, y, facing }, nearRect(x, y, base, this.mirror.padding));
    this.art.draw(this.chase, this.elapsed, this.player);
    const target = this.chase.shard ?? { x: base.x + base.width / 2, y: base.y };
    this.arrow.style.transform = 'rotate(' + Math.atan2(target.y - y, target.x - x) + 'rad)';
    const cleared = this.chase.round - 1;
    if (cleared > this.best) {
      this.best = cleared;
      try { localStorage.setItem(recordKey, String(cleared)); } catch { /* Session only. */ }
    }
    const objective = this.caught ? 'Caught!' : this.chase.shard ? 'Grab the shard' : 'Back to mirror';
    if (this.objective.textContent !== objective) {
      this.objective.textContent = objective;
      this.score.textContent = this.caught ? cleared + ' / Best ' + this.best : 'Round ' + this.chase.round;
      this.canvas.dataset.chase = this.caught ? 'caught' : 'running';
    }
    if (this.caught) {
      this.input.clear();
      this.player.setVelocity(0);
      this.retry.hidden = false;
      this.arrow.hidden = true;
    }
  }

  destroy() {
    this.controls.abort();
    this.input.clear();
    this.player.setVelocity(0);
    this.player.body!.reset(this.origin.x, this.origin.y);
    this.art.destroy();
    this.strip.hidden = true;
    delete this.canvas.dataset.chase;
  }
}
