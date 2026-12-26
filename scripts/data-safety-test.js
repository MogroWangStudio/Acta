// 内容安全与更新界面测试：在真实浏览器里运行完整应用，用 Node 侧的内存
// 「网盘 / 文件夹 / 备份」替代系统接口，因此可以随意制造断网、写失败、
// 坏文件与两端冲突，并跨页面重启检查内容是否还在。
// 设置 ACTA_SHOTS=<文件夹> 时顺带输出关键界面的截图。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const puppeteer = require('puppeteer-core');

const root = path.join(__dirname, '..');
const shots = process.env.ACTA_SHOTS || '';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const clone = value => JSON.parse(JSON.stringify(value));

function findBrowser() {
  const found = [
    process.env.ACTA_BROWSER,
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/microsoft-edge', '/usr/bin/google-chrome',
    ...['ProgramFiles(x86)', 'ProgramFiles'].map(key => path.join(process.env[key] || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
  ].filter(Boolean).find(candidate => fs.existsSync(candidate));
  if (!found) throw new Error('No compatible browser found. Set ACTA_BROWSER.');
  return found;
}

// ---- 内存里的外部世界 ----
const world = { dav:new Map(), davVersion:1, davPutFails:false, folders:new Map(), folderWriteFails:false, folderReadFails:false, uploads:[], backups:[], update:null };
const response = (status, body = '', headers = {}) => ({ status, headers, body });
function webdav(url, { method = 'GET', body } = {}) {
  const name = decodeURIComponent(new URL(url).pathname).replace(/^\/dav\/?/, '');
  if (method === 'PROPFIND') {
    const prefix = name.replace(/\/?$/, '/').replace(/^\/$/, '');
    const names = [...world.dav.keys()].filter(key => key.startsWith(prefix));
    return response(207, `<d:multistatus xmlns:d="DAV:">${names.map(key => `<d:response><d:href>/dav/${key}</d:href></d:response>`).join('')}</d:multistatus>`);
  }
  if (method === 'MKCOL') return response(201);
  if (method === 'PUT') {
    if (world.davPutFails) return response(503, 'offline');
    world.dav.set(name, body);
    if (name === 'acta-manifest.json') world.davVersion += 1;
    return response(201);
  }
  if (method === 'DELETE') { world.dav.delete(name); return response(204); }
  if (!world.dav.has(name)) return response(404);
  return response(200, method === 'HEAD' ? '' : world.dav.get(name), { ETag:`"${world.davVersion}"` });
}
function invoke(command, args = {}) {
  switch (command) {
    case 'web_dav_request': return webdav(args.requestUrl, args.requestOptions);
    case 'resolve_app_data_dir': return { status:'ready', path:'/ActaData', defaultPath:'/ActaData' };
    case 'load_app_data_settings': return null;
    case 'inspect_folder': return { empty:!world.folders.has(args.folder), hasActaData:world.folders.has(args.folder), sample:[] };
    case 'upload_library':
      if (world.folderWriteFails) throw new Error('磁盘空间不足');
      world.uploads.push(clone(args.library));
      world.folders.set(args.folder, clone(args.library));
      return { path:args.folder };
    case 'download_library':
      if (world.folderReadFails || !world.folders.has(args.folder)) throw new Error('No such file or directory not found');
      return { library:clone(world.folders.get(args.folder)) };
    case 'create_data_backup':
      world.backups.push(clone(args));
      return { path:`/ActaData/backups/${args.kind || 'manual'}-${world.backups.length}` };
    case 'list_data_backups': return [];
    case 'check_app_update': return world.update;
    case 'list_app_releases': return world.update ? [{ ...world.update, html_url:'https://github.com/x', published_at:'2026-12-26T00:00:00Z' }] : [];
    case 'wizard_info': return { version:'4.4.0-beta.3', from:'4.4.0-beta.2', platform:'macos' };
    case 'wizard_stage': return 'wait|';
    default: return true;
  }
}
const editRemote = change => {
  for (const [name, body] of world.dav) {
    if (!/^notes\/.*\.md$/.test(name)) continue;
    world.dav.set(name, change(body));
    world.davVersion += 1;
    return;
  }
  throw new Error('no remote note');
};

async function main() {
  const profileDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'acta-safety-'));
  const { createServer } = await import('vite');
  const server = await createServer({ root, logLevel:'error', server:{ port:0 } });
  await server.listen();
  const url = `http://localhost:${server.httpServer.address().port}/`;
  const browser = await puppeteer.launch({ executablePath:findBrowser(), headless:true, userDataDir:profileDirectory, pipe:true, args:['--no-first-run', '--disable-background-networking'] });
  const errors = [];
  const newPage = async (setup = () => {}, value) => {
    const page = await browser.newPage();
    await page.setViewport({ width:1280, height:820, deviceScaleFactor:1 });
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.exposeFunction('__invoke', async (command, args) => {
      try { return { value:invoke(command, args) }; } catch (error) { return { error:error.message }; }
    });
    await page.evaluateOnNewDocument(() => {
      window.__events = {};
      window.__emit = (name, payload) => (window.__events[name] || []).forEach(handler => handler({ payload }));
      window.__TAURI__ = {
        core:{ invoke:async (command, args) => { const result = await window.__invoke(command, args || {}); if (result.error) throw new Error(result.error); return result.value; } },
        dialog:{ open:() => Promise.resolve('/Folder'), save:() => Promise.resolve(null) },
        opener:{ openUrl:() => Promise.resolve(), openPath:() => Promise.resolve() },
        event:{ listen:(name, handler) => { (window.__events[name] ||= []).push(handler); return Promise.resolve(() => {}); } },
        window:{ getCurrentWindow:() => ({ minimize() {}, toggleMaximize() {}, close() {}, startDragging() {}, onCloseRequested:() => Promise.resolve(() => {}), listen:() => Promise.resolve(() => {}) }) }
      };
    });
    await page.evaluateOnNewDocument(setup, value);
    return page;
  };
  const shot = async (page, name) => { if (shots) { await wait(350); await page.screenshot({ path:path.join(shots, `${name}.png`) }); } };
  const until = async (page, expression, label) => {
    await page.waitForFunction(expression, { timeout:15000 }).catch(async () => {
      const state = await page.evaluate(() => ({ sync:document.querySelector('#oneDriveStatus')?.textContent, workspace:document.querySelector('#workspaceStatus')?.textContent, alert:document.querySelector('#appAlert')?.innerText }));
      throw new Error(`等待超时：${label} ${JSON.stringify(state)} ${errors.join(' | ')}`);
    });
  };
  const ready = page => until(page, () => typeof library !== 'undefined' && window.actaDesktop && document.querySelector('#workspaceCardStatus.connected'), '应用启动');
  const bodies = page => page.evaluate(() => library.items.filter(item => item.type === 'note').map(item => item.body).join('\n'));
  const edit = (page, text) => page.evaluate(value => { let note = library.items.find(item => item.type === 'note'); if (!note) { note = { id:uid(), type:'note', title:'测试笔记', folderId:'', linkedIds:[], createdAt:new Date().toISOString() }; library.items.unshift(note); } note.body = `<p>${value}</p>`; note.updatedAt = new Date().toISOString(); persist(); }, text);
  const remoteText = () => [...world.dav].filter(([name]) => name.endsWith('.md')).map(([, body]) => body).join('\n');
  const click = (page, selector) => page.evaluate(target => document.querySelector(target).click(), selector);

  try {
    // ===== 网盘同步 =====
    let page = await newPage();
    await page.goto(url, { waitUntil:'load' });
    await ready(page);
    await page.evaluate(() => {
      document.querySelector('#webDavServer').value = 'https://cloud.test/dav/';
      document.querySelector('#webDavUsername').value = 'me';
      document.querySelector('#webDavPassword').value = 'pw';
      document.querySelector('#connectWebDav').click();
    });
    await until(page, () => !document.querySelector('#autoSyncSetting').disabled, '连接网盘');
    await click(page, '#autoSyncSetting');
    await until(page, () => /写入/.test(document.querySelector('#oneDriveStatus').textContent), '首次上传');
    await edit(page, '基准内容');
    for (let i = 0; i < 60 && !remoteText().includes('基准内容'); i += 1) await wait(100);
    assert.match(remoteText(), /基准内容/, '改动应自动上传');
    await wait(400);

    // 1. 修改没来得及上传就重启：本机内容必须保留并补传。
    world.davPutFails = true;
    await edit(page, '断网时写的内容');
    await until(page, () => /503/.test(document.querySelector('#oneDriveStatus').textContent), '上传失败要说明');
    await page.reload({ waitUntil:'load' });
    await ready(page);
    assert.match(await bodies(page), /断网时写的内容/, '重启后未上传的修改不能被网盘旧内容覆盖');
    world.davPutFails = false;
    await click(page, '#dataRefreshButton');
    await page.evaluate(() => persist());
    for (let i = 0; i < 80 && !remoteText().includes('断网时写的内容'); i += 1) await wait(100);
    assert.match(remoteText(), /断网时写的内容/, '恢复联网后应补传');
    await wait(500);

    // 2. 只有网盘更新：先备份本机，再载入。
    let backups = world.backups.length;
    editRemote(body => `${body}\n\n另一台设备加的一段`);
    await page.reload({ waitUntil:'load' });
    await ready(page);
    await until(page, () => library.items.some(item => /另一台设备加的一段/.test(item.body || '')), '载入网盘更新');
    const syncBackup = world.backups.slice(backups).find(entry => entry.kind === 'sync');
    assert.ok(syncBackup, '网盘覆盖本机前必须先备份');
    assert.match(JSON.stringify(syncBackup.bundle), /断网时写的内容/);
    assert.doesNotMatch(JSON.stringify(syncBackup.bundle), /另一台设备加的一段/);
    await wait(500);

    // 3. 两边都改了：停下来问，选「两份都留」后两份内容都在。
    editRemote(() => '网盘那份的新内容');
    await edit(page, '本机这份的新内容');
    await until(page, () => document.querySelector('.cloud-conflict-dialog[open]'), '冲突弹窗');
    await shot(page, 'conflict');
    assert.match(await bodies(page), /本机这份的新内容/);
    assert.match(remoteText(), /网盘那份的新内容/, '用户选择前不能动网盘');
    await click(page, '[data-cloud-later]');
    await until(page, () => document.querySelector('#appAlert').dataset.kind === 'cloud', '以后再说后常驻提示');
    await click(page, '#appAlert [data-alert-action="0"]');
    await until(page, () => document.querySelector('.cloud-conflict-dialog[open]'), '再次打开选择');
    await click(page, '[data-cloud-choice="both"]');
    for (let i = 0; i < 80 && !remoteText().includes('本机这份的新内容'); i += 1) await wait(100);
    assert.match(remoteText(), /本机这份的新内容/);
    const kept = await page.evaluate(() => Object.keys(localStorage).filter(key => /^acta\.data\.profile\..*\.v1$/.test(key)).map(key => localStorage.getItem(key)).join('\n'));
    assert.match(kept, /网盘那份的新内容/, '网盘那份应存为新档案');
    await until(page, () => document.querySelector('#appAlert').hidden, '选择后提示消失');
    await wait(500);

    // 4. 内容没变时重启不应反复传输或误报冲突。
    const version = world.davVersion;
    backups = world.backups.length;
    await page.reload({ waitUntil:'load' });
    await ready(page);
    await until(page, () => /最新/.test(document.querySelector('#oneDriveStatus').textContent), '两边一致');
    assert.equal(world.davVersion, version);
    assert.equal(world.backups.filter(entry => entry.kind === 'sync').length, world.backups.slice(0, backups).filter(entry => entry.kind === 'sync').length);

    // 5. 手动下载也先备份。
    editRemote(() => '手动下载的内容');
    backups = world.backups.length;
    await click(page, '#downloadOneDrive');
    await until(page, () => library.items.some(item => /手动下载的内容/.test(item.body || '')), '手动下载');
    assert.ok(world.backups.slice(backups).some(entry => entry.kind === 'sync'));

    // ===== 每日备份 =====
    await page.evaluate(() => { const box = document.querySelector('#dailyBackupSetting'); box.checked = false; box.dispatchEvent(new Event('change')); });
    await page.evaluate(() => { const stored = JSON.parse(localStorage.getItem('acta.interface.settings.v1')); if (stored.dailyBackup !== false) throw new Error('开关没有保存'); });
    world.backups.length = 0;
    await page.evaluate(() => { const box = document.querySelector('#dailyBackupSetting'); box.checked = true; box.dispatchEvent(new Event('change')); });
    await wait(1200);
    const daily = world.backups.filter(entry => entry.kind === 'daily').length;
    const profiles = await page.evaluate(() => document.querySelectorAll('#dataProfileList article').length);
    assert.ok(daily >= 1 && daily <= profiles, `每个档案至多一份，实际 ${daily}/${profiles}`);
    await page.evaluate(() => { const box = document.querySelector('#dailyBackupSetting'); box.checked = true; box.dispatchEvent(new Event('change')); });
    await wait(600);
    assert.equal(world.backups.filter(entry => entry.kind === 'daily').length, daily, '同一天不重复备份');
    await click(page, '#workspaceButton');
    await shot(page, 'settings-data');
    await click(page, '#settingsBack');
    await click(page, '#disconnectOneDrive');

    // ===== 自选文件夹档案 =====
    const folderSettings = ['/Folder', 'folder-profile'];
    await page.evaluate(([folder, id]) => {
      const stored = JSON.parse(localStorage.getItem('acta.interface.settings.v1'));
      stored.autoSync = false;
      stored.dataProfiles = [{ id, name:'工作', storage:'folder', folder, label:folder, noteCount:2, todoCount:1 }];
      stored.activeDataProfileId = id;
      window.__pending = JSON.stringify(stored);
    }, folderSettings);
    const pending = await page.evaluate(() => window.__pending);
    await page.close();
    const note = (id, title) => ({ format:'acta-note-config', version:1, contentFile:`item-${id}.md`, item:{ id, type:'note', title, folderId:'f1', updatedAt:'2026-12-01T00:00:00Z', createdAt:'2026-12-01T00:00:00Z' } });
    const bundle = {
      format:'acta-data-folder-bundle', version:5,
      files:{
        'acta-manifest.json':{ format:'acta-data-folder', version:5, classifications:'classifications.json', boards:'boards', history:'history.json', boardFiles:[], itemOrder:['aa', 'bb', 'cc', 'dd'],
          notes:['aa', 'bb', 'cc'].map(id => ({ id, config:`item-${id}.json`, markdown:`item-${id}.md`, updatedAt:'' })), todos:[{ id:'dd', file:'item-dd.json', updatedAt:'' }] },
        'classifications.json':{ format:'acta-classifications', version:1, folders:[{ id:'f1', name:'工作' }] },
        notes:{ 'item-aa.json':note('aa', '完好的笔记'), 'item-aa.md':'完好的正文', 'item-bb.md':'# 只剩正文\n\n重要内容', 'item-cc.json':note('cc', '正文丢了') },
        todos:{}, boards:{}
      },
      damaged:['item-bb.json', 'item-cc.md', 'item-dd.json'], missing:['item-cc.md']
    };
    world.folders.set('/Folder', bundle);
    page = await newPage(value => { if (!sessionStorage.seeded) { localStorage.setItem('acta.interface.settings.v1', value); sessionStorage.seeded = '1'; } }, pending);
    await page.goto(url, { waitUntil:'load' });
    await ready(page);

    // 6. 坏文件：其余内容可用，坏的登记保留，正文还在的恢复出来。
    const titles = await page.evaluate(() => library.items.map(item => item.title));
    assert.deepEqual(titles, ['完好的笔记', '已恢复：只剩正文']);
    assert.equal(await page.evaluate(() => document.querySelector('#appAlert').dataset.kind), 'damaged');
    assert.match(await page.evaluate(() => document.querySelector('#appAlert').innerText), /2 条内容暂时读不出来/);
    await wait(shots ? 2500 : 0); // 等启动画面淡出
    await shot(page, 'damaged');
    await edit(page, '修改完好的笔记');
    await wait(900);
    const saved = world.uploads.at(-1);
    assert.deepEqual([...saved.skippedFiles].sort(), ['item-cc.json', 'item-cc.md', 'item-dd.json']);
    assert.ok(saved.files['acta-manifest.json'].notes.some(entry => entry.id === 'cc'), '读不出来的条目仍要登记');
    assert.ok(saved.files['acta-manifest.json'].todos.some(entry => entry.id === 'dd'));
    assert.equal(saved.files.notes['item-cc.md'], undefined, '不能把丢失的正文写成空正文');

    // 7. 保存失败：常驻提示、可重试，恢复后自动消失。
    world.folderWriteFails = true;
    await edit(page, '磁盘满时写的内容');
    await until(page, () => document.querySelector('#appAlert').dataset.kind === 'save', '保存失败提示');
    assert.match(await page.evaluate(() => document.querySelector('#appAlert').innerText), /磁盘空间不足/);
    await shot(page, 'save-failed');
    await page.setViewport({ width:390, height:844, deviceScaleFactor:2 });
    await shot(page, 'save-failed-phone');
    await page.setViewport({ width:1280, height:820, deviceScaleFactor:1 });
    // 刷新按钮不能用旧文件盖掉没存进去的内容。
    await click(page, '#refreshDataProfile');
    await wait(500);
    assert.match(await bodies(page), /磁盘满时写的内容/);
    world.folderWriteFails = false;
    await click(page, '#appAlert [data-alert-action="0"]');
    await until(page, () => document.querySelector('#appAlert').dataset.kind !== 'save', '重试成功后提示消失');
    assert.match(JSON.stringify(world.folders.get('/Folder')), /磁盘满时写的内容/);

    // 8. 档案打不开：不替换、不反复新建，重新接上后内容还在。
    world.folderReadFails = true;
    for (let round = 0; round < 2; round += 1) {
      await page.reload({ waitUntil:'load' });
      await ready(page);
      await until(page, () => document.querySelector('#appAlert').dataset.kind === 'open', '打不开提示');
      if (round === 0) await page.evaluate(() => { const stored = JSON.parse(localStorage.getItem('acta.interface.settings.v1')); stored.activeDataProfileId = 'folder-profile'; localStorage.setItem('acta.interface.settings.v1', JSON.stringify(stored)); });
    }
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('acta.interface.settings.v1')).dataProfiles.length), 2, '临时档案只建一份');
    assert.match(JSON.stringify(world.folders.get('/Folder')), /磁盘满时写的内容/);
    world.folderReadFails = false;
    await click(page, '#appAlert [data-alert-action="0"]');
    await until(page, () => library.items.some(item => /磁盘满时写的内容/.test(item.body || '')), '重新打开原档案');

    // ===== 更新日志与更新弹窗 =====
    const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/^## v/m)[1];
    world.update = { version:'9.9.0-beta.1', prerelease:true, asset_name:'Acta.zip', size:10485760, url:'https://github.com/x.zip',
      notes:`## v${changelog}\n<img src=x onerror="window.__hacked=1"> [坏链接](javascript:alert(1)) [好链接](https://github.com/a)` };
    await click(page, '#aboutCheckUpdate');
    await until(page, () => document.querySelector('.acta-updater-dialog[open]'), '更新弹窗');
    const dialog = await page.evaluate(() => {
      const node = document.querySelector('.acta-updater-dialog');
      const notes = node.querySelector('.release-notes');
      return { headings:notes.querySelectorAll('h4').length, items:notes.querySelectorAll('li').length, images:notes.querySelectorAll('img').length, links:[...notes.querySelectorAll('a')].map(a => a.href), hacked:window.__hacked,
        raw:notes.textContent.includes('**') || notes.textContent.includes('###'), version:node.querySelector('.acta-updater-version').textContent, fits:node.getBoundingClientRect().bottom <= innerHeight };
    });
    assert.ok(dialog.headings >= 3 && dialog.items >= 8, JSON.stringify(dialog));
    assert.equal(dialog.images, 0);
    assert.equal(dialog.hacked, undefined);
    assert.deepEqual(dialog.links, ['https://github.com/a']);
    assert.equal(dialog.raw, false);
    assert.equal(dialog.fits, true);
    assert.match(dialog.version, /v4\.4\.0-beta\.3 → v9\.9\.0-beta\.1/);
    await shot(page, 'update-light');
    await page.evaluate(() => document.querySelector('input[name="actaTheme"][value="mono-dark"]')?.click());
    await shot(page, 'update-dark');
    await page.setViewport({ width:390, height:844, deviceScaleFactor:2 });
    await shot(page, 'update-phone');
    await page.setViewport({ width:1280, height:820, deviceScaleFactor:1 });
    await click(page, '.acta-updater-actions .secondary');
    await click(page, '#aboutVersionList');
    await until(page, () => document.querySelector('.version-notes-toggle:not([hidden])'), '版本列表');
    const heights = await page.evaluate(() => { const notes = document.querySelector('.version-notes'); const before = notes.clientHeight; document.querySelector('.version-notes-toggle').click(); return [before, notes.clientHeight, notes.scrollHeight]; });
    assert.ok(heights[1] > heights[0] && heights[2] <= heights[1] + 1, heights.join());
    await shot(page, 'version-list');
    await page.close();

    // ===== 更新向导 =====
    page = await newPage(() => { window.__ACTA_UPDATER__ = true; });
    await page.setViewport({ width:460, height:372, deviceScaleFactor:2 }); // 400 高的窗口去掉标题栏
    await page.goto(url, { waitUntil:'load' });
    await until(page, () => /4\.4\.0/.test(document.querySelector('.versions')?.textContent || ''), '更新向导');
    for (const [stage, message] of [['install', ''], ['admin', ''], ['terminal', ''], ['done', '更新完成'], ['manual', ''], ['install', ''], ['error', `无法替换应用文件（可能被占用）：${'很长的原因 '.repeat(30)}`]]) {
      await page.evaluate((name, text) => window.__emit('update://wizard', { stage:name, message:text }), stage, message);
      const layout = await page.evaluate(() => {
        const main = document.querySelector('.acta-wizard');
        const actions = main.querySelector('.actions');
        const text = main.querySelector('.detail').textContent ? main.querySelector('.detail') : main.querySelector('.message');
        return { overflow:main.scrollHeight > main.clientHeight, hit:!actions.hidden && text.getBoundingClientRect().bottom > actions.getBoundingClientRect().bottom - 36, active:main.querySelectorAll('[data-state="active"]').length };
      });
      assert.equal(layout.overflow, false, `${stage} 内容超出窗口`);
      assert.equal(layout.hit, false, `${stage} 文字压到按钮`);
      assert.equal(layout.active, ['install', 'admin', 'terminal'].includes(stage) ? 1 : 0);
      await shot(page, `wizard-${stage}`);
    }
    await page.close();

    // ===== 安卓应用内更新桥（回归：renderer.js 的弹窗渲染不得依赖 interface.js 内部局部 byId） =====
    page = await newPage(() => {
      window.Capacitor = {
        Plugins: {
          ActaUpdater: {
            addListener() {},
            checkUpdate: async ({ currentVersion } = {}) => currentVersion
              ? { available:true, version:'9.9.0-beta.1', url:'https://github.com/x.zip', size:10485760, notes:'## v9.9.0-beta.1\n\n### 修复\n\n- 修复检查更新报错', htmlUrl:'https://github.com/x' }
              : { available:false }
          }
        }
      };
    });
    await page.goto(url, { waitUntil:'load' });
    await ready(page);
    await until(page, () => typeof window.actaMobileUpdater !== 'undefined' && document.querySelector('#aboutVersion')?.textContent.trim() === '4.4.0-beta.3', '安卓更新桥就绪');
    await page.evaluate(() => { window.actaDesktop = undefined; }); // 让「检查更新」走 actaMobileUpdater 分支
    await click(page, '#aboutCheckUpdate');
    await until(page, () => document.querySelector('dialog.acta-updater-dialog[open]'), '安卓更新确认弹窗打开');
    const androidDialog = await page.evaluate(() => {
      const dlg = document.querySelector('dialog.acta-updater-dialog');
      const status = document.getElementById('aboutUpdateStatus');
      return {
        mode: dlg.dataset.mode,
        versionText: dlg.querySelector('.acta-updater-version').textContent,
        statusClass: status.className,
        statusText: status.textContent,
        items: dlg.querySelectorAll('.release-notes li').length
      };
    });
    assert.equal(androidDialog.mode, 'ask', JSON.stringify(androidDialog));
    assert.match(androidDialog.versionText, /v4\.4\.0-beta\.3 → v9\.9\.0-beta\.1/);
    assert.ok(androidDialog.statusClass.includes('ok') && !androidDialog.statusClass.includes('error'), JSON.stringify(androidDialog));
    assert.ok(!/not defined/i.test(androidDialog.statusText), androidDialog.statusText);
    assert.ok(androidDialog.items >= 1, JSON.stringify(androidDialog));
    await shot(page, 'android-updater-ask');
    await page.close();
    assert.deepEqual(errors, []);
    console.log('Acta data safety test passed: cloud sync decisions, pre-overwrite backups, save failure banner, damaged files, unavailable profiles, daily backups, release notes, and update wizard.');
  } finally {
    await browser.close();
    await server.close();
    fs.rmSync(profileDirectory, { recursive:true, force:true, maxRetries:3 });
  }
}

main().then(() => process.exit(0), error => { console.error(error); process.exit(1); });
