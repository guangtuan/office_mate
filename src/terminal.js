'use strict';

const chalk = require('chalk');
const readline = require('readline');
const { loadConfig, saveConfig } = require('./config');
const PomodoroTimer = require('./timer');

// Box-drawing characters
const BOX = {
  tl: '╔', tr: '╗', bl: '╚', br: '╝',
  h: '═', v: '║',
  ml: '╠', mr: '╣'
};

const WIDTH = 52;

function box(content, color) {
  const colorFn = color || chalk.cyan;
  const lines = [];
  lines.push(colorFn(BOX.tl + BOX.h.repeat(WIDTH) + BOX.tr));
  for (const line of content) {
    const stripped = line.replace(/\x1B\[[0-9;]*m/g, '');
    const pad = WIDTH - stripped.length;
    lines.push(colorFn(BOX.v) + line + ' '.repeat(Math.max(0, pad)) + colorFn(BOX.v));
  }
  lines.push(colorFn(BOX.bl + BOX.h.repeat(WIDTH) + BOX.br));
  return lines.join('\n');
}

function divider(color) {
  const colorFn = color || chalk.cyan;
  return colorFn(BOX.ml + BOX.h.repeat(WIDTH) + BOX.mr);
}

function center(text, width) {
  const stripped = text.replace(/\x1B\[[0-9;]*m/g, '');
  const pad = Math.max(0, width - stripped.length);
  const left = Math.floor(pad / 2);
  const right = pad - left;
  return ' '.repeat(left) + text + ' '.repeat(right);
}

function stateLabel(state) {
  switch (state) {
    case 'work':       return chalk.hex('#FF6B6B')('● FOCUS');
    case 'shortBreak': return chalk.hex('#51CF66')('● SHORT BREAK');
    case 'longBreak':  return chalk.hex('#74C0FC')('● LONG BREAK');
    default:           return chalk.gray('○ IDLE');
  }
}

function progressBar(current, total, width) {
  const pct = total > 0 ? Math.max(0, 1 - current / total) : 0;
  const filled = Math.round(pct * width);
  const empty = width - filled;
  return chalk.hex('#FF6B6B')('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
}

function sessionDots(completed, total) {
  const dots = [];
  for (let i = 0; i < total; i++) {
    dots.push(i < completed % total ? chalk.hex('#FF6B6B')('●') : chalk.gray('○'));
  }
  return dots.join(' ');
}

function render(timerState) {
  const { state, timeLeft, completedSessions, isRunning,
          workEndTime, formattedTimer, formattedCountdown } = timerState;

  const cfg = loadConfig();
  const totalSecs = state === 'work' ? cfg.pomodoro.workDuration * 60
    : state === 'shortBreak' ? cfg.pomodoro.shortBreak * 60
    : cfg.pomodoro.longBreak * 60;

  const lines = [];

  // Title
  lines.push(center(chalk.bold.white('  🍅 OFFICE MATE'), WIDTH));
  lines.push('');

  // Pomodoro section header
  lines.push(center(chalk.bold.hex('#FF6B6B')('POMODORO TIMER'), WIDTH));
  lines.push('');

  // Status
  lines.push(center(stateLabel(state), WIDTH));
  lines.push('');

  // Big timer
  const timerDisplay = chalk.bold.hex('#FFD43B')(` ${formattedTimer} `);
  lines.push(center(timerDisplay, WIDTH));
  lines.push('');

  // Progress bar
  const bar = progressBar(timeLeft, totalSecs, 36);
  lines.push(center(bar, WIDTH));
  lines.push('');

  // Session dots
  const dots = sessionDots(completedSessions, cfg.pomodoro.sessionsBeforeLongBreak);
  const sessionText = chalk.gray('Sessions: ') + dots +
    chalk.gray(` (${completedSessions} done)`);
  lines.push(center(sessionText, WIDTH));

  lines.push('');
  lines.push(divider(chalk.cyan));
  lines.push('');

  // Work-end countdown section
  lines.push(center(chalk.bold.hex('#74C0FC')('END-OF-WORK COUNTDOWN'), WIDTH));
  lines.push('');

  const endLabel = chalk.gray('End time: ') + chalk.white(workEndTime);
  lines.push(center(endLabel, WIDTH));
  lines.push('');

  const countdownDisplay = chalk.bold.hex('#51CF66')(` ${formattedCountdown} `);
  lines.push(center(countdownDisplay, WIDTH));
  lines.push('');

  const hintText = chalk.gray('HH:MM remaining until end of work');
  lines.push(center(hintText, WIDTH));

  lines.push('');
  lines.push(divider(chalk.cyan));
  lines.push('');

  // Controls
  const runLabel = isRunning ? chalk.yellow('[p] Pause') : chalk.green('[s] Start');
  const controls = `  ${runLabel}  ${chalk.red('[r] Reset')}  ${chalk.blue('[n] Skip')}  ${chalk.magenta('[e] Set End Time')}  ${chalk.gray('[q] Quit')}`;
  lines.push(controls);

  return box(lines, chalk.cyan);
}

function runTerminal() {
  const config = loadConfig();
  const timer = new PomodoroTimer(config);

  // Setup raw keyboard input
  readline.emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) {
    process.stdin.setRawMode(true);
  }

  let pendingEndTimeInput = false;
  let endTimeBuffer = '';

  function redraw() {
    process.stdout.write('\x1Bc'); // clear screen
    const state = timer.getState();
    console.log('');
    console.log(render(state));
    console.log('');
    if (pendingEndTimeInput) {
      process.stdout.write(
        chalk.yellow(`  Enter new end time (HH:MM): ${endTimeBuffer}█`)
      );
    }
  }

  // Initial draw
  redraw();

  // Redraw every second
  const redrawInterval = setInterval(redraw, 1000);

  timer.on('update', () => redraw());
  timer.on('sessionChange', () => redraw());

  process.stdin.on('keypress', (str, key) => {
    if (pendingEndTimeInput) {
      if (key && key.name === 'return') {
        const trimmed = endTimeBuffer.trim();
        if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
          const cfg = loadConfig();
          cfg.workEndTime = trimmed;
          saveConfig(cfg);
          timer.setWorkEndTime(trimmed);
        }
        pendingEndTimeInput = false;
        endTimeBuffer = '';
        redraw();
      } else if (key && key.name === 'backspace') {
        endTimeBuffer = endTimeBuffer.slice(0, -1);
        redraw();
      } else if (str && /[\d:]/.test(str)) {
        endTimeBuffer += str;
        redraw();
      } else if (key && key.name === 'escape') {
        pendingEndTimeInput = false;
        endTimeBuffer = '';
        redraw();
      }
      return;
    }

    if (!key) return;

    if (key.name === 'q' || (key.ctrl && key.name === 'c')) {
      clearInterval(redrawInterval);
      timer.pause();
      process.stdout.write('\x1Bc');
      process.stdout.write(chalk.gray('\nGoodbye! 👋\n\n'));
      process.exit(0);
    }

    switch (key.name) {
      case 's':
        if (!timer.isRunning()) timer.start();
        break;
      case 'p':
        if (timer.isRunning()) timer.pause();
        break;
      case 'r':
        timer.reset();
        break;
      case 'n':
        timer.skip();
        break;
      case 'e':
        pendingEndTimeInput = true;
        endTimeBuffer = '';
        redraw();
        break;
    }
  });
}

module.exports = { runTerminal };
