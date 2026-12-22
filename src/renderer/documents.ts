import {
  newProject,
  ProjectSchema,
  type Project,
  type Command,
} from "../project";
import { $ } from "./dom";
const key = "orbit-recovery-v1";
function fingerprint(p: Project) {
  return JSON.stringify({ ...p, index: 0 });
}
export function createDocuments(apply: (project: Project) => void) {
  let current = newProject(true),
    path = "",
    busy = false;
  let baseline = fingerprint(current);
  try {
    const draft = ProjectSchema.safeParse(
      JSON.parse(localStorage.getItem(key) || "null"),
    );
    if (draft.success) {
      current = draft.data;
      baseline = "";
      $("projectMessage").textContent =
        "Восстановлен черновик. Сохраните его в файл .orbit.";
    }
  } catch {}
  function dirty() {
    return baseline !== fingerprint(current);
  }
  function changed(p: Project) {
    current = p;
    const modified = dirty();
    const label =
      (path.split(/[\\/]/).pop() || "Новый проект") + (modified ? " •" : "");
    $("projectName").textContent = label;
    $("projectName").title = path || "Проект ещё не сохранён";
    document.title = label + " — ORBIT";
    try {
      if (modified) localStorage.setItem(key, JSON.stringify(current));
      else localStorage.removeItem(key);
    } catch {
      $("projectMessage").textContent =
        "Не удалось записать черновик. Сохраните проект в файл.";
    }
  }
  async function save(as = false) {
    const snapshot = structuredClone(current);
    const target = await window.orbit.save(snapshot, as);
    if (!target) return false;
    path = target;
    baseline = fingerprint(snapshot);
    changed(current);
    $("projectMessage").textContent = "";
    return true;
  }
  async function execute(command: Command) {
    if (busy) return;
    busy = true;
    try {
      if (command === "save" || command === "saveAs") {
        await save(command === "saveAs");
        return;
      }
      if (dirty()) {
        const choice = await window.orbit.confirm();
        if (choice === 2 || (choice === 0 && !(await save()))) return;
      }
      if (command === "close") {
        localStorage.removeItem(key);
        window.orbit.close();
        return;
      }
      let next: Project;
      if (command === "new") {
        await window.orbit.reset();
        next = newProject();
        path = "";
        $("projectMessage").textContent = "";
      } else {
        const result = await window.orbit.open(command === "startup");
        if (!result) return;
        next = result.project;
        path = result.path;
        $("projectMessage").textContent = result.missing.length
          ? "Не найдено файлов: " +
            result.missing.length +
            ". Выберите их заново в соответствующем слое. " +
            result.missing.slice(0, 3).join(" · ")
          : "";
      }
      baseline = fingerprint(next);
      apply(next);
      changed(next);
    } catch (e) {
      $("projectMessage").textContent =
        "Операция с проектом не выполнена. " + String(e).slice(0, 350);
    } finally {
      busy = false;
    }
  }
  window.orbit.listen(execute);
  $("openProject").onclick = () => execute("open");
  $("saveProject").onclick = () => execute("save");
  return { initial: current, changed };
}
