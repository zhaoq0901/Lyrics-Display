(() => {
  const clean = s => (s || "").replace(/\s+/g, " ").trim();
  const candidates = [
    '[data-testid="lyrics-line"]',
    '[data-testid="lyrics-lyricsContentWrapper"] [class*="LyricsLine"]',
    '[class*="lyrics-lyricsContentWrapper"] [class*="LyricsLine"]',
    '[class*="lyrics-lyricsContentWrapper"] [class*="lyrics-lyricsContent"]'
  ];
  function lyricNodes() {
    for (const selector of candidates) {
      const nodes = [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length && clean(el.innerText));
      if (nodes.length >= 2) return nodes;
    }
    return [];
  }
  function explicitActive(el, allLines) {
    for (let node = el, depth = 0; node && depth < 4; node = node.parentElement, depth++) {
      if (node !== el && allLines.filter(line => node.contains(line)).length > 1) continue;
      const classes = typeof node.className === "string" ? node.className : "";
      if (/active|current|highlight|playing|karaoke/i.test(classes)) return true;
      if (node.getAttribute("aria-current") === "true" || node.getAttribute("aria-selected") === "true") return true;
      if (["true", "1", "active", "current"].includes((node.getAttribute("data-active") || "").toLowerCase())) return true;
      if (["true", "1", "active", "current"].includes((node.getAttribute("data-current") || "").toLowerCase())) return true;
    }
    return false;
  }
  function visualScore(el) {
    const style = getComputedStyle(el);
    const opacity = Number.parseFloat(style.opacity) || 0;
    const weight = Number.parseInt(style.fontWeight, 10) || 400;
    const rgb = style.color.match(/[0-9.]+/g)?.map(Number) || [128, 128, 128];
    const brightness = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    return opacity * 0.55 + brightness * 0.3 + Math.min(weight, 800) / 800 * 0.15;
  }
  function getLines() {
    const nodes = lyricNodes();
    const lines = nodes.map((el, sourceIndex) => ({ sourceIndex, text: clean(el.innerText), active: explicitActive(el, nodes), score: visualScore(el) }))
      .filter(line => line.text && line.text.length < 180);
    if (lines.length > 1 && !lines.some(line => line.active)) {
      const scores = lines.map(line => line.score);
      const highest = Math.max(...scores);
      const lowest = Math.min(...scores);
      if (highest - lowest >= 0.12) lines[scores.indexOf(highest)].active = true;
    }
    return lines.map(({ sourceIndex, text, active }) => ({ sourceIndex, text, active }));
  }
  function findButton(testid, label) {
    return document.querySelector(`[data-testid="${testid}"]`) || [...document.querySelectorAll("button")].find(button => (button.getAttribute("aria-label") || "").toLowerCase().includes(label));
  }
  function clockSeconds(value) {
    const match = String(value || "").match(/^(\d+):(\d{2})$/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  }
  function seekToTime(seconds) {
    const position = Math.max(0, Number(seconds) || 0);
    const root = document.querySelector('[data-testid="progress-bar"], [data-testid="playback-progressbar"], [data-testid="playback-progress-bar"]');
    const slider = root?.matches('input[type="range"], [role="slider"]') ? root : (root?.querySelector('input[type="range"], [role="slider"]') || root);
    if (!slider) return false;
    const duration = clockSeconds(document.querySelector('[data-testid="playback-duration"], [data-testid="playback_duration"]')?.textContent);
    const input = slider instanceof HTMLInputElement ? slider : null;
    if (input) {
      const min = Number(input.min) || 0;
      const max = Number(input.max) || duration || 100;
      const ratio = duration ? Math.max(0, Math.min(1, position / duration)) : 0;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, String(min + ratio * (max - min)));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    const bounds = slider.getBoundingClientRect();
    if (!bounds.width) return false;
    const ratio = duration ? Math.max(0, Math.min(1, position / duration)) : 0;
    const clientX = bounds.left + bounds.width * ratio;
    const clientY = bounds.top + bounds.height / 2;
    slider.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, clientX, clientY, buttons: 1 }));
    slider.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerId: 1, pointerType: "mouse", isPrimary: true, clientX, clientY, buttons: 0 }));
    slider.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, clientX, clientY }));
    return true;
  }
  function trackIdentity() {
    const bar = document.querySelector('[data-testid="now-playing-bar"], [data-testid="main-view-player-bar"], [data-testid="bottom-bar"]');
    const link = bar?.querySelector('[data-testid="context-item-link"], [data-testid="nowplaying-track-link"], a[href*="/track/"]');
    const match = link?.href?.match(/\/track\/([a-zA-Z0-9]+)/);
    if (match) return match[1];
    const title = clean(bar?.querySelector('[data-testid="context-item-info-title"], [data-testid="nowplaying-track-link"]')?.textContent);
    const artist = clean(bar?.querySelector('[data-testid="context-item-info-artist"], [data-testid="nowplaying-artist"]')?.textContent);
    return title ? `${title}|${artist}` : "";
  }
  let trackedId = "";
  let priorLines = [];
  let staleLines = [];
  let waitingForNewLyrics = false;
  function withoutStaleTrackPrefix(lines, previous) {
    if (lines.length < 3 || previous.length < 2) return lines;
    let prefix = 0;
    while (prefix < lines.length && prefix < previous.length && lines[prefix].text === previous[prefix].text) prefix++;
    if (prefix >= Math.min(3, previous.length) && prefix < lines.length) return lines.slice(prefix);
    for (let overlap = Math.min(previous.length, lines.length); overlap >= Math.min(3, previous.length); overlap--) {
      const matches = previous.slice(previous.length - overlap).every((line, i) => line.text === lines[i].text);
      if (matches && overlap < lines.length) return lines.slice(overlap);
    }
    return lines;
  }
  function trackLyrics() {
    const id = trackIdentity();
    let lines = getLines();
    if (id && trackedId && id !== trackedId) {
      staleLines = priorLines;
      waitingForNewLyrics = lines.length === 0 || lines.map(line => line.text).join("\n") === staleLines.map(line => line.text).join("\n");
      trackedId = id;
      if (!waitingForNewLyrics) lines = withoutStaleTrackPrefix(lines, staleLines);
    } else if (id && !trackedId) {
      trackedId = id;
    }
    if (waitingForNewLyrics) {
      const sameAsOld = lines.map(line => line.text).join("\n") === staleLines.map(line => line.text).join("\n");
      if (!lines.length || sameAsOld) lines = [];
      else {
        lines = withoutStaleTrackPrefix(lines, staleLines);
        waitingForNewLyrics = false;
      }
    }
    if (lines.length) priorLines = lines;
    return { trackId: id, lines };
  }
  function readState() {
    const play = findButton("control-button-playpause", "pause") || findButton("control-button-playpause", "play");
    const aria = (play?.getAttribute("aria-label") || "").toLowerCase();
    return {
      ...trackLyrics(), playing: aria.includes("pause"),
      current: document.querySelector('[data-testid="playback-position"], [data-testid="player-position"]')?.textContent?.trim() || "",
      duration: document.querySelector('[data-testid="playback-duration"], [data-testid="playback_duration"]')?.textContent?.trim() || "",
      hasPlayer: !!play
    };
  }
  function addLaunchButton() {
    if (document.getElementById("spotify-floating-lyrics-launch")) return;
    const heading = [...document.querySelectorAll("h1,h2,h3,[role=heading]")]
      .find(el => clean(el.textContent).toLowerCase() === "lyrics" && el.getClientRects().length);
    if (!heading || lyricNodes().length < 2) return;
    const host = document.createElement("span");
    host.id = "spotify-floating-lyrics-launch";
    host.style.cssText = "display:inline-flex;vertical-align:middle;margin-left:10px";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>button{width:32px;height:32px;border:0;border-radius:50%;display:grid;place-items:center;color:#fff;background:#ffffff20;cursor:pointer;transition:background .15s,transform .15s}button:hover{background:#ffffff38;transform:scale(1.06)}svg{width:18px;height:18px}</style><button title="Open lyrics panel" aria-label="Open lyrics panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 9h10M7 13h10M7 17h6"/><path d="M17 15v4"/></svg></button>`;
    root.querySelector("button").addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-floating" }));
    heading.insertAdjacentElement("afterend", host);
  }
  const observer = new MutationObserver(addLaunchButton);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addLaunchButton();

  chrome.runtime.onMessage.addListener((msg, sender, respond) => {
    if (msg?.type === "read-state") { respond(readState()); return; }
    if (msg?.type !== "control") return;
    if (msg.action === "seek-time") { respond({ ok: seekToTime(msg.seconds) }); return; }
    if (msg.action === "seek-line") {
      const target = lyricNodes()[Number(msg.index)];
      if (target) target.click();
      respond({ ok: !!target });
      return;
    }
    const selectors = {
      toggle: ["control-button-playpause", ""],
      next: ["control-button-skip-forward", "next"],
      previous: ["control-button-skip-back", "previous"]
    };
    const [testid, label] = selectors[msg.action] || [];
    if (!testid) { respond({ ok: false }); return; }
    const button = findButton(testid, label);
    button?.click();
    respond({ ok: !!button });
  });
})();




