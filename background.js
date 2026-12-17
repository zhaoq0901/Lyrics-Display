chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

async function spotifyTab() {
  const tabs = await chrome.tabs.query({ url: "https://open.spotify.com/*" });
  return tabs.find(t => t.active) || tabs[0] || null;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type === "open-floating") {
    const windowId = sender.tab?.windowId;
    if (windowId !== undefined) chrome.sidePanel.open({ windowId }).catch(() => {});
    return;
  }
  if (message?.type === "get-state") {
    spotifyTab().then(async tab => {
      if (!tab) return respond({ connected: false, error: "Open Spotify Web Player and start a song." });
      try { respond({ ...(await chrome.tabs.sendMessage(tab.id, { type: "read-state" })), connected: true, tabId: tab.id }); }
      catch { respond({ connected: false, error: "Reload the Spotify tab to connect the extension." }); }
    });
    return true;
  }
  if (message?.type === "control") {
    (async () => {
      let tab = null;
      if (Number.isInteger(message.tabId)) {
        try { tab = await chrome.tabs.get(message.tabId); } catch {}
        if (tab && !tab.url?.startsWith("https://open.spotify.com/")) tab = null;
      }
      tab ||= await spotifyTab();
      if (!tab) return respond({ ok: false });
      try { respond(await chrome.tabs.sendMessage(tab.id, { type: "control", action: message.action, index: message.index })); }
      catch { respond({ ok: false }); }
    })();
    return true;
  }
  if (message?.type === "open-spotify") {
    spotifyTab().then(tab => tab ? chrome.tabs.update(tab.id, { active: true }) : chrome.tabs.create({ url: "https://open.spotify.com/" }));
  }
});


