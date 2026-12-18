[한국어](README.md) | [English](README.en.md)

# First Two Minutes (첫 2분)

A Korean static web app that helps you pick a single first action when starting a task feels hard. It is not a medical device or an ADHD diagnosis/treatment tool.

## Key Features

- **Rule-based suggestions of 3 first actions**: Uses Korean domain patterns — studying, writing, coding/GitHub, administration/banking/payments, reservations/phone calls, design/editing, cooking/grocery shopping, organizing/cleaning, exercise, etc. — to suggest 3 candidate first actions you can start within 2 minutes.
- **Flexible start timer & browser-tab countdown**: Supports 2/5/10-minute presets or a custom 1–60 minute setting, and while the timer runs, the remaining time is shown in the browser tab title (`01:42 · 첫 2분`). In the waiting state, the timer interval is stopped to save resources.
- **Today's completion counter**: Each time you finish a focus timer, it tallies the completion count for the local date (`오늘 완료 N회`, "completed N times today") and resets automatically when the date changes.
- **Gentle two-tone end sound & sound test**: Provides an optional Web Audio two-tone chime and automatically restores the audio context on the first user interaction after a refresh. You can check it right away with **소리 테스트** (Sound test) in the settings panel. (Sound is not guaranteed in a closed tab or on a locked screen.)
- **Thought parking lot (`n / 30`)**: Holds up to 30 stray thoughts that come to mind, and any item can be moved straight into the current task field with the **이 일로 시작** (Start with this) button.
- **Focus screen (`Esc` key to exit supported)**: Hides auxiliary elements so you can focus only on the timer and the first action, and you can exit immediately with the `Esc` key.
- **Fully local, zero-dependency operation**: Tasks, timer, today's completion record, and the parking lot are stored only in the current browser (`localStorage`). There is no server transmission, external API, or tracking code, and you can erase the on-device records at any time from the data management menu at the bottom.

## Usage

Clone this repository or download it as a ZIP, then open **`dist/index.html`** in your browser. No installation, account, server, or API key is needed. The GitHub Pages deployment workflow (`.github/workflows/ci-pages.yml`) deploys the `dist/` directory after verification with `node test.cjs`.

## Development and Tests

```bash
node test.cjs
```

Using only Node.js's built-in `node:assert/strict`, it tests the core state transitions (`begin`, `toggle`, `settle`, `close`), `validTimer` validation, date-based `completedToday` rollover, saved-data restoration, and the Korean first-action recommendation rules. Running the app itself requires neither Node nor build tools.

The custom time setting and optional sound were informed by general timer usage patterns introduced in [Google Clock Help](https://support.google.com/clock/answer/2841106). No Google code or service is integrated.

MIT · Copyright (c) 2026 ohhyeongeun
