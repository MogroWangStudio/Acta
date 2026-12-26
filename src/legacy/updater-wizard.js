// 更新向导界面：主应用以 --acta-update-wizard 拉起自身的第二个实例时，
// initialization_script 注入 window.__ACTA_UPDATER__，main.ts 走到本模块
// 而不是挂载完整应用。向导窗口由 Rust 侧（updater::build_wizard_app）创建，
// 安装步骤也全部在 Rust 线程里执行，这里只负责把阶段事件画成一份步骤清单。
// 颜色全部走应用主题变量（theme-boot.js 会在首帧前把已保存的主题写到
// <html> 上），语言跟随应用内的设置，读不到时才看系统语言。
(() => {
  'use strict';

  const tauri = window.__TAURI__;
  const appRoot = document.getElementById('app');
  if (!tauri?.core?.invoke || !appRoot) return;

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('acta.interface.settings.v1') || '{}') || {}; } catch { /* 用系统语言 */ }
  const languageTag = String(saved.language || navigator.language || 'zh');
  const language = /^zh-(hant|tw|hk|mo)/i.test(languageTag) ? 'zh-Hant' : /^zh/i.test(languageTag) ? 'zh' : 'en';
  const copy = {
    zh: {
      title: '正在更新 Acta', from: '从 v{from} 更新到 v{version}', keep: '笔记和待办不会改动。更新完成前请不要关机。',
      wait: '关闭正在运行的 Acta', install: '安装新版本', repair: '检查能否正常打开', launch: '打开新版本',
      admin: '系统需要你的允许，请在弹出的窗口中输入密码。', terminal: '请在弹出的终端窗口中输入密码，完成最后一步。',
      doneTitle: '更新完成', done: '新版本正在打开，这个窗口会自动关闭。',
      manualTitle: '新版本已装好', manual: '它没有自己打开，请像平时一样手动打开 Acta。',
      errorTitle: '更新没有完成', error: '笔记和待办没有受影响。安装包还在，可以打开文件夹手动安装，或稍后在「关于」里重新更新。',
      folder: '打开安装包文件夹', close: '关闭'
    },
    en: {
      title: 'Updating Acta', from: 'From v{from} to v{version}', keep: 'Your notes and tasks are not changed. Keep the computer on until this finishes.',
      wait: 'Close the running Acta', install: 'Install the new version', repair: 'Check that it can open', launch: 'Open the new version',
      admin: 'The system needs your permission. Enter your password in the window that appeared.', terminal: 'Enter your password in the Terminal window that appeared to finish.',
      doneTitle: 'Update complete', done: 'The new version is opening. This window closes by itself.',
      manualTitle: 'The new version is installed', manual: 'It did not open by itself. Please open Acta as usual.',
      errorTitle: 'The update did not finish', error: 'Your notes and tasks are not affected. The installer is still there: open the folder to install it yourself, or update again later from About.',
      folder: 'Open installer folder', close: 'Close'
    },
    'zh-Hant': {
      title: '正在更新 Acta', from: '從 v{from} 更新到 v{version}', keep: '筆記和待辦不會變更。更新完成前請不要關機。',
      wait: '關閉正在執行的 Acta', install: '安裝新版本', repair: '檢查能否正常開啟', launch: '開啟新版本',
      admin: '系統需要你的允許，請在彈出的視窗中輸入密碼。', terminal: '請在彈出的終端機視窗中輸入密碼，完成最後一步。',
      doneTitle: '更新完成', done: '新版本正在開啟，這個視窗會自動關閉。',
      manualTitle: '新版本已裝好', manual: '它沒有自己開啟，請像平時一樣手動開啟 Acta。',
      errorTitle: '更新沒有完成', error: '筆記和待辦沒有受影響。安裝包還在，可以開啟資料夾手動安裝，或稍後在「關於」裡重新更新。',
      folder: '開啟安裝包資料夾', close: '關閉'
    }
  }[language];
  document.documentElement.lang = language;

  appRoot.innerHTML = `
    <style>
      html, body { height: 100%; margin: 0; overflow: hidden; }
      body { background: var(--paper); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif; }
      #app { height: 100%; }
      .acta-wizard { box-sizing: border-box; height: 100%; padding: 28px 30px 22px; display: flex; flex-direction: column; user-select: none; }
      .acta-wizard h1 { margin: 0; font-size: 20px; font-weight: 700; line-height: 1.35; }
      .acta-wizard .versions { margin: 5px 0 0; min-height: 20px; color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
      .acta-wizard ol { margin: 22px 0 0; padding: 0; list-style: none; display: grid; gap: 14px; }
      .acta-wizard li { display: flex; align-items: center; gap: 12px; color: var(--faint); font-size: 14px; line-height: 20px; transition: color .2s ease; }
      .acta-wizard li[hidden] { display: none; }
      .acta-wizard .mark { width: 18px; height: 18px; flex: 0 0 auto; box-sizing: border-box; border: 2px solid var(--line); border-radius: 50%; display: grid; place-items: center; }
      .acta-wizard .mark svg { width: 12px; height: 12px; fill: none; stroke: var(--paper); stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; opacity: 0; }
      .acta-wizard li[data-state="done"] { color: var(--muted); }
      .acta-wizard li[data-state="done"] .mark { border-color: var(--sage); background: var(--sage); }
      .acta-wizard li[data-state="done"] .mark svg { opacity: 1; }
      .acta-wizard li[data-state="active"] { color: var(--ink); font-weight: 600; }
      .acta-wizard li[data-state="active"] .mark { border-color: var(--line); border-top-color: var(--sage); animation: acta-wizard-spin .9s linear infinite; }
      .acta-wizard li[data-state="error"] { color: var(--ink); font-weight: 600; }
      .acta-wizard li[data-state="error"] .mark { border-color: #bd745b; background: #bd745b; }
      .acta-wizard li[data-state="error"] .mark::before { content: '!'; color: #fff; font-size: 12px; font-weight: 700; line-height: 1; }
      .acta-wizard li[data-state="error"] .mark svg { display: none; }
      @keyframes acta-wizard-spin { to { transform: rotate(360deg); } }
      .acta-wizard .message { margin: 20px 0 0; color: var(--muted); font-size: 13px; line-height: 1.6; }
      .acta-wizard .detail { margin: 8px 0 0; max-height: 64px; overflow: auto; color: var(--muted); font-size: 12px; line-height: 1.5; overflow-wrap: anywhere; user-select: text; }
      .acta-wizard .detail:empty { display: none; }
      .acta-wizard[data-tone="error"] .detail { color: #bd745b; }
      .acta-wizard[data-tone="attention"] .message { color: var(--ink); font-weight: 600; }
      .acta-wizard .actions { margin-top: auto; padding-top: 14px; display: flex; justify-content: flex-end; gap: 10px; }
      .acta-wizard .actions[hidden] { display: none; }
      .acta-wizard button { min-height: 36px; padding: 0 16px; border: 1px solid var(--line); border-radius: 10px; background: transparent; color: var(--ink); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
      .acta-wizard button:hover { background: color-mix(in srgb, var(--ink) 6%, transparent); }
      .acta-wizard button.primary { border-color: var(--ink); background: var(--ink); color: var(--paper); }
      .acta-wizard button[hidden] { display: none; }
      /* 错误说明较长时收掉已完成的步骤，保证按钮始终在窗口内。 */
      .acta-wizard[data-tone="error"] li:not([data-state="error"]) { display: none; }
      @media (prefers-reduced-motion: reduce) { .acta-wizard li[data-state="active"] .mark { animation: none; border-color: var(--sage); } }
      .acta-wizard.reduce-motion li[data-state="active"] .mark { animation: none; border-color: var(--sage); }
    </style>
    <main class="acta-wizard${saved.reduceMotion ? ' reduce-motion' : ''}" id="actaWizard">
      <h1>${copy.title}</h1>
      <p class="versions"></p>
      <ol>${['wait', 'install', 'repair', 'launch'].map(step => `<li data-step="${step}" data-state="pending"${step === 'repair' ? ' hidden' : ''}><span class="mark"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span><span>${copy[step]}</span></li>`).join('')}</ol>
      <p class="message" role="status" aria-live="polite">${copy.keep}</p>
      <p class="detail"></p>
      <div class="actions" hidden><button type="button" data-wizard-folder>${copy.folder}</button><button type="button" class="primary" data-wizard-close>${copy.close}</button></div>
    </main>`;

  const root = document.getElementById('actaWizard');
  const find = selector => root.querySelector(selector);
  const steps = [...root.querySelectorAll('[data-step]')];
  // 需要用户动手的两种情况归在各自所属的步骤里。
  const stageStep = { wait: 'wait', install: 'install', admin: 'install', repair: 'repair', terminal: 'repair', launch: 'launch' };
  let current = 'wait';

  const apply = payload => {
    const stage = String(payload?.stage || '');
    if (!stage) return;
    if (stageStep[stage]) current = stageStep[stage];
    const finished = stage === 'done' || stage === 'manual';
    const position = steps.findIndex(step => step.dataset.step === current);
    steps.forEach((step, index) => {
      step.dataset.state = finished || index < position ? 'done' : index > position ? 'pending' : stage === 'error' ? 'error' : 'active';
    });
    root.dataset.tone = stage === 'error' ? 'error' : stage === 'admin' || stage === 'terminal' ? 'attention' : '';
    find('h1').textContent = copy[`${stage}Title`] || copy.title;
    find('.message').textContent = ['admin', 'terminal', 'done', 'manual', 'error'].includes(stage) ? copy[stage] : copy.keep;
    // 安装程序给出的具体原因；「更新完成」这类常规说法不重复显示。
    const detail = String(payload.message || '');
    find('.detail').textContent = stage === 'error' || (stage === 'done' && detail !== '更新完成') ? detail : '';
    find('.actions').hidden = stage !== 'error' && stage !== 'manual';
    find('[data-wizard-folder]').hidden = stage !== 'error';
  };

  find('[data-wizard-close]').addEventListener('click', () => { tauri.window?.getCurrentWindow?.().close?.(); });
  find('[data-wizard-folder]').addEventListener('click', () => { tauri.core.invoke('wizard_open_folder').catch(() => {}); });

  tauri.core.invoke('wizard_info').then(info => {
    steps.find(step => step.dataset.step === 'repair').hidden = info?.platform !== 'macos';
    if (info?.version) find('.versions').textContent = copy.from.replace('{from}', info.from).replace('{version}', info.version);
  }).catch(() => {});
  // 先挂监听再取当前阶段快照，补齐页面加载前错过的事件。
  let received = false;
  tauri.event.listen('update://wizard', event => { received = true; apply(event.payload); });
  tauri.core.invoke('wizard_stage').then(raw => {
    if (received) return;
    const [stage, ...rest] = String(raw || '').split('|');
    apply({ stage, message: rest.join('|') });
  }).catch(() => {});
})();

export {};
