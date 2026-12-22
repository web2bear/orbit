import type { Step } from "../project";
const { sin, cos, PI, exp, min, max } = Math;
export function captionFrame(state: Step, t: number) {
  const on = (60 * state.visible) / 100,
    phase = (t + on / 2) % 60;
  const fade = min(1.6, on * 0.25, (60 - on) * 0.25);
  const opacity =
    on === 60
      ? 1
      : on === 0
        ? 0
        : max(0, min(1, phase / fade, (on - phase) / fade));
  return {
    name: state.text,
    opacity: state.text ? opacity * (1 - state.textTransparency / 100) : 0,
  };
}
export function title(
  ctx: CanvasRenderingContext2D,
  state: Step,
  t: number,
  { name, opacity }: ReturnType<typeof captionFrame>,
) {
  if (!opacity) return;
  ctx.save();
  ctx.globalAlpha = opacity;
  const drift = state.drift / 100;
  const pulse = state.motion === "pulse" ? 1 + 0.18 * drift * sin(t * 2.1) : 1;
  const scale = (0.3 + state.size * 0.011) * pulse;
  ctx.font = '900 100px "' + state.font + '", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.letterSpacing = state.letterSpacing + "px";
  const fit = min(scale, 1100 / max(1, ctx.measureText(name).width));
  const dx = min(165, (1170 - ctx.measureText(name).width * fit) / 2);
  if (state.motion === "float")
    ctx.translate(
      dx * sin(0.24 * t) * drift,
      125 * sin(0.33 * t + 0.6) * drift,
    );
  ctx.scale(fit, fit);
  ctx.shadowColor = "#030015";
  ctx.shadowBlur = (22 * ctx.canvas.width) / 1280;
  ctx.fillStyle = state.textColor;
  if (state.motion === "shine" && drift) {
    const width = ctx.measureText(name).width;
    const x = ((t % 5) / 5 - 0.5) * (width + 500);
    const sheen = ctx.createLinearGradient(x - 145, 40, x + 145, -40);
    const base = state.textColor;
    const dim =
      "color-mix(in srgb, " + base + " " + (100 - 45 * drift) + "%, black)";
    sheen.addColorStop(0, base);
    sheen.addColorStop(0.24, dim);
    sheen.addColorStop(
      0.5,
      "color-mix(in srgb, " + base + ", white " + 100 * drift + "%)",
    );
    sheen.addColorStop(0.76, dim);
    sheen.addColorStop(1, base);
    ctx.fillStyle = sheen;
  }
  if (state.motion === "focus") {
    const amount =
      drift * Math.max(0, 1 - t / Math.min(1.5, state.duration * 0.5));
    if (amount > 0)
      ctx.filter = "blur(" + (amount * 18 * ctx.canvas.width) / 1280 + "px)";
  }
  ctx.fillText(name, 0, 0);
  ctx.restore();
}
