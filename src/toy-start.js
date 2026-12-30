import {bindViewport} from './viewport.js';
import {installToyDisplay} from './toy-display.js';

// Runs inline at the end of the Toy page, before its deferred game bundle.
const button=document.getElementById('landscapeBtn');
const display=bindViewport(button);
installToyDisplay(window,display,document.getElementById('screenBtn'));
button.gameDisplay=display;
