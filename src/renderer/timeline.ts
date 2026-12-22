import type { Project } from "../project";
import { $ } from "./dom";
export type Transport = "preview" | "running" | "paused" | "finished";
export function locateStep(project: Project, elapsed: number) {
  let index = project.index;
  if (project.repeat)
    elapsed %= project.steps.reduce((sum, step) => sum + step.duration, 0);
  while (elapsed >= project.steps[index].duration) {
    elapsed -= project.steps[index].duration;
    if (++index === project.steps.length) {
      if (!project.repeat)
        return { finished: true, index: index - 1, elapsed: 0 };
      index = 0;
    }
  }
  return { finished: false, index, elapsed };
}
export function formatTime(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
let lastProgress = -Infinity;
export function showProgress(
  project: Project,
  transport: Transport,
  elapsed: number,
  now: number,
) {
  if (now - lastProgress < 65) return;
  lastProgress = now;
  const playing = transport !== "preview";
  const pos = playing
    ? project.steps
        .slice(0, project.index)
        .reduce((s, v) => s + v.duration, 0) + elapsed
    : 0;
  const total = project.steps.reduce((s, v) => s + v.duration, 0);
  const label = {
    preview: "Готово",
    running: "Шаг " + (project.index + 1),
    paused: "Пауза",
    finished: "Завершено",
  }[transport];
  const text = label + " · " + formatTime(Math.floor(pos));
  if ($("counter").textContent !== text) $("counter").textContent = text;
  $("timeline").max = total;
  $("timeline").value = pos;
}
