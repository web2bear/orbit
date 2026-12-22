export function localFileUrl(file: string) {
  const parts = file.slice(3).split(/[\\/]/).map(encodeURIComponent);
  return "file:///" + file.slice(0, 2) + "/" + parts.join("/");
}

type Tags = {
  repeat: HTMLInputElement;
  hours: HTMLInputElement;
  minutes: HTMLInputElement;
  seconds: HTMLInputElement;
  text: HTMLInputElement;
  textColor: HTMLInputElement;
  shadeColor: HTMLInputElement;
  localFile: HTMLInputElement;
  logoFile: HTMLInputElement;
  logoX: HTMLInputElement;
  logoY: HTMLInputElement;
  logoSize: HTMLInputElement;
  fadeTime: HTMLInputElement;
  videoUrl: HTMLInputElement;
  drift: HTMLInputElement;
  speed: HTMLInputElement;
  bend: HTMLInputElement;
  density: HTMLInputElement;
  glow: HTMLInputElement;
  size: HTMLInputElement;
  visible: HTMLInputElement;
  transparency: HTMLInputElement;
  font: HTMLSelectElement;
  motion: HTMLSelectElement;
  scene: HTMLSelectElement;
  openProject: HTMLButtonElement;
  saveProject: HTMLButtonElement;
  black: HTMLButtonElement;
  stage: HTMLButtonElement;
  full: HTMLButtonElement;
  add: HTMLButtonElement;
  start: HTMLButtonElement;
  pause: HTMLButtonElement;
  stop: HTMLButtonElement;
  reset: HTMLButtonElement;
  chooseFile: HTMLButtonElement;
  pauseFile: HTMLButtonElement;
  openVideo: HTMLButtonElement;
  shareVideo: HTMLButtonElement;
  view: HTMLCanvasElement;
  timeline: HTMLProgressElement;
  fadeValue: HTMLOutputElement;
};
export function $<T extends string>(
  id: T,
): T extends keyof Tags ? Tags[T] : HTMLElement;
export function $(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw Error("Missing element " + id);
  return node;
}
