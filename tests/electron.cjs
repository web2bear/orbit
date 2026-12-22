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
const logo = path.join(tmp, "Лого #1 50%.svg");
const broken = path.join(tmp, "bad.orbit");
const errors = [];
let app;
async function launch(args = []) {
  const packaged = process.argv.includes("--portable");
  app = await _electron.launch({
    executablePath: packaged
      ? path.resolve("release/Orbit/Orbit.exe")
      : require("electron"),
    args: [
      ...(packaged ? [] : ["."]),
      ...(process.env.GITHUB_ACTIONS ? ["--enable-unsafe-swiftshader"] : []),
      "--user-data-dir=" + tmp,
      ...args,
    ],
    timeout: 30000,
  });
  const p = await app.firstWindow();
  p.setDefaultTimeout(process.env.GITHUB_ACTIONS ? 20000 : 6000);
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
async function checkText(p, minWidth, maxWidth, minLight, maxLight) {
  await p.waitForFunction(
    ([lo, hi, dark, bright]) => {
      const ctx = document.querySelector("#view").getContext("2d");
      const pixels = ctx.getImageData(0, 280, 1280, 160).data;
      let left = 1280,
        right = 0,
        peak = 0;
      for (let i = 1; i < pixels.length; i += 4) {
        peak = Math.max(peak, pixels[i]);
        if (pixels[i] < 60) continue;
        const x = (i >> 2) % 1280;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      const width = Math.max(0, right - left);
      return width >= lo && width <= hi && peak >= dark && peak <= bright;
    },
    [minWidth, maxWidth, minLight, maxLight],
  );
}
async function greenLogo(p, x, y) {
  await p.waitForFunction(
    ([x, y]) => {
      const canvas = document.querySelector("canvas");
      const pixel = canvas
        .getContext("2d")
        .getImageData(canvas.width * x, canvas.height * y, 1, 1).data;
      return pixel[1] > 240 && pixel[0] < 15;
    },
    [x, y],
  );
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
  fs.writeFileSync(
    logo,
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="lime"/></svg>',
  );
  fs.writeFileSync(broken, '{"format":"orbit","version":2}');
  let p = await launch();
  assert.equal(await p.inputValue("#visible"), "100");
  await p.selectOption("#scene", "21");
  await p.selectOption("#motion", "still");
  await p.fill("#text", "HHHH");
  await p.press("#letterSpacing", "Home");
  await checkText(p, 200, 340, 250, 255);
  await p.press("#letterSpacing", "End");
  await checkText(p, 430, 600, 250, 255);
  await p.press("#textTransparency", "End");
  await checkText(p, 0, 0, 0, 10);
  for (let i = 0; i < 5; i++) await p.press("#textTransparency", "PageDown");
  await checkText(p, 430, 600, 120, 135);
  await p.fill("#text", "Северное сияние");
  await p.setInputFiles("#localFile", [video, video2]);
  await p.check("#repeat");
  await red(p);
  await p.setInputFiles("#logoFile", logo);
  await greenLogo(p, 0.86, 0.14);
  await p.locator("#view").scrollIntoViewIfNeeded();
  const box = await p.locator("#view").boundingBox();
  await p.mouse.move(box.x + box.width * 0.86, box.y + box.height * 0.14);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.05, box.y + box.height * 0.95, {
    steps: 5,
  });
  await p.mouse.up();
  await greenLogo(p, 0.1, 0.9);
  await p.locator("#logoSize").press("ArrowRight");
  await p.click("#saveProject");
  await p.waitForFunction(() =>
    document.querySelector("#projectName").textContent.endsWith(".orbit"),
  );
  const saved = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.deepEqual(saved.steps[0].videos, [video, video2]);
  assert.equal(saved.steps[0].logo, logo);
  assert.equal(saved.steps[0].logoX, 0);
  assert.equal(saved.steps[0].logoY, 100);
  assert.equal(saved.steps[0].logoSize, 21);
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
  assert.equal(await p.inputValue("#letterSpacing"), "60");
  assert.equal(await p.inputValue("#textTransparency"), "50");
  console.log("Text spacing, transparency and reload OK");
  await red(p);
  const stage = app.waitForEvent("window", { timeout: 5000 });
  await p.click("#stage");
  const q = await stage;
  await red(q);
  await greenLogo(q, 0.1, 0.9);
  await p.click("#removeLogo");
  await q.waitForFunction(() => {
    const c = document.querySelector("canvas");
    return (
      c.getContext("2d").getImageData(c.width * 0.1, c.height * 0.9, 1, 1)
        .data[0] > 170
    );
  });
  console.log("Logo drag, resize, reload, projection and removal OK");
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
  const legacy = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const step of legacy.steps) {
    delete step.letterSpacing;
    delete step.textTransparency;
    step.visible = 90;
    for (const key of ["logo", "logoX", "logoY", "logoSize"]) delete step[key];
  }
  fs.writeFileSync(file, JSON.stringify(legacy));
  p = await launch([file]);
  await p.waitForFunction(() =>
    document
      .querySelector("#projectMessage")
      .textContent.includes("Не найдено"),
  );
  await p.locator(".pick").first().click();
  assert.equal(await p.isHidden("#logoControls"), true);
  assert.equal(await p.inputValue("#letterSpacing"), "10");
  assert.equal(await p.inputValue("#textTransparency"), "0");
  assert.equal(await p.inputValue("#visible"), "90");
  await p.click("#reset");
  assert.equal(await p.inputValue("#visible"), "100");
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
