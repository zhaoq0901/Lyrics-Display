# Spotify Lyrics Panel

A Chrome extension that keeps Spotify lyrics in Chrome's built-in side panel while you browse. The panel stays in the browser window and does not create a separate taskbar window. Lyrics appear without song titles or descriptions, with generous spacing and a green theme. Click a lyric line to seek Spotify to that point. Scroll up to review earlier lines, then press **Sync** to return to the current line. The seek bar can be clicked or dragged to move playback. Playback controls are optional, and lyric text size is adjustable.

## Install

1. In Chrome, open `chrome://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select this folder.
3. Open Spotify Web Player at `https://open.spotify.com`, sign in, and start playback.
4. Open the Spotify **Lyrics** view for the playing track.
5. Click the small lyrics icon beside the Lyrics heading, or the extension toolbar icon. The lyrics will open in Chrome's side panel and remain available as you switch tabs.

If Spotify was already open when you installed or reloaded the extension, reload the Spotify tab once to connect it and show the in-page launch icon.

## How it works and limits

The extension mirrors the lyrics currently rendered in Spotify's Web Player. It detects Spotify's current line markers and visual emphasis, highlights that line, and scrolls it into view. Clicking a displayed line clicks the matching lyric in Spotify to seek playback. It also mirrors Spotify's play, pause, previous, and next controls. Keep the Spotify tab open with its Lyrics view open. On track changes, it resets the lyric list and removes any carried-over lines from the prior track. Spotify can change its page markup, which may temporarily affect detection.

Chrome's side panel is part of the browser window, not a separate desktop overlay. It stays available across tabs without adding a separate window to the taskbar.

This extension does not fetch or redistribute lyrics; it displays the lyrics already rendered in your signed-in Spotify session. Tracks without time-synced lyrics cannot provide a live line highlight.




