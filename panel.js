const lyricsEl = document.querySelector("#lyrics");
const size = document.querySelector("#size");
const controls = document.querySelector("#controls");
const controlsToggle = document.querySelector("#show-controls");
const seek = document.querySelector("#seek");
let isSeeking = false;
let followActive = true;
let previousLines = "";
let previousActive = -1;
let lastState = {};

function render(state) {
  lastState = state || {};
  if (!state?.connected) {
    lyricsEl.innerHTML = `<p class="message">${escapeHtml(state?.error || "Open Spotify Web Player to connect.")}<br><br>Keep Spotify open in a tab while you browse.</p>`;
    previousLines = "";
    previousActive = -1;
    return;
  }
  if (!state.lines?.length) {
    lyricsEl.innerHTML = '<p class="message">Open the Lyrics view in Spotify to show the current song lyrics here.</p>';
    previousLines = "";
    previousActive = -1;
  } else {
    const signature = `${state.trackId || ""}::${state.lines.map(item => item.text).join("\n")}`;
    if (signature !== previousLines || lyricsEl.querySelectorAll(".line").length !== state.lines.length) {
      lyricsEl.replaceChildren(...state.lines.map((line, i) => createLine(line, i)));
      previousLines = signature;
      previousActive = -1;
    } else {
      [...lyricsEl.querySelectorAll(".line")].forEach((button, i) => {
        button.classList.toggle("active", !!state.lines[i]?.active);
        button.dataset.sourceIndex = state.lines[i]?.sourceIndex ?? i;
        button.setAttribute("aria-current", state.lines[i]?.active ? "true" : "false");
      });
    }
    const activeIndex = state.lines.findIndex(line => line.active);
    if (followActive && activeIndex >= 0 && activeIndex !== previousActive) {
      previousActive = activeIndex;
      requestAnimationFrame(() => lyricsEl.querySelectorAll(".line")[activeIndex]?.scrollIntoView({ block: "center", behavior: "smooth" }));
    }
  }
  const durationSeconds = parseTime(state.duration);
  const currentSeconds = parseTime(state.current);
  document.querySelector("#duration").textContent = state.duration || "0:00";
  if (!isSeeking) {
    seek.max = String(Math.max(durationSeconds, 1));
    seek.value = String(Math.min(currentSeconds, durationSeconds || currentSeconds));
    document.querySelector("#current").textContent = state.current || "0:00";
    updateSeekFill();
  }
  document.querySelector("#play").textContent = state.playing ? "Ⅱ" : "▶";
}
function createLine(line, i) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `line${line.active ? " active" : ""}`;
  button.style.fontSize = `${size.value}px`;
  button.textContent = line.text;
  button.dataset.sourceIndex = line.sourceIndex ?? i;
  button.setAttribute("aria-label", `Jump to lyric: ${line.text}`);
  button.setAttribute("aria-current", line.active ? "true" : "false");
  button.addEventListener("click", () => sendControl("seek-line", { index: Number(button.dataset.sourceIndex) }));
  return button;
}
function sendControl(action, extra = {}) {
  chrome.runtime.sendMessage({ type: "control", action, tabId: lastState.tabId, ...extra });
}
function parseTime(value) {
  const match = String(value || "").match(/^(\d+):(\d{2})$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
}
function formatTime(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}
function updateSeekFill() {
  const percent = Number(seek.max) ? Number(seek.value) / Number(seek.max) * 100 : 0;
  seek.style.setProperty("--seek-fill", `${percent}%`);
}
function escapeHtml(s) { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; }
async function refresh() {
  try { render(await chrome.runtime.sendMessage({ type: "get-state" })); }
  catch { render({ connected: false, error: "Could not reach Spotify. Reload its tab and try again." }); }
}
async function syncToCurrent() {
  followActive = true;
  await refresh();
  const activeIndex = lastState.lines?.findIndex(line => line.active) ?? -1;
  if (activeIndex >= 0) {
    previousActive = activeIndex;
    lyricsEl.querySelectorAll(".line")[activeIndex]?.scrollIntoView({ block: "center", behavior: "smooth" });
  } else {
    lyricsEl.scrollTo({ top: 0, behavior: "smooth" });
  }
}
async function seekByKeyboard(event) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const line = event.target.closest(".line");
  if (!line) return;
  event.preventDefault();
  sendControl("seek-line", { index: Number(line.dataset.sourceIndex) });
}
size.addEventListener("input", () => lyricsEl.querySelectorAll(".line").forEach(el => el.style.fontSize = `${size.value}px`));
seek.addEventListener("pointerdown", () => { isSeeking = true; });
seek.addEventListener("input", () => {
  isSeeking = true;
  document.querySelector("#current").textContent = formatTime(seek.value);
  updateSeekFill();
});
seek.addEventListener("change", () => {
  const seconds = Number(seek.value);
  isSeeking = false;
  document.querySelector("#current").textContent = formatTime(seconds);
  updateSeekFill();
  sendControl("seek-time", { seconds });
});
lyricsEl.addEventListener("keydown", seekByKeyboard);
lyricsEl.addEventListener("wheel", () => { followActive = false; }, { passive: true });
lyricsEl.addEventListener("pointerdown", event => { if (event.target === lyricsEl) followActive = false; });
document.querySelector("#sync").addEventListener("click", syncToCurrent);
controlsToggle.addEventListener("change", () => { controls.hidden = !controlsToggle.checked; chrome.storage.local.set({ showControls: controlsToggle.checked }); });
document.querySelector("#settings").addEventListener("click", () => { const pop = document.querySelector("#settings-pop"); pop.hidden = !pop.hidden; });
document.querySelector("#spotify-link").addEventListener("click", () => chrome.runtime.sendMessage({ type: "open-spotify" }));
document.querySelectorAll("[data-action]").forEach(button => button.addEventListener("click", () => sendControl(button.dataset.action)));
chrome.storage.local.get(["fontSize", "showControls"], values => {
  if (values.fontSize) size.value = values.fontSize;
  if (values.showControls === false) { controlsToggle.checked = false; controls.hidden = true; }
});
size.addEventListener("change", () => chrome.storage.local.set({ fontSize: size.value }));
refresh();
setInterval(refresh, 700);







