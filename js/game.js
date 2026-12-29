// "Hop": a one-button runner. The physics run on a fixed time step so the game
// behaves the same on fast and slow screens.
const STEP = 1 / 120;
const GROUND = 220;

export class Hop {
  constructor(canvas, onOver) {
    this.ctx = canvas.getContext('2d');
    this.onOver = onOver;
    this.reset();
    this.draw();
  }
  reset() {
    Object.assign(this, { y: GROUND, vy: 0, speed: 210, score: 0, gap: 420, blocks: [], owed: 0, frame: 0 });
  }
  start() {
    let last = performance.now();
    const loop = (now) => {
      this.owed += Math.min(0.1, (now - last) / 1000);
      last = now;
      while (this.owed >= STEP) {
        this.owed -= STEP;
        if (!this.update()) { this.draw(); this.onOver(); return; }
      }
      this.draw();
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.frame); }
  jump() { if (this.y >= GROUND) this.vy = -520; }
  update() {
    this.vy += 1500 * STEP;
    this.y = Math.min(GROUND, this.y + this.vy * STEP);
    this.speed += 3 * STEP;
    this.gap -= this.speed * STEP;
    if (this.gap <= 0) {
      this.blocks.push({ x: 660, h: 24 + Math.random() * 30, passed: false });
      this.gap = 300 + Math.random() * 220;
    }
    for (const b of this.blocks) {
      b.x -= this.speed * STEP;
      if (!b.passed && b.x < 60) { b.passed = true; this.score++; }
      if (b.x < 104 && b.x + 22 > 80 && this.y > GROUND - b.h) return false;
    }
    this.blocks = this.blocks.filter((b) => b.x > -30);
    return true;
  }
  draw() {
    const c = this.ctx;
    c.clearRect(0, 0, 640, 260);
    c.fillStyle = '#c8d0da';
    c.fillRect(0, GROUND, 640, 3);
    c.fillStyle = '#ffd23f';
    c.fillRect(80, this.y - 24, 24, 24);
    c.fillStyle = '#6f93ff';
    for (const b of this.blocks) c.fillRect(b.x, GROUND - b.h, 22, b.h);
    c.fillStyle = '#fff';
    c.font = '20px sans-serif';
    c.fillText(`Score ${this.score}`, 16, 30);
  }
}
