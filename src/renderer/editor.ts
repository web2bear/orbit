import {
  formatTime,
  showProgress,
  locateStep,
  type Transport,
} from "./timeline";
import { $ } from "./dom";
import { styleDefaults, makeStep, spacingRange, type Step } from "../project";
import { createPlaylist } from "./playlist";
import { createLogo } from "./logo";
import { createTunnel } from "./tunnel";
import { createRenderer } from "./webgl";
import { captionFrame, title } from "./caption";
import { createDocuments } from "./documents";
const { min, max } = Math;
const documents = createDocuments((next) => {
  setTransport("preview");
  stopVideo();
  project = next;
  $("repeat").checked = project.repeat;
  selectStep(project.index, performance.now(), true);
});
let project = documents.initial;
let state = project.steps[project.index];
const save = () => documents.changed(project);
const palettes = [
  ["Сверхновая", "#36ecff", "#9150ff", "#ff418d"],
  ["Полярное сияние", "#baff68", "#11ffcd", "#227cff"],
  ["Солнечная буря", "#fff190", "#ff753b", "#fa175f"],
  ["Ультрафиолет", "#ffc0ff", "#d653ff", "#533dff"],
  ["Лунный свет", "#ffffff", "#badaff", "#727bad"],
];
type Numeric = {
  [K in keyof Step]: Step[K] extends number ? K : never;
}[keyof Step];
function controls(group: string, items: [Numeric, string][]) {
  for (const [key, title] of items) {
    const box = document.createElement("div");
    box.className = "control";
    box.innerHTML =
      '<label for="' +
      key +
      '">' +
      title +
      '<output></output></label><input id="' +
      key +
      '" type="range">';
    $(group).append(box);
    const input = $(key) as HTMLInputElement;
    const spacing = key === "letterSpacing";
    if (spacing) {
      input.min = String(spacingRange.min);
      input.max = String(spacingRange.max);
    }
    input.value = String(state[key]);
    input.oninput = (event) => {
      state[key] = +input.value;
      const low = +input.min,
        high = +(input.max || 100);
      const progress = (100 * (+input.value - low)) / (high - low);
      input.style.setProperty("--pct", progress + "%");
      box.querySelector("output")!.value =
        input.value + (spacing ? " пикс." : "%");
      if (event.isTrusted) save();
    };
  }
}
controls("flight", [
  ["speed", "Скорость"],
  ["bend", "Искривление"],
  ["density", "Детализация"],
  ["glow", "Свечение"],
]);
$("scene").value = String(state.scene);
$("scene").onchange = () => {
  state.scene = +$("scene").value;
  syncVideoMode();
  palette(state.palette);
  renderSteps();
};
const lava = ["Лава и лёд", "#00a6df", "#ffac03", "#ff3303"];
function scenePalette(index: number) {
  return state.scene === 2 && index === 0 ? lava : palettes[index];
}
$("shadeColor").value = state.shadeColor;
$("shadeColor").oninput = () => {
  state.shadeColor = $("shadeColor").value;
  save();
};
controls("shade", [["transparency", "Прозрачность слоя"]]);
controls("logoControls", [
  ["logoSize", "Размер"],
  ["logoX", "По горизонтали"],
  ["logoY", "По вертикали"],
]);
$("logoSize").min = "1";
$("logoX").step = $("logoY").step = "0.01";
controls("letters", [
  ["size", "Размер"],
  ["letterSpacing", "Межбуквенный интервал"],
  ["textTransparency", "Прозрачность текста"],
  ["drift", "Амплитуда движения"],
  ["visible", "Время на экране"],
]);
function palette(index: number) {
  state.palette = index;
  $("palette").textContent = scenePalette(index)[0];
  const first = $("colors").firstElementChild as HTMLButtonElement;
  first.title = scenePalette(0)[0];
  first.setAttribute("aria-label", first.title);
  first.style.background =
    "linear-gradient(115deg," + scenePalette(0).slice(1).join(",") + ")";
  Array.from($("colors").children).forEach((b, i) =>
    b.setAttribute("aria-pressed", String(i === index)),
  );
  save();
}
palettes.forEach(([title, ...colors], i) => {
  const b = document.createElement("button");
  b.title = title;
  b.setAttribute("aria-label", title);
  b.style.background = "linear-gradient(115deg," + colors.join(",") + ")";
  b.onclick = () => palette(i);
  $("colors").append(b);
});
const durationKeys = ["hours", "minutes", "seconds"] as const;
function showDuration() {
  formatTime(state.duration)
    .split(":")
    .forEach((value, i) => ($(durationKeys[i]).value = value));
}
for (const key of durationKeys) {
  $(key).onchange = () => {
    const values = durationKeys.map((id) =>
      Math.min(+$(id).max, Math.max(0, Math.floor(+$(id).value))),
    );
    state.duration = Math.max(1, values[0] * 3600 + values[1] * 60 + values[2]);
    showDuration();
    let elapsed = 0;
    project.steps.forEach((step, i) => {
      const times = $("slots").children[i].querySelectorAll("time");
      times[0].textContent = formatTime(elapsed);
      times[1].textContent = formatTime(step.duration);
      elapsed += step.duration;
    });
    $("total").textContent = "Всего " + formatTime(elapsed);
    save();
  };
}
function showMotion() {
  $("drift").parentElement!.hidden = state.motion === "still";
  $("drift").previousElementSibling!.firstChild!.nodeValue = [
    "shine",
    "focus",
  ].includes(state.motion)
    ? "Интенсивность"
    : "Амплитуда движения";
}
for (const key of ["text", "textColor", "font", "motion"] as const) {
  $(key).oninput = () => {
    Object.assign(state, { [key]: $(key).value });
    if (key === "text") renderSteps();
    if (key === "motion") {
      showMotion();
      if (transport === "preview") stepStart = performance.now();
    }
    save();
  };
}
function showStep() {
  $("stepTitle").textContent = "Шаг " + (project.index + 1);
  showDuration();
  for (const key of [
    "text",
    "textColor",
    "font",
    "motion",
    "scene",
    "shadeColor",
    "videoUrl",
  ] as const)
    $(key).value = String(state[key as keyof Step]);
  for (const input of document.querySelectorAll<HTMLInputElement>(
    "aside input[type=range]",
  )) {
    input.value = String(state[input.id as keyof Step]);
    input.dispatchEvent(new Event("input"));
  }
  showMotion();
  logo.sync();
  syncVideoMode();
  palette(state.palette);
  renderSteps();
}
$("reset").onclick = () => {
  Object.assign(state, styleDefaults);
  showStep();
};
function selectStep(index: number, at = performance.now(), restart = false) {
  const next = project.steps[index];
  if (state !== next || restart) {
    if (transport === "finished") setTransport("preview");
    if (sourceVideo.srcObject && state.videoUrl !== next.videoUrl) stopVideo();
    project.index = index;
    state = next;
    loadPlaylist(state.videos);
    travel = 0;
    stepStart = at;
    held = 0;
  }
  showStep();
}
function insertStep(duplicate: boolean) {
  const next = duplicate ? structuredClone(state) : makeStep("");

  project.steps.splice(project.index + 1, 0, next);
  selectStep(project.index + 1);
  $("text").focus({ preventScroll: true });
  $("text").select();
}
$("add").onclick = () => insertStep(false);
function moveStep(i: number, direction: number) {
  const steps = project.steps;
  const [item] = steps.splice(i, 1);
  steps.splice(i + direction, 0, item);
  project.index = steps.indexOf(state);
  $("stepTitle").textContent = "Шаг " + (project.index + 1);
  renderSteps();
  save();
}
function removeStep(i: number) {
  const [removed] = project.steps.splice(i, 1);
  if (removed === state) selectStep(Math.min(i, project.steps.length - 1));
  else {
    project.index = project.steps.indexOf(state);
    $("stepTitle").textContent = "Шаг " + (project.index + 1);
    renderSteps();
    save();
  }
}
function renderSteps() {
  $("slots").replaceChildren();
  let offset = 0;
  project.steps.forEach((step, i) => {
    const row = document.createElement("div");
    row.className = "slot";
    row.innerHTML =
      '<button class="pick"><b></b><time></time><span></span><time></time></button><button class="icon" title="Переместить выше">↑</button><button class="icon" title="Переместить ниже">↓</button><button class="icon" title="Дублировать шаг">⧉</button><button class="icon" title="Удалить шаг">✕</button>';
    const [pick, up, down, copy, remove] = row.querySelectorAll("button");
    const [number, start, label, duration] = pick.children;
    number.textContent = String(i + 1).padStart(2, "0");
    start.textContent = formatTime(offset);
    const sceneName = $("scene").querySelector(
      'option[value="' + step.scene + '"]',
    )!.textContent!;
    label.textContent = step.text || sceneName;
    pick.title = sceneName;
    duration.textContent = formatTime(step.duration);
    offset += step.duration;
    pick.classList.toggle("active", step === state);
    pick.setAttribute("aria-pressed", String(step === state));
    pick.onclick = () => selectStep(i);
    up.disabled = i === 0;
    down.disabled = i === project.steps.length - 1;
    up.onclick = () => moveStep(i, -1);
    down.onclick = () => moveStep(i, 1);
    copy.onclick = () => {
      selectStep(i);
      insertStep(true);
    };
    remove.disabled = project.steps.length === 1;
    remove.onclick = () => removeStep(i);
    $("slots").append(row);
  });
  $("total").textContent = "Всего " + formatTime(offset);
  $("playing").textContent = state.text || "Шаг " + (project.index + 1);
  const list = $("slots"),
    active = list.children[project.index] as HTMLElement;
  const delta =
    active.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (delta < 0) list.scrollTop += delta;
  else if (delta + active.offsetHeight > list.clientHeight)
    list.scrollTop += delta + active.offsetHeight - list.clientHeight;
}
function updateClock() {
  $("clock").textContent = new Date().toTimeString().slice(0, 8);
}
updateClock();
setInterval(updateClock, 1000);
let stepStart = performance.now(),
  held = 0,
  transport: Transport = "preview";
