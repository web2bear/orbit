const { _electron } = require("playwright-core");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "orbit-test-"));
const video = path.join(tmp, "Тест #1 50%.mp4"),
  file = path.join(tmp, "Мой проект.orbit");
const video2 = path.join(tmp, "новое видео.mp4");
const broken = path.join(tmp, "bad.orbit");
const errors = [];
let app;
async function launch(args = []) {
  const packaged = process.argv.includes("--portable");
  app = await _electron.launch({
    executablePath: packaged
      ? path.resolve("release/Orbit/Orbit.exe")
      : require("electron"),
    args: [...(packaged ? [] : ["."]), "--user-data-dir=" + tmp, ...args],
    timeout: 15000,
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: file });
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
    dialog.showMessageBox = async () => ({ response: 1 });
  }, file);
  await p.waitForSelector(".pick");
  return p;
}
async function red(p) {
  await p.waitForFunction(
    () =>
      document
        .querySelector("canvas")
        .getContext("2d")
        .getImageData(20, 20, 1, 1).data[0] > 170,
  );
}
(async () => {
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "color=red:s=640x360:r=30",
    "-t",
    "1.2",
    "-c:v",
    "libx264",
    video,
  ]);
  fs.copyFileSync(video, video2);
  fs.writeFileSync(broken, '{"format":"orbit","version":2}');
  let p = await launch();
  await p.fill("#text", "Северное сияние");
  await p.selectOption("#scene", "21");
  await p.setInputFiles("#localFile", [video, video2]);
  await p.check("#repeat");
  await red(p);
  await p.click("#saveProject");
  await p.waitForFunction(() =>
    document.querySelector("#projectName").textContent.endsWith(".orbit"),
  );
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(saved.steps[0].videos, [video, video2]);
  assert.equal(saved.repeat, true);
  console.log("Saved paths OK");
  await app.close();
  app = null;
  p = await launch();
  await p.click("#openProject");
  await p.waitForFunction(
    () => document.querySelector("#scene").value === "21",
  );
  assert.equal(await p.inputValue("#text"), "Северное сияние");
  await red(p);
  const stage = app.waitForEvent("window", { timeout: 5000 });
  await p.click("#stage");
  const q = await stage;
  await red(q);
  console.log("Restart and stage OK");
  await p.locator(".pick").nth(1).click();
  await p.selectOption("#scene", "14");
  await p.waitForTimeout(600);
  assert.equal(await p.inputValue("#scene"), "14");
  await p.click("#saveProject");
  await p.waitForFunction(
    () => !document.querySelector("#projectName").textContent.includes("•"),
  );
  assert.equal(JSON.parse(fs.readFileSync(file, "utf8")).steps[1].scene, 14);
  const copy = path.join(tmp, "Другая копия.orbit");
  await app.evaluate(({ dialog }, target) => {
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: target });
  }, copy);
  await p.fill("#text", "Другой заголовок");
  await app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu().items[0].submenu.items[3].click(),
  );
  await p.waitForFunction(
    () =>
      document.querySelector("#projectName").textContent ===
      "Другая копия.orbit",
  );
  assert.equal(
    JSON.parse(fs.readFileSync(copy, "utf8")).steps[1].text,
    "Другой заголовок",
  );
  assert.notEqual(
    JSON.parse(fs.readFileSync(file, "utf8")).steps[1].text,
    "Другой заголовок",
  );
  await p.fill("#text", "Правка");
  await app.evaluate(({ dialog, Menu }) => {
    dialog.showMessageBox = async () => ({ response: 2 });
    Menu.getApplicationMenu().items[0].submenu.items[0].click();
  });
  await p.waitForTimeout(300);
  assert.equal(await p.inputValue("#text"), "Правка");
  await app.evaluate(({ dialog }) => {
    dialog.showMessageBox = async () => ({ response: 1 });
  });
  console.log("Save As and cancel New OK");
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [file],
    });
  }, broken);
  await p.click("#openProject");
  await p.waitForFunction(() =>
    document.querySelector("#projectMessage").textContent.includes("формат"),
  );
  assert.equal(await p.inputValue("#scene"), "14");
  assert.equal(errors.length, 0);
  await app.close();
  app = null;
  fs.unlinkSync(video);
  p = await launch([file]);
  await p.waitForFunction(() =>
    document
      .querySelector("#projectMessage")
      .textContent.includes("Не найдено"),
  );
  await p.locator(".pick").first().click();
  await red(p);
  console.log("Invalid format, startup argument and missing clip OK");
  await app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu().items[0].submenu.items[0].click(),
  );
  await p.waitForFunction(
    () => document.querySelectorAll(".pick").length === 1,
  );
  assert.equal(await p.inputValue("#text"), "");
  assert.equal(await p.inputValue("#scene"), "1");
  await p.screenshot({ path: path.join(tmp, "screen.png") });
  assert.equal(errors.length, 0);
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (app) await app.close();
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 4 });
  });
