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
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const mode = filter.value;

  const visible = clips.filter((clip) => {
    if (mode === "unread" && clip.read) {
      return false;
    }

    if (mode === "quotes" && clip.type !== "quote") {
      return false;
    }

    if (!query) {
      return true;
    }

    return [clip.text, clip.title, clip.url].some((value) =>
      String(value || "").toLowerCase().includes(query)
    );
  });

  list.innerHTML = "";

  if (visible.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "Записей нет";
    list.appendChild(empty);
    return;
  }

  for (const clip of visible) {
    const item = document.createElement("li");
    item.className = "clip";

    if (clip.read) {
      item.classList.add("read");
    }

    const top = document.createElement("div");
    top.className = "clip-top";

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = clip.type === "quote" ? "Цитата" : "Страница";

    const date = document.createElement("span");
    date.className = "clip-date";
    date.textContent = formatDate(clip.createdAt);

    top.appendChild(badge);
    top.appendChild(date);

    const link = document.createElement("a");
    link.className = "clip-title";
    link.href = clip.url;
    link.rel = "noreferrer";
    link.dataset.action = "open";
    link.dataset.id = clip.id;
    link.textContent =
      clip.title || (clip.type === "quote" ? clip.text : clip.url);

    item.appendChild(top);
    item.appendChild(link);

    if (clip.type === "quote" && clip.text) {
      const text = document.createElement("p");
      text.className = "clip-text";
      text.textContent = clip.text;
      item.appendChild(text);
    }

    const source = document.createElement("p");
    source.className = "clip-source";
    source.textContent = hostname(clip.url);
    item.appendChild(source);

    const actions = document.createElement("div");
    actions.className = "clip-actions";
    actions.appendChild(
      actionButton(clip.read ? "Не прочитано" : "Прочитано", "toggle", clip.id)
    );
    actions.appendChild(actionButton("Копировать", "copy", clip.id));
    actions.appendChild(actionButton("Удалить", "delete", clip.id));
    item.appendChild(actions);

    list.appendChild(item);
  }
}

async function loadClips() {
  clips = await getClips();
  settings = await getSettings();
  render();
}

list.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-action]");

  if (!target) {
    return;
  }

  event.preventDefault();

  const clip = clips.find((item) => item.id === target.dataset.id);

  if (!clip) {
    return;
  }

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
    const value = clip.type === "quote" ? clip.text : clip.url;
    await navigator.clipboard.writeText(value);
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
  const link = document.createElement("a");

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

// загружаем записи при открытии popup
loadClips();
