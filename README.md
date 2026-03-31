# office_mate 🍅

Office companion with a **Pomodoro timer** and an **end-of-work countdown clock**.

## Features

- 🍅 **Pomodoro Timer** — 25-min focus / 5-min short break / 15-min long break cycle, with a visual ring and session dots
- 🕐 **End-of-Work Countdown** — shows `HH:MM` remaining until your configured end-of-day time
- ⚙️  **Configurable defaults** — edit `data/config.json` or update via the UI/CLI at runtime
- 💻 **Terminal mode** — rich TUI with keyboard controls
- 🌐 **Browser mode** — dark Claude-Code-inspired web UI served locally

## Installation

```bash
npm install
npm link   # optional: makes `office_mate` available globally
```

## Usage

```bash
# Terminal UI
office_mate --terminal
# or
npm run terminal

# Web UI (opens browser automatically)
office_mate --browser
# or
npm run browser
```

### Terminal keyboard shortcuts

| Key | Action |
|-----|--------|
| `s` | Start |
| `p` | Pause |
| `r` | Reset |
| `n` | Skip to next session |
| `e` | Set end-of-work time |
| `q` | Quit |

### Browser keyboard shortcuts

| Key | Action |
|-----|--------|
| `Space` | Start / Pause |
| `R` | Reset |
| `N` | Skip |

## Configuration (`data/config.json`)

```json
{
  "workEndTime": "18:00",
  "pomodoro": {
    "workDuration": 25,
    "shortBreak": 5,
    "longBreak": 15,
    "sessionsBeforeLongBreak": 4
  }
}
```

- **`workEndTime`** — default end-of-work time (24-hour `HH:MM`)
- **`workDuration`** — focus session length in minutes
- **`shortBreak`** — short break length in minutes
- **`longBreak`** — long break length in minutes
- **`sessionsBeforeLongBreak`** — how many focus sessions before a long break
