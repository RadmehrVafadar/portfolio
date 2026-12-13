import type Phaser from 'phaser';
import type { Chase } from './chase.ts';

type Point = { x: number; y: number };
const rows = { up: 0, left: 9, down: 18, right: 27 };
const reflectionKey = 'mirror-visitor';

// Phaser's Canvas renderer ignores sprite tint. Recolour the visitor once,
// preserving all four walk cycles and adding a two-source-pixel rim of light.
function reflectionSheet(textures: Phaser.Textures.TextureManager) {
  if (textures.exists(reflectionKey)) return;
  const visitor = textures.get('visitor').getSourceImage() as HTMLImageElement;
  const { width, height } = visitor;
  const sheet = textures.createCanvas(reflectionKey, width, height)!;
  const ctx = sheet.context;
  ctx.drawImage(visitor, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  const rgba = pixels.data;
  const reflection = ctx.createImageData(width, height);
  const palette = [
    [8, 25, 59], [14, 80, 132], [6, 154, 199], [56, 228, 240], [169, 255, 255], [242, 255, 255],
  ];
  const rim = [99, 252, 255, 255];
  for (let i = 0; i < rgba.length; i += 4) {
    // Skip the visitor's translucent floor shadow. Keep the rim inside each frame.
    if (rgba[i + 3] < 255) continue;
    const x = (i / 4) % 64;
    const y = Math.floor(i / (width * 4)) % 64;
    if (x >= 2) reflection.data.set(rim, i - 8);
    if (x < 62) reflection.data.set(rim, i + 8);
    if (y >= 2) reflection.data.set(rim, i - width * 8);
    if (y < 62) reflection.data.set(rim, i + width * 8);
  }
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 255) continue;
    const light = (rgba[i] + 2 * rgba[i + 1] + rgba[i + 2]) / 4;
    reflection.data.set(palette[Math.min(5, Math.floor(light / 33))], i);
    reflection.data[i + 3] = 255;
  }
  ctx.putImageData(reflection, 0, 0);
  for (let i = 0; i < 36; i++) sheet.add(i, 0, i % 9 * 64, Math.floor(i / 9) * 64, 64, 64);
}

class Reflection {
  private body: Phaser.GameObjects.Image;
  private trail: Phaser.GameObjects.Image[];
  private sampled = -Infinity;

  constructor(scene: Phaser.Scene, reduced: boolean) {
    const sprite = () => scene.add.image(0, 0, reflectionKey, 18).setOrigin(.5, .875).setScale(.5).setVisible(false);
    this.trail = reduced ? [] : [.26, .12].map(alpha => sprite().setAlpha(alpha));
    this.body = sprite();
  }

  draw(x: number, y: number, facing: keyof typeof rows, time: number, alpha: number, depth = y + 3) {
    const body = this.body;
    if (time < this.sampled) {
      this.trail.forEach(image => image.setVisible(false));
      this.sampled = time;
    }
    if (time - this.sampled >= 48) {
      for (let i = this.trail.length - 1; i >= 0; i--) {
        const prev = i ? this.trail[i - 1] : body;
        this.trail[i].setPosition(prev.x, prev.y).setFrame(prev.frame.name).setDepth(prev.y)
          .setVisible(prev.visible && Math.hypot(x - prev.x, y - prev.y) > 2);
      }
      this.sampled = time;
    }
    const moving = x !== body.x || y !== body.y;
    const step = moving ? Math.floor(time / 100) % 4 * 2 + 1 : 0;
    body.setPosition(x, y).setFrame(rows[facing] + step).setDepth(depth).setAlpha(alpha).setVisible(true);
  }

  destroy() {
    this.body.destroy();
    this.trail.forEach(image => image.destroy());
  }
}

export class MirrorArt {
  private scene: Phaser.Scene;
  private mirror: Point;
  private echoes: Reflection[] = [];
  private glass: Phaser.GameObjects.Graphics;
  private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(scene: Phaser.Scene, mirror: Point) {
    this.scene = scene;
    this.mirror = mirror;
    reflectionSheet(scene.textures);
    this.glass = scene.add.graphics();
  }

  draw(chase: Chase, elapsedMs: number, player: Point) {
    const time = this.reduced ? 0 : elapsedMs;
    const mirror = this.mirror;
    const count = Math.max(1, chase.echoes.length);
    while (this.echoes.length < count) this.echoes.push(new Reflection(this.scene, this.reduced));
    while (this.echoes.length > count) this.echoes.pop()!.destroy();
    if (!chase.echoes.length) {
      // The first recorded position is the fixed start beside the mirror.
      const t = this.reduced ? 0 : Math.min(1, elapsedMs / 1050);
      this.echoes[0].draw(mirror.x + 16 + 24 * t, mirror.y + 34 + 10 * t,
        t < .2 ? 'down' : 'right', elapsedMs, .68 + .27 * t, mirror.y + 49);
    }
    chase.echoes.forEach((echo, i) => {
      const close = Math.hypot(echo.x - player.x, echo.y - player.y) < 12;
      this.echoes[i].draw(echo.x, echo.y, echo.facing, elapsedMs, close && !chase.caught ? .66 : .94);
    });

    const g = this.glass.clear();
    if (chase.caught) return;
    const pulse = Math.sin(time / 210);
    if (chase.shard) {
      const { x, y } = chase.shard;
      const top = y - 10 + Math.round(pulse * 1.5);
      g.setDepth(y + 1).fillStyle(0x220e22, .55).fillEllipse(x, y + 2, 11, 4);
      g.fillStyle(0x5ffbff, .16).fillCircle(x, top + 4, 10 + pulse);
      // Contiguous one-pixel rows give the shard sharp, asymmetric facets.
      for (let i = 0; i < 13; i++) {
        const half = i < 4 ? i + 1 : 5 - Math.floor((i - 3) / 2);
        g.fillStyle(0x071938).fillRect(x - half - 1, top + i - 1, 2 * half + 2, 3);
      }
      for (let i = 0; i < 13; i++) {
        const half = i < 4 ? i + 1 : 5 - Math.floor((i - 3) / 2);
        g.fillStyle(i < 4 ? 0xffffff : 0x54ffff).fillRect(x - half, top + i, half, 1);
        g.fillStyle(i < 4 ? 0x71ebff : 0x2089e6).fillRect(x, top + i, half, 1);
      }
      this.sparkle(x + 6, top + 1, pulse);
    } else {
      const x = mirror.x + 16, y = mirror.y + 21;
      g.setDepth(mirror.y + 49).fillStyle(0x59ffff, .18 + pulse * .09).fillEllipse(x, y, 29, 39);
      g.lineStyle(1, 0xabffff, .85).strokeEllipse(x, y, 21 + pulse * 2, 32 + pulse * 2);
      this.sparkle(x - 9, y + 8, pulse);
      this.sparkle(x + 7, y - 11, -pulse);
    }
  }

  private sparkle(x: number, y: number, pulse: number) {
    const r = 2 + Math.round(pulse);
    this.glass.fillStyle(0xffffff).fillRect(x - r, y, 2 * r + 1, 1).fillRect(x, y - r, 1, 2 * r + 1);
  }

  destroy() {
    this.echoes.forEach(echo => echo.destroy());
    this.echoes.length = 0;
    this.glass.destroy();
  }
}
