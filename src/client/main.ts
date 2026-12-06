import { App } from './app';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
const app = new App(root);
app.refresh();

// Handy for debugging from the browser console: window.delve.meta / .run
(window as unknown as { delve: App }).delve = app;
