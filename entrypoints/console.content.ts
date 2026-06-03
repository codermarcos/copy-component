import { copyComponent } from '../src/api';

declare global {
  interface Window {
    copyComponent: typeof copyComponent;
  }
}

export default defineContentScript({
  matches: ['<all_urls>'],
  world: 'MAIN',
  runAt: 'document_start',
  main() {
    window.copyComponent = copyComponent;
  },
});
