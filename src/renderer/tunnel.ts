import type { Step } from "../project";
const { sin, cos, PI, exp, min, max } = Math;
export function createTunnel(
  ctx: CanvasRenderingContext2D,
  palettes: string[][],
) {
  const bloom = document.createElement("canvas"),
    blur = bloom.getContext("2d")!;
  bloom.width = 320;
  bloom.height = 180;
  const haze = document.createElement("canvas"),
    soft = haze.getContext("2d")!;
  haze.width = 128;
  haze.height = 72;
  const lights = new Map();
  const tau = 2 * PI;
  const stars = Array.from({ length: 1050 }, () => [
    Math.random() * tau,
    Math.random(),
    Math.random() ** 3,
  ]);
  function halo(x: number, y: number, r: number, color: string, alpha: number) {
    if (!lights.has(color)) {
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      const brush = c.getContext("2d")!,
        g = brush.createRadialGradient(128, 128, 0, 128, 128, 128);
      g.addColorStop(0, color);
      g.addColorStop(1, color + "00");
      brush.fillStyle = g;
      brush.fillRect(0, 0, 256, 256);
      lights.set(color, c);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(lights.get(color), x - r, y - r, 2 * r, 2 * r);
    ctx.globalAlpha = 1;
  }
  return function tunnel(state: Step, t: number) {
    const [, cold, mid, hot] = palettes[state.palette],
      warp = state.bend / 100;
    const x = warp * 245 * cos(0.39 * t),
      y = -warp * 158 * cos(0.55 * t);
    ctx.globalCompositeOperation = "lighter";
    halo(x, y, 560, mid, 0.28);
    halo(-520, 200, 510, cold, 0.13);
    halo(480, -210, 470, hot, 0.19);
    ctx.fillStyle = "#fff";
    for (const [a, d, s] of stars) {
      const u = (d + t * 0.022) % 1,
        r = 60 + u * 735;
      ctx.globalAlpha = (0.28 + s * 0.7) * min(1, u * 7);
      ctx.fillRect(
        x + r * cos(a),
        y + r * sin(a),
        0.6 + 1.5 * s,
        0.6 + 1.5 * s,
      );
    }
    ctx.globalAlpha = 1;
    const grad = ctx.createLinearGradient(x - 310, y + 170, x + 310, y - 170);
    [cold, mid, hot].forEach((c, i) => grad.addColorStop(i / 2, c));
    ctx.strokeStyle = grad;
    // Project circular cross sections along a bending, twisting axis.
    function point(a: number, u: number): [number, number] {
      const r = 64 * exp(2.76 * u),
        k = warp * sin(PI * u);
      const angle =
        a + 0.09 * t + warp * (1.85 * u + 0.28 * sin(5 * u + t * 0.62));
      const radius =
        r *
        (1 +
          k *
            (0.14 * sin(3 * angle + 5 * u + t * 0.8) +
              0.065 * cos(5 * angle - t * 0.4)));
      return [
        x * (1 - u) + k * 102 * sin(4 * u + 0.51 * t) + radius * cos(angle),
        y * (1 - u) + k * 78 * cos(5 * u + 0.61 * t) + radius * sin(angle),
      ];
    }
    const lines = 14 + Math.round(state.density * 0.36);
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    for (let i = 0; i < lines; i++) {
      const a = (i * tau) / lines;
      ctx.moveTo(...point(a, 0));
      for (let j = 1; j <= 96; j++) ctx.lineTo(...point(a, j / 96));
    }
    ctx.stroke();
    const count = 10 + Math.round(state.density * 0.26);
    for (let i = 0; i < count + 1; i++) {
      const u = (i + (t % 1)) / count;
      ctx.globalAlpha = min(1, u * 10) * 0.95;
      ctx.lineWidth = 0.85 + 2.6 * u * u;
      ctx.beginPath();
      for (let j = 0; j < 192; j++) ctx.lineTo(...point((j * tau) / 192, u));
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    halo(x, y, 135, mid, 0.8);
    ctx.globalCompositeOperation = "source-over";
    ctx.beginPath();
    ctx.arc(x, y, 63, 0, tau);
    ctx.fillStyle = "#03010d";
    ctx.fill();
    const rim = ctx.createLinearGradient(x - 52, y + 40, x + 52, y - 40);
    rim.addColorStop(0, cold);
    rim.addColorStop(0.38, "#391557");
    rim.addColorStop(0.8, hot);
    rim.addColorStop(1, "#fff8df");
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.7;
    ctx.stroke();
    ctx.globalCompositeOperation = "lighter";
    halo(x + 49, y - 40, 49, hot, 0.85);
    halo(x + 49, y - 40, 14, "#fffaff", 1);
    if (state.glow) {
      blur.drawImage(ctx.canvas, 0, 0, 320, 180);
      soft.drawImage(bloom, 0, 0, 128, 72);
      ctx.globalAlpha = state.glow / 155;
      ctx.drawImage(bloom, -640, -360, 1280, 720);
      ctx.globalAlpha = state.glow / 260;
      ctx.drawImage(haze, -640, -360, 1280, 720);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  };
}
