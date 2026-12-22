import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  shell,
  desktopCapturer,
} from "electron";
import { join, resolve, extname, basename } from "node:path";
import { readFile, writeFile, rename, unlink, stat } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { ProjectSchema, type Command, type OpenResult } from "./project";
const filters = [{ name: "Проект ORBIT", extensions: ["orbit"] }];
let currentPath = "",
  closing = false;
const startupFile = process.argv
  .slice(1)
  .find(
    (arg) => !arg.startsWith("-") && extname(arg).toLowerCase() === ".orbit",
  );
const maxSize = 16 * 1024 * 1024;
async function readProject(path: string): Promise<OpenResult> {
  if ((await stat(path)).size > maxSize)
    throw Error("Размер проекта превышает 16 МБ.");
  const parsed = ProjectSchema.safeParse(
    JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, "")),
  );
  if (!parsed.success)
    throw Error("Неизвестный формат или некорректные данные проекта ORBIT.");
  const project = parsed.data;
  const missing: string[] = [];
  const files = project.steps.flatMap(({ videos, logo }) =>
    logo ? [...videos, logo] : videos,
  );
  for (const file of new Set(files)) {
    if (
      !(await stat(file).then(
        (s) => s.isFile(),
        () => false,
      ))
    )
      missing.push(file);
  }
  return { project, path, missing };
}
function registerProjectIO(win: BrowserWindow) {
  function handle(channel: string, handler: (...args: any[]) => unknown) {
    ipcMain.handle(channel, (event, ...args) => {
      if (event.senderFrame !== win.webContents.mainFrame)
        throw Error("Недоступно");
      return handler(...args);
    });
  }
  handle("open", async (startup: boolean) => {
    let path = startup && startupFile ? resolve(startupFile) : "";
    if (!path) {
      const result = await dialog.showOpenDialog(win, {
        title: "Открыть проект",
        filters,
        properties: ["openFile"],
      });
      if (result.canceled) return null;
      path = result.filePaths[0];
    }
    if (extname(path).toLowerCase() !== ".orbit")
      throw Error("Выберите файл .orbit");
    const data = await readProject(path);
    currentPath = path;
    return data;
  });
  handle("save", async (data: unknown, as: boolean) => {
    const project = ProjectSchema.parse(data);
    const json = JSON.stringify(project, null, 2);
    if (Buffer.byteLength(json) > maxSize)
      throw Error("Размер проекта превышает 16 МБ.");
    let path = currentPath;
    if (!path || as) {
      const result = await dialog.showSaveDialog(win, {
        title: "Сохранить проект",
        defaultPath: path || "Сценарий.orbit",
        filters,
      });
      if (result.canceled || !result.filePath) return null;
      path = result.filePath;
      if (extname(path).toLowerCase() !== ".orbit") path += ".orbit";
    }
    const tmp = path + "." + randomUUID() + ".tmp";
    try {
      await writeFile(tmp, json, { flag: "wx", flush: true });
      await rename(tmp, path);
    } finally {
      await unlink(tmp).catch(() => {});
    }
    currentPath = path;
    return path;
  });
  handle("reset", () => {
    currentPath = "";
  });
  handle(
    "confirm",
    async () =>
      (
        await dialog.showMessageBox(win, {
          type: "question",
          message: "Сохранить изменения в проекте?",
          detail: currentPath ? basename(currentPath) : "Новый проект",
          buttons: ["Сохранить", "Не сохранять", "Отмена"],
          defaultId: 0,
          cancelId: 2,
        })
      ).response,
  );
  ipcMain.on("close-approved", (event) => {
    if (event.sender === win.webContents) {
      closing = true;
      win.close();
    }
  });
}
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1480,
    height: 960,
    minWidth: 990,
    minHeight: 650,
    backgroundColor: "#0b0b10",
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  const command = (name: Command) => win.webContents.send("command", name);
  registerProjectIO(win);
  win.on("close", (ev) => {
    if (
      !closing &&
      !win.webContents.isCrashed() &&
      !win.webContents.isLoading()
    ) {
      ev.preventDefault();
      command("close");
    }
  });
  win.on("closed", () => app.quit());
  const entries: [string, string, Command][] = [
    ["Создать", "Ctrl+N", "new"],
    ["Открыть…", "Ctrl+O", "open"],
    ["Сохранить", "Ctrl+S", "save"],
    ["Сохранить как…", "Ctrl+Shift+S", "saveAs"],
  ];
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Файл",
        submenu: [
          ...entries.map(([label, accelerator, cmd]) => ({
            label,
            accelerator,
            click: () => command(cmd),
          })),
          { type: "separator" },
          { label: "Выход", click: () => win.close() },
        ],
      },
      {
        label: "Правка",
        submenu: [
          { role: "undo", label: "Отменить" },
          { role: "redo", label: "Повторить" },
          { role: "cut", label: "Вырезать" },
          { role: "copy", label: "Копировать" },
          { role: "paste", label: "Вставить" },
          { role: "selectAll", label: "Выделить всё" },
        ],
      },
    ]),
  );
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === "about:blank")
      return {
        action: "allow",
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          backgroundColor: "#000000",
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            backgroundThrottling: false,
          },
        },
      };
    if (
      /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}(&t=[0-9hms]+)?$/.test(
        url,
      )
    )
      void shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("did-create-window", (stage) => {
    stage.removeMenu();
    stage.webContents.on("will-navigate", (ev) => ev.preventDefault());
  });
  // Only a window explicitly chosen in the native dialog is shared.
  win.webContents.session.setDisplayMediaRequestHandler(
    async (request, callback) => {
      if (request.frame !== win.webContents.mainFrame || !request.userGesture)
        return callback({});
      try {
        const windows = (
          await desktopCapturer.getSources({
            types: ["window"],
            thumbnailSize: { width: 0, height: 0 },
          })
        )
          .filter((w) => /YouTube/i.test(w.name))
          .slice(0, 6);
        if (windows.length) {
          const { response } = await dialog.showMessageBox(win, {
            message: "Выберите отдельное окно с YouTube",
            detail: "Весь контент выбранного окна будет виден на сцене.",
            buttons: ["Отмена", ...windows.map((w) => w.name)],
            cancelId: 0,
            defaultId: 0,
          });
          if (response > 0) return callback({ video: windows[response - 1] });
        } else
          await dialog.showMessageBox(win, {
            message:
              "Сначала откройте ролик YouTube в отдельном окне браузера.",
          });
      } catch (error) {
        console.error(error);
      }
      callback({});
    },
  );
  await win.loadFile(join(__dirname, "index.html"));
  if (startupFile) command("startup");
});
