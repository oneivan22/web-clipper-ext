const DEFAULT_SETTINGS = {
  badgeColor: "#1f1f1f",
  maxItems: 50,
  autoMarkRead: true,
};

export async function getClips() {
  const { clips = [] } = await chrome.storage.local.get({ clips: [] });
  return clips;
}

async function saveClips(clips) {
  await chrome.storage.local.set({ clips });
}

export async function addClip(data) {
  const clips = await getClips();
  const url = String(data.url || "");
  const text = String(data.text || "");

  // если такая запись уже есть, не добавляем ее
  if (clips.some((clip) => clip.url === url && clip.text === text)) {
    return { added: false, reason: "duplicate" };
  }

  const settings = await getSettings();
  const clip = {
    id: crypto.randomUUID(),
    type: data.type,
    text,
    title: String(data.title || ""),
    url,
    createdAt: new Date().toISOString(),
    read: false,
  };

  // при превышении лимита старые записи отпадают
  const next = [clip, ...clips];
  const maxItems = Math.max(1, Number(settings.maxItems) || 50);

  await saveClips(next.slice(0, maxItems));
  return { added: true, clip };
}

export async function removeClip(id) {
  const clips = await getClips();
  await saveClips(clips.filter((clip) => clip.id !== id));
}

export async function toggleClipRead(id) {
  const clips = await getClips();
  await saveClips(
    clips.map((clip) =>
      clip.id === id ? { ...clip, read: !clip.read } : clip
    )
  );
}

export async function clearReadClips() {
  const clips = await getClips();
  await saveClips(clips.filter((clip) => !clip.read));
}

export async function getSettings() {
  const { settings = {} } = await chrome.storage.sync.get({ settings: {} });
  return { ...DEFAULT_SETTINGS, ...settings };
}

export async function saveSettings(settings) {
  const next = {
    ...DEFAULT_SETTINGS,
    ...settings,
    maxItems: Math.min(
      200,
      Math.max(10, Number(settings.maxItems) || DEFAULT_SETTINGS.maxItems)
    ),
  };

  await chrome.storage.sync.set({ settings: next });
  return next;
}
