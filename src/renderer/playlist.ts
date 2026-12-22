import { $ } from "./dom";
import type { Step } from "../project";
export function createPlaylist(
  getStep: () => Step,
  frozen: () => boolean,
  save: () => void,
) {
  const min = Math.min;
  type Clip = HTMLVideoElement & { file: string };
  let playlist: string[] = [],
    queue: string[] = [],
    localVideo: Clip | null = null,
    nextVideo: Clip | null = null;
  let paused = false,
    fadeDuration = 0,
    blend = 0;
  $("fadeTime").value = String(getStep().fadeTime ?? 2);
  $("fadeTime").oninput = (event) => {
    const slider = $("fadeTime");
    getStep().fadeTime = +slider.value;
    slider.style.setProperty(
      "--pct",
      ((getStep().fadeTime - 0.5) / 4.5) * 100 + "%",
    );
    $("fadeValue").value = getStep().fadeTime.toLocaleString("ru") + " с";
    if (event.isTrusted) save();
  };
  function takeFile(previous?: string) {
    if (!queue.length) {
      queue = playlist.slice();
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
      if (queue.length > 1 && queue[0] === previous) queue.push(queue.shift()!);
    }
    return queue.shift()!;
  }
  function loadClip(file: string) {
    const video = document.createElement("video") as Clip;
    video.file = file;
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.onerror = () => skipClip(video);
    video.onloadedmetadata = () => {
      if (
        !video.videoWidth ||
        !Number.isFinite(video.duration) ||
        video.duration <= 0
      )
        skipClip(video);
    };
    video.src =
      "file:///" +
      file.slice(0, 2) +
      "/" +
      file
        .slice(3)
        .split(/[\\\\/]/)
        .map(encodeURIComponent)
        .join("/");
    return video;
  }
  function releaseClip(video: Clip | null) {
    if (!video) return;
    video.onerror = video.onloadedmetadata = null;
    video.pause();

    video.removeAttribute("src");
    video.load();
  }
  function skipClip(video: Clip) {
    if (video !== localVideo && video !== nextVideo) return;
    $("fileWarning").textContent = "Пропущен файл: " + video.file;
    playlist = playlist.filter((file) => file !== video.file);
    queue = queue.filter((file) => file !== video.file);
    if (!playlist.length) {
      $("fileStatus").textContent =
        "Нет доступных роликов. Попробуйте MP4 (H.264) или WebM.";
      $("pauseFile").disabled = true;
      $("playlistInfo").textContent = "";
      $("fadePanel").hidden = true;
      return;
    }
    releaseClip(video);
    if (video === localVideo) localVideo = nextVideo;
    nextVideo = null;
    prepareNext();
  }
  function syncPlayback() {
    $("pauseFile").disabled = frozen() || !playlist.length;
    $("pauseFile").textContent = paused ? "Продолжить" : "Пауза";
    for (const video of [localVideo, nextVideo]) {
      if (!video) continue;
      if (
        frozen() ||
        paused ||
        getStep().scene !== 21 ||
        !playlist.length ||
        (video === nextVideo && !fadeDuration)
      ) {
        video.pause();
      } else if (video.paused && !video.ended) {
        video.play().catch((error) => {
          if (error.name !== "AbortError") skipClip(video);
        });
      }
    }
  }
  function prepareNext() {
    if (!localVideo) return;
    fadeDuration = blend = 0;
    localVideo.loop = playlist.length === 1;
    if (localVideo.loop && localVideo.ended) localVideo.currentTime = 0;
    if (!localVideo.loop) nextVideo = loadClip(takeFile(localVideo.file));
    $("fileStatus").textContent = localVideo.file.split(/[\\\\/]/).pop()!;
    $("fadePanel").hidden = localVideo.loop;
    $("playlistInfo").textContent = localVideo.loop
      ? "Повтор по кругу · Без звука"
      : playlist.length + " видео · Случайный порядок · Без звука";
    syncPlayback();
  }
  function advancePlaylist() {
    if (
      !localVideo ||
      paused ||
      !nextVideo ||
      nextVideo.readyState < 2 ||
      localVideo.readyState < 2
    )
      return;
    if (!fadeDuration) {
      // Leave a solo section even when two very short clips follow each other.
      const duration = min(
        getStep().fadeTime,
        localVideo.duration * 0.4,
        nextVideo.duration * 0.4,
      );
      if (localVideo.duration - localVideo.currentTime > duration) return;
      fadeDuration = duration;
      syncPlayback();
    }
    const progress = min(1, nextVideo.currentTime / fadeDuration);
    blend = progress * progress * (3 - 2 * progress);
    if (progress >= 1) {
      releaseClip(localVideo);
      localVideo = nextVideo;
      nextVideo = null;
      prepareNext();
    }
  }
  $("chooseFile").onclick = () => $("localFile").click();
  $("localFile").onchange = () => {
    const files = Array.from($("localFile").files!, (file) =>
      window.orbit.filePath(file),
    );
    if (!files.length) return;
    $("localFile").value = "";
    getStep().videos = files;
    save();
    loadPlaylist(files);
  };
  function loadPlaylist(files: string[]) {
    releaseClip(localVideo);
    releaseClip(nextVideo);
    localVideo = nextVideo = null;
    blend = fadeDuration = 0;
    $("paths").hidden = !files.length;
    $("pathsList").replaceChildren(
      ...files.map((file) => {
        const item = document.createElement("li");
        item.textContent = file;
        return item;
      }),
    );
    playlist = files.slice();
    queue = [];
    paused = false;
    $("fileWarning").textContent = "";
    if (!files.length) {
      $("fileStatus").textContent = "Выберите один или несколько файлов";
      $("pauseFile").disabled = true;
      $("fadePanel").hidden = true;
      $("playlistInfo").textContent = "Случайный порядок · Повтор · Без звука";
      return;
    }
    $("pauseFile").disabled = false;
    localVideo = loadClip(takeFile());
    nextVideo = null;
    prepareNext();
  }
  $("pauseFile").onclick = () => {
    paused = !paused;
    syncPlayback();
  };

  return {
    syncPlayback,
    advancePlaylist,
    loadPlaylist,
    draw(drawClip: (video: HTMLVideoElement, alpha?: number) => void) {
      if (localVideo) drawClip(localVideo);
      if (nextVideo && blend) drawClip(nextVideo, blend);
    },
  };
}
