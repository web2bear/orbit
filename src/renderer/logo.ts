import { logoPath, type Step } from "../project";
import { $, localFileUrl } from "./dom";

export function createLogo(getStep: () => Step, save: () => void) {
  const view = $("view"),
    picker = $("logoFile"),
    status = $("logoStatus");
  let image: HTMLImageElement | undefined;
  let drag: { id: number; dx: number; dy: number } | undefined;

  function sync() {
    drag = undefined;
    view.style.cursor = "";
    const path = getStep().logo;
    $("chooseLogo").textContent = path ? "Заменить" : "Выбрать изображение";
    $("removeLogo").hidden = $("logoControls").hidden = !path;
    status.title = path;
    status.textContent = path.split(/[\\/]/).pop() || "";
    if (!path) {
      image = undefined;
      return;
    }
    const url = localFileUrl(path);
    if (image?.src === url && image.naturalWidth) return;
    const next = new Image();
    image = next;
    next.onerror = () => {
      if (image !== next) return;
      image = undefined;
      status.textContent =
        "Не удалось открыть изображение. Выберите файл заново. " + path;
    };
    next.src = url;
  }

  $("chooseLogo").onclick = () => picker.click();
  picker.onchange = () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    const path = window.orbit.filePath(file);
    if (!logoPath.safeParse(path).success) {
      status.textContent =
        "Выберите изображение на локальном диске, например PNG, JPEG или SVG.";
      return;
    }
    getStep().logo = path;
    image = undefined;
    sync();
    save();
  };
  $("removeLogo").onclick = () => {
    getStep().logo = "";
    sync();
    save();
  };

  // Position percentages span the space left after fitting the image.
  function bounds() {
    if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return;
    const { logoSize, logoX, logoY } = getStep();
    const scale =
      (Math.min(1280 / image.naturalWidth, 720 / image.naturalHeight) *
        logoSize) /
      100;
    const w = image.naturalWidth * scale,
      h = image.naturalHeight * scale;
    return {
      w,
      h,
      x: ((1280 - w) * logoX) / 100,
      y: ((720 - h) * logoY) / 100,
    };
  }
  function draw(ctx: CanvasRenderingContext2D) {
    const box = bounds();
    if (image && box)
      ctx.drawImage(image, box.x - 640, box.y - 360, box.w, box.h);
  }
  function point(e: PointerEvent) {
    const rect = view.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * 1280) / rect.width,
      y: ((e.clientY - rect.top) * 720) / rect.height,
    };
  }
  function hit(e: PointerEvent) {
    const box = bounds();
    if (!box || document.fullscreenElement) return;
    const { x, y } = point(e);
    const dx = x - box.x,
      dy = y - box.y;
    if (dx >= 0 && dx <= box.w && dy >= 0 && dy <= box.h)
      return { id: e.pointerId, dx, dy };
  }
  view.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return;
    drag = hit(e);
    if (!drag) return;
    view.setPointerCapture(e.pointerId);
    view.style.cursor = "grabbing";
  };
  function position(input: HTMLInputElement, offset: number, space: number) {
    if (space < 0.001) return;
    input.value = String((100 * offset) / space);
    input.dispatchEvent(new Event("input"));
  }
  view.onpointermove = (e) => {
    if (!drag) {
      view.style.cursor = hit(e) ? "grab" : "";
      return;
    }
    const box = bounds();
    if (!box || drag.id !== e.pointerId) return;
    const { x, y } = point(e);
    position($("logoX"), x - drag.dx, 1280 - box.w);
    position($("logoY"), y - drag.dy, 720 - box.h);
    save();
  };
  view.onlostpointercapture = () => {
    drag = undefined;
    view.style.cursor = "";
  };
  return { sync, draw };
}
