import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource/pinyon-script';
import { render } from '@solidjs/web';
import './index.css';
import App from './App';

const root = document.getElementById('root');
if (root) {
  render(() => <App />, root);
}
