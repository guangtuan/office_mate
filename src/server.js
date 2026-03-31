'use strict';

const express = require('express');
const path = require('path');
const http = require('http');
const { loadConfig, saveConfig } = require('./config');
const PomodoroTimer = require('./timer');

function runBrowser(openBrowser) {
  const config = loadConfig();
  const timer = new PomodoroTimer(config);
  const app = express();
  const server = http.createServer(app);

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use(express.json());

  // SSE endpoint for real-time timer state
  const sseClients = new Set();

  app.get('/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.flushHeaders();

    const send = (data) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    sseClients.add(send);
    send(timer.getState());

    req.on('close', () => sseClients.delete(send));
  });

  function broadcast(state) {
    for (const client of sseClients) {
      client(state);
    }
  }

  timer.on('update', broadcast);
  timer.on('sessionChange', broadcast);

  // Heartbeat to keep SSE alive
  setInterval(() => {
    for (const client of sseClients) {
      client(timer.getState());
    }
  }, 5000);

  // API endpoints
  app.post('/api/start',  (req, res) => { timer.start();  res.json(timer.getState()); });
  app.post('/api/pause',  (req, res) => { timer.pause();  res.json(timer.getState()); });
  app.post('/api/reset',  (req, res) => { timer.reset();  res.json(timer.getState()); });
  app.post('/api/skip',   (req, res) => { timer.skip();   res.json(timer.getState()); });

  app.post('/api/end-time', (req, res) => {
    const { time } = req.body;
    if (!time || !/^\d{1,2}:\d{2}$/.test(time)) {
      return res.status(400).json({ error: 'Invalid time format. Use HH:MM (e.g. 18:00)' });
    }
    const cfg = loadConfig();
    cfg.workEndTime = time;
    saveConfig(cfg);
    timer.setWorkEndTime(time);
    res.json(timer.getState());
  });

  app.get('/api/state', (req, res) => {
    res.json(timer.getState());
  });

  const PORT = process.env.PORT || 7890;
  server.listen(PORT, () => {
    const url = `http://localhost:${PORT}`;
    console.log(`\n  🍅 Office Mate running at ${url}\n`);
    if (openBrowser) {
      try {
        const open = require('open');
        open(url);
      } catch (e) {
        console.log(`  Open your browser at: ${url}`);
      }
    }
  });

  // Graceful shutdown
  process.on('SIGINT', () => {
    timer.pause();
    server.close(() => process.exit(0));
  });
}

module.exports = { runBrowser };
