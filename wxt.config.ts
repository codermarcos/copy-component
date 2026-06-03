import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'Copy Component',
    description:
      'Extract an element and all its descendants with every CSS rule impacting them — as Markdown, Tailwind JSX, or a Web Component.',
    version: '0.1.0',
    permissions: ['contextMenus', 'clipboardWrite', 'scripting', 'activeTab'],
    host_permissions: ['<all_urls>'],
  },
  srcDir: '.',
});
