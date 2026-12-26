// Runs the browser tests as if today were FAKE_BROWSER_NOW. A test that sets its own day keeps it.
import { chromium } from 'playwright';
const now = process.env.FAKE_BROWSER_NOW && new Date(process.env.FAKE_BROWSER_NOW);
const launch = chromium.launch.bind(chromium);
chromium.launch = async (options) => {
  const browser = await launch(options);
  for (const name of ['newContext', 'newPage']) {
    const open = browser[name].bind(browser);
    browser[name] = async (settings) => { const opened = await open(settings); if (now) await opened.clock.setFixedTime(now); if (process.env.SHORT_WAIT) opened.setDefaultTimeout(6_000); return opened; };
  }
  return browser;
};