const frozen = () => transport === "paused" || transport === "finished";
$("repeat").checked = !!project.repeat;
$("repeat").onchange = () => {
  project.repeat = $("repeat").checked;
  save();
};
function setTransport(mode: Transport) {
  transport = mode;
  $("start").disabled = mode === "running";
  $("start").textContent = mode === "paused" ? "▶ Продолжить" : "▶ Старт";
  $("pause").disabled = mode !== "running";
  $("stop").disabled = mode === "preview";
  syncPlayback();
  if (sourceVideo.srcObject) {
    if (frozen()) sourceVideo.pause();
    else sourceVideo.play().catch(() => stopVideo());
  }
}
$("start").onclick = () => {
  const now = performance.now();
  if (transport === "paused") stepStart = now - held * 1000;
  else selectStep(0, now, true);
  last = now;
  setTransport("running");
};
$("pause").onclick = () => {
  held = scenarioTime(performance.now());
  if (transport === "running") setTransport("paused");
};
$("stop").onclick = () => {
  setTransport("preview");
  selectStep(0, performance.now(), true);
};
// Carry late frames across boundaries instead of accumulating timer drift.
function scenarioTime(now: number) {
  if (frozen()) return held;
  let elapsed = Math.max(0, (now - stepStart) / 1000);
  if (transport !== "running" || elapsed < state.duration) return elapsed;
  const target = locateStep(project, elapsed);
  if (target.finished) {
    if (project.index !== target.index) selectStep(target.index);
    held = state.duration;
    setTransport("finished");
    return held;
  }
  const index = target.index;
  elapsed = target.elapsed;
  selectStep(index, now - elapsed * 1000, true);
  return elapsed;
}
const preview = $("view"),
  ctx = preview.getContext("2d", { alpha: false })!;
