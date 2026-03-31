'use strict';

const EventEmitter = require('events');

class PomodoroTimer extends EventEmitter {
  constructor(config) {
    super();
    const p = config.pomodoro || {};
    this.workDuration = (p.workDuration || 25) * 60;
    this.shortBreakDuration = (p.shortBreak || 5) * 60;
    this.longBreakDuration = (p.longBreak || 15) * 60;
    this.sessionsBeforeLongBreak = p.sessionsBeforeLongBreak || 4;
    this.workEndTime = config.workEndTime || '18:00';

    this.state = 'idle'; // idle | work | shortBreak | longBreak
    this.timeLeft = this.workDuration;
    this.completedSessions = 0;
    this._interval = null;
  }

  isRunning() {
    return !!this._interval;
  }

  start() {
    if (this.state === 'idle') {
      this.state = 'work';
      this.timeLeft = this.workDuration;
    }
    if (this._interval) return;
    this._interval = setInterval(() => this._tick(), 1000);
    this.emit('update', this.getState());
  }

  pause() {
    if (this._interval) {
      clearInterval(this._interval);
      this._interval = null;
      this.emit('update', this.getState());
    }
  }

  reset() {
    this.pause();
    this.state = 'idle';
    this.timeLeft = this.workDuration;
    this.completedSessions = 0;
    this.emit('update', this.getState());
  }

  skip() {
    this.pause();
    this._nextSession();
    this.start();
  }

  setWorkEndTime(time) {
    this.workEndTime = time;
    this.emit('update', this.getState());
  }

  _tick() {
    this.timeLeft--;
    if (this.timeLeft <= 0) {
      this._nextSession();
    }
    this.emit('update', this.getState());
  }

  _nextSession() {
    if (this.state === 'work') {
      this.completedSessions++;
      if (this.completedSessions % this.sessionsBeforeLongBreak === 0) {
        this.state = 'longBreak';
        this.timeLeft = this.longBreakDuration;
      } else {
        this.state = 'shortBreak';
        this.timeLeft = this.shortBreakDuration;
      }
    } else {
      this.state = 'work';
      this.timeLeft = this.workDuration;
    }
    this.emit('sessionChange', this.getState());
  }

  _calcCountdown() {
    const parts = this.workEndTime.split(':');
    if (parts.length !== 2) return 0;
    const endHour = parseInt(parts[0], 10);
    const endMin = parseInt(parts[1], 10);
    if (isNaN(endHour) || isNaN(endMin)) return 0;
    const now = new Date();
    const end = new Date(now);
    end.setHours(endHour, endMin, 0, 0);
    if (end <= now) return 0;
    return Math.floor((end - now) / 1000);
  }

  getState() {
    const countdownSecs = this._calcCountdown();
    return {
      state: this.state,
      timeLeft: this.timeLeft,
      completedSessions: this.completedSessions,
      isRunning: this.isRunning(),
      workEndTime: this.workEndTime,
      workEndCountdown: countdownSecs,
      formattedTimer: this._fmt(this.timeLeft),
      formattedCountdown: this._fmtCountdown(countdownSecs)
    };
  }

  _fmt(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  _fmtCountdown(seconds) {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  }
}

module.exports = PomodoroTimer;
