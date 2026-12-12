import { App } from './app';
import { audio, installAudio } from './audio/engine';
import { music } from './audio/music';
import { installHelpKey } from './screens/help';
import { installMuteKey } from './screens/settings';
import { installSettingText } from './settingText';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');
installAudio();
installMuteKey();
installHelpKey();
installSettingText(document.body);
const app = new App(root);
app.refresh();

// Handy for debugging from the browser console: window.delve.meta / .run
(window as unknown as { delve: App }).delve = app;
(window as unknown as { delveAudio: unknown }).delveAudio = { audio, music };