let blackout = false,
  projector: Window | null = null,
  output: CanvasRenderingContext2D | null = null,
  travel = 0,
  last = performance.now();
$("black").onclick = () => {
  blackout = !blackout;
  preview.style.visibility = blackout ? "hidden" : "visible";
  if (output && projector && !projector.closed)
    output.canvas.style.visibility = preview.style.visibility;
  $("black").lastChild!.textContent = blackout
    ? "Вернуть изображение"
    : "Затемнить";
};
$("full").onclick = () => $("screen").requestFullscreen();
$("screen").ondblclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("screen").requestFullscreen();
$("stage").onclick = () => {
  if (projector && !projector.closed) {
    projector.focus();
    return;
  }
  projector = window.open("", "_blank", "popup,width=1080,height=608");
  if (!projector) {
    $("notice").textContent = "Разрешите всплывающие окна для этой страницы.";
    return;
  }
  const doc = projector.document;
  doc.title = "Orbit · Двойной щелчок — полный экран";
  doc.body.style =
    "margin:0;background:black;display:grid;place-items:center;height:100vh;overflow:hidden";
  const surface = doc.createElement("canvas");
  surface.width = 1920;
  surface.height = 1080;
  surface.style = "width:min(100vw,177.77778vh);cursor:none";
  surface.style.visibility = preview.style.visibility;
  doc.body.append(surface);
  output = surface.getContext("2d", { alpha: false })!;
  doc.ondblclick = () =>
    doc.fullscreenElement
      ? doc.exitFullscreen()
      : doc.documentElement.requestFullscreen();
  $("notice").textContent =
    "Перенесите окно на второй монитор и дважды щёлкните по изображению для полного экрана.";
  $("status").textContent = "СЦЕНА";
};
const sourceVideo = document.createElement("video");
sourceVideo.muted = true;
sourceVideo.playsInline = true;
$("videoUrl").value = state.videoUrl || "";
function youtubeLink(value: string) {
  try {
    const url = new URL(value.trim());
    const host = url.hostname.replace(/^(www|m|music)\./, "");
    if (!["http:", "https:"].includes(url.protocol)) return "";
    const [, kind, slug] = url.pathname.split("/");
    let id;
    if (host === "youtu.be") id = kind;
    if (host === "youtube.com")
      id =
        kind === "watch"
          ? url.searchParams.get("v")
          : ["shorts", "live", "embed"].includes(kind)
            ? slug
            : null;
    if (!id || !/^[-\w]{11}$/.test(id)) return "";
    const time = url.searchParams.get("t");
    return (
      "https://www.youtube.com/watch?v=" +
      id +
      (time && /^[0-9hms]+$/.test(time) ? "&t=" + time : "")
    );
  } catch {
    return "";
  }
}
$("videoUrl").oninput = () => {
  const link = youtubeLink($("videoUrl").value);
  if (link || !$("videoUrl").value) {
    state.videoUrl = link;
    save();
  }
};
$("openVideo").onclick = () => {
  const link = youtubeLink($("videoUrl").value);
  if (!link) {
    $("videoStatus").textContent =
      "Проверьте ссылку на отдельный ролик YouTube.";
    return;
  }
  state.videoUrl = link;
  save();
  window.open(link, "_blank", "noopener");
};
function stopVideo(message = "Трансляция остановлена") {
  const stream = sourceVideo.srcObject;
  sourceVideo.srcObject = null;
  if (stream instanceof MediaStream)
    stream.getTracks().forEach((track) => track.stop());
  $("shareVideo").textContent = "2. Выбрать окно";
  $("videoStatus").textContent = message;
}
const logo = createLogo(() => state, save);
const media = createPlaylist(() => state, frozen, save);
const { syncPlayback, advancePlaylist, loadPlaylist } = media;
function syncVideoMode() {
  const local = state.scene === 21;
  const active = state.scene === 20 || local;
  $("youtube").hidden = state.scene !== 20;
  $("localPanel").hidden = !local;
  $("paletteBox").hidden = active;
  document
    .querySelectorAll<HTMLElement>("#flight .control")
    .forEach((el) => (el.hidden = active));
  if (state.scene !== 20 && sourceVideo.srcObject) stopVideo();
  syncPlayback();
}
showStep();
$("shareVideo").onclick = async () => {
  if (sourceVideo.srcObject) {
    stopVideo();
    return;
  }
  if (!navigator.mediaDevices?.getDisplayMedia) {
    $("videoStatus").textContent = "Захват окна недоступен.";
    return;
  }
  $("shareVideo").disabled = true;
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: "window", frameRate: { ideal: 60 } },
      audio: false,
    });
    const track = stream.getVideoTracks()[0];
    if (
      state.scene !== 20 ||
      track.getSettings().displaySurface === "monitor"
    ) {
      stream.getTracks().forEach((item) => item.stop());
      stopVideo("Выберите окно с роликом, а не экран.");
      return;
    }
    sourceVideo.srcObject = stream;
    track.onended = () => stopVideo();
    await sourceVideo.play();
    if (frozen()) sourceVideo.pause();
    $("shareVideo").textContent = "Остановить трансляцию";
    $("videoStatus").textContent =
      "Окно подключена. Управление роликом — на YouTube.";
  } catch (error) {
    stopVideo(
      error instanceof Error && error.name === "NotAllowedError"
        ? "Окно не выбрана."
        : "Не удалось подключить окно. " + String(error),
    );
  } finally {
    $("shareVideo").disabled = false;
  }
};
window.addEventListener("pagehide", () => {
  stopVideo();
  projector?.close();
});
const tunnel = createTunnel(ctx, palettes);
let renderGPU: ReturnType<typeof createRenderer>;
function drawClip(video: HTMLVideoElement, alpha = 1) {
  if (
    !video ||
    video.readyState < 2 ||
    !video.videoWidth ||
    !video.videoHeight ||
    video.error
  )
    return;
  const scale = min(1280 / video.videoWidth, 720 / video.videoHeight);
  const w = video.videoWidth * scale,
    h = video.videoHeight * scale;
  ctx.save();
  ctx.globalAlpha = alpha;
  // Fade the letterbox bars too when the two aspect ratios differ.
  if (w < 1280 || h < 720) {
    ctx.fillStyle = "#03020b";
    ctx.beginPath();
    ctx.rect(-640, -360, 1280, 720);
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fill("evenodd");
  }
  ctx.drawImage(video, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function background(t: number, opacity: number) {
  if (state.scene === 20) return drawClip(sourceVideo);
  if (state.scene === 21) {
    media.draw(drawClip);
    return;
  }
  if (state.scene === 0) return tunnel(state, t);
  try {
    renderGPU ??= createRenderer(ctx);
    renderGPU(state, t, opacity, scenePalette(state.palette).slice(1));
  } catch (error) {
    $("notice").textContent = "Включён исходный тоннель. " + String(error);
    $("scene").value = "0";
    state.scene = 0;
    tunnel(state, t);
  }
}
function draw() {
  const now = performance.now();
  if (projector?.closed) {
    projector = output = null;
    $("status").textContent = "ПРОСМОТР";
    $("notice").textContent = "";
  }
  const w = output || document.fullscreenElement ? 1920 : 1280;
  if (preview.width !== w) {
    preview.width = w;
    preview.height = (w * 9) / 16;
  }
  const elapsed = scenarioTime(now);
  showProgress(project, transport, elapsed, now);
  if (!frozen()) travel += min(0.1, (now - last) / 1000) * state.speed * 0.045;
  last = now;
  const s = w / 1280;
  ctx.setTransform(s, 0, 0, s, w / 2, 360 * s);
  ctx.fillStyle = blackout ? "black" : "#03020b";
  ctx.fillRect(-640, -360, 1280, 720);
  if (state.scene === 21 && !frozen()) advancePlaylist();
  if (!blackout) {
    const caption = captionFrame(state, elapsed);
    background(travel, caption.opacity);
    if (state.transparency < 100) {
      ctx.save();
      ctx.globalAlpha = 1 - state.transparency / 100;
      ctx.fillStyle = state.shadeColor;
      ctx.fillRect(-640, -360, 1280, 720);
      ctx.restore();
    }
    logo.draw(ctx);
    title(ctx, state, elapsed, caption);
  }
  if (output) output.drawImage(preview, 0, 0);
  scheduleFrame();
}
// Keep the visible window in charge even if the other one is minimized.
let frameId: number, host: Window;
function scheduleFrame() {
  host =
    output && projector && !projector.closed && !projector.document.hidden
      ? projector
      : window;
  frameId = host.requestAnimationFrame(draw);
}
setInterval(() => {
  if (host.closed || host.document.hidden) {
    if (!host.closed) host.cancelAnimationFrame(frameId);
    scheduleFrame();
  }
}, 250);
scheduleFrame();
