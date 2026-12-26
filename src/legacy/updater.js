// 应用内自更新流程：静默检查 GitHub Release → 询问用户 → 下载（进度条）→
// 提示重启 → 写任务单并拉起更新向导（Rust 侧完成换包/安装与 macOS 修复）。
// 仅 Tauri 桌面端生效（以 window.actaDesktop 暴露的命令为门槛）；
// 网页端与 Android 走「关于」页既有的链接式检查（interface.js）。
(() => {
  'use strict';

  const bridge = window.actaDesktop;
  if (!bridge?.checkAppUpdate || window.__ACTA_UPDATER__) return;

  // 与 renderer.js / interface.js 一致的语言全局（interface.js 会同步 settings.language）。
  // settings 是 renderer.js 的顶层 let（不挂 window），裸标识符可达。
  const language = () => (settings?.language === 'zh' ? (interfaceLanguageIsTraditional() ? 'zh-Hant' : 'zh') : 'en'); // ja/ko/fr/de/es/ru 暂用英文文案
  const copy = {
    zh: {
      title: '发现新版本',
      ask: '下载完成后 Acta 会关闭并自动装好新版本，笔记和待办不受影响。',
      failedTitle: '更新没有完成',
      retry: '重试',
      downloading: '正在下载更新包…',
      restart: '下载完成，安装包已就绪。现在重启以完成更新吗？',
      countdown: '{sec} 秒后自动重启安装…',
      restarting: '正在准备重启更新…',
      failed: '{detail}',
      notesEmpty: '（暂无更新说明）',
      prerelease: '测试版',
      later: '稍后',
      update: '下载更新',
      restartNow: '立即重启更新',
      cancelAuto: '取消自动安装',
      close: '关闭',
      size: '{received} / {total} MB（{percent}%）'
    },
    en: {
      title: 'Update available',
      ask: 'After the download, Acta closes and installs the new version automatically. Your notes and tasks are not affected.',
      failedTitle: 'The update did not finish',
      retry: 'Try again',
      downloading: 'Downloading the update…',
      restart: 'Download complete and ready to install. Restart now to update?',
      countdown: 'Auto-restarting to install in {sec}s…',
      restarting: 'Preparing to restart…',
      failed: '{detail}',
      notesEmpty: '(no release notes)',
      prerelease: 'Beta',
      later: 'Later',
      update: 'Download update',
      restartNow: 'Restart to update',
      cancelAuto: 'Cancel auto-install',
      close: 'Close',
      size: '{received} / {total} MB ({percent}%)'
    },
    'zh-Hant': {
      title: '發現新版本',
      ask: '下載完成後 Acta 會關閉並自動裝好新版本，筆記和待辦不受影響。',
      failedTitle: '更新沒有完成',
      retry: '重試',
      downloading: '正在下載更新包…',
      restart: '下載完成，安裝包已就緒。現在重啟以完成更新嗎？',
      countdown: '{sec} 秒後自動重啟安裝…',
      restarting: '正在準備重啟…',
      failed: '{detail}',
      notesEmpty: '（暫無更新說明）',
      prerelease: '測試版',
      later: '稍後',
      update: '下載更新',
      restartNow: '立即重啟更新',
      cancelAuto: '取消自動安裝',
      close: '關閉',
      size: '{received} / {total} MB（{percent}%）'
    }
  };
  const text = (key, vars = {}) => {
    let message = (copy[language()] || copy.zh)[key] || key;
    for (const [name, value] of Object.entries(vars)) message = message.replace(`{${name}}`, value);
    return message;
  };

  let dialog = null;
  let state = 'idle';
  let unsubscribeProgress = null;

  const formatSize = bytes => (bytes / (1024 * 1024)).toFixed(1);

  const ensureDialog = () => {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'relation-dialog acta-updater-dialog';
    dialog.innerHTML = updateDialogMarkup();
    // 关闭即停掉倒计时：窗口都关了还自动重启会吓人一跳。
    dialog.addEventListener('close', () => {
      stopCountdown();
      if (state !== 'download' && state !== 'restarting') state = 'idle';
    });
    document.body.appendChild(dialog);
    return dialog;
  };

  const render = (mode, info, extra = {}) => {
    state = mode;
    const card = ensureDialog();
    const find = selector => card.querySelector(selector);
    const secondary = find('.acta-updater-actions .secondary');
    const primary = find('.acta-updater-actions .primary');
    const counting = mode === 'ready' && extra.countdownLeft > 0;
    const message = mode === 'error' ? text('failed', { detail: extra.detail || '' })
      : mode === 'ready' ? text(counting ? 'countdown' : 'restart', { sec: extra.countdownLeft })
      : text({ ask: 'ask', download: 'downloading', restarting: 'restarting' }[mode] || 'ask');

    card.dataset.mode = mode;
    find('.acta-updater-title').textContent = text(mode === 'error' ? 'failedTitle' : 'title');
    // 测试通道收到的预发布版本在版本号旁标注，避免误当成正式版。
    const current = String(document.getElementById('aboutVersion')?.textContent || '').trim();
    find('.acta-updater-version').textContent = info ? `v${current} → v${info.version}${info.prerelease ? ` · ${text('prerelease')}` : ''}` : '';
    find('.acta-updater-message').textContent = message;
    // 说明在下载期间也留着看；只在换版本时重绘，保住滚动位置。
    const notes = find('.release-notes');
    if (info && notes.dataset.version !== info.version) {
      notes.dataset.version = info.version;
      notes.innerHTML = releaseNotesHTML(info.notes) || `<p>${text('notesEmpty')}</p>`;
      find('.acta-updater-notes').scrollTop = 0;
    }
    find('.acta-updater-progress').hidden = mode !== 'download';
    find('.acta-updater-percent').textContent = extra.percentText || '';
    if (mode === 'download') find('.acta-updater-bar').style.width = `${extra.percent || 0}%`;

    // 读秒期间副按钮是「取消自动安装」，倒计时停了才回到「稍后」。
    secondary.textContent = text(counting ? 'cancelAuto' : mode === 'error' ? 'close' : 'later');
    primary.textContent = text(mode === 'ready' ? 'restartNow' : mode === 'error' ? 'retry' : 'update');
    secondary.hidden = primary.hidden = mode === 'download' || mode === 'restarting';
  };

  // —— 下载完成后的自动读秒安装 ——
  // 安装包就绪即开始读秒，归零自动重启进更新向导；「取消自动安装」随时
  // 叫停（保留已下载的包，之后仍可立即重启更新或稍后再说）。
  const AUTO_INSTALL_SEC = 6;
  let countdownTimer = 0;
  const stopCountdown = () => {
    if (!countdownTimer) return;
    clearInterval(countdownTimer);
    countdownTimer = 0;
  };
  const beginCountdown = info => {
    stopCountdown();
    let remaining = AUTO_INSTALL_SEC;
    const renderCountdown = () => render('ready', info, { countdownLeft: remaining });
    renderCountdown();
    countdownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        stopCountdown();
        restartToUpdate(info);
        return;
      }
      renderCountdown();
    }, 1000);
  };

  // 下载来源：github = GitHub Raw 直链；proxy = 按 gh-proxy.org 指南在下载
  // 链接前拼接加速前缀（settings.downloadSource，「关于」页切换）。
  const GH_PROXY_PREFIX = 'https://gh-proxy.org/';
  const resolveDownloadUrl = raw => (settings?.downloadSource === 'proxy' ? GH_PROXY_PREFIX + raw : raw);

  const startDownload = info => {
    render('download', info, { percent: 0 });
    if (!unsubscribeProgress) {
      unsubscribeProgress = bridge.onDownloadProgress(event => {
        const payload = event?.payload || {};
        const percent = Number(payload.percent) || 0;
        render('download', info, {
          percent,
          percentText: text('size', { received: formatSize(Number(payload.received) || 0), total: formatSize(Number(payload.total) || 0), percent })
        });
      });
    }
    bridge.downloadAppUpdate({ url: resolveDownloadUrl(info.url), assetName: info.asset_name, expectedSize: Number(info.size) || 0 })
      .then(payloadPath => {
        if (state !== 'download') return;
        dialog.dataset.payloadPath = payloadPath;
        if (dialog.open) { beginCountdown(info); return; }
        // 下载期间把弹窗关掉了：重新打开问一句，不自动读秒重启。
        render('ready', info);
        dialog.showModal();
      })
      .catch(error => render('error', info, { detail: error?.message || String(error) }));
  };

  const restartToUpdate = info => {
    stopCountdown();
    const payloadPath = dialog?.dataset.payloadPath || '';
    render('restarting', info);
    bridge.prepareUpdateRestart(payloadPath, info.version)
      .then(() => {
        // 与标题栏关闭按钮同一条路径：触发 CloseRequested 落盘后退出，
        // 更新向导等待本进程退出后开始安装。
        return bridge.closeAppWindow();
      })
      .catch(error => render('error', info, { detail: error?.message || String(error) }));
  };

  const open = info => {
    if (!info?.version || !info?.url) return;
    // 正在下载时再点一次检查更新：只把弹窗叫回来，不打断下载。
    if (state === 'download') { if (!dialog.open) dialog.showModal(); return; }
    render('ask', info);
    const primary = dialog.querySelector('.acta-updater-actions .primary');
    const secondary = dialog.querySelector('.acta-updater-actions .secondary');
    primary.onclick = () => {
      if (state === 'ask') startDownload(info);
      else if (state === 'ready') restartToUpdate(info);
      else if (state === 'error') startDownload(info);
    };
    secondary.onclick = () => {
      if (state === 'ready' && countdownTimer) {
        // 取消自动读秒：停在就绪态，保留「立即重启更新 / 稍后」两个选择。
        stopCountdown();
        render('ready', info);
        return;
      }
      dialog.close();
    };
    // 焦点落在「下载更新」上，而不是日志框。
    if (!dialog.open) { dialog.showModal(); primary.focus({ preventScroll:true }); }
  };

  // 下载/重启中禁止 Esc 误关（稍后可在关于页重新发起，文件会复用）；
  // 其余状态关闭即复位，避免阻塞之后的自动检查。就绪态读秒中关闭对话框
  // 也算取消自动安装——先停掉倒计时，避免窗口已关还触发重启。
  document.addEventListener('cancel', event => {
    if (event.target === dialog && (state === 'download' || state === 'restarting')) event.preventDefault();
  }, true);
  // 直接安装指定版本：关于页的「版本列表」选好版本后调用。跳过「是否下载」
  // 那一问（选择版本本身就是确认），其余流程与自动更新完全一致——同一个
  // 下载、读秒与更新向导，升降级走的是同一条路。
  const install = info => {
    if (!info?.version || !info?.url) return;
    if (state === 'download') { open(info); return; }
    open(info);
    startDownload(info);
  };

  window.actaUpdater = Object.freeze({ open, install });

  // 启动后静默检查一次（按设置里的更新通道）；离线或接口失败都安静跳过。
  window.setTimeout(async () => {
    if (state !== 'idle') return;
    try {
      const channel = settings?.updateChannel === 'beta' ? 'beta' : 'stable';
      const info = await bridge.checkAppUpdate(channel);
      if (info && state === 'idle') open(info);
    } catch { /* 离线等情况忽略 */ }
  }, 6000);
})();

export {};
