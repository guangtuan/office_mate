#!/usr/bin/env node
'use strict';

const args = process.argv.slice(2);

if (args.includes('--terminal')) {
  const { runTerminal } = require('../src/terminal');
  runTerminal();
} else if (args.includes('--browser')) {
  const { runBrowser } = require('../src/server');
  runBrowser(true);
} else {
  console.log(`
  Usage:
    office_mate --terminal   Display in terminal (keyboard controls)
    office_mate --browser    Open web UI in browser
  `);
  process.exit(0);
}
