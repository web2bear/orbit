import { contextBridge, ipcRenderer, webUtils } from "electron";
import type { Desktop } from "./project";
const api: Desktop = {
  filePath: (file) => webUtils.getPathForFile(file),
  open: (startup) => ipcRenderer.invoke("open", startup),
  save: (project, as) => ipcRenderer.invoke("save", project, as),
  confirm: () => ipcRenderer.invoke("confirm"),
  reset: () => ipcRenderer.invoke("reset"),
  close: () => ipcRenderer.send("close-approved"),
  listen: (handler) => {
    ipcRenderer.on("command", (_, cmd) => handler(cmd));
  },
};
contextBridge.exposeInMainWorld("orbit", api);
