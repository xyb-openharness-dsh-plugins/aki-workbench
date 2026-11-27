/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（急性肾损伤 AKI · 小护肾宝 AkiPal · CX-008）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（aki-main）。
 * `API_PREFIX` 必须为包名 slug（aki-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'aki-main';
export const PACKAGE_NAME = '@xyb-community/aki-workbench';
export const API_PREFIX = 'aki';
export const HOME_DIR = 'aki';
export const DB_FILE = 'aki_workbench.sqlite';
export const UI_ENTRY = 'index.html';
export const DEV_PORT = 7838;
