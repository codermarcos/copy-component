import {
  MENU_ITEMS,
  PARENT_MENU_ID,
  PARENT_MENU_TITLE,
  isMenuItemId,
  type CopyComponentMessage,
} from '../src/messaging';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async () => {
    await browser.contextMenus.removeAll();
    browser.contextMenus.create({
      id: PARENT_MENU_ID,
      title: PARENT_MENU_TITLE,
      contexts: ['all'],
    });
    for (const item of MENU_ITEMS) {
      browser.contextMenus.create({
        id: item.id,
        title: item.title,
        parentId: PARENT_MENU_ID,
        contexts: ['all'],
      });
    }
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (!tab?.id) return;
    if (!isMenuItemId(info.menuItemId)) return;
    const message: CopyComponentMessage = {
      type: 'copy-component',
      format: info.menuItemId,
    };
    void browser.tabs.sendMessage(tab.id, message);
  });
});
