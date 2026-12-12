import { addClip, getClips, getSettings } from "./utils/storage.js";

const MENU_SELECTION = "save-selection";
const MENU_PAGE = "save-page";
let badgeFlashTimer = null;

async function updateBadge() {
  if (badgeFlashTimer) {
    return;
  }

  const clips = await getClips();
  const settings = await getSettings();
  // считаем непрочитанные записи для бейджа
  const unread = clips.filter((clip) => !clip.read).length;
  const text = unread === 0 ? "" : unread > 99 ? "99+" : String(unread);

  await chrome.action.setBadgeText({ text });
  await chrome.action.setBadgeBackgroundColor({ color: settings.badgeColor });
}

async function flashBadge(text, color) {
  clearTimeout(badgeFlashTimer);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });

  badgeFlashTimer = setTimeout(() => {
    badgeFlashTimer = null;
    updateBadge();
  }, 800);
}

chrome.runtime.onInstalled.addListener(() => {
  // при установке меню создаем заново, чтобы не было дублей
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_SELECTION,
      title: "Сохранить цитату в Web Clipper",
      contexts: ["selection"],
    });

    chrome.contextMenus.create({
      id: MENU_PAGE,
      title: "Сохранить страницу в Web Clipper",
      contexts: ["page"],
    });
  });

  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  updateBadge();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === MENU_SELECTION && info.selectionText) {
    const result = await addClip({
      type: "quote",
      text: info.selectionText,
      title: tab?.title || "",
      url: tab?.url || "",
    });

    await flashBadge(
      result.added ? "OK" : "DUP",
      result.added ? "#1a7f37" : "#b45309"
    );
    return;
  }

  if (info.menuItemId === MENU_PAGE && tab) {
    const result = await addClip({
      type: "page",
      text: "",
      title: tab.title || "",
      url: tab.url || "",
    });

    await flashBadge(
      result.added ? "OK" : "DUP",
      result.added ? "#1a7f37" : "#b45309"
    );
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "save-current-tab") {
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.url || /^(chrome|edge):\/\//i.test(tab.url)) {
    return;
  }

  const result = await addClip({
    type: "page",
    text: "",
    title: tab.title || "",
    url: tab.url,
  });

  await flashBadge(
    result.added ? "OK" : "DUP",
    result.added ? "#1a7f37" : "#b45309"
  );
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.clips) {
    updateBadge();
  }

  if (areaName === "sync" && changes.settings) {
    updateBadge();
  }
});
