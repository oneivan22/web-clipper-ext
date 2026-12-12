import { getSettings, saveSettings } from "../utils/storage.js";

const form = document.getElementById("settings-form");
const badgeColor = document.getElementById("badge-color");
const maxItems = document.getElementById("max-items");
const autoMarkRead = document.getElementById("auto-mark-read");
const status = document.getElementById("status");

async function loadSettings() {
  const settings = await getSettings();
  badgeColor.value = settings.badgeColor;
  maxItems.value = settings.maxItems;
  autoMarkRead.checked = settings.autoMarkRead;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  await saveSettings({
    badgeColor: badgeColor.value,
    maxItems: Number(maxItems.value),
    autoMarkRead: autoMarkRead.checked,
  });

  status.textContent = "Сохранено";
});

loadSettings();
