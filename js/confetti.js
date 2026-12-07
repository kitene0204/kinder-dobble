/**
 * js/confetti.js
 * 아이들이 똑같은 그림을 찾거나 모든 판을 끝냈을 때
 * 귤밭 팔레트(#FFF3E2, #FFC26F, #F49D1A, #8E3200, #3E8E45) 색종이가 팡! 터지도록 그리는 모듈입니다.
 */

const COLORS = ['#FFF3E2', '#FFC26F', '#F49D1A', '#8E3200', '#3E8E45', '#FFE4BC'];

class ConfettiManager {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = null;
  }

  /** 캔버스를 연결하고 화면 크기에 맞춥니다. */
  init(canvasElement) {
    this.canvas = canvasElement;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  /** 지정한 좌표(x, y)에서 색종이 조각을 터뜨립니다. */
  burstAt(x, y, count = 28) {
    if (!this.canvas) return;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 3 + Math.random() * 6.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: 6 + Math.random() * 7,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        gravity: 0.18,
        alpha: 1,
        shape: Math.random() > 0.4 ? 'rect' : 'circle'
      });
    }
    this.startLoop();
  }

  /** 모든 판을 마쳤을 때 화면 위쪽 세 곳에서 폭죽을 쏟아냅니다. */
  celebrateAll() {
    if (!this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.burstAt(w * 0.25, h * 0.35, 45);
    this.burstAt(w * 0.5, h * 0.25, 55);
    this.burstAt(w * 0.75, h * 0.35, 45);
  }

  startLoop() {
    if (this.rafId !== null) return;
    const tick = () => {
      if (!this.ctx || !this.canvas) {
        this.rafId = null;
        return;
      }
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.vx *= 0.99;
        p.rotation += p.vr;
        p.alpha -= 0.014;

        if (p.alpha <= 0 || p.y > this.canvas.height + 40) {
          this.particles.splice(i, 1);
          continue;
        }

        this.ctx.save();
        this.ctx.globalAlpha = Math.max(0, p.alpha);
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rotation);
        this.ctx.fillStyle = p.color;

        if (p.shape === 'circle') {
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          this.ctx.fill();
        } else {
          this.ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        }
        this.ctx.restore();
      }

      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.particles = [];
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx && this.canvas) {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  }
}

export const confettiManager = new ConfettiManager();
