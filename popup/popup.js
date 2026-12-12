import {
  addClip,
  clearReadClips,
  getClips,
  getSettings,
  removeClip,
  toggleClipRead,
} from "../utils/storage.js";

const list = document.getElementById("clips");
const search = document.getElementById("search");
const filter = document.getElementById("filter");
const status = document.getElementById("status");
const saveCurrent = document.getElementById("save-current");
const clearRead = document.getElementById("clear-read");
const exportButton = document.getElementById("export");
const settingsButton = document.getElementById("settings");

let clips = [];
let settings = { autoMarkRead: true };

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function setStatus(message, ok = false) {
  status.textContent = message;
  status.classList.toggle("ok", ok);
}

function hostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ru-RU");
}

function actionButton(text, action, id) {
  const button = make("button", "", text);
  button.type = "button";
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const mode = filter.value;

  const visible = clips.filter((clip) => {
    if (mode === "unread" && clip.read) return false;
    if (mode === "quotes" && clip.type !== "quote") return false;
    if (!query) return true;
    return [clip.text, clip.title, clip.url].some((value) =>
      String(value || "").toLowerCase().includes(query)
    );
  });

  list.replaceChildren();

  if (visible.length === 0) {
    list.append(make("li", "empty", "Записей нет"));
    return;
  }

  for (const clip of visible) {
    const item = make("li", "clip" + (clip.read ? " read" : ""));
    const top = make("div", "clip-top");
    top.append(
      make("span", "badge", clip.type === "quote" ? "Цитата" : "Страница"),
      make("span", "clip-date", formatDate(clip.createdAt))
    );

    const link = make(
      "a",
      "clip-title",
      clip.title || (clip.type === "quote" ? clip.text : clip.url)
    );
    link.href = clip.url;
    link.rel = "noreferrer";
    link.dataset.action = "open";
    link.dataset.id = clip.id;

    item.append(top, link);

    if (clip.type === "quote" && clip.text) {
      item.append(make("p", "clip-text", clip.text));
    }

    item.append(make("p", "clip-source", hostname(clip.url)));

    const actions = make("div", "clip-actions");
    actions.append(
      actionButton(clip.read ? "Не прочитано" : "Прочитано", "toggle", clip.id),
      actionButton("Копировать", "copy", clip.id),
      actionButton("Удалить", "delete", clip.id)
    );
    item.append(actions);

    list.append(item);
  }
}

async function loadClips() {
  clips = await getClips();
  settings = await getSettings();
  render();
}

list.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;

  event.preventDefault();
  const clip = clips.find((item) => item.id === target.dataset.id);
  if (!clip) return;

  if (target.dataset.action === "open") {
    if (settings.autoMarkRead && !clip.read) {
      await toggleClipRead(clip.id);
    }
    await chrome.tabs.create({ url: clip.url });
    window.close();
    return;
  }

  if (target.dataset.action === "toggle") {
    await toggleClipRead(clip.id);
    await loadClips();
    return;
  }

  if (target.dataset.action === "copy") {
    await navigator.clipboard.writeText(
      clip.type === "quote" ? clip.text : clip.url
    );
    setStatus("Скопировано", true);
    return;
  }

  if (target.dataset.action === "delete") {
    await removeClip(clip.id);
    await loadClips();
  }
});

search.addEventListener("input", render);
filter.addEventListener("change", render);

saveCurrent.addEventListener("click", async () => {
  setStatus("");

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url || /^(chrome|edge):\/\//i.test(tab.url)) {
    setStatus("Системные страницы сохранять нельзя");
    return;
  }

  const result = await addClip({
    type: "page",
    text: "",
    title: tab.title || "",
    url: tab.url,
  });

  await loadClips();
  setStatus(
    result.added ? "Страница сохранена" : "Страница уже сохранена",
    result.added
  );
});

clearRead.addEventListener("click", async () => {
  await clearReadClips();
  await loadClips();
  setStatus("Прочитанные удалены", true);
});

exportButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(clips, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = make("a");
  link.href = url;
  link.download = "web-clipper-export.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
});

settingsButton.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

loadClips();
