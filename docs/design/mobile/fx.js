fxr = (el) => { this.cv = el; };
parts = [];
calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
at(e) { const c = this.cv.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect(), k = 390 / c.width; return { x: (r.left + r.width / 2 - c.left) * k, y: (r.top + r.height / 2 - c.top) * k }; }
tick = () => {
  const c = this.cv; if (!c) return; const g = c.getContext('2d'); g.clearRect(0, 0, 390, 844);
  this.parts = this.parts.filter((p) => p.life > 0);
  for (const p of this.parts) {
    if (p.wait > 0) { p.wait--; continue; }
    p.life--; g.save();
    if (p.to) {
      p.t = Math.min(1, p.t + 0.026); const t = p.t * p.t * (3 - 2 * p.t), q = 1 - t;
      const x = q * q * p.x + 2 * q * t * p.mx + t * t * p.to.x, y = q * q * p.y + 2 * q * t * p.my + t * t * p.to.y;
      g.translate(x, y); g.scale(Math.abs(Math.cos(p.t * 9)) * 0.8 + 0.2, 1);
      const m = g.createLinearGradient(-9, 9, 9, -9); m.addColorStop(0, '#4f3921'); m.addColorStop(0.5, '#c1b38d'); m.addColorStop(1, '#efe8d6');
      g.fillStyle = m; g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fill(); if (p.t >= 1) p.life = 0;
    } else {
      p.vx *= 0.975; p.vy = p.vy * 0.975 + p.g; p.x += p.vx; p.y += p.vy; p.a += p.s;
      g.globalAlpha = Math.min(1, p.life / 30); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(p.a * 2)); g.fillStyle = p.c;
      if (p.k) { g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.r * 0.3 : p.r; g.lineTo(r * Math.cos(i * Math.PI / 4), r * Math.sin(i * Math.PI / 4)); } g.fill(); } else g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
    }
    g.restore();
  }
  this.raf = this.parts.length ? requestAnimationFrame(this.tick) : 0; if (!this.raf) g.clearRect(0, 0, 390, 844);
};
run() { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
confetti(n, x, y, v = 9) {
  if (this.calm()) return; const cs = ['#c1b38d', '#e2d7bb', '#b78f65', '#8b6fc0', '#b8a4e3', '#f5f3ef'];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (0.35 + Math.random()); this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * 0.55, g: 0.16, a: Math.random() * 6, s: (Math.random() - 0.5) * 0.3, r: 5 + Math.random() * 7, c: cs[i % 6], k: i % 4 === 0, life: 90 + Math.random() * 60, wait: 0 }); }
  this.run();
}
coins(n, from, to) { if (this.calm()) return; for (let i = 0; i < n; i++) this.parts.push({ x: from.x, y: from.y, mx: from.x + (Math.random() - 0.5) * 190, my: Math.min(from.y, to.y) - 30 + Math.random() * 120, to, t: 0, life: 999, wait: i * 5 }); this.run(); }
note(f, d, l, v = 0.05, type = 'triangle') { const c = this.ac, t = c.currentTime + d, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + l); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + l + 0.05); }
snd(k) {
  try { this.ac = this.ac || new AudioContext(); this.ac.resume(); } catch (e) { return; }
  const S = { coin: [[988, 0, 0.12], [1319, 0.07, 0.32]], streak: [[784, 0, 0.22], [1175, 0.14, 0.45]], win: [[523, 0, 0.25], [659, 0.08, 0.25], [784, 0.16, 0.25], [1047, 0.24, 0.6]], fan: [[392, 0, 0.14], [523, 0, 0.14], [392, 0.16, 0.14], [523, 0.16, 0.14], [523, 0.34, 1.1], [659, 0.34, 1.1], [784, 0.34, 1.1], [1047, 0.34, 1.1]], tap: [[1200, 0, 0.04, 0.02]] };
  S[k].forEach((q) => this.note(q[0], q[1], q[2], q[3]));
}
componentWillUnmount() { cancelAnimationFrame(this.raf); clearTimeout(this.tm); }
