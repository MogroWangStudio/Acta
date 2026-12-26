(() => {
  const uiStorageKey = 'acta.interface.settings.v1';
  const defaultUISettings = {
    defaultView: 'inbox', compact: false, reduceMotion: false, theme: 'eye-yellow',
    customMode: 'light', customVariants: null,
    customPaper: '#fbfaf6', customSidebar: '#ebe7dc', customAccent: '#526b55',
    customTodo: '#4f86a8', customTodoSoft: '#dceef8', customNote: '#987329', customNoteSoft: '#fff0bd', customCalendar: '#4f7656', customCalendarSoft: '#dcebdd',
    appIconPreset: 'default', customAppIcon: '',
    splashAnimationEnabled: true, splashAnimationPreset: 'acta-lines', splashAnimationSpeed: 1, pageTransition: 'fade', inputFocusAnimation: true, subtaskCompletedDates: true,
    completedTodoSink: true, completedTodoSinkDelay: 1, subtaskDoneSort: 'asc', backdropClose: 'double',
    navIconDim: 100, navIconEffect: 'trace',
    backGestureScale: 45,
    navPages: { inbox: true, calendar: true, todos: false, notes: false, trash: true, stats: true, lan: true },
    mobileSlots: ['trash', 'stats'], mobileTitleActions: ['trash', 'stats', 'refresh'], mobileNavStyle: 'labeled', settingsNavStyle: 'labeled',
    runInBackground: false,
    lanDeviceName: '', lanDeviceIcon: '', lanPort: 0, lanAutomations: [], lanAutomationRuns: {},
    appFont: 'system', customFont: 'Inter', appFontSize: 14, uiScale: 100,
    noteHeadingH1Size: 32, noteHeadingH2Size: 24, noteHeadingH3Size: 19, noteBaseSize: 17, noteHeadingFont: 'serif', noteHeadingCustomFont: '', noteLineHeight: 1.6, noteParagraphGap: 1,
    noteToolbarPosition: 'bottom', noteToolbarShowLabels: false,
    oneDriveFolder: '', oneDriveLabel: '', workspaceLabel: '',
    dataProfiles: [], activeDataProfileId: '', lanTrustLan: false, webDavServer: '', webDavUsername: '', autoSync: false, dailyBackup: true, dailyBackupLog: {}, autoSyncInterval: 5, lanDiscoverable: false, listPaneWidth: 330, sidebarCollapsed: false, language: ['zh', 'zh-Hant', 'en', 'ja', 'ko', 'fr', 'de', 'es', 'ru'].includes(settings.language) ? settings.language : 'zh'
  };
  let uiSettings = { ...defaultUISettings };
  // 进程内第一眼看到的存储原貌：启动序列自己会写设置键（applyInterfaceLanguage
  // 等），之后再看「存储里有没有设置」就无法区分首启与老用户了。
  const hadStoredSettings = Boolean(localStorage.getItem(uiStorageKey));
  try { uiSettings = { ...uiSettings, ...(JSON.parse(localStorage.getItem(uiStorageKey)) || {}) }; } catch { /* Use safe defaults. */ }
  // 软件数据位置（桌面端）：设置镜像写入所选文件夹中的 settings.json，
  // localStorage 继续作为运行时缓存；清缓存后可从文件恢复。
  const appDataState = { path: '', ready: false };
  let appDataSaveTimer = 0;
  function appDataBridge() {
    return window.actaDesktop?.resolveAppData ? window.actaDesktop : null;
  }
  function scheduleAppDataSave() {
    const bridge = appDataBridge();
    if (!bridge || !appDataState.ready) return;
    clearTimeout(appDataSaveTimer);
    appDataSaveTimer = setTimeout(() => {
      bridge.saveAppDataSettings(JSON.stringify(uiSettings, null, 2)).catch(() => {});
    }, 600);
  }
  const legacyAppIconPresets = { classic:'default', forest:'positive', sunset:'outline', midnight:'original' };
  const migratedAppIconPreset = Boolean(legacyAppIconPresets[uiSettings.appIconPreset]);
  if (migratedAppIconPreset) uiSettings.appIconPreset = legacyAppIconPresets[uiSettings.appIconPreset];
  const migratedTodayView = uiSettings.defaultView === 'today';
  if (migratedTodayView) uiSettings.defaultView = 'calendar';
  const migratedStatsView = uiSettings.defaultView === 'completed';
  if (migratedStatsView) uiSettings.defaultView = 'stats';

  const byId = id => document.getElementById(id);
  const settingsModal = byId('settingsModal');
  const saveUISettings = () => {
    // 设置写不进去（多为浏览器空间已满）不该打断正在进行的数据保存，
    // 但要让用户知道：交给常驻提示条。
    try { localStorage.setItem(uiStorageKey, JSON.stringify(uiSettings)); }
    catch (error) { setTimeout(() => reportSettingsSaveFailure(error)); }
    scheduleAppDataSave();
  };
  if (migratedTodayView || migratedAppIconPreset) saveUISettings();
  // renderer.js 的语言设置不区分简繁；更新弹窗等共用模块经此判断。
  window.interfaceLanguageIsTraditional = () => uiSettings.language === 'zh-Hant';
  const saveRendererSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...settings, language: uiSettings.language === 'zh-Hant' ? 'zh' : uiSettings.language }));
  if (migratedTodayView || migratedStatsView) saveUISettings();
  Object.assign(dictionaries.zh, { syncTitle:'连接本地文件夹', syncCopy:'选择设备本地、局域网或系统已挂载的网络文件夹。Acta 会在其中读写清单、归类、notes 和 todos 完整数据文件夹。', download:'下载完整数据文件夹', upload:'上传完整数据文件夹', taskDoneSortHint:'按完成时间正序或倒序排列已完成的子任务', navSwapHint:'点击两个入口互换位置', navPreviewSidebarHint:'预览：点击入口切换显示与隐藏' });
  Object.assign(dictionaries.en, { syncTitle:'Connect a local folder', syncCopy:'Choose a device folder, LAN location, or mounted network folder. Acta reads and writes the complete manifest, classifications, notes, and todos data folder there.', download:'Download complete data folder', upload:'Upload complete data folder', taskDoneSortHint:'Sort completed subtasks by completion time, oldest or newest first' });
  dictionaries['zh-Hant'] = {
    ...dictionaries.zh,
    saved:'已儲存', saving:'正在儲存…', new:'新增', quickCapture:'速記', quickCaptureHint:'快速建立待辦或筆記', newNote:'新增筆記', newNoteHint:'記錄想法與靈感', newTodo:'新增待辦', newTodoHint:'拆解目標與行動',
    inbox:'收集箱', today:'今天', todos:'待辦', notes:'筆記', completed:'已完成', folders:'歸類', classify:'歸類', unclassified:'未歸類', cloudSync:'資料同步', notConfigured:'尚未設定', localWorkspace:'本機行記資料', workspace:'行記資料', actaData:'行記資料',
    search:'搜尋筆記和待辦…', all:'全部', localFirst:'本機優先', syncTitle:'連接本機資料夾', syncCopy:'選擇裝置本機、區域網路或系統已掛載的網路資料夾。Acta 會在其中讀寫清單、歸類、notes 和 todos 完整資料資料夾。',
    chooseFolder:'選擇同步資料夾', noFolder:'尚未選擇位置', download:'下載完整資料資料夾', upload:'上傳完整資料資料夾', safeLocal:'資料預設只儲存在你的裝置上',
    item:'個項目', note:'筆記', todo:'待辦', justNow:'剛剛', yesterday:'昨天', noItems:'這裡還沒有內容', noItemsHint:'新增一則筆記或待辦，開始記錄。',
    selectItem:'選擇一項開始編輯', selectItemHint:'你的想法與行動會在這裡展開。', untitledNote:'未命名筆記', untitledTodo:'新的待辦', created:'建立於', updated:'更新於',
    dueDate:'截止日期', priority:'優先順序', tags:'標籤', high:'高', medium:'中', low:'低', progress:'任務進度', done:'已完成', addTask:'新增子任務', taskPlaceholder:'輸入一個具體行動…',
    description:'補充說明', descriptionPlaceholder:'寫下背景、上下文或任何需要記住的細節…', notePlaceholder:'從一個想法開始…', words:'字', chars:'字元',
    folderPrompt:'新歸類的名稱', folderDefault:'新歸類', folderAdded:'歸類已新增', itemCreated:'已建立', deleted:'已刪除', deleteConfirm:'確定要刪除這一項嗎？',
    synced:'已同步', syncReady:'已連接', uploadDone:'已寫入同步位置', downloadDone:'已從同步位置還原', chooseFirst:'請先選擇同步資料夾', syncWorking:'正在同步…', invalidData:'同步失敗',
    noDate:'無日期', commaTags:'用逗號分隔', format:'格式', heading:'標題', completeTask:'完成待辦', reopenTask:'重新開啟', modified:'最後編輯', archive:'封存',
    viewToday:'今天', viewTodos:'所有待辦', viewNotes:'所有筆記', viewFolder:'歸類', languageChanged:'已切換為繁體中文',
    inboxFolder:'靈感收集', workFolder:'工作計畫', lifeFolder:'生活清單', readingFolder:'閱讀摘記', linkedItems:'關聯項目', linkTodo:'關聯待辦', linkNote:'關聯筆記',
    chooseTodo:'選擇一個待辦…', chooseNote:'選擇一則筆記…', noLinks:'還沒有關聯項目', unlink:'取消關聯', linked:'已建立雙向關聯', unlinked:'已取消關聯',
    importNote:'匯入筆記', importNoteHint:'支援 Markdown 與純文字', exportNote:'匯出這則筆記', noteImported:'筆記已匯入', noteExported:'筆記已匯出',
    importFailed:'匯入失敗', exportFailed:'匯出失敗', fileTooLarge:'檔案不能超過 5 MB', invalidNoteFile:'無法讀取這份筆記',
    stats:'總結', showCompletedTodos:'顯示已完成', statOpen:'進行中', confirm:'確定', cancel:'取消',
    statsEmpty:'這裡還沒有內容可以統計', statsEmptyHint:'建立筆記或待辦後，這裡會展示記錄情況。',
    trash:'回收站', trashItems:'件回收',
    trashEmptyTitle:'回收站還是空的', trashEmptyHint:'刪除的待辦和筆記會先躺在這裡，不會自動清空，隨時回來翻翻，也許就有新的靈感。',
    trashFooterNote:'回收站不會自動傾倒', restore:'恢復', destroy:'徹底刪除', restored:'已恢復到原位', destroyed:'已徹底刪除',
    emptyTrash:'清空回收站', emptyTrashConfirmTitle:'清空回收站', emptyTrashConfirmMessage:'回收站中的 {0} 件內容將被徹底刪除，無法恢復。', trashEmptied:'回收站已清空',
    deletedAt:'刪除於', restoreHint:'恢復到原來的歸類', trashOpenHint:'回收站中的內容不會出現在列表、日曆與總結裡',
    deleteTitle:'刪除項目', deleteSubtitle:'選擇如何處理「{0}」', deleteTrashLabel:'移入回收站', deleteTrashHint:'保留在回收站中，隨時可以恢復', deleteDestroyLabel:'直接刪除', deleteDestroyHint:'不進入回收站，立即徹底刪除', moveToTrash:'移入回收站', deletedToTrash:'已移入回收站',
    statsListTitle:'待辦筆記清單', statsListHint:'收集指定時間段建立的待辦與筆記，勾選後可製作圖片',
    statsRangeAll:'全部時間', statsRangeToday:'今天', statsRange7:'最近 7 天', statsRange30:'最近 30 天', statsRange90:'最近 90 天', statsRangeCustom:'自訂',
    statsCustomStart:'開始日期', statsCustomEnd:'截止日期', statsMakeImage:'產生圖片', statsSelectedCount:'已選 {0} 件', statsSelectAll:'全選', statsClearSelection:'清除選擇',
    statsNeedSelection:'請先勾選要產生圖片的條目', statsImageDone:'清單圖片已產生', statsImageFailed:'圖片產生失敗', statsEmptyRange:'這個時間段還沒有內容',
    statsGroupToday:'今天', statsGroupYesterday:'昨天', statsCheckItem:'加入圖片',
    metaQuickActions:'快捷操作', metaCopyTitle:'複製標題', metaCopyBody:'複製全文', metaCopyNotes:'複製說明', metaCopyMarkdown:'複製 Markdown', metaMarkComplete:'標記完成', metaReopen:'重新開啟', metaViewCalendar:'在日曆查看', metaTrash:'移入回收站',
    copied:'已複製到剪貼簿', copyFailed:'複製失敗',
    board:'計劃板', boardDefaultName:'計劃板', boardOpenItem:'開啟內容', boardFitView:'總覽全板', boardZoomIn:'放大', boardZoomOut:'縮小',
    boardNewBoard:'新建計劃板', boardRenameBoard:'重新命名計劃板', boardDeleteBoard:'刪除計劃板', boardNamePrompt:'計劃板名稱',
    boardDeleteConfirm:'刪除「{0}」後，這塊板上的擺放、文字與標註會一併移除，待辦與筆記本身不受影響。', boardSwitchLabel:'切換計劃板',
    boardAddText:'文字', boardAddMarker:'標註', boardAddItems:'匯入', boardImportTitle:'匯入到計劃板',
    boardImportHint:'勾選要展示在這塊板上的待辦與筆記；取消勾選已新增的條目會把它從板上移除。',
    boardImportAdded:'已在板上', boardImportEmpty:'沒有符合的待辦或筆記', boardImportApply:'套用', boardImportChange:'新增 {0} 移除 {1}',
    boardTextPlaceholder:'雙擊編輯文字…', boardFontSize:'字號', boardFontLabel:'字型', boardFontApp:'跟隨介面', boardFontSerif:'襯線', boardFontRounded:'圓體', boardFontMono:'等寬',
    boardAlignLeft:'靠左對齊', boardAlignCenter:'置中對齊', boardAlignRight:'靠右對齊', boardRemoveWidget:'從板上移除',
    boardMarkerArrow:'箭頭', boardMarkerRect:'方框', boardMarkerEllipse:'橢圓', boardMarkerLine:'直線', boardMarkerDraw:'筆繪', boardMarkerColor:'標註顏色', boardMarkerDone:'完成標註',
    boardMarkerStroke:'線條粗細', boardMarkerFill:'填充顏色', boardFillOpacity:'填充不透明度', boardStrokeOpacity:'線條不透明度', boardArrowHead:'前端箭頭', boardArrowTail:'末端箭頭', boardArrowNone:'無', boardArrowArrow:'箭頭', boardArrowDot:'圓點', boardArrowBar:'短槓', boardMarkerStyle:'標註樣式',
    boardBg:'背景', boardBgNone:'無背景', boardBgOpacity:'不透明度', boardRadius:'圓角', boardPadding:'內邊距', boardCustomFont:'自訂字型', boardCustomFontHint:'輸入本機已安裝的字型名稱，如 Georgia',
    boardDeleteArm:'再點一次刪除', boardUndo:'復原', boardRedo:'重做', boardMarqueeClear:'取消選擇', boardMarqueeDelete:'刪除所選', boardSelectedCount:'已選 {0} 項',
    boardTextColor:'文字顏色', boardContentSettings:'顯示內容', boardShowPill:'類型標籤', boardShowPriority:'優先順序', boardShowDate:'日期', boardShowPreview:'摘要', boardShowFoot:'底部資訊', boardWidgetOpacity:'不透明度',
    boardPersonalize:'個性化計劃板', boardBgPattern:'背景圖案', boardPatternDots:'點陣', boardPatternGrid:'網格', boardPatternNone:'無', boardBoardBgColor:'背景顏色', boardBgColorTheme:'跟隨主題', boardSnapGrid:'吸附到網格', boardGridSize:'圖案網格大小',
    boardCustomColor:'自訂顏色', boardBrushPen:'鋼筆', boardBrushHighlighter:'螢光筆', boardPenStroke:'粗細', boardPenOpacity:'不透明度', boardPenFlow:'流量', boardPenDone:'完成', boardPenCap:'筆尖', boardCapRound:'圓頭', boardCapFlat:'平頭', boardCapSquare:'方頭', boardBrushEraser:'橡皮', boardPenMode:'筆繪模式：可連續繪製，橡皮擦在面板中切換，完成或按 Esc 退出', boardLayers:'圖層', boardLayerShow:'顯示圖層', boardLayerHide:'隱藏圖層', boardLayerGroup:'組', boardGroup:'組合所選', boardUngroup:'取消組合', brandEgg:'行記不輟 —— 這是 Acta 給好奇心的回禮',
    boardEmptyTitle:'這塊板還是空的', boardEmptyHint:'用下方工具新增文字與標註，或匯入想展示在這塊板上的待辦與筆記，自由擺放成你的計劃板。'
  };
  // 空态问候（繁体）：字面量从 zh 展开，这里换成繁体用词与语气。
  Object.assign(dictionaries['zh-Hant'], { noMatch: '沒有找到符合的項目', noMatchHint: '換個關鍵詞，或清除篩選再看看。' });
  Object.assign(dictionaries['zh-Hant'], { emptyGreetings: {
    list: ['空著也挺好，想寫的時候再寫。', '一張白紙，等你落下第一筆。', '今天想先記點什麼？', '慢慢來，第一條不用寫得完美。'],
    editor: ['左邊挑一條，我在這裡等你。', '點開一條，我們就開始。', '筆記或待辦，選哪一個？', '告訴我你想先打開哪一條。'],
    trash: ['這裡很乾淨，沒有東西等著被撈回來。', '空空的，說明你還沒刪錯過什麼。', '暫時沒有過期的東西，挺好。'],
  } });
  Object.assign(dictionaries['zh-Hant'], { taskDoneSortHint:'按完成時間正序或倒序排列已完成的子任務' });
  Object.assign(dictionaries.zh, { lanRadarNav:'局域网雷达', '返回':'返回' });
  Object.assign(dictionaries.en, { '返回':'Back' });
  Object.assign(dictionaries['zh-Hant'], { '返回':'返回' });
  Object.assign(dictionaries.en, {
    lanRadarNav:'LAN radar', '局域网雷达':'LAN radar',
    '设备名称':'Device name', '其他设备在雷达和同步请求中看到的名字，留空时使用电脑主机名':"The name other devices see on the radar and in sync requests; leave empty to use this computer's hostname", '本机主机名':"This computer's hostname",
    '设备图标':'Device icon', '用一个 emoji 作为本机在雷达上的头像，留空显示默认图标':"Use an emoji as this device's avatar on the radar; leave empty for the default icon", '例：🌿':'e.g. 🌿',
    '服务端口':'Service port', 'TCP 端口，留空自动分配；修改后需重开发现':'TCP port; empty means automatic', '自动分配':'Automatic',
    '关闭窗口时转入后台':'Keep running in the background', '关闭窗口后保留在系统托盘，局域网同步继续；可从托盘恢复或退出':'Closing the window keeps Acta in the tray; LAN sync continues. Restore or quit from the tray',
    '同步自动化':'Sync automations', '组合备份、冲突检查与收发步骤，按触发器自动执行':'Compose backups, conflict checks, and transfers; run by trigger', '新建自动化':'New automation',
    '保存 Acta 自身的设置；行记数据仍按数据档案的位置存储。':'Stores Acta\'s own settings; data profiles keep their own locations.',
    '更改后立即迁移现有设置':'Existing settings migrate immediately',
    '勾选框旁显示完成日期，悬停看时刻':'Show completion dates next to checkboxes',
    '列表与归类视图默认显示已完成待办':'Show completed tasks in lists and folders by default',
    '完成后先停留再移到列表末尾，可撤回':'Completed cards linger, then glide to the end',
    '完成到开始移动的等待时间':'Wait before a completed card moves',
    '点击右侧按钮可预览':'Preview with the button on the right',
    '数值越大播放越快':'Higher values play faster',
    '聚焦时边框与光环淡入':'Focus ring fades in on inputs',
    '留空时使用主机名':'Empty means this computer\'s hostname',
    '雷达头像，留空用默认图标':'Emoji avatar on the radar',
    '每个档案都包含完整的归类、笔记和待办，可保存在本地或指定文件夹。':'Each profile holds classifications, notes, and tasks; local or folder-backed.',
    '空间不足时浏览器可能清理本地数据，请定期导出备份。':'Browsers may evict local data; export backups regularly.',
    '当前档案的容量与内容概览':'Size and content of the active profile'
  });
  Object.assign(dictionaries['zh-Hant'], {
    lanRadarNav:'區域網路雷達', '局域网雷达':'區域網路雷達',
    '设备名称':'裝置名稱', '留空时使用主机名':'留空時使用主機名稱', '本机主机名':'本機主機名稱',
    '设备图标':'裝置圖示', '雷达头像，留空用默认图标':'雷達頭像，留空用預設圖示', '例：🌿':'例：🌿',
    '服务端口':'服務連接埠', 'TCP 端口，留空自动分配；修改后需重开发现':'TCP 連接埠，留空自動分配；修改後需重開探索', '自动分配':'自動分配',
    '关闭窗口时转入后台':'關閉視窗時轉入背景', '关闭窗口后保留在系统托盘，局域网同步继续；可从托盘恢复或退出':'關閉視窗後保留在系統托盤，區域網路同步繼續；可從托盤還原或結束',
    '同步自动化':'同步自動化', '组合备份、冲突检查与收发步骤，按触发器自动执行':'組合備份、衝突檢查與收發步驟，按觸發器自動執行', '新建自动化':'新增自動化'
  });
  Object.assign(dictionaries.zh, { high:'优先处理', medium:'稍后处理', low:'延缓处理' });
  Object.assign(dictionaries.en, { high:'Do first', medium:'Do later', low:'Delay' });
  Object.assign(dictionaries['zh-Hant'], { high:'優先處理', medium:'稍後處理', low:'延緩處理' });
  Object.assign(dictionaries.zh, {
    allPriorities:'全部优先级', allDeadlines:'全部截止时间', overdue:'已逾期', dueToday:'今天截止', nextSevenDays:'未来 7 天', withoutDeadline:'无截止时间',
    allFolders:'全部归类', allRelations:'全部关联', linkedOnly:'已关联', unlinkedOnly:'未关联', anyUpdatedTime:'全部更新时间', lastSevenDays:'最近 7 天', lastThirtyDays:'最近 30 天',
    clearFilters:'清除筛选', filterByPriority:'按优先级筛选', filterByDeadline:'按截止时间筛选', filterByFolder:'按归类筛选', filterByRelation:'按关联状态筛选', filterByUpdated:'按更新时间筛选',
    sortBy:'排序方式', sortUpdated:'最近更新', sortCreated:'最近创建', sortDue:'按截止时间', sortPriority:'按优先级', sortTitle:'按标题'
  });
  Object.assign(dictionaries.en, {
    allPriorities:'All priorities', allDeadlines:'All deadlines', overdue:'Overdue', dueToday:'Due today', nextSevenDays:'Next 7 days', withoutDeadline:'No deadline',
    allFolders:'All classifications', allRelations:'All links', linkedOnly:'Linked', unlinkedOnly:'Unlinked', anyUpdatedTime:'Any update time', lastSevenDays:'Last 7 days', lastThirtyDays:'Last 30 days',
    clearFilters:'Clear filters', filterByPriority:'Filter by priority', filterByDeadline:'Filter by deadline', filterByFolder:'Filter by classification', filterByRelation:'Filter by link status', filterByUpdated:'Filter by update time',
    sortBy:'Sort', sortUpdated:'Recently updated', sortCreated:'Recently created', sortDue:'By due date', sortPriority:'By priority', sortTitle:'By title'
  });
  Object.assign(dictionaries['zh-Hant'], {
    allPriorities:'全部優先順序', allDeadlines:'全部截止時間', overdue:'已逾期', dueToday:'今天截止', nextSevenDays:'未來 7 天', withoutDeadline:'無截止時間',
    allFolders:'全部歸類', allRelations:'全部關聯', linkedOnly:'已關聯', unlinkedOnly:'未關聯', anyUpdatedTime:'全部更新時間', lastSevenDays:'最近 7 天', lastThirtyDays:'最近 30 天',
    clearFilters:'清除篩選', filterByPriority:'按優先順序篩選', filterByDeadline:'按截止時間篩選', filterByFolder:'按歸類篩選', filterByRelation:'按關聯狀態篩選', filterByUpdated:'按更新時間篩選',
    sortBy:'排序方式', sortUpdated:'最近更新', sortCreated:'最近建立', sortDue:'按截止時間', sortPriority:'按優先順序', sortTitle:'按標題'
  });
  Object.assign(dictionaries['zh-Hant'], {
    calendar:'日曆', yearView:'年', monthView:'月', weekView:'週', dayView:'日', previousPeriod:'上一時段', nextPeriod:'下一時段', previousYear:'上一年', nextYear:'下一年', previousMonth:'上一月', nextMonth:'下一月', previousWeek:'上一週', nextWeek:'下一週', previousDay:'上一日', nextDay:'下一日', backToToday:'今天', calendarNavigation:'日曆導覽', calendarViewOptions:'日曆檢視',
    noScheduledTodos:'這段時間沒有待辦', noScheduledTodosHint:'為待辦設定截止日期後，它會顯示在日曆中。', scheduledTodos:'項待辦',
    noCalendarItems:'這段時間沒有日曆內容', noCalendarItemsHint:'有排程的待辦和當天建立的筆記會顯示在這裡。', calendarItems:'項日曆內容', createdNotes:'當日建立筆記',
    moreTodos:'另有 {0} 項', linkedNotes:'關聯筆記', calendarLegendLinked:'帶筆記關聯', calendarOpenTodo:'開啟待辦', calendarOpenNote:'開啟筆記', calendarOpenDay:'查看當日', weekNumber:'週數', swipeWeekHint:'左右滑動查看其他日期'
  });
  Object.assign(dictionaries.zh, {
    paragraph:'正文', heading1:'一级标题', heading2:'二级标题', heading3:'三级标题', bold:'粗体', italic:'斜体', strike:'删除线', highlight:'高亮',
    inlineCode:'行内代码', codeBlock:'代码块', quote:'引用', bulletList:'无序列表', numberedList:'有序列表', taskList:'任务列表', horizontalRule:'分隔线',
    link:'添加链接', unlink:'取消链接', undo:'撤销', redo:'重做', markdownSource:'Markdown 源码', richText:'可视化编辑', focusMode:'沉浸编辑', focusModeExit:'退出沉浸编辑', focusModeHint:'沉浸编辑', linkPrompt:'输入链接地址', invalidLink:'请输入有效的 HTTP、HTTPS 或邮箱链接', selectTextFirst:'请先选择要格式化的文字'
  });
  Object.assign(dictionaries.en, {
    paragraph:'Body', heading1:'Heading 1', heading2:'Heading 2', heading3:'Heading 3', bold:'Bold', italic:'Italic', strike:'Strikethrough', highlight:'Highlight',
    inlineCode:'Inline code', codeBlock:'Code block', quote:'Blockquote', bulletList:'Bulleted list', numberedList:'Numbered list', taskList:'Task list', horizontalRule:'Divider',
    link:'Add link', unlink:'Remove link', undo:'Undo', redo:'Redo', markdownSource:'Markdown source', richText:'Visual editor', focusMode:'Immersive editing', focusModeExit:'Exit immersive editing', focusModeHint:'Immersive editing', linkPrompt:'Enter a link', invalidLink:'Enter a valid HTTP, HTTPS, or email link', selectTextFirst:'Select text to format first'
  });
  Object.assign(dictionaries['zh-Hant'], {
    paragraph:'正文', heading1:'一級標題', heading2:'二級標題', heading3:'三級標題', bold:'粗體', italic:'斜體', strike:'刪除線', highlight:'醒目標記',
    inlineCode:'行內程式碼', codeBlock:'程式碼區塊', quote:'引用', bulletList:'無序清單', numberedList:'有序清單', taskList:'任務清單', horizontalRule:'分隔線',
    link:'新增連結', unlink:'取消連結', undo:'復原', redo:'重做', markdownSource:'Markdown 原始碼', richText:'視覺化編輯', focusMode:'沉浸編輯', focusModeExit:'退出沉浸編輯', focusModeHint:'沉浸編輯', linkPrompt:'輸入連結地址', invalidLink:'請輸入有效的 HTTP、HTTPS 或電子郵件連結', selectTextFirst:'請先選取要格式化的文字'
  });

  // 子任务批量添加与导出。
  Object.assign(dictionaries.zh, {
    bulkAddTask:'快速添加子任务', bulkAddTaskHint:'每行一条子任务，粘贴清单一键添加', bulkAddPlaceholder:'每行输入一条子任务…',
    bulkAddConfirm:'添加 {0} 条子任务', bulkAddEmpty:'请先输入至少一条子任务', bulkAddDone:'已添加 {0} 条子任务',
    exportTasks:'导出子任务', exportTasksHint:'复制或保存为分行文字 / 任务清单', exportFormatTitle:'导出格式',
    exportFormatLines:'分行文字', exportFormatLinesHint:'每行一条，不带完成状态',
    exportFormatChecklist:'任务清单', exportFormatChecklistHint:'Markdown 任务语法，保留完成状态',
    exportCopyClipboard:'复制到剪贴板', exportTasksTxt:'导出 TXT', exportTasksMd:'导出 Markdown',
    tasksExported:'子任务已导出', tasksExportEmpty:'还没有可导出的子任务',
    exportScope:'子待办范围', exportScopeAll:'已完成 + 未完成', exportScopeDone:'仅已完成', exportScopeUndone:'仅未完成',
    exportNumbering:'序号样式', exportNumberingNone:'不加序号', exportNumberingDot:'1. 2. 3.', exportNumberingDunhao:'1、2、3、', exportNumberingCn:'一、二、三、', exportNumberingParen:'(1) (2) (3)',
    exportPreview:'导出预览', exportPreviewCount:'{0} 行', exportPreviewEmpty:'当前范围内没有可导出的子任务'
  });
  Object.assign(dictionaries.en, {
    bulkAddTask:'Quick-add subtasks', bulkAddTaskHint:'One subtask per line — paste a list and add them all at once', bulkAddPlaceholder:'Type one subtask per line…',
    bulkAddConfirm:'Add {0} subtasks', bulkAddEmpty:'Type at least one subtask first', bulkAddDone:'Added {0} subtasks',
    exportTasks:'Export subtasks', exportTasksHint:'Copy or save as plain lines or a task list', exportFormatTitle:'Format',
    exportFormatLines:'Plain lines', exportFormatLinesHint:'One per line, without states',
    exportFormatChecklist:'Task list', exportFormatChecklistHint:'Markdown task syntax, keeps states',
    exportCopyClipboard:'Copy to clipboard', exportTasksTxt:'Export TXT', exportTasksMd:'Export Markdown',
    tasksExported:'Subtasks exported', tasksExportEmpty:'No subtasks to export',
    exportScope:'Subtask scope', exportScopeAll:'Completed + open', exportScopeDone:'Completed only', exportScopeUndone:'Open only',
    exportNumbering:'Numbering', exportNumberingNone:'No numbering', exportNumberingDot:'1. 2. 3.', exportNumberingDunhao:'1、2、3、', exportNumberingCn:'一、二、三、', exportNumberingParen:'(1) (2) (3)',
    exportPreview:'Preview', exportPreviewCount:'{0} lines', exportPreviewEmpty:'No subtasks to export in this range'
  });
  Object.assign(dictionaries['zh-Hant'], {
    bulkAddTask:'快速新增子任務', bulkAddTaskHint:'每行一條子任務，貼上清單一鍵新增', bulkAddPlaceholder:'每行輸入一條子任務…',
    bulkAddConfirm:'新增 {0} 條子任務', bulkAddEmpty:'請先輸入至少一條子任務', bulkAddDone:'已新增 {0} 條子任務',
    exportTasks:'匯出子任務', exportTasksHint:'複製或儲存為分行文字 / 任務清單', exportFormatTitle:'匯出格式',
    exportFormatLines:'分行文字', exportFormatLinesHint:'每行一條，不帶完成狀態',
    exportFormatChecklist:'任務清單', exportFormatChecklistHint:'Markdown 任務語法，保留完成狀態',
    exportCopyClipboard:'複製到剪貼簿', exportTasksTxt:'匯出 TXT', exportTasksMd:'匯出 Markdown',
    tasksExported:'子任務已匯出', tasksExportEmpty:'還沒有可匯出的子任務',
    exportScope:'子任務範圍', exportScopeAll:'已完成 + 未完成', exportScopeDone:'僅已完成', exportScopeUndone:'僅未完成',
    exportNumbering:'序號樣式', exportNumberingNone:'不加序號', exportNumberingDot:'1. 2. 3.', exportNumberingDunhao:'1、2、3、', exportNumberingCn:'一、二、三、', exportNumberingParen:'(1) (2) (3)',
    exportPreview:'匯出預覽', exportPreviewCount:'{0} 行', exportPreviewEmpty:'目前範圍內沒有可匯出的子任務'
  });

  // 编辑器内查找。
  Object.assign(dictionaries.zh, {
    findInItem:'查找', findInItemHint:'在当前内容中查找（Ctrl+F）', findPlaceholder:'查找…',
    findNoMatches:'无结果', findPrev:'上一个', findNext:'下一个', findClose:'关闭查找'
  });
  Object.assign(dictionaries.en, {
    findInItem:'Find', findInItemHint:'Find in this item (Ctrl+F)', findPlaceholder:'Find…',
    findNoMatches:'No matches', findPrev:'Previous match', findNext:'Next match', findClose:'Close find'
  });
  Object.assign(dictionaries['zh-Hant'], {
    findInItem:'尋找', findInItemHint:'在目前內容中尋找（Ctrl+F）', findPlaceholder:'尋找…',
    findNoMatches:'無結果', findPrev:'上一個', findNext:'下一個', findClose:'關閉尋找'
  });

  const interfaceTranslations = {
    en: {
      '设置':'Settings', '按你的方式使用 Acta':'Make Acta work your way', '关闭设置':'Close settings', '退出 Acta':'Quit Acta', '设置页面':'Settings pages',
      '语言':'Language', '工作区':'Workspace', '行记数据':'Acta Data', '数据同步':'Data sync', '常规设置':'General', '个性化':'Personalization', '关于':'About',
      '切换界面语言，不影响笔记内容。':'Switch the interface language; notes are untouched.', '简体中文':'Simplified Chinese', '繁體中文':'Traditional Chinese', '英语':'English',
      '整个资料库保存在所选文件夹内唯一的':'The entire library is stored in a single', '文件中。':'file inside the selected folder.', '演示工作区':'Demo workspace', '演示行记数据':'Demo Acta Data', '尚未选择文件夹；本次修改不会保存。':'No folder selected; changes in this session will not be saved.',
      '选择本地文件夹':'Choose local folder', '立即保存':'Save now', '从文件重载':'Reload from file', '返回演示工作区':'Return to demo workspace', '返回演示行记数据':'Return to demo Acta Data', '当前是演示工作区。关闭或刷新页面后，演示内容会恢复，不会写入浏览器本地资料库。':'This is the demo workspace. Its content resets when you close or refresh the page and is not written to browser storage.', '当前是演示行记数据。关闭或刷新页面后，演示内容会恢复，不会写入浏览器本地资料库。':'This is demo Acta Data. Its content resets when you close or refresh the page and is not written to browser storage.',
      '启动、密度与动效偏好。':'Startup, density, and motion.', '默认启动页面':'Default startup view', '启动时进入的视图':'The view shown at launch', '收集箱':'Inbox', '今天':'Today', '所有待办':'All tasks', '所有笔记':'All notes', '日历':'Calendar', '汇总板':'Plan board', '已完成':'Completed',
      '紧凑列表':'Compact lists', '列表排版':'List layout', '标准':'Standard', '紧凑':'Compact', '极致':'Ultra', '中栏密度更高':'Denser middle pane', '减少动态效果':'Reduce motion', 'navSwapHint':'Click two entries to swap them', 'navPreviewSidebarHint':'Preview — click an entry to show or hide it', '预见式返回':'Predictive back', '浅色':'Light', '深色':'Dark', '选择颜色':'Pick a color', '确认':'Confirm', '取消':'Cancel', '边缘滑动时预览返回效果，中途可取消':'Preview the back gesture from the screen edge; cancel mid-gesture', '降低转场与弹性动画':'Fewer transitions and springs', '设置会自动保存在当前设备。':'Settings are saved automatically on this device.', '页面转场':'Page transition', '淡入（默认）':'Fade (default)', '滑动切换':'Slide', '无':'None', '拖动换位置，点击换入口':'Drag to reorder, click to change',
      '点击空白处':'Click outside dialogs', '点空白处如何关闭弹窗，默认双击防误触':'How clicks on blank areas close dialogs; double click by default', '不关闭（防误触）':"Don't close (accident protection)", '单击关闭':'Single click closes', '双击关闭':'Double click closes',
      '计划板':'Plan board', '渲染余量':'Render margin', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'How far beyond the viewport the canvas pre-renders; larger is smoother but heavier', '小 流畅优先':'Small performance first', '中 均衡':'Medium balanced', '大 预览优先':'Large preview first', '关联曲线':'Link curves', '在同板互相关联的待办与笔记之间显示连接曲线':'Show connection curves between linked tasks and notes on the same board', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'Render-performance and link-display preferences for the plan board on this device.', '设置即时生效，保存在本机。':'Applies immediately; saved on this device.', '工具栏':'Toolbar', '按当前设备显示桌面侧边栏或移动端底栏与顶栏的入口。':'Show the entries for this device — the desktop sidebar, or the mobile bottom bar and titlebar.', '预览：点击入口切换显示与隐藏':'Preview — click an entry to show or hide it', '桌面端侧边栏':'Desktop sidebar', '勾选要显示的页面；待办与笔记默认隐藏':'Tick the pages to show; tasks and notes are hidden by default', '移动端底栏':'Mobile bottom bar', '两个槽位可替换；两端固定为收集箱与日历':'Two replaceable slots; Inbox and Calendar stay fixed', '槽位一':'Slot one', '槽位二':'Slot two', '移动端顶栏':'Mobile titlebar', '右上角三个按钮可自定义；设置按钮固定显示':'Customize the three top-right buttons; Settings stays fixed', '顶栏槽位一':'Titlebar slot one', '顶栏槽位二':'Titlebar slot two', '顶栏槽位三':'Titlebar slot three', '刷新数据':'Refresh data', '历史记录':'History', '回收站':'Trash',
      '主题只改变显示效果，不会影响任何笔记或待办数据。':'Themes only change the appearance; your notes and tasks are unaffected.', '黑白浅色':'Monochrome light', '黑白深色':'Monochrome dark', '跟随系统':'Follow system', '蓝黄':'Blue and yellow', '纸色护眼':'Eye-comfort paper', '默认':'Default', '自定义':'Custom',
      '纸张颜色':'Paper color', '侧栏颜色':'Sidebar color', '强调颜色':'Accent color', '界面字体':'Interface font', '浏览系统字体':'Browse system fonts', '选择字体':'Choose font', '读取自本机已安装的系统字体':'From the fonts installed on this device', '搜索字体…':'Search fonts…', '读取系统字体…':'Reading system fonts…', '当前环境不支持读取系统字体，可手动输入。':'System fonts cannot be read here — type the family name instead.', '未获得字体读取权限。':'Font access was not permitted.', '未找到匹配的字体':'No matching fonts', '中文字体':'Chinese fonts', '日文字体':'Japanese fonts', '韩文字体':'Korean fonts', '西里尔字体':'Cyrillic fonts', '全部字体':'All fonts', '应用于列表、编辑器与设置页':'Applies to lists, editor, and settings', '系统默认':'System default', '衬线字体':'Serif', '圆体':'Rounded', '等宽字体':'Monospace', '自定义字体':'Custom font',
      '字体家族':'Font family', '本机已安装的字体，如 Inter':'A font installed on this device, e.g. Inter', '字体大小':'Font size', '界面整体缩放':'Scale the whole interface', '记录，然后行动。Acta 让笔记与待办自然连接。':'Capture, then act. Acta connects notes and tasks naturally.',
      '先支持 OneDrive 本地同步文件夹；上传与下载均使用完整资料库数据文件。':'OneDrive local sync folders are supported first. Upload and download both use the complete library file.', '尚未选择 OneDrive 同步文件夹':'No OneDrive sync folder selected', 'OneDrive 文件操作':'OneDrive file access', '由 OneDrive 客户端把 acta-library.json 同步到云端':'The OneDrive client syncs acta-library.json to the cloud', '选择文件夹':'Choose folder',
      '自动同步':'Automatic sync', '本地内容变化后自动上传，并定时检查 OneDrive 文件中的更新':'Upload local changes automatically and periodically check the OneDrive file for updates', '检查频率':'Check frequency', '仅 Acta 运行时执行':'Only while Acta is running', '每 1 分钟':'Every minute', '每 5 分钟':'Every 5 minutes', '每 15 分钟':'Every 15 minutes',
      '从 OneDrive 下载':'Download from OneDrive', '上传到 OneDrive':'Upload to OneDrive', '请选择电脑或网页文件选择器中的 OneDrive 同步文件夹。':'Choose your OneDrive sync folder using the desktop or web folder picker.', 'Acta 不会获取你的 OneDrive 账号或密码；文件传输由系统文件夹与 OneDrive 客户端完成。':'Acta never accesses your OneDrive account or password. The system folder and OneDrive client transfer the file.',
      '关于 Acta':'About Acta', '检查更新':'Check for updates' , '点击前往 MogroWang Studio 官方网站':'Visit the MogroWang Studio website', '让笔记与行动在一个安静、可掌控的本地空间中自然连接。':'Connect notes and actions naturally in a calm, controllable local space.', '产品':'Product', '版本':'Version', '本版更新日期':'Version date', '桌面框架':'Desktop framework', '笔记、待办和设置默认保存在当前设备；只有在你主动操作时才会导入、导出或同步。':'Notes, tasks, and settings stay on this device by default. Import, export, and sync occur only when you choose them.', '开发者':'Developer',
      '完整数据文件夹由 acta-manifest.json、classifications.json、notes/ 和 todos/ 组成；每则笔记与待办分别保存。':'A complete data folder contains acta-manifest.json, classifications.json, notes/, and todos/; every note and task is stored separately.', '保存完整数据文件夹':'Save complete data folder', '从数据文件夹重载':'Reload data folder', '导出数据文件夹':'Export data folder',
      'OneDrive 上传、下载和自动同步均处理完整数据文件夹，笔记与待办不会合并成单个资料库文件。':'OneDrive upload, download, and automatic sync all process the complete data folder; notes and tasks are never merged into one library file.', 'OneDrive 文件夹操作':'OneDrive folder access', '由 OneDrive 客户端同步清单、归类、notes 和 todos 整套文件夹':'The OneDrive client syncs the manifest, classifications, notes, and todos as one complete folder.', '下载完整数据文件夹':'Download complete data folder', '上传完整数据文件夹':'Upload complete data folder', '本地内容变化后自动上传，并定时检查 OneDrive 数据文件夹中的更新':'Upload local changes automatically and periodically check the OneDrive data folder for updates',
      '选择 OneDrive 本地文件夹，由系统 OneDrive 客户端负责上传和下载。':'Choose a local OneDrive folder. The system OneDrive client handles cloud transfers.', 'OneDrive 本地文件夹':'Local OneDrive folder', '尚未选择 OneDrive 本地文件夹':'No local OneDrive folder selected', '文件夹同步':'Folder sync', 'Acta 读写完整数据文件夹，云端传输由 OneDrive 客户端完成':'Acta reads and writes the complete data folder; the OneDrive client handles cloud transfers.', '选择 OneDrive 文件夹':'Choose OneDrive folder', '断开文件夹':'Disconnect folder', '请先选择电脑中的 OneDrive 本地文件夹。':'Choose a local OneDrive folder on this device first.', 'Acta 不连接 Microsoft Graph，也不获取微软账号信息；请确保系统 OneDrive 客户端正在运行。':'Acta does not connect to Microsoft Graph or read Microsoft account information. Keep the system OneDrive client running.',
      'WebDAV 同步':'WebDAV sync', '通过 WebDAV 服务器同步完整数据文件夹。':'Sync the complete data folder through a WebDAV server.', '密码仅保存在本机；网页版需服务器允许跨域。':'The password stays on this device; CORS required on web.', '同步模式':'Sync mode', '切换后使用对应位置进行上传、下载与自动同步':'Use the selected location for upload, download, and automatic sync.', '仅建议 Windows 用户使用；云端传输由 OneDrive 客户端完成':'Recommended only for Windows users; the OneDrive client handles cloud transfers.', '服务器地址':'Server URL', 'WebDAV 目录地址':'WebDAV directory URL', '账号':'Account', 'WebDAV 用户名':'WebDAV username', '密码':'Password', '建议使用应用专用密码':'An app-specific password is recommended', 'WebDAV 连接':'WebDAV connection', '尚未连接 WebDAV':'WebDAV is not connected', '保存并测试连接':'Save and test connection', '变化后自动上传，定时检查更新':'Upload on change; poll for updates', '断开同步位置':'Disconnect sync location', '请先选择同步模式并完成连接。':'Choose a sync mode and connect it first.', 'OneDrive 模式不连接 Microsoft Graph；WebDAV 密码仅保存在当前设备，网页版需要服务器允许跨域访问。':'OneDrive mode does not use Microsoft Graph. The WebDAV password stays on this device; web access requires the server to allow cross-origin requests.'
    },
    'zh-Hant': {
      '设置':'設定', '按你的方式使用 Acta':'依照你的方式使用 Acta', '关闭设置':'關閉設定', '退出 Acta':'結束 Acta', '设置页面':'設定頁面', '语言':'語言', '工作区':'工作區', '行记数据':'行記資料', '数据同步':'資料同步', '常规设置':'一般設定', '个性化':'個人化', '关于':'關於',
      '切换界面语言，不影响笔记内容。':'切換介面語言，不影響筆記內容。', '简体中文':'簡體中文', '英语':'英文',
      '整个资料库保存在所选文件夹内唯一的':'整個資料庫儲存在所選資料夾內唯一的', '文件中。':'檔案中。', '演示工作区':'示範工作區', '尚未选择文件夹；本次修改不会保存。':'尚未選擇資料夾；本次修改不會儲存。', '选择本地文件夹':'選擇本機資料夾', '立即保存':'立即儲存', '从文件重载':'從檔案重新載入', '返回演示工作区':'返回示範工作區',
      '当前是演示工作区。关闭或刷新页面后，演示内容会恢复，不会写入浏览器本地资料库。':'目前是示範工作區。關閉或重新整理頁面後，示範內容會還原，不會寫入瀏覽器本機資料庫。', '启动、密度与动效偏好。':'啟動、密度與動效偏好。', '默认启动页面':'預設啟動頁面', '启动时进入的视图':'啟動時進入的視圖', '收集箱':'收集箱', '今天':'今天', '所有待办':'所有待辦', '所有笔记':'所有筆記', '日历':'日曆', '汇总板':'計劃板', '紧凑列表':'緊湊清單', '列表排版':'清單排版', '标准':'標準', '紧凑':'緊湊', '极致':'極致', '中栏密度更高':'中欄密度更高', '减少动态效果':'減少動態效果', 'navSwapHint':'點擊兩個入口互換位置', 'navPreviewSidebarHint':'預覽：點擊入口切換顯示與隱藏', '预见式返回':'預見式返回', '浅色':'淺色', '深色':'深色', '选择颜色':'選擇顏色', '確認':'確認', '取消':'取消', '边缘滑动时预览返回效果，中途可取消':'邊緣滑動時預覽返回效果，中途可取消', '降低转场与弹性动画':'降低轉場與彈性動畫', '设置会自动保存在当前设备。':'設定會自動儲存在目前裝置。', '页面转场':'頁面轉場', '淡入（預設）':'淡入（預設）', '滑动切换':'滑動切換', '無':'無', '拖动换位置，点击换入口':'拖動換位置，點擊換入口',
      '点击空白处':'點擊空白處', '点空白处如何关闭弹窗，默认双击防误触':'點空白處如何關閉彈窗，預設雙擊防誤觸', '不关闭（防误触）':'不關閉（防誤觸）', '单击关闭':'單擊關閉', '双击关闭':'雙擊關閉',
      '计划板':'計劃板', '渲染余量':'渲染餘量', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'畫布提前渲染視窗外內容的距離，越大越順暢、越耗效能', '小 流畅优先':'小 流暢優先', '中 均衡':'中 均衡', '大 预览优先':'大 預覽優先', '关联曲线':'關聯曲線', '在同板互相关联的待办与笔记之间显示连接曲线':'在同板互相關聯的待辦與筆記之間顯示連接曲線', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'渲染效能與關聯顯示偏好，只影響本機的計劃板視圖。', '设置即时生效，保存在本机。':'設定即時生效，儲存在本機。', '工具栏':'工具列', '按当前设备显示桌面侧边栏或移动端底栏与顶栏的入口。':'按目前裝置顯示桌面側邊欄或行動端底欄與頂欄的入口。', '预览：点击入口切换显示与隐藏':'預覽：點擊入口切換顯示與隱藏', '桌面端侧边栏':'桌面端側邊欄', '勾选要显示的页面；待办与笔记默认隐藏':'勾選要顯示的頁面；待辦與筆記預設隱藏', '移动端底栏':'行動端底欄', '两个槽位可替换；两端固定为收集箱与日历':'兩個槽位可替換；兩端固定為收集箱與日曆', '槽位一':'槽位一', '槽位二':'槽位二', '移动端顶栏':'行動端頂欄', '右上角三个按钮可自定义；设置按钮固定显示':'右上角三個按鈕可自訂；設定按鈕固定顯示', '顶栏槽位一':'頂欄槽位一', '顶栏槽位二':'頂欄槽位二', '顶栏槽位三':'頂欄槽位三', '刷新数据':'重新整理資料', '历史记录':'歷史記錄',
      '勾选框旁显示完成日期，悬停看时刻':'勾選框旁顯示完成日期，懸停看時刻',
      '列表与归类视图默认显示已完成待办':'清單與歸類視圖預設顯示已完成待辦',
      '完成后先停留再移到列表末尾，可撤回':'完成後先停留再移到清單結尾，可撤回',
      '完成到开始移动的等待时间':'完成到開始移動的等待時間',
      '点击右侧按钮可预览':'點擊右側按鈕可預覽',
      '数值越大播放越快':'數值越大播放越快',
      '聚焦时边框与光环淡入':'聚焦時邊框與光環淡入',
      '每个档案都包含完整的归类、笔记和待办，可保存在本地或指定文件夹。':'每個檔案都包含完整的歸類、筆記和待辦，可保存在本機或指定資料夾。',
      '空间不足时浏览器可能清理本地数据，请定期导出备份。':'空間不足時瀏覽器可能清理本機資料，請定期匯出備份。',
      '当前档案的容量与内容概览':'目前檔案的容量與內容概覽',
      '回收站':'回收站',
      '主题只改变显示效果，不会影响任何笔记或待办数据。':'主題只改變顯示效果，不會影響任何筆記或待辦資料。', '黑白浅色':'黑白淺色', '黑白深色':'黑白深色', '跟随系统':'跟隨系統', '蓝黄':'藍黃', '纸色护眼':'紙色護眼', '默认':'預設', '自定义':'自訂', '纸张颜色':'紙張顏色', '侧栏颜色':'側欄顏色', '强调颜色':'強調顏色', '界面字体':'介面字型', '浏览系统字体':'瀏覽系統字體', '选择字体':'選擇字體', '读取自本机已安装的系统字体':'來自本機安裝的系統字體', '搜索字体…':'搜尋字體…', '读取系统字体…':'正在讀取系統字體…', '当前环境不支持读取系统字体，可手动输入。':'此環境無法讀取系統字體，可手動輸入。', '未获得字体读取权限。':'未取得字體讀取權限。', '未找到匹配的字体':'沒有符合的字體', '中文字体':'中文字體', '日文字体':'日文字體', '韩文字体':'韓文字體', '西里尔字体':'西里爾字體', '全部字体':'全部字體', '应用于列表、编辑器与设置页':'應用於清單、編輯器與設定頁', '系统默认':'系統預設', '衬线字体':'襯線字型', '圆体':'圓體', '等宽字体':'等寬字型', '自定义字体':'自訂字型', '字体家族':'字型家族', '本机已安装的字体，如 Inter':'本機已安裝的字型，如 Inter', '字体大小':'字型大小', '界面整体缩放':'介面整體縮放', '记录，然后行动。Acta 让笔记与待办自然连接。':'記錄，然後行動。Acta 讓筆記與待辦自然連接。',
      '先支持 OneDrive 本地同步文件夹；上传与下载均使用完整资料库数据文件。':'目前支援 OneDrive 本機同步資料夾；上傳與下載均使用完整資料庫檔案。', '尚未选择 OneDrive 同步文件夹':'尚未選擇 OneDrive 同步資料夾', 'OneDrive 文件操作':'OneDrive 檔案操作', '由 OneDrive 客户端把 acta-library.json 同步到云端':'由 OneDrive 用戶端把 acta-library.json 同步到雲端', '选择文件夹':'選擇資料夾', '自动同步':'自動同步', '本地内容变化后自动上传，并定时检查 OneDrive 文件中的更新':'本機內容變更後自動上傳，並定時檢查 OneDrive 檔案中的更新', '检查频率':'檢查頻率', '仅 Acta 运行时执行':'僅 Acta 執行時運作', '每 1 分钟':'每 1 分鐘', '每 5 分钟':'每 5 分鐘', '每 15 分钟':'每 15 分鐘', '从 OneDrive 下载':'從 OneDrive 下載', '上传到 OneDrive':'上傳到 OneDrive', '请选择电脑或网页文件选择器中的 OneDrive 同步文件夹。':'請從電腦或網頁資料夾選擇器選擇 OneDrive 同步資料夾。', 'Acta 不会获取你的 OneDrive 账号或密码；文件传输由系统文件夹与 OneDrive 客户端完成。':'Acta 不會取得你的 OneDrive 帳號或密碼；檔案傳輸由系統資料夾與 OneDrive 用戶端完成。',
      '关于 Acta':'關於 Acta', '检查更新':'檢查更新' , '点击前往 MogroWang Studio 官方网站':'點擊前往 MogroWang Studio 官方網站', '让笔记与行动在一个安静、可掌控的本地空间中自然连接。':'讓筆記與行動在一個安靜、可掌控的本機空間中自然連接。', '产品':'產品', '版本':'版本', '本版更新日期':'本版更新日期', '桌面框架':'桌面框架', '笔记、待办和设置默认保存在当前设备；只有在你主动操作时才会导入、导出或同步。':'筆記、待辦和設定預設儲存在目前裝置；只有在你主動操作時才會匯入、匯出或同步。', '开发者':'開發者',
      '完整数据文件夹由 acta-manifest.json、classifications.json、notes/ 和 todos/ 组成；每则笔记与待办分别保存。':'完整資料資料夾由 acta-manifest.json、classifications.json、notes/ 和 todos/ 組成；每則筆記與待辦分別儲存。', '保存完整数据文件夹':'儲存完整資料資料夾', '从数据文件夹重载':'從資料資料夾重新載入', '导出数据文件夹':'匯出資料資料夾',
      'OneDrive 上传、下载和自动同步均处理完整数据文件夹，笔记与待办不会合并成单个资料库文件。':'OneDrive 上傳、下載和自動同步都會處理完整資料資料夾，筆記與待辦不會合併成單一資料庫檔案。', 'OneDrive 文件夹操作':'OneDrive 資料夾操作', '由 OneDrive 客户端同步清单、归类、notes 和 todos 整套文件夹':'由 OneDrive 用戶端同步清單、歸類、notes 和 todos 整套資料夾。', '下载完整数据文件夹':'下載完整資料資料夾', '上传完整数据文件夹':'上傳完整資料資料夾', '本地内容变化后自动上传，并定时检查 OneDrive 数据文件夹中的更新':'本機內容變更後自動上傳，並定時檢查 OneDrive 資料資料夾中的更新',
      '选择 OneDrive 本地文件夹，由系统 OneDrive 客户端负责上传和下载。':'選擇 OneDrive 本機資料夾，由系統 OneDrive 用戶端負責上傳和下載。', 'OneDrive 本地文件夹':'OneDrive 本機資料夾', '尚未选择 OneDrive 本地文件夹':'尚未選擇 OneDrive 本機資料夾', '文件夹同步':'資料夾同步', 'Acta 读写完整数据文件夹，云端传输由 OneDrive 客户端完成':'Acta 讀寫完整資料資料夾，雲端傳輸由 OneDrive 用戶端完成。', '选择 OneDrive 文件夹':'選擇 OneDrive 資料夾', '断开文件夹':'中斷資料夾', '请先选择电脑中的 OneDrive 本地文件夹。':'請先選擇電腦中的 OneDrive 本機資料夾。', 'Acta 不连接 Microsoft Graph，也不获取微软账号信息；请确保系统 OneDrive 客户端正在运行。':'Acta 不連接 Microsoft Graph，也不取得 Microsoft 帳號資訊；請確保系統 OneDrive 用戶端正在執行。',
      'WebDAV 同步':'WebDAV 同步', '通过 WebDAV 服务器同步完整数据文件夹。':'透過 WebDAV 伺服器同步完整資料資料夾。', '密码仅保存在本机；网页版需服务器允许跨域。':'密碼僅保存在本機；網頁版需伺服器允許跨域。', '同步模式':'同步模式', '切换后使用对应位置进行上传、下载与自动同步':'切換後使用對應位置進行上傳、下載與自動同步。', '仅建议 Windows 用户使用；云端传输由 OneDrive 客户端完成':'僅建議 Windows 使用者使用；雲端傳輸由 OneDrive 用戶端完成。', '服务器地址':'伺服器地址', 'WebDAV 目录地址':'WebDAV 目錄位址', '账号':'帳號', 'WebDAV 用户名':'WebDAV 使用者名稱', '密码':'密碼', '建议使用应用专用密码':'建議使用應用專用密碼', 'WebDAV 连接':'WebDAV 連接', '尚未连接 WebDAV':'尚未連接 WebDAV', '保存并测试连接':'儲存並測試連接', '变化后自动上传，定时检查更新':'變更後自動上傳，定時檢查更新', '断开同步位置':'中斷同步位置', '请先选择同步模式并完成连接。':'請先選擇同步模式並完成連接。', 'OneDrive 模式不连接 Microsoft Graph；WebDAV 密码仅保存在当前设备，网页版需要服务器允许跨域访问。':'OneDrive 模式不連接 Microsoft Graph；WebDAV 密碼僅儲存在目前裝置，網頁版需要伺服器允許跨來源存取。'
    }
  };
  // —— 新增语言（ja / ko / fr / de / es / ru）：覆盖高频界面，未翻译的长尾按
  // appearanceText 的回退链落到英文。键为中文原文，与既有各语言段一致。 ——
  interfaceTranslations.ja = {};
  interfaceTranslations.ko = {};
  interfaceTranslations.fr = {};
  interfaceTranslations.de = {};
  interfaceTranslations.es = {};
  interfaceTranslations.ru = {};
  Object.assign(interfaceTranslations.en, {
    '查看归类':'View classifications', '关闭':'Close', '本机存储':'On-device storage',
    '日语':'Japanese', '韩语':'Korean', '法语':'French', '德语':'German', '西班牙语':'Spanish', '俄语':'Russian'
  });
  Object.assign(interfaceTranslations.ja, {
    '设置':'設定', '按你的方式使用 Acta':'Acta をあなた流に', '关闭设置':'設定を閉じる', '退出 Acta':'Acta を終了', '语言':'言語', '工作区':'ワークスペース', '行记数据':'Acta データ', '数据同步':'データ同期', '常规设置':'一般', '个性化':'パーソナライズ', '关于':'情報', '工具栏':'ツールバー', '设置页侧边栏':'設定サイドバー', '计划板':'プランボード', '编辑器':'エディター', '返回':'戻る', '待办设置':'タスク', '数据统计':'統計', '局域网雷达':'LANレーダー', '总结':'まとめ', '缓存与页面':'キャッシュとページ',
    '切换界面语言，不影响笔记内容。':'表示言語を切り替えます。ノート内容には影響しません。', '简体中文':'簡体字中国語', '繁體中文':'繁体字中国語', '英语':'英語', '日语':'日本語', '韩语':'韓国語', '法语':'フランス語', '德语':'ドイツ語', '西班牙语':'スペイン語', '俄语':'ロシア語',
    '默认启动页面':'起動時のページ', '启动时进入的视图':'起動時に表示するビュー', '收集箱':'インボックス', '今天':'今日', '所有待办':'すべてのタスク', '所有笔记':'すべてのノート', '日历':'カレンダー', '汇总板':'プランボード', '已完成':'完了', '紧凑列表':'コンパクトリスト', '列表排版':'リストレイアウト', '标准':'標準', '紧凑':'コンパクト', '极致':'ウルトラ', '减少动态效果':'動きを減らす', 'navSwapHint':'2つのエントリーをクリックして入れ替え', 'navPreviewSidebarHint':'プレビュー：クリックで表示・非表示を切り替え', '预见式返回':'予測型の戻る', '浅色':'ライト', '深色':'ダーク', '选择颜色':'色を選択', '确认':'確認', '取消':'キャンセル', '边缘滑动时预览返回效果，中途可取消':'画面端からのスワイプで戻る操作をプレビューし、途中でキャンセルできます', '设置会自动保存在当前设备。':'設定はこの端末に自動保存されます。', '页面转场':'ページ切り替え', '淡入（默认）':'フェード（デフォルト）', '滑动切换':'スライド', '无':'なし', '拖动换位置，点击换入口':'ドラッグで並べ替え、クリックで変更', '点击空白处':'ダイアログ外をクリック', '不关闭（防误触）':'閉じない（誤タップ防止）', '单击关闭':'シングルクリックで閉じる', '双击关闭':'ダブルクリックで閉じる',
    '渲染余量':'描画マージン', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'ビューポート外を先読みで描画する範囲。大きいほど滑らかで負荷も増します。', '小 流畅优先':'小 軽快優先', '中 均衡':'中 バランス', '大 预览优先':'大 先読み優先', '关联曲线':'関連曲線', '在同板互相关联的待办与笔记之间显示连接曲线':'同じボード上で関連付けられたタスクとノートの間に曲線を表示します', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'描画性能と関連表示の設定。この端末のプランボードにのみ適用されます。', '设置即时生效，保存在本机。':'設定は即時反映され、この端末に保存されます。',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'テーマは表示だけを変えます。ノートやタスクのデータには影響しません。', '黑白浅色':'白黒ライト', '黑白深色':'白黒ダーク', '跟随系统':'システムに従う', '纸色护眼':'ペーパー', '默认':'デフォルト', '自定义':'カスタム', '纸张颜色':'紙の色', '侧栏颜色':'サイドバーの色', '强调颜色':'アクセントカラー', '界面字体':'画面のフォント', '浏览系统字体':'システムフォントを閲覧', '选择字体':'フォントを選択', '读取自本机已安装的系统字体':'この端末にインストールされたフォントから', '搜索字体…':'フォントを検索…', '读取系统字体…':'システムフォントを読み込み中…', '当前环境不支持读取系统字体，可手动输入。':'この環境ではシステムフォントを読み取れません。手動で入力してください。', '未获得字体读取权限。':'フォントへのアクセスが許可されませんでした。', '未找到匹配的字体':'一致するフォントがありません', '中文字体':'中国語フォント', '日文字体':'日本語フォント', '韩文字体':'韓国語フォント', '西里尔字体':'キリル文字フォント', '全部字体':'すべてのフォント', '应用于列表、编辑器与设置页':'リスト・エディター・設定に適用', '系统默认':'システムデフォルト', '衬线字体':'明朝体', '圆体':'丸ゴシック', '等宽字体':'等幅', '自定义字体':'カスタムフォント', '字体家族':'フォントファミリー', '字体大小':'文字サイズ', '界面整体缩放':'画面全体の拡大率', '记录，然后行动。Acta 让笔记与待办自然连接。':'記録して、行動する。Acta はノートとタスクを自然につなげます。',
    '开始使用':'はじめる', '下一步':'次へ', '上一步':'戻る', '尚未选择':'未選択', '请先选择软件数据文件夹，或点击「使用默认位置」。':'Please choose the software data folder first, or click "Use default location".', '默认位置：':'既定の場所: ', '使用默认位置':'既定の場所を使う', '选择文件夹…':'フォルダーを選択…', '选择主题、字体与大小':'テーマ・フォント・サイズを選択', '选择启动动画':'起動アニメーションを選択', '软件数据位置':'ソフトウェアデータの場所', '打开文件夹':'フォルダーを開く', '更改位置':'場所を変更', '本机存储':'この端末に保存',
    '关于 Acta':'Acta について', '检查更新':'アップデートを確認' , '点击前往 MogroWang Studio 官方网站':'MogroWang Studio の公式サイトを開く', '产品':'製品', '版本':'バージョン', '桌面框架':'デスクトップ基盤', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri（Windows/macOS）、Capacitor（Android）',
    '预览：点击入口切换显示与隐藏':'プレビュー：クリックで表示・非表示を切り替え', '桌面端侧边栏':'デスクトップサイドバー', '移动端底栏':'モバイルボトムバー', '移动端顶栏':'モバイルトップバー',
    '刷新数据':'データを再読込', '历史记录':'履歴', '回收站':'ゴミ箱', '自动同步':'自動同期', '检查频率':'確認頻度', '每 1 分钟':'1分ごと', '每 5 分钟':'5分ごと', '每 15 分钟':'15分ごと', '同步模式':'同期モード', '账号':'アカウント', '密码':'パスワード', '服务器地址':'サーバーアドレス', '选择文件夹':'フォルダーを選択', '查看归类':'分類を表示', '关闭':'閉じる'
  });
  Object.assign(interfaceTranslations.ko, {
    '设置':'설정', '按你的方式使用 Acta':'Acta를 나만의 방식으로', '关闭设置':'설정 닫기', '退出 Acta':'Acta 종료', '语言':'언어', '工作区':'작업 공간', '行记数据':'Acta 데이터', '数据同步':'데이터 동기화', '常规设置':'일반', '个性化':'개인화', '关于':'정보', '工具栏':'도구 모음', '设置页侧边栏':'설정 사이드바', '计划板':'플랜 보드', '编辑器':'편집기', '返回':'뒤로', '待办设置':'할 일', '数据统计':'통계', '局域网雷达':'LAN 레이더', '总结':'요약', '缓存与页面':'캐시와 페이지',
    '切换界面语言，不影响笔记内容。':'인터페이스 언어를 전환합니다. 노트 내용은 영향받지 않아요.', '简体中文':'중국어(간체)', '繁體中文':'중국어(번체)', '英语':'영어', '日语':'일본어', '韩语':'한국어', '法语':'프랑스어', '德语':'독일어', '西班牙语':'스페인어', '俄语':'러시아어',
    '默认启动页面':'시작 페이지', '启动时进入的视图':'실행 시 표시할 뷰', '收集箱':'수집함', '今天':'오늘', '所有待办':'모든 할 일', '所有笔记':'모든 노트', '日历':'달력', '汇总板':'플랜 보드', '已完成':'완료됨', '紧凑列表':'컴팩트 목록', '列表排版':'목록 레이아웃', '标准':'표준', '紧凑':'컴팩트', '极致':'울트라', '减少动态效果':'움직임 줄이기', 'navSwapHint':'두 개의 항목을 클릭해 위치를 바꿔요', 'navPreviewSidebarHint':'미리보기: 항목을 클릭해 표시 여부를 전환', '预见式返回':'예측형 뒤로 가기', '浅色':'라이트', '选择颜色':'색상 선택', '确认':'확인', '取消':'취소', '边缘滑动时预览返回效果，中途可取消':'화면 가장자리에서 뒤로 가기를 미리 보고 중간에 취소할 수 있어요', '设置会自动保存在当前设备。':'설정은 이 기기에 자동 저장돼요.', '页面转场':'페이지 전환', '淡入（默认）':'페이드(기본값)', '滑动切换':'슬라이드', '无':'없음', '拖动换位置，点击换入口':'드래그로 순서 변경, 클릭으로 변경', '点击空白处':'빈 곳 클릭', '不关闭（防误触）':'닫지 않음(오작동 방지)', '单击关闭':'한 번 클릭해서 닫기', '双击关闭':'두 번 클릭해서 닫기',
    '渲染余量':'렌더링 여백', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'뷰포트 밖을 미리 렌더링하는 범위. 클수록 부드럽지만 무거워요.', '小 流畅优先':'작게 가볍게', '中 均衡':'중간 균형', '大 预览优先':'크게 미리보기', '关联曲线':'연결 곡선', '在同板互相关联的待办与笔记之间显示连接曲线':'같은 보드에서 서로 연결된 할 일과 노트 사이에 곡선을 표시해요', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'렌더링 성능과 연결 표시 설정. 이 기기의 플랜 보드에만 적용돼요.', '设置即时生效，保存在本机。':'설정은 즉시 적용되어 이 기기에 저장돼요.',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'테마는 표시만 바꿔요. 노트나 할 일 데이터는 영향받지 않아요.', '黑白浅色':'흑백 라이트', '黑白深色':'흑백 다크', '跟随系统':'시스템 따르기', '纸色护眼':'페이퍼', '默认':'기본값', '自定义':'사용자 지정', '纸张颜色':'종이 색', '侧栏颜色':'사이드바 색', '强调颜色':'강조 색', '界面字体':'인터페이스 글꼴', '浏览系统字体':'시스템 글꼴 찾기', '选择字体':'글꼴 선택', '读取自本机已安装的系统字体':'이 기기에 설치된 글꼴에서', '搜索字体…':'글꼴 검색…', '读取系统字体…':'시스템 글꼴을 읽는 중…', '当前环境不支持读取系统字体，可手动输入。':'이 환경에서는 시스템 글꼴을 읽을 수 없어요. 직접 입력해 주세요.', '未获得字体读取权限。':'글꼴 접근이 허용되지 않았어요.', '未找到匹配的字体':'일치하는 글꼴이 없어요', '中文字体':'중국어 글꼴', '日文字体':'일본어 글꼴', '韩文字体':'한국어 글꼴', '西里尔字体':'키릴 글꼴', '全部字体':'모든 글꼴', '应用于列表、编辑器与设置页':'목록 편집기 설정에 적용돼요', '系统默认':'시스템 기본값', '衬线字体':'명조', '圆体':'둥근 글꼴', '等宽字体':'고정폭', '自定义字体':'사용자 지정 글꼴', '字体家族':'글꼴 종류', '字体大小':'글자 크기', '界面整体缩放':'인터페이스 전체 배율', '记录，然后行动。Acta 让笔记与待办自然连接。':'기록하고, 행동하세요. Acta는 노트와 할 일을 자연스럽게 연결해요.',
    '开始使用':'시작하기', '下一步':'다음', '上一步':'이전', '尚未选择':'선택 안 함', '请先选择软件数据文件夹，或点击「使用默认位置」。':'先にソフトウェアデータフォルダを選択するか、「デフォルトの位置を使用」をクリックしてください。', '默认位置：':'기본 위치: ', '使用默认位置':'기본 위치 사용', '选择文件夹…':'폴더 선택…', '选择主题、字体与大小':'테마 글꼴 크기 선택', '选择启动动画':'시작 애니메이션 선택', '软件数据位置':'앱 데이터 위치', '打开文件夹':'폴더 열기', '更改位置':'위치 변경', '本机存储':'이 기기에 저장',
    '关于 Acta':'Acta 정보', '检查更新':'업데이트 확인' , '点击前往 MogroWang Studio 官方网站':'MogroWang Studio 공식 사이트 열기', '产品':'제품', '版本':'버전', '桌面框架':'데스크톱 프레임워크', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri(Windows/macOS), Capacitor(Android)',
    '预览：点击入口切换显示与隐藏':'미리보기: 항목을 클릭해 표시 여부를 전환', '桌面端侧边栏':'데스크톱 사이드바', '移动端底栏':'모바일 하단 바', '移动端顶栏':'모바일 상단 바',
    '刷新数据':'데이터 새로 고침', '历史记录':'기록', '回收站':'휴지통', '自动同步':'자동 동기화', '检查频率':'확인 주기', '每 1 分钟':'1분마다', '每 5 分钟':'5분마다', '每 15 分钟':'15분마다', '同步模式':'동기화 모드', '账号':'계정', '密码':'비밀번호', '服务器地址':'서버 주소', '选择文件夹':'폴더 선택', '查看归类':'분류 보기', '关闭':'닫기'
  });
  Object.assign(interfaceTranslations.fr, {
    '设置':'Réglages', '按你的方式使用 Acta':'Acta, à votre façon', '关闭设置':'Fermer les réglages', '退出 Acta':'Quitter Acta', '语言':'Langue', '工作区':'Espace de travail', '行记数据':'Données Acta', '数据同步':'Synchro des données', '常规设置':'Général', '个性化':'Personnalisation', '关于':'À propos', '工具栏':'Barre d’outils', '设置页侧边栏':'Barre latérale des réglages', '计划板':'Tableau', '编辑器':'Éditeur', '返回':'Retour', '待办设置':'Tâches', '数据统计':'Statistiques', '局域网雷达':'Radar LAN', '总结':'Bilan', '缓存与页面':'Cache et page',
    '切换界面语言，不影响笔记内容。':'Change la langue de l’interface ; les notes ne sont pas touchées.', '简体中文':'Chinois simplifié', '繁體中文':'Chinois traditionnel', '英语':'Anglais', '日语':'Japonais', '韩语':'Coréen', '法语':'Français', '德语':'Allemand', '西班牙语':'Espagnol', '俄语':'Russe',
    '默认启动页面':'Vue au démarrage', '启动时进入的视图':'La vue affichée au lancement', '收集箱':'Boîte de réception', '今天':'Aujourd’hui', '所有待办':'Toutes les tâches', '所有笔记':'Toutes les notes', '日历':'Calendrier', '汇总板':'Tableau', '已完成':'Terminé', '紧凑列表':'Listes compactes', '列表排版':'Disposition des listes', '标准':'Standard', '紧凑':'Compact', '极致':'Ultra', '减少动态效果':'Réduire les animations', 'navSwapHint':'Cliquez sur deux entrées pour les échanger', 'navPreviewSidebarHint':'Aperçu — cliquez sur une entrée pour l’afficher ou la masquer', '预见式返回':'Retour prédictif', '浅色':'Clair', '深色':'Sombre', '选择颜色':'Choisir une couleur', '确认':'Confirmer', '取消':'Annuler', '边缘滑动时预览返回效果，中途可取消':'Aperçu du geste retour depuis le bord de l’écran ; annulable en cours de geste', '设置会自动保存在当前设备。':'Les réglages sont enregistrés automatiquement sur cet appareil.', '页面转场':'Transition de page', '淡入（默认）':'Fondu (par défaut)', '滑动切换':'Glissement', '无':'Aucune', '拖动换位置，点击换入口':'Glisser pour réordonner, cliquer pour changer', '点击空白处':'Clic à l’extérieur', '不关闭（防误触）':'Ne pas fermer (anti-erreur)', '单击关闭':'Clic simple pour fermer', '双击关闭':'Double clic pour fermer',
    '渲染余量':'Marge de rendu', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'Distance de pré-rendu hors du viewport ; plus grand est plus fluide mais plus lourd.', '小 流畅优先':'Petit fluidité', '中 均衡':'Moyen équilibré', '大 预览优先':'Grand aperçu', '关联曲线':'Courbes de liaison', '在同板互相关联的待办与笔记之间显示连接曲线':'Affiche des courbes entre tâches et notes liées sur un même tableau', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'Préférences de rendu et de liaison pour le tableau de cet appareil.', '设置即时生效，保存在本机。':'Appliqué immédiatement ; enregistré sur cet appareil.',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'Les thèmes ne changent que l’apparence ; notes et tâches ne sont pas touchées.', '黑白浅色':'Noir et blanc clair', '黑白深色':'Noir et blanc sombre', '跟随系统':'Suivre le système', '纸色护眼':'Papier', '默认':'Par défaut', '自定义':'Personnalisé', '纸张颜色':'Couleur du papier', '侧栏颜色':'Couleur de la barre latérale', '强调颜色':'Couleur d’accent', '界面字体':'Police de l’interface', '浏览系统字体':'Parcourir les polices système', '选择字体':'Choisir une police', '读取自本机已安装的系统字体':'Parmi les polices installées sur cet appareil', '搜索字体…':'Rechercher une police…', '读取系统字体…':'Lecture des polices système…', '当前环境不支持读取系统字体，可手动输入。':'Les polices système ne peuvent pas être lues ici — saisissez le nom manuellement.', '未获得字体读取权限。':'Accès aux polices non autorisé.', '未找到匹配的字体':'Aucune police correspondante', '中文字体':'Polices chinoises', '日文字体':'Polices japonaises', '韩文字体':'Polices coréennes', '西里尔字体':'Polices cyrilliques', '全部字体':'Toutes les polices', '应用于列表、编辑器与设置页':'S’applique aux listes, à l’éditeur et aux réglages', '系统默认':'Police système', '衬线字体':'Avec empattement', '圆体':'Arrondie', '等宽字体':'Chasse fixe', '自定义字体':'Police personnalisée', '字体家族':'Famille de police', '字体大小':'Taille de police', '界面整体缩放':'Échelle de toute l’interface', '记录，然后行动。Acta 让笔记与待办自然连接。':'Capter, puis agir. Acta relie notes et tâches naturellement.',
    '开始使用':'Commencer', '下一步':'Suivant', '上一步':'Retour', '尚未选择':'Pas encore choisi', '请先选择软件数据文件夹，或点击「使用默认位置」。':'먼저 소프트웨어 데이터 폴더를 선택하거나 "기본 위치 사용"을 눌러 주세요.', '默认位置：':'Emplacement par défaut : ', '使用默认位置':'Utiliser l’emplacement par défaut', '选择文件夹…':'Choisir un dossier…', '选择主题、字体与大小':'Choisir thème, police et taille', '选择启动动画':'Choisir l’animation de lancement', '软件数据位置':'Emplacement des données', '打开文件夹':'Ouvrir le dossier', '更改位置':'Changer d’emplacement', '本机存储':'Stockage local',
    '关于 Acta':'À propos d’Acta', '检查更新':'Rechercher des mises à jour' , '点击前往 MogroWang Studio 官方网站':'Ouvrir le site de MogroWang Studio', '产品':'Produit', '版本':'Version', '桌面框架':'Framework bureau', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri (Windows/macOS), Capacitor (Android)',
    '预览：点击入口切换显示与隐藏':'Aperçu — cliquez sur une entrée pour l’afficher ou la masquer', '桌面端侧边栏':'Barre latérale bureau', '移动端底栏':'Barre inférieure mobile', '移动端顶栏':'Barre supérieure mobile',
    '刷新数据':'Actualiser les données', '历史记录':'Historique', '回收站':'Corbeille', '自动同步':'Synchro automatique', '检查频率':'Fréquence de vérification', '每 1 分钟':'Chaque minute', '每 5 分钟':'Toutes les 5 minutes', '每 15 分钟':'Toutes les 15 minutes', '同步模式':'Mode de synchro', '账号':'Compte', '密码':'Mot de passe', '服务器地址':'Adresse du serveur', '选择文件夹':'Choisir un dossier', '查看归类':'Voir les classements', '关闭':'Fermer'
  });
  Object.assign(interfaceTranslations.de, {
    '设置':'Einstellungen', '按你的方式使用 Acta':'Acta auf deine Art', '关闭设置':'Einstellungen schließen', '退出 Acta':'Acta beenden', '语言':'Sprache', '工作区':'Arbeitsbereich', '行记数据':'Acta-Daten', '数据同步':'Datensync', '常规设置':'Allgemein', '个性化':'Personalisierung', '关于':'Über', '工具栏':'Werkzeugleiste', '设置页侧边栏':'Seitenleiste der Einstellungen', '计划板':'Planboard', '编辑器':'Editor', '返回':'Zurück', '待办设置':'Aufgaben', '数据统计':'Statistik', '局域网雷达':'LAN-Radar', '总结':'Bilanz', '缓存与页面':'Cache & Seite',
    '切换界面语言，不影响笔记内容。':'Ändert die Sprache der Oberfläche; Notizen bleiben unverändert.', '简体中文':'Vereinfachtes Chinesisch', '繁體中文':'Traditionelles Chinesisch', '英语':'Englisch', '日语':'Japanisch', '韩语':'Koreanisch', '法语':'Französisch', '德语':'Deutsch', '西班牙语':'Spanisch', '俄语':'Russisch',
    '默认启动页面':'Startansicht', '启动时进入的视图':'Die beim Start gezeigte Ansicht', '收集箱':'Eingang', '今天':'Heute', '所有待办':'Alle Aufgaben', '所有笔记':'Alle Notizen', '日历':'Kalender', '汇总板':'Planboard', '已完成':'Erledigt', '紧凑列表':'Kompakte Listen', '列表排版':'Listenlayout', '标准':'Standard', '紧凑':'Kompakt', '极致':'Ultra', '减少动态效果':'Bewegung reduzieren', 'navSwapHint':'Zwei Einträge anklicken, um sie zu tauschen', 'navPreviewSidebarHint':'Vorschau – Eintrag anklicken, um ihn ein-/auszublenden', '预见式返回':'Predictive Back', '浅色':'Hell', '深色':'Dunkel', '选择颜色':'Farbe wählen', '确认':'Bestätigen', '取消':'Abbrechen', '边缘滑动时预览返回效果，中途可取消':'Rückgabe-Geste vom Displayrand mit Vorschau; jederzeit abbrechbar', '设置会自动保存在当前设备。':'Einstellungen werden automatisch auf diesem Gerät gespeichert.', '页面转场':'Seitenübergang', '淡入（默认）':'Überblenden (Standard)', '滑动切换':'Schieben', '无':'Keine', '拖动换位置，点击换入口':'Ziehen zum Sortieren, Klicken zum Wechseln', '点击空白处':'Klick außerhalb', '不关闭（防误触）':'Nicht schließen (Schutz)', '单击关闭':'Einfachklick schließt', '双击关闭':'Doppelklick schließt',
    '渲染余量':'Render-Abstand', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'Wie weit außerhalb des Viewports vorgemerkt wird; größer ist flüssiger, aber schwerer.', '小 流畅优先':'Klein performant', '中 均衡':'Mittel ausgewogen', '大 预览优先':'Groß Vorschau', '关联曲线':'Verbindungskurven', '在同板互相关联的待办与笔记之间显示连接曲线':'Zeigt Kurven zwischen verknüpften Aufgaben und Notizen auf einem Board', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'Render- und Anzeigepräferenzen für das Planboard auf diesem Gerät.', '设置即时生效，保存在本机。':'Wirkt sofort; wird auf diesem Gerät gespeichert.',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'Themes ändern nur die Optik; Notizen und Aufgaben bleiben unberührt.', '黑白浅色':'Monochrom hell', '黑白深色':'Monochrom dunkel', '跟随系统':'System folgen', '纸色护眼':'Papier', '默认':'Standard', '自定义':'Benutzerdefiniert', '纸张颜色':'Papierfarbe', '侧栏颜色':'Farbe der Seitenleiste', '强调颜色':'Akzentfarbe', '界面字体':'Oberflächenschrift', '浏览系统字体':'Systemschriftarten durchsehen', '选择字体':'Schrift wählen', '读取自本机已安装的系统字体':'Aus den auf diesem Gerät installierten Schriften', '搜索字体…':'Schrift suchen…', '读取系统字体…':'Systemschriftarten werden gelesen…', '当前环境不支持读取系统字体，可手动输入。':'Systemschriftarten sind hier nicht lesbar — Namen bitte eintippen.', '未获得字体读取权限。':'Zugriff auf Schriftarten verweigert.', '未找到匹配的字体':'Keine passenden Schriftarten', '中文字体':'Chinesische Schriften', '日文字体':'Japanische Schriften', '韩文字体':'Koreanische Schriften', '西里尔字体':'Kyrillische Schriften', '全部字体':'Alle Schriften', '应用于列表、编辑器与设置页':'Gilt für Listen, Editor und Einstellungen', '系统默认':'Systemstandard', '衬线字体':'Serif', '圆体':'Gerundet', '等宽字体':'Monospace', '自定义字体':'Eigene Schrift', '字体家族':'Schriftfamilie', '字体大小':'Schriftgröße', '界面整体缩放':'Gesamte Oberfläche skalieren', '记录，然后行动。Acta 让笔记与待办自然连接。':'Erfassen, dann handeln. Acta verbindet Notizen und Aufgaben natürlich.',
    '开始使用':'Los geht’s', '下一步':'Weiter', '上一步':'Zurück', '尚未选择':'Noch nicht gewählt', '请先选择软件数据文件夹，或点击「使用默认位置」。':'Choisissez d’abord le dossier de données du logiciel, ou cliquez sur « Emplacement par défaut ».', '默认位置：':'Standardort: ', '使用默认位置':'Standardort verwenden', '选择文件夹…':'Ordner wählen…', '选择主题、字体与大小':'Theme, Schrift und Größe wählen', '选择启动动画':'Startanimation wählen', '软件数据位置':'Speicherort der App-Daten', '打开文件夹':'Ordner öffnen', '更改位置':'Ort ändern', '本机存储':'Lokaler Speicher',
    '关于 Acta':'Über Acta', '检查更新':'Nach Updates suchen' , '点击前往 MogroWang Studio 官方网站':'Zur Website von MogroWang Studio', '产品':'Produkt', '版本':'Version', '桌面框架':'Desktop-Framework', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri (Windows/macOS), Capacitor (Android)',
    '预览：点击入口切换显示与隐藏':'Vorschau – Eintrag anklicken, um ihn ein-/auszublenden', '桌面端侧边栏':'Desktop-Seitenleiste', '移动端底栏':'Mobile Fußleiste', '移动端顶栏':'Mobile Kopfleiste',
    '刷新数据':'Daten aktualisieren', '历史记录':'Verlauf', '回收站':'Papierkorb', '自动同步':'Automatischer Sync', '检查频率':'Prüfintervall', '每 1 分钟':'Jede Minute', '每 5 分钟':'Alle 5 Minuten', '每 15 分钟':'Alle 15 Minuten', '同步模式':'Sync-Modus', '账号':'Konto', '密码':'Passwort', '服务器地址':'Serveradresse', '选择文件夹':'Ordner wählen', '查看归类':'Kategorien anzeigen', '关闭':'Schließen'
  });
  Object.assign(interfaceTranslations.es, {
    '设置':'Ajustes', '按你的方式使用 Acta':'Acta a tu manera', '关闭设置':'Cerrar ajustes', '退出 Acta':'Salir de Acta', '语言':'Idioma', '工作区':'Espacio de trabajo', '行记数据':'Datos de Acta', '数据同步':'Sincronización', '常规设置':'General', '个性化':'Personalización', '关于':'Acerca de', '工具栏':'Barra de herramientas', '设置页侧边栏':'Barra lateral de ajustes', '计划板':'Tablero', '编辑器':'Editor', '返回':'Atrás', '待办设置':'Tareas', '数据统计':'Estadísticas', '局域网雷达':'Radar LAN', '总结':'Resumen', '缓存与页面':'Caché y página',
    '切换界面语言，不影响笔记内容。':'Cambia el idioma de la interfaz; las notas no se tocan.', '简体中文':'Chino simplificado', '繁體中文':'Chino tradicional', '英语':'Inglés', '日语':'Japonés', '韩语':'Coreano', '法语':'Francés', '德语':'Alemán', '西班牙语':'Español', '俄语':'Ruso',
    '默认启动页面':'Vista inicial', '启动时进入的视图':'La vista mostrada al iniciar', '收集箱':'Bandeja', '今天':'Hoy', '所有待办':'Todas las tareas', '所有笔记':'Todas las notas', '日历':'Calendario', '汇总板':'Tablero', '已完成':'Completadas', '紧凑列表':'Listas compactas', '列表排版':'Disposición de listas', '标准':'Estándar', '紧凑':'Compacto', '极致':'Ultra', '减少动态效果':'Reducir movimiento', 'navSwapHint':'Haz clic en dos entradas para intercambiarlas', 'navPreviewSidebarHint':'Vista previa: haz clic en una entrada para mostrarla u ocultarla', '预见式返回':'Atrás predictivo', '浅色':'Claro', '深色':'Oscuro', '选择颜色':'Elegir color', '确认':'Confirmar', '取消':'Cancelar', '边缘滑动时预览返回效果，中途可取消':'Previsualiza el gesto de retroceso desde el borde; cancelable a mitad del gesto', '设置会自动保存在当前设备。':'Los ajustes se guardan automáticamente en este dispositivo.', '页面转场':'Transición de página', '淡入（默认）':'Fundido (predeterminado)', '滑动切换':'Deslizamiento', '无':'Ninguna', '拖动换位置，点击换入口':'Arrastra para reordenar, clic para cambiar', '点击空白处':'Clic fuera de los diálogos', '不关闭（防误触）':'No cerrar (protección)', '单击关闭':'Un clic cierra', '双击关闭':'Doble clic cierra',
    '渲染余量':'Margen de renderizado', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'Cuánto se pre-renderiza fuera del visor; más es más fluido pero pesa más.', '小 流畅优先':'Pequeño rendimiento', '中 均衡':'Medio equilibrado', '大 预览优先':'Grande vista previa', '关联曲线':'Curvas de vínculo', '在同板互相关联的待办与笔记之间显示连接曲线':'Muestra curvas entre tareas y notas vinculadas en el mismo tablero', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'Preferencias de renderizado y vínculos del tablero en este dispositivo.', '设置即时生效，保存在本机。':'Se aplica al instante; se guarda en este dispositivo.',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'Los temas solo cambian la apariencia; notas y tareas no se afectan.', '黑白浅色':'Blanco y negro claro', '黑白深色':'Blanco y negro oscuro', '跟随系统':'Según el sistema', '纸色护眼':'Papel', '默认':'Predeterminado', '自定义':'Personalizado', '纸张颜色':'Color del papel', '侧栏颜色':'Color de la barra lateral', '强调颜色':'Color de acento', '界面字体':'Fuente de la interfaz', '浏览系统字体':'Explorar fuentes del sistema', '选择字体':'Elegir fuente', '读取自本机已安装的系统字体':'De las fuentes instaladas en este dispositivo', '搜索字体…':'Buscar fuentes…', '读取系统字体…':'Leyendo fuentes del sistema…', '当前环境不支持读取系统字体，可手动输入。':'No se pueden leer fuentes del sistema aquí — escribe el nombre manualmente.', '未获得字体读取权限。':'Acceso a fuentes no permitido.', '未找到匹配的字体':'Ninguna fuente coincidente', '中文字体':'Fuentes chinas', '日文字体':'Fuentes japonesas', '韩文字体':'Fuentes coreanas', '西里尔字体':'Fuentes cirílicas', '全部字体':'Todas las fuentes', '应用于列表、编辑器与设置页':'Se aplica a listas, editor y ajustes', '系统默认':'Predeterminado del sistema', '衬线字体':'Con serifa', '圆体':'Redondeada', '等宽字体':'Monoespaciada', '自定义字体':'Fuente personalizada', '字体家族':'Familia tipográfica', '字体大小':'Tamaño de fuente', '界面整体缩放':'Escala de toda la interfaz', '记录，然后行动。Acta 让笔记与待办自然连接。':'Registra y actúa. Acta conecta notas y tareas con naturalidad.',
    '开始使用':'Empezar', '下一步':'Siguiente', '上一步':'Atrás', '尚未选择':'Sin elegir', '请先选择软件数据文件夹，或点击「使用默认位置」。':'Wähle zuerst den Software-Datenordner, oder klicke auf „Standardort verwenden“.', '默认位置：':'Ubicación predeterminada: ', '使用默认位置':'Usar ubicación predeterminada', '选择文件夹…':'Elegir carpeta…', '选择主题、字体与大小':'Elige tema, fuente y tamaño', '选择启动动画':'Elige la animación de inicio', '软件数据位置':'Ubicación de los datos', '打开文件夹':'Abrir carpeta', '更改位置':'Cambiar ubicación', '本机存储':'Almacenamiento local',
    '关于 Acta':'Acerca de Acta', '检查更新':'Buscar actualizaciones' , '点击前往 MogroWang Studio 官方网站':'Visitar el sitio de MogroWang Studio', '产品':'Producto', '版本':'Versión', '桌面框架':'Framework de escritorio', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri (Windows/macOS), Capacitor (Android)',
    '预览：点击入口切换显示与隐藏':'Vista previa: haz clic en una entrada para mostrarla u ocultarla', '桌面端侧边栏':'Barra lateral de escritorio', '移动端底栏':'Barra inferior móvil', '移动端顶栏':'Barra superior móvil',
    '刷新数据':'Actualizar datos', '历史记录':'Historial', '回收站':'Papelera', '自动同步':'Sincronización automática', '检查频率':'Frecuencia de comprobación', '每 1 分钟':'Cada minuto', '每 5 分钟':'Cada 5 minutos', '每 15 分钟':'Cada 15 minutos', '同步模式':'Modo de sincronización', '账号':'Cuenta', '密码':'Contraseña', '服务器地址':'Dirección del servidor', '选择文件夹':'Elegir carpeta', '查看归类':'Ver clasificaciones', '关闭':'Cerrar'
  });
  Object.assign(interfaceTranslations.ru, {
    '设置':'Настройки', '按你的方式使用 Acta':'Acta по-вашему', '关闭设置':'Закрыть настройки', '退出 Acta':'Выйти из Acta', '语言':'Язык', '工作区':'Рабочее пространство', '行记数据':'Данные Acta', '数据同步':'Синхронизация', '常规设置':'Основные', '个性化':'Персонализация', '关于':'О программе', '工具栏':'Панель инструментов', '设置页侧边栏':'Боковая панель настроек', '计划板':'Планшет', '编辑器':'Редактор', '返回':'Назад', '待办设置':'Задачи', '数据统计':'Статистика', '局域网雷达':'LAN-радар', '总结':'Итоги', '缓存与页面':'Кэш и страница',
    '切换界面语言，不影响笔记内容。':'Меняет язык интерфейса; заметки не затрагиваются.', '简体中文':'Китайский упрощённый', '繁體中文':'Китайский традиционный', '英语':'Английский', '日语':'Японский', '韩语':'Корейский', '法语':'Французский', '德语':'Немецкий', '西班牙语':'Испанский', '俄语':'Русский',
    '默认启动页面':'Стартовый вид', '启动时进入的视图':'Вид при запуске', '收集箱':'Входящие', '今天':'Сегодня', '所有待办':'Все задачи', '所有笔记':'Все заметки', '日历':'Календарь', '汇总板':'Планшет', '已完成':'Выполнено', '紧凑列表':'Компактные списки', '列表排版':'Оформление списков', '标准':'Обычный', '紧凑':'Компактный', '极致':'Ультра', '减少动态效果':'Меньше анимации', 'navSwapHint':'Щёлкните два входа, чтобы поменять их местами', 'navPreviewSidebarHint':'Предпросмотр — щёлкните вход, чтобы показать или скрыть его', '预见式返回':'Прогнозируемый возврат', '浅色':'Светлая', '深色':'Тёмная', '选择颜色':'Выбрать цвет', '确认':'Применить', '取消':'Отмена', '边缘滑动时预览返回效果，中途可取消':'Предпросмотр жеста возврата от края экрана; жест можно отменить', '设置会自动保存在当前设备。':'Настройки автоматически сохраняются на этом устройстве.', '页面转场':'Переход между страницами', '淡入（默认）':'Затухание (по умолчанию)', '滑动切换':'Сдвиг', '无':'Нет', '拖动换位置，点击换入口':'Перетащите для порядка, клик для смены', '点击空白处':'Клик вне диалогов', '不关闭（防误触）':'Не закрывать (защита)', '单击关闭':'Один клик закрывает', '双击关闭':'Двойной клик закрывает',
    '渲染余量':'Запас рендера', '画布提前渲染视口外内容的距离，越大越顺滑、越耗性能':'Насколько далеко за пределы видимой области рендерить заранее; больше — плавнее, но тяжелее.', '小 流畅优先':'Малый скорость', '中 均衡':'Средний баланс', '大 预览优先':'Большой обзор', '关联曲线':'Линии связей', '在同板互相关联的待办与笔记之间显示连接曲线':'Показывает линии между связанными задачами и заметками на планшете', '渲染性能与关联显示偏好，只影响本机的计划板视图。':'Настройки рендера и связей планшета на этом устройстве.', '设置即时生效，保存在本机。':'Применяется сразу; сохраняется на устройстве.',
    '主题只改变显示效果，不会影响任何笔记或待办数据。':'Темы меняют только оформление; заметки и задачи не затрагиваются.', '黑白浅色':'Светлый ч/б', '黑白深色':'Тёмный ч/б', '跟随系统':'Как в системе', '纸色护眼':'Бумага', '默认':'По умолчанию', '自定义':'Своё', '纸张颜色':'Цвет бумаги', '侧栏颜色':'Цвет боковой панели', '强调颜色':'Акцентный цвет', '界面字体':'Шрифт интерфейса', '浏览系统字体':'Обзор системных шрифтов', '选择字体':'Выбрать шрифт', '读取自本机已安装的系统字体':'Из шрифтов, установленных на устройстве', '搜索字体…':'Поиск шрифтов…', '读取系统字体…':'Чтение системных шрифтов…', '当前环境不支持读取系统字体，可手动输入。':'Здесь нельзя прочитать системные шрифты — введите имя вручную.', '未获得字体读取权限。':'Доступ к шрифтам не разрешён.', '未找到匹配的字体':'Совпадений нет', '中文字体':'Китайские шрифты', '日文字体':'Японские шрифты', '韩文字体':'Корейские шрифты', '西里尔字体':'Кириллические шрифты', '全部字体':'Все шрифты', '应用于列表、编辑器与设置页':'Применяется к спискам, редактору и настройкам', '系统默认':'Системный', '衬线字体':'С засечками', '圆体':'Округлый', '等宽字体':'Моноширинный', '自定义字体':'Свой шрифт', '字体家族':'Семейство шрифтов', '字体大小':'Размер шрифта', '界面整体缩放':'Масштаб интерфейса', '记录，然后行动。Acta 让笔记与待办自然连接。':'Записывай и действуй. Acta естественно связывает заметки и задачи.',
    '开始使用':'Начать', '下一步':'Далее', '上一步':'Назад', '尚未选择':'Ещё не выбрано', '请先选择软件数据文件夹，或点击「使用默认位置」。':'Elige primero la carpeta de datos del software, o pulsa «Usar ubicación predeterminada».', '默认位置：':'Расположение по умолчанию: ', '使用默认位置':'Использовать место по умолчанию', '选择文件夹…':'Выбрать папку…', '选择主题、字体与大小':'Выберите тему, шрифт и размер', '选择启动动画':'Выберите анимацию запуска', '软件数据位置':'Расположение данных', '打开文件夹':'Открыть папку', '更改位置':'Изменить расположение', '本机存储':'Локальное хранилище',
    '关于 Acta':'Об Acta', '检查更新':'Проверить обновления' , '点击前往 MogroWang Studio 官方网站':'Открыть сайт MogroWang Studio', '产品':'Продукт', '版本':'Версия', '桌面框架':'Десктоп-фреймворк', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri (Windows/macOS), Capacitor (Android)',
    '预览：点击入口切换显示与隐藏':'Предпросмотр — щёлкните вход, чтобы показать или скрыть его', '桌面端侧边栏':'Боковая панель', '移动端底栏':'Нижняя панель', '移动端顶栏':'Верхняя панель',
    '刷新数据':'Обновить данные', '历史记录':'История', '回收站':'Корзина', '自动同步':'Автосинхронизация', '检查频率':'Частота проверки', '每 1 分钟':'Каждую минуту', '每 5 分钟':'Каждые 5 минут', '每 15 分钟':'Каждые 15 минут', '同步模式':'Режим синхронизации', '账号':'Учётная запись', '密码':'Пароль', '服务器地址':'Адрес сервера', '选择文件夹':'Выбрать папку', '查看归类':'Показать категории', '关闭':'Закрыть'
  });
  Object.assign(interfaceTranslations.en, {
    '缓存与页面':'Cache and page',
    '清空缓存并重新加载，不删数据。':'Clear caches and reload; data is kept.',
    '清除缓存重新加载':'Clear cache and reload',
    '森林晨雾':'Forest mist', '海盐晚霞':'Sea-salt sunset', '糖果气泡':'Candy pop', '深夜霓虹':'Midnight neon', '极光夜色':'Aurora night', '多彩浅色':'Colorful light', '深色发光':'Dark glow', '特殊主题':'Special theme',
    'MWS 浅色':'MWS Light', 'MWS 深色':'MWS Dark', '品牌主题':'Brand theme', '品牌深色':'Brand dark',
    '开始使用':'Get started', '下一步':'Next', '上一步':'Back', '尚未选择':'Not chosen yet', '请先选择软件数据文件夹，或点击「使用默认位置」。':'Сначала выберите папку данных приложения или нажмите «Использовать расположение по умолчанию».', '尚未设置':'Not set',
    '默认位置：':'Default location: ', '便携版默认使用软件目录下的 data 文件夹；也可以自选位置。':'Portable builds use the data folder next to the app by default; you can also pick your own.',
    '已就绪，软件设置将保存在这里。':'Ready - Acta will keep its settings here.', '无法使用该文件夹：':'Cannot use this folder: ',
    '无法确定默认位置，请点击「选择文件夹」手动指定。':'Could not determine a default location - pick one with "Choose folder".',
    '软件数据位置':'Software data location', '位置操作':'Location actions', '打开文件夹':'Open folder', '更改位置':'Change location',
    '更改后立即迁移现有设置':'Existing settings migrate immediately after the change',
    '保存 Acta 自身的设置；行记数据仍按数据档案的位置存储。':"Stores Acta's own settings; data profiles keep their storage locations.",
    '先选择软件数据文件夹':'Choose the software data folder first', '使用默认位置':'Use default location', '选择文件夹…':'Choose folder…',
    '选择主题、字体与大小':'Choose theme, font, and size', '选择启动动画':'Choose the launch animation',
    '基础界面':'Base interface', '内容类型':'Content types', '待办主题色':'Task accent', '待办浅色背景':'Task soft background', '笔记主题色':'Note accent', '笔记浅色背景':'Note soft background', '日历主题色':'Calendar accent', '日历浅色背景':'Calendar soft background',
    '应用图标':'App icon', '应用于 Tauri 桌面客户端和 Capacitor 移动客户端；网页标签页图标保持默认。':'Used by the Tauri desktop client and Capacitor mobile client; the browser tab icon stays unchanged.',
    '默认书页':'Default page', '正 书页':'True Page', '勾勒 书页':'Outline Page', '初版简洁':'Original minimal', '恢复默认图标':'Restore default icon',
    '应用图标':'App icon', '仅用于 Android 桌面图标。':'Android launcher icon only.',
    '四个预设仅用于 Android 客户端；切换后桌面启动器可能需要稍候刷新。':'The four presets are for the Android client only; launchers may take a moment to refresh after switching.',
    '桌面框架':'Desktop framework', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri (Windows/macOS), Capacitor (Android)',
    '默认图标已恢复。':'Default icon restored.', '应用图标应用失败。':'Failed to apply the app icon.',
    '底栏图标':'Bottom bar icons', '设置页侧边栏':'Settings sidebar', '图标和文字':'Icons and labels', '仅图标':'Icons only',
    '启动动画':'Splash animation', '启动过渡画面，可关闭':'Launch splash; can be turned off',
    '动画预设':'Animation preset', '启动画面的演绎方式，可预览效果':'How the splash plays out; preview to compare.', 'Acta 线构（默认）':'Acta lines (default)', '静谧淡入':'Calm fade', '聚焦缩放':'Focus zoom', '墨迹书写':'Ink write', '幕布上滑':'Curtain up', '呼吸呈现':'Breathe',
    '动画时间':'Animation speed', '启动动画的整体播放倍率':'Overall playback speed of the splash animation', '预览动画':'Preview animation',
    '编辑器':'Editor', 'Markdown 渲染与格式工具栏。':'Markdown rendering and the format toolbar.',
    '一级标题字号':'Heading 1 size', 'Markdown 一级标题大小':'H1 size after Markdown rendering',
    '二级标题字号':'Heading 2 size', 'Markdown 二级标题大小':'H2 size after Markdown rendering',
    '三级标题字号':'Heading 3 size', 'Markdown 三级标题大小':'H3 size after Markdown rendering',
    '标题字体':'Heading font', 'Markdown 标题字体':'Font for rendered headings', '跟随界面':'Follow app font', '标题字体家族':'Heading font family', '本机已安装的字体，如 Georgia':'A font installed on this device, e.g. Georgia',
    '工具栏位置':'Toolbar position', '编辑器上方或下方':'Above or below the editor',
    '上方':'Top', '下方':'Bottom', '显示工具名称':'Show tool names', '图标旁显示工具名称':'Show tool names next to icons',
    '标题预览':'Heading preview', '一级标题':'Heading 1', '二级标题':'Heading 2', '三级标题':'Heading 3',
    '正文行间距':'Body line spacing', '段落内行与行的距离':'Spacing between lines in a paragraph',
    '段落块间距':'Paragraph spacing', '段落之间的留白':'Spacing between paragraphs',
    '总结':'Summary',
    '初始设置向导':'Setup guide', '重新运行首次启动引导':'Run the first-launch onboarding again', '重新运行引导':'Run the guide again',
    '基准字号':'Base font size', '正文与各级标题一起缩放':'Scales body text and headings together',
    '通过 WebDAV 或局域网设备同步完整数据文件夹。':'Sync via WebDAV or LAN devices.',
    'Acta 局域网同步':'Acta LAN sync', '与局域网内其他 Acta 设备直接互传，不经过服务器；实验功能，传完请核对数据。':'Direct device-to-device sync over the LAN; experimental.', '打开局域网同步':'Open LAN sync',
    '允许被其他设备发现':'Be discoverable', '出现在附近设备的列表中':'List this device to nearby devices',
    '附近的设备':'Nearby devices', '搜索设备':'Scan for devices', '设备雷达':'Device radar',
    '信任此局域网（自动确认）':'Trust this network (auto-confirm)', '其他设备可免确认读写本机数据；覆盖前仍自动备份，仅限可信网络':'Other devices read/write without confirmation; trusted networks only'
  });
  Object.assign(interfaceTranslations.en, {
    '返回':'Back', '待办设置':'Tasks', '数据统计':'Data stats', '局域网雷达':'LAN radar',
    '当前档案的容量与内容概览':'Capacity and content overview of the current profile', '文件总大小':'Total size', '文件数':'Files', '笔记':'Notes', '待办':'Tasks', '归类':'Classifications',
    '关闭窗口时转入后台':'Keep running in the background', '关闭窗口后保留在系统托盘，局域网同步继续；可从托盘恢复或退出':'Closing the window keeps Acta in the tray; LAN sync continues. Restore or quit from the tray', '读取中…':'Reading…',
    '调整待办与子任务的显示偏好，不会修改任何待办数据。':'Adjust how tasks and subtasks are displayed; task data is never modified.',
    '子任务完成时间':'Subtask completion time', '勾选框旁显示完成日期，悬停看时刻':'Show the completion date next to the checkbox; hover for the exact time',
    '显示已完成待办':'Show completed tasks', '列表与归类视图默认显示已完成待办':'Completed tasks show by default in lists and classifications',
    '已完成待办自动置底':'Completed tasks sink to the bottom', '完成后先停留再移到列表末尾，可撤回':'Completed tasks linger before moving to the end of the list, with undo',
    '置底延迟':'Sink delay', '完成到开始移动的等待时间':'How long a completed task waits before moving',
    '点击右侧按钮可预览':'Preview with the button on the right', '动画速度':'Animation speed', '数值越大播放越快':'Higher values play faster',
    '输入框选中动画':'Input focus animation', '聚焦时边框与光环淡入':'The border and a focus ring fade in on focus',
    '与局域网内其他 Acta 设备直接互传，不经过服务器；覆盖前自动备份。':'Exchange data directly with other Acta devices on the LAN — no server involved; a backup is created before anything is overwritten.',
    '设备名称':'Device name', '留空时使用主机名':'Leave empty to use the hostname', '设备图标':'Device icon', '雷达头像，留空用默认图标':'Radar avatar; leave empty for the default icon',
    '服务端口':'Service port', 'TCP 端口，留空自动分配；修改后需重开发现':'TCP port; leave empty for automatic assignment. Re-enable discovery after changing it',
    '本机':'This device', '同步自动化':'Sync automations', '新建自动化':'New automation',
    '组合备份、冲突检查与收发步骤，按触发器自动执行':'Compose backups, conflict checks, and transfers; run by trigger',
    '最小化':'Minimize', '最大化':'Maximize', '中华人民共和国国旗':'Flag of China', '美国国旗':'Flag of the United States', '预览启动动画':'Preview the splash animation',
    '本机主机名':'Device hostname', '例：🌿':'e.g. 🌿', '自动分配':'Automatic'
  });
  Object.assign(interfaceTranslations['zh-Hant'], {
    '缓存与页面':'快取與頁面',
    '清空缓存并重新加载，不删数据。':'清空快取並重新載入，不刪資料。',
    '清除缓存重新加载':'清除快取並重新載入',
    '森林晨雾':'森林晨霧', '海盐晚霞':'海鹽晚霞', '糖果气泡':'糖果氣泡', '深夜霓虹':'深夜霓虹', '极光夜色':'極光夜色', '多彩浅色':'多彩淺色', '深色发光':'深色發光', '特殊主题':'特殊主題',
    'MWS 浅色':'MWS 淺色', 'MWS 深色':'MWS 深色', '品牌主题':'品牌主題', '品牌深色':'品牌深色',
    '开始使用':'開始使用', '下一步':'下一步', '上一步':'上一步', '尚未选择':'尚未選擇', '请先选择软件数据文件夹，或点击「使用默认位置」。':'請先選擇軟體資料資料夾，或點擊「使用預設位置」。', '尚未设置':'尚未設定',
    '默认位置：':'預設位置：', '便携版默认使用软件目录下的 data 文件夹；也可以自选位置。':'可攜版預設使用軟體目錄下的 data 資料夾；也可以自選位置。',
    '已就绪，软件设置将保存在这里。':'已就緒，軟體設定將保存在這裡。', '无法使用该文件夹：':'無法使用該資料夾：',
    '无法确定默认位置，请点击「选择文件夹」手动指定。':'無法確定預設位置，請點擊「選擇資料夾」手動指定。',
    '软件数据位置':'軟體資料位置', '位置操作':'位置操作', '打开文件夹':'開啟資料夾', '更改位置':'更改位置',
    '先选择软件数据文件夹':'先選擇軟體資料資料夾', '使用默认位置':'使用預設位置', '选择文件夹…':'選擇資料夾…',
    '选择主题、字体与大小':'選擇主題、字型與大小', '选择启动动画':'選擇啟動動畫',
    '基础界面':'基礎介面', '内容类型':'內容類型', '待办主题色':'待辦主題色', '待办浅色背景':'待辦淺色背景', '笔记主题色':'筆記主題色', '笔记浅色背景':'筆記淺色背景', '日历主题色':'日曆主題色', '日历浅色背景':'日曆淺色背景',
    '应用图标':'應用程式圖示', '仅用于 Android 桌面图标。':'僅用於 Android 桌面圖示。',
    '四个预设仅用于 Android 客户端；切换后桌面启动器可能需要稍候刷新。':'四個預設僅適用於 Android 用戶端；切換後桌面啟動器可能需要稍候重新整理。',
    '默认书页':'預設書頁', '正 书页':'正 書頁', '勾勒 书页':'勾勒 書頁', '初版简洁':'初版簡潔', '恢复默认图标':'恢復預設圖示',

    '桌面框架':'桌面框架', 'Tauri（Windows/macOS），Capacitor（Android）':'Tauri（Windows/macOS），Capacitor（Android）',
    '默认图标已恢复。':'預設圖示已恢復。', '应用图标应用失败。':'套用應用程式圖示失敗。',
    '底栏图标':'底欄圖示', '设置页侧边栏':'設定頁側欄', '图标和文字':'圖示與文字', '仅图标':'僅圖示',
    '启动动画':'啟動動畫', '启动过渡画面，可关闭':'啟動過渡畫面，可關閉',
    '动画预设':'動畫預設', '启动画面的演绎方式，可预览效果':'啟動畫面的演繹方式，可預覽效果', 'Acta 线构（默认）':'Acta 線構（預設）', '静谧淡入':'靜謐淡入', '聚焦缩放':'聚焦縮放', '墨迹书写':'墨跡書寫', '幕布上滑':'幕布上滑', '呼吸呈现':'呼吸呈現',
    '动画时间':'動畫時間', '启动动画的整体播放倍率':'啟動動畫的整體播放倍率', '预览动画':'預覽動畫',
    '编辑器':'編輯器', 'Markdown 渲染与格式工具栏。':'Markdown 渲染與格式工具列。',
    '一级标题字号':'一級標題字級', 'Markdown 一级标题大小':'Markdown 一級標題大小',
    '二级标题字号':'二級標題字級', 'Markdown 二级标题大小':'Markdown 二級標題大小',
    '三级标题字号':'三級標題字級', 'Markdown 三级标题大小':'Markdown 三級標題大小',
    '标题字体':'標題字型', 'Markdown 标题字体':'Markdown 標題字型', '跟随界面':'跟隨介面', '标题字体家族':'標題字型家族', '本机已安装的字体，如 Georgia':'本機已安裝的字型，如 Georgia',
    '工具栏位置':'工具列位置', '编辑器上方或下方':'編輯器上方或下方',
    '上方':'上方', '下方':'下方', '显示工具名称':'顯示工具名稱', '图标旁显示工具名称':'圖示旁顯示工具名稱',
    '标题预览':'標題預覽', '一级标题':'一級標題', '二级标题':'二級標題', '三级标题':'三級標題',
    '正文行间距':'正文行距', '段落内行与行的距离':'段落內行與行的距離',
    '段落块间距':'段落塊間距', '段落之间的留白':'段落之間的留白',
    '总结':'總結',
    '初始设置向导':'初始設定精靈', '重新运行首次启动引导':'重新執行首次啟動引導', '重新运行引导':'重新執行引導',
    '基准字号':'基準字級', '正文与各级标题一起缩放':'正文與各級標題一起縮放',
    '通过 WebDAV 或局域网设备同步完整数据文件夹。':'透過 WebDAV 或區域網路裝置同步完整資料資料夾。',
    'Acta 局域网同步':'Acta 區域網路同步', '与局域网内其他 Acta 设备直接互传，不经过服务器；实验功能，传完请核对数据。':'與區域網路內其他 Acta 裝置直接互傳，不經過伺服器；實驗功能，傳完請核對資料。', '打开局域网同步':'開啟區域網路同步',
    '允许被其他设备发现':'允許被其他裝置發現', '出现在附近设备的列表中':'出現在附近裝置的清單中',
    '附近的设备':'附近的裝置', '搜尋裝置':'搜尋裝置', '设备雷达':'裝置雷達',
    '信任此局域网（自动确认）':'信任此區域網路（自動確認）', '其他设备可免确认读写本机数据；覆盖前仍自动备份，仅限可信网络':'其他裝置可免確認讀寫本機資料；覆寫前仍自動備份，僅限可信任網路'
  });
  Object.assign(interfaceTranslations['zh-Hant'], {
    '返回':'返回', '待办设置':'待辦設置', '数据统计':'資料統計', '局域网雷达':'區域網路雷達',
    '当前档案的容量与内容概览':'目前檔案的容量與內容概覽', '文件总大小':'檔案總大小', '文件数':'檔案數', '笔记':'筆記', '待办':'待辦', '归类':'歸類',
    '关闭窗口时转入后台':'關閉視窗時轉入背景', '关闭窗口后保留在系统托盘，局域网同步继续；可从托盘恢复或退出':'關閉視窗後保留在系統匣，區域網路同步繼續；可從系統匣恢復或結束', '读取中…':'讀取中…',
    '调整待办与子任务的显示偏好，不会修改任何待办数据。':'調整待辦與子任務的顯示偏好，不會修改任何待辦資料。',
    '子任务完成时间':'子任務完成時間', '勾选框旁显示完成日期，悬停看时刻':'勾選框旁顯示完成日期，懸停查看時刻',
    '显示已完成待办':'顯示已完成待辦', '列表与归类视图默认显示已完成待办':'清單與歸類視圖預設顯示已完成待辦',
    '已完成待办自动置底':'已完成待辦自動置底', '完成后先停留再移到列表末尾，可撤回':'完成後先停留再移到清單結尾，可撤銷',
    '置底延迟':'置底延遲', '完成到开始移动的等待时间':'完成到開始移動的等待時間',
    '点击右侧按钮可预览':'點擊右側按鈕可預覽', '动画速度':'動畫速度', '数值越大播放越快':'數值越大播放越快',
    '输入框选中动画':'輸入框選中動畫', '聚焦时边框与光环淡入':'聚焦時邊框與光環淡入',
    '与局域网内其他 Acta 设备直接互传，不经过服务器；覆盖前自动备份。':'與區域網路內其他 Acta 裝置直接互傳，不經過伺服器；覆寫前自動備份。',
    '设备名称':'裝置名稱', '留空时使用主机名':'留空時使用主機名稱', '设备图标':'裝置圖示', '雷达头像，留空用默认图标':'雷達頭像，留空用預設圖示',
    '服务端口':'服務連接埠', 'TCP 端口，留空自动分配；修改后需重开发现':'TCP 連接埠，留空自動分配；修改後需重新開啟探索',
    '本机':'本機', '同步自动化':'同步自動化', '新建自动化':'新建自動化',
    '最小化':'最小化', '最大化':'最大化', '中华人民共和国国旗':'中華人民共和國國旗', '美国国旗':'美國國旗', '预览启动动画':'預覽啟動動畫',
    '本机主机名':'本機主機名稱', '例：🌿':'例：🌿', '自动分配':'自動分配'
  });

  // 设置文案翻译的根节点：设置面板本体 + 独立的局域网同步页（它在设置
  // 弹窗之外，但同样使用中文原文做翻译键）。
  const settingsTranslationRoots = [settingsModal, byId('lanSyncPage')].filter(Boolean);
  const settingsDynamicSelector = '#workspaceSettingsTitle,#workspaceFolderPath,#workspaceStatus,#generalStatus,#oneDriveStatus,#appFontSizeValue,#uiScaleValue,#splashSpeedValue,#completedTodoSinkDelayValue,#lanSyncState,#lanSyncStatus,#lanPeersHint,#lanRadarSelfName,#lanRadarCount,#lanRadarPhase,#lanAutomationList';
  const settingsTextEntries = [];
  settingsTranslationRoots.forEach(root => {
    const settingsWalker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (settingsWalker.nextNode()) {
      const node = settingsWalker.currentNode;
      const source = node.nodeValue.trim();
      if (!source) continue;
      if (node.parentElement?.closest(settingsDynamicSelector)) continue;
      settingsTextEntries.push({ node, source, leading: node.nodeValue.match(/^\s*/)[0], trailing: node.nodeValue.match(/\s*$/)[0] });
    }
  });
  const settingsAttributeEntries = [];
  settingsTranslationRoots.forEach(root => root.querySelectorAll('[aria-label],[placeholder],[title]').forEach(node => ['aria-label', 'placeholder', 'title'].forEach(attribute => {
    if (node.hasAttribute(attribute)) settingsAttributeEntries.push({ node, attribute, source: node.getAttribute(attribute) });
  })));

  Object.assign(interfaceTranslations.en, { '每日自动备份':'Daily automatic backup', '每天首次使用时存一份，每个档案保留最近 7 份':'Saved on the first use each day; the latest 7 are kept for each profile' });
  interfaceTranslations['zh-Hant'] = Object.assign(interfaceTranslations['zh-Hant'] || {}, { '每日自动备份':'每日自動備份', '每天首次使用时存一份，每个档案保留最近 7 份':'每天首次使用時存一份，每個檔案保留最近 7 份' });
  function applySettingsTranslation() {
    const translation = interfaceTranslations[uiSettings.language] || {};
    settingsTextEntries.forEach(entry => { entry.node.nodeValue = `${entry.leading}${translation[entry.source] || entry.source}${entry.trailing}`; });
    settingsAttributeEntries.forEach(entry => entry.node.setAttribute(entry.attribute, translation[entry.source] || entry.source));
  }
  const setStatus = (node, message, state = '') => {
    node.textContent = message;
    node.className = `settings-status ${state}`;
  };

  const dataManifestFile = 'acta-manifest.json';
  const classificationsFile = 'classifications.json';
  // 计划板（白板）与笔记 / 待办一样是行记数据的一部分，随档案一起备份、
  // 局域网同步、跨设备还原。v5 起每个计划板单独一个文件（board-<id>.json）
  // 存放在 boards/ 目录；boards.json 是 v4 及更早档案的旧位置，读取时仍
  // 兼容，由随后的保存自动迁移到目录。
  const boardsFile = 'boards.json';
  const boardsDirectoryName = 'boards';
  const notesDirectoryName = 'notes';
  const todosDirectoryName = 'todos';
  // 历史记录跟随行记数据：每份档案带一个 history.json（可选附加文件，
  // 不参与版本号——旧版应用读取时忽略它、写回时不删除它，历史不丢）。
  const historyFile = 'history.json';
  const legacyHistoryFile = 'acta.history.v1';
  const legacyLibraryFile = 'acta-library.json';
  const dataFolderVersion = 5;
  const workspaceFileName = `${dataManifestFile} ${classificationsFile} ${boardsDirectoryName}/ ${notesDirectoryName}/ ${todosDirectoryName}/ ${historyFile}`;
  const savedNativeWorkspace = settings.syncFolder || '';
  let workspaceAdapter = null;
  let dataProfiles = [];
  // 数据档案列表变化时由 renderDataProfiles 调用（后定义于局域网同步段），
  // 刷新对外元数据；提前声明避免初始化时的 TDZ 问题。
  let lanProfilesChangedHook = null;
  // 独立局域网同步页：设置页、侧栏与移动端快捷入口都通过该函数打开
  // （函数在局域网同步段赋值；无原生桥时保持 null 并回落到设置页）。
  let lanPageOpen = null;
  // 设备雷达位于独立局域网同步页：页面打开/关闭通过该钩子通知扫描循环
  // 启停（钩子在局域网同步段赋值）。
  let lanRadarVisibilityHook = null;
  // 扫描结果落地后调用（同上）：驱动「发现设备」类自动化条目。
  let lanAutomationEvaluator = null;
  // 自动化卡片列表重绘（语言切换 / 设置页打开时调用）。
  let lanAutomationRenderHook = null;
  let editingDataProfileId = '';
  let oneDriveAdapter = null;
  let webDavAdapter = null;
  let webDavCredentials = null;
  let workspaceWriteQueue = Promise.resolve();
  let autoSyncTimer = null;
  let autoSyncSaveTimer = null;
  let autoSyncNoticeTimer = null;
  let autoSyncBusy = false;

  const syncMessages = {
    zh: {
      working:'正在同步网盘数据文件夹…', uploaded:'已将完整数据文件夹写入当前同步位置。', downloaded:'检测到网盘数据更新，已完整载入。', current:'网盘数据文件夹已是最新状态。', waiting:'自动同步已开启，等待数据变化。', disabled:'自动同步已关闭。', choose:'请先连接 WebDAV 同步位置。', connectFail:'WebDAV 连接失败：', uploadFail:'上传数据失败：', downloadFail:'下载数据失败：', connected:'网盘同步位置已连接。', manualUpload:'已上传清单、归类、notes 和 todos 完整数据文件夹。', manualDownload:'已从网盘完整下载并载入数据文件夹。', confirm:'从网盘下载会替换当前内容（替换前会先备份），是否继续？', disconnected:'已断开当前网盘同步位置。', reauthorize:'浏览器需要重新授权 OneDrive 文件夹，请重新选择。', conflict:'检测到网盘数据和当前内容均有新修改。为避免覆盖，自动同步已暂停；请先下载检查或手动上传。', invalidWebDavUrl:'请输入有效的 HTTP 或 HTTPS WebDAV 服务器地址。', webDavMissing:'请完整填写 WebDAV 服务器地址、账号和密码。', webDavConnected:'WebDAV 连接测试成功，设置已保存。', webDavStored:'已读取保存的 WebDAV 设置。', webDavCors:'浏览器阻止了跨域 WebDAV 请求。请在 WebDAV 服务器允许当前网页来源、Authorization、Depth、Content-Type 标头，并正确响应 OPTIONS 预检及 PROPFIND、MKCOL、GET、PUT、DELETE、HEAD 方法。', webDavMixedContent:'HTTPS 页面不能连接 HTTP WebDAV，请改用 HTTPS 服务器地址。', webDavNetwork:'无法连接 WebDAV 服务器，请检查地址、网络、证书和服务器状态。'
    },
    en: {
      working:'Syncing the cloud data folder…', uploaded:'Wrote the complete data folder to the current sync location.', downloaded:'A cloud update was found and fully loaded.', current:'The cloud data folder is up to date.', waiting:'Automatic sync is on and waiting for changes.', disabled:'Automatic sync is off.', choose:'Connect the WebDAV sync location first.', connectFail:'WebDAV connection failed: ', uploadFail:'Data upload failed: ', downloadFail:'Data download failed: ', connected:'The cloud sync location is connected.', manualUpload:'Uploaded the complete manifest, classifications, notes, and todos data folder.', manualDownload:'Downloaded and loaded the complete cloud data folder.', confirm:'Downloading from cloud storage will replace the current content (it is backed up first). Continue?', disconnected:'Disconnected the current cloud sync location.', reauthorize:'The browser needs permission again. Choose the OneDrive folder again.', conflict:'Both cloud data and current content changed. Automatic sync was paused; download to review or upload manually.', invalidWebDavUrl:'Enter a valid HTTP or HTTPS WebDAV server URL.', webDavMissing:'Enter the WebDAV server URL, account, and password.', webDavConnected:'WebDAV connection test succeeded and settings were saved.', webDavStored:'Loaded the saved WebDAV settings.', webDavCors:'The browser blocked the cross-origin WebDAV request. Allow this web origin and the Authorization, Depth, and Content-Type headers, and correctly answer the OPTIONS preflight for PROPFIND, MKCOL, GET, PUT, DELETE, and HEAD.', webDavMixedContent:'An HTTPS page cannot connect to an HTTP WebDAV server. Use an HTTPS server URL.', webDavNetwork:'Could not reach the WebDAV server. Check its URL, network, certificate, and status.'
    },
    'zh-Hant': {
      working:'正在同步網路硬碟資料資料夾…', uploaded:'已將完整資料資料夾寫入目前同步位置。', downloaded:'偵測到網路硬碟資料更新，已完整載入。', current:'網路硬碟資料資料夾已是最新狀態。', waiting:'自動同步已開啟，等待資料變更。', disabled:'自動同步已關閉。', choose:'請先連接 WebDAV 同步位置。', connectFail:'WebDAV 連接失敗：', uploadFail:'上傳資料失敗：', downloadFail:'下載資料失敗：', connected:'網路硬碟同步位置已連接。', manualUpload:'已上傳清單、歸類、notes 和 todos 完整資料資料夾。', manualDownload:'已從網路硬碟完整下載並載入資料資料夾。', confirm:'從網路硬碟下載會取代目前內容（取代前會先備份），是否繼續？', disconnected:'已中斷目前網路硬碟同步位置。', reauthorize:'瀏覽器需要重新授權 OneDrive 資料夾，請重新選擇。', conflict:'偵測到網路硬碟資料和目前內容都有新修改。為避免覆寫，自動同步已暫停；請先下載檢查或手動上傳。', invalidWebDavUrl:'請輸入有效的 HTTP 或 HTTPS WebDAV 伺服器地址。', webDavMissing:'請完整填寫 WebDAV 伺服器地址、帳號和密碼。', webDavConnected:'WebDAV 連接測試成功，設定已儲存。', webDavStored:'已讀取儲存的 WebDAV 設定。', webDavCors:'瀏覽器封鎖了跨來源 WebDAV 請求。請在 WebDAV 伺服器允許目前網頁來源、Authorization、Depth、Content-Type 標頭，並正確回應 OPTIONS 預檢及 PROPFIND、MKCOL、GET、PUT、DELETE、HEAD 方法。', webDavMixedContent:'HTTPS 頁面不能連接 HTTP WebDAV，請改用 HTTPS 伺服器地址。', webDavNetwork:'無法連接 WebDAV 伺服器，請檢查地址、網路、憑證和伺服器狀態。'
    }
  };
  // —— 内容安全相关的提示（保存失败、坏文件、同步冲突、每日备份）——
  const safetyMessages = {
    zh: {
      retry:'立即重试', exportCopy:'另存一份', dismiss:'收起', saveFailTitle:'刚才的修改还没有存进去', saveFailDetail:'{0} 内容还在屏幕上，Acta 会继续自动重试；关闭前请先确认已存好，或另存一份。',
      settingsFailTitle:'设置没有存进去', settingsFailDetail:'{0} 笔记和待办不受影响，但这次的设置改动下次打开可能会丢失。',
      exportNotEmpty:'这个文件夹里已经有 Acta 数据，请换一个空文件夹。', exportDone:'已另存一份完整内容，可用「读取现有档案」打开。', editedMeanwhile:'读取期间有新的修改，已保留本机内容，请再试一次。',
      dataMissing:'在 {0} 找不到原来的数据。如果保存在移动硬盘或网盘文件夹里，请先接好或等它同步完。',
      standInName:'临时档案', openFailTitle:'档案「{0}」没有打开', openFailDetail:'{0} 原来的文件没有改动。现在新写的内容先存在「{1}」里。', reopen:'重新打开', viewProfiles:'查看档案',
      recoveredPrefix:'已恢复：', recoveredFolder:'归类', damagedTitle:'「{0}」里有文件损坏', damagedLost:'{0} 条内容暂时读不出来（{1}），文件留在原处，没有删除。', damagedRecovered:'{0} 则笔记只剩正文，已用正文恢复，标题和归类需要重新设置。', damagedFolders:'归类名单已损坏，分组还在，名称需要重新填写。', damagedManifest:'档案清单已按现有文件重建，排列顺序可能有变化。', viewBackups:'从备份找回',
      beforeSyncSuffix:'（同步前）', cloudCopySuffix:'（网盘）', dailyFailTitle:'今天的自动备份没有完成', dailyFailDetail:'{0}', dailyOn:'每日自动备份已开启。', dailyOff:'每日自动备份已关闭，已有的备份会保留。',
      cloudEmpty:'网盘里还没有 Acta 数据。', cloudBrokenConfirm:'网盘里的数据读取不完整（{0}）。要用本机内容替换它吗？', syncFail:'同步没有完成：', localAhead:'本机有还没上传的修改，已保留。', cloudOtherProfile:'网盘同步跟随档案「{0}」，当前档案不会自动同步。',
      conflictTitle:'两边的内容不一样', conflictHint:'档案「{0}」在本机和网盘上都有对方没有的修改，请选择怎么处理。', conflictPaused:'本机和网盘的内容不一样，同步已暂停，等你选择。', chooseNow:'现在选择', sideLocal:'这台设备', sideCloud:'网盘', lastEdited:'最近修改 {0}', noContent:'没有内容',
      keepBoth:'两份都留', keepBothHint:'继续用本机内容并上传，网盘那份另存为新档案', useLocal:'用本机的', useLocalHint:'替换网盘内容，替换前先备份网盘那份', useCloud:'用网盘的', useCloudHint:'替换本机内容，替换前先备份本机这份', later:'以后再说'
    },
    en: {
      retry:'Retry now', exportCopy:'Save a copy', dismiss:'Dismiss', saveFailTitle:'Your latest changes are not saved yet', saveFailDetail:'{0} They are still on screen and Acta keeps retrying. Before closing, make sure they are saved or save a copy.',
      settingsFailTitle:'Settings were not saved', settingsFailDetail:'{0} Notes and tasks are not affected, but this settings change may be lost next time.',
      exportNotEmpty:'This folder already contains Acta data. Choose an empty folder.', exportDone:'Saved a complete copy. Open it with “Read existing profile”.', editedMeanwhile:'You made changes while data was loading. Local content was kept; please try again.',
      dataMissing:'The original data was not found in {0}. If it is on an external drive or a cloud folder, connect it or wait for it to finish syncing.',
      standInName:'Temporary data', openFailTitle:'“{0}” could not be opened', openFailDetail:'{0} The original files were not changed. New content is being saved in “{1}” for now.', reopen:'Open again', viewProfiles:'View profiles',
      recoveredPrefix:'Recovered: ', recoveredFolder:'Classification', damagedTitle:'“{0}” has damaged files', damagedLost:'{0} item(s) cannot be read right now ({1}). The files were left in place, not deleted.', damagedRecovered:'{0} note(s) were recovered from their text; titles and classifications need to be set again.', damagedFolders:'The classification list was damaged. Grouping is intact, but names need to be entered again.', damagedManifest:'The data list was rebuilt from the existing files; the order may have changed.', viewBackups:'Recover from backup',
      beforeSyncSuffix:'(before sync)', cloudCopySuffix:'(cloud)', dailyFailTitle:'Today’s automatic backup did not finish', dailyFailDetail:'{0}', dailyOn:'Daily backup is on.', dailyOff:'Daily backup is off. Existing backups are kept.',
      cloudEmpty:'There is no Acta data in the cloud yet.', cloudBrokenConfirm:'The cloud data could not be read completely ({0}). Replace it with the content on this device?', syncFail:'Sync did not finish: ', localAhead:'This device has changes that are not uploaded yet. They were kept.', cloudOtherProfile:'Cloud sync follows “{0}”. The current profile does not sync automatically.',
      conflictTitle:'The two copies are different', conflictHint:'“{0}” has changes on this device and in the cloud that the other side does not have. Choose what to do.', conflictPaused:'This device and the cloud have different content. Sync is paused until you choose.', chooseNow:'Choose now', sideLocal:'This device', sideCloud:'Cloud', lastEdited:'Last edited {0}', noContent:'Empty',
      keepBoth:'Keep both', keepBothHint:'Keep using this device’s content and upload it; the cloud copy becomes a new profile', useLocal:'Use this device', useLocalHint:'Replaces the cloud copy, which is backed up first', useCloud:'Use the cloud', useCloudHint:'Replaces the content here, which is backed up first', later:'Decide later'
    },
    'zh-Hant': {
      retry:'立即重試', exportCopy:'另存一份', dismiss:'收起', saveFailTitle:'剛才的修改還沒有存進去', saveFailDetail:'{0} 內容還在畫面上，Acta 會繼續自動重試；關閉前請先確認已存好，或另存一份。',
      settingsFailTitle:'設定沒有存進去', settingsFailDetail:'{0} 筆記和待辦不受影響，但這次的設定變更下次開啟可能會遺失。',
      exportNotEmpty:'這個資料夾裡已經有 Acta 資料，請換一個空資料夾。', exportDone:'已另存一份完整內容，可用「讀取現有檔案」開啟。', editedMeanwhile:'讀取期間有新的修改，已保留本機內容，請再試一次。',
      dataMissing:'在 {0} 找不到原來的資料。如果儲存在行動硬碟或網路硬碟資料夾裡，請先接好或等它同步完。',
      standInName:'臨時檔案', openFailTitle:'檔案「{0}」沒有開啟', openFailDetail:'{0} 原來的檔案沒有變更。現在新寫的內容先存在「{1}」裡。', reopen:'重新開啟', viewProfiles:'檢視檔案',
      recoveredPrefix:'已還原：', recoveredFolder:'歸類', damagedTitle:'「{0}」裡有檔案損壞', damagedLost:'{0} 條內容暫時讀不出來（{1}），檔案留在原處，沒有刪除。', damagedRecovered:'{0} 則筆記只剩正文，已用正文還原，標題和歸類需要重新設定。', damagedFolders:'歸類名單已損壞，分組還在，名稱需要重新填寫。', damagedManifest:'檔案清單已依現有檔案重建，排列順序可能有變化。', viewBackups:'從備份找回',
      beforeSyncSuffix:'（同步前）', cloudCopySuffix:'（網路硬碟）', dailyFailTitle:'今天的自動備份沒有完成', dailyFailDetail:'{0}', dailyOn:'每日自動備份已開啟。', dailyOff:'每日自動備份已關閉，已有的備份會保留。',
      cloudEmpty:'網路硬碟裡還沒有 Acta 資料。', cloudBrokenConfirm:'網路硬碟裡的資料讀取不完整（{0}）。要用本機內容取代它嗎？', syncFail:'同步沒有完成：', localAhead:'本機有還沒上傳的修改，已保留。', cloudOtherProfile:'網路硬碟同步跟隨檔案「{0}」，目前檔案不會自動同步。',
      conflictTitle:'兩邊的內容不一樣', conflictHint:'檔案「{0}」在本機和網路硬碟上都有對方沒有的修改，請選擇怎麼處理。', conflictPaused:'本機和網路硬碟的內容不一樣，同步已暫停，等你選擇。', chooseNow:'現在選擇', sideLocal:'這台裝置', sideCloud:'網路硬碟', lastEdited:'最近修改 {0}', noContent:'沒有內容',
      keepBoth:'兩份都留', keepBothHint:'繼續用本機內容並上傳，網路硬碟那份另存為新檔案', useLocal:'用本機的', useLocalHint:'取代網路硬碟內容，取代前先備份網路硬碟那份', useCloud:'用網路硬碟的', useCloudHint:'取代本機內容，取代前先備份本機這份', later:'以後再說'
    }
  };
  const safetyText = (key, ...values) => values.reduce(
    (text, value, index) => {
      // 「{0} 后面还有话」的句式：系统给的原因往往没有句末标点，补上。
      const lead = typeof value === 'string' && value && text.startsWith(`{${index}} `) && !/[。.!！?？]$/.test(String(value)) ? `${value}${uiSettings.language === 'en' ? '.' : '。'}` : String(value);
      return text.split(`{${index}}`).join(lead);
    },
    (safetyMessages[uiSettings.language] || safetyMessages.zh)[key] || key
  );

  // 常驻提示条：需要用户知道或处理的事，处理完才消失（可收起）。多件事
  // 同时发生时先显示最要紧的一件。
  const appAlertOrder = ['save', 'open', 'cloud', 'damaged', 'backup', 'settings'];
  const appAlerts = new Map();
  function renderAppAlert() {
    const node = byId('appAlert');
    if (!node) return;
    const kind = appAlertOrder.find(name => appAlerts.has(name));
    node.hidden = !kind;
    if (!kind) { node.dataset.kind = ''; node.replaceChildren(); return; }
    const alert = appAlerts.get(kind);
    node.dataset.kind = kind;
    node.dataset.tone = alert.tone;
    node.setAttribute('role', alert.tone === 'danger' ? 'alert' : 'status');
    node.innerHTML = `<svg class="app-alert-icon"><use href="#i-info"/></svg>
      <div class="app-alert-copy"><b>${escapeHTML(alert.title)}</b><p>${escapeHTML(alert.detail)}</p>
      <div class="app-alert-actions">${alert.actions.map((action, index) => `<button type="button" class="settings-button${action.primary ? '' : ' secondary'}" data-alert-action="${index}">${escapeHTML(action.label)}</button>`).join('')}</div></div>
      <button type="button" class="app-alert-close" aria-label="${escapeHTML(safetyText('dismiss'))}"><svg><use href="#i-close"/></svg></button>`;
    node.querySelector('.app-alert-close').addEventListener('click', () => clearAppAlert(kind));
    node.querySelectorAll('[data-alert-action]').forEach(button => button.addEventListener('click', async () => {
      button.disabled = true;
      try { await alert.actions[Number(button.dataset.alertAction)].run(); }
      finally { button.disabled = false; }
      // 只需要看一眼的提醒，点过入口就算知道了。
      if (kind === 'damaged' && appAlerts.get(kind) === alert) clearAppAlert(kind);
    }));
  }
  function setAppAlert(kind, alert) {
    const previous = appAlerts.get(kind);
    appAlerts.set(kind, alert);
    // 自动重试反复失败时内容没变就不重画，避免按钮在手指下闪动。
    if (previous?.title !== alert.title || previous?.detail !== alert.detail) renderAppAlert();
  }
  function clearAppAlert(kind) { if (appAlerts.delete(kind)) renderAppAlert(); }
  function reportSettingsSaveFailure(error) {
    setAppAlert('settings', { tone:'warning', title:safetyText('settingsFailTitle'), detail:safetyText('settingsFailDetail', error?.message || String(error)), actions:[] });
  }

  const localDayKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  // 字段顺序无关的文本化与短指纹：只用来判断内容是否相同，不用于安全用途。
  const stableText = value => JSON.stringify(value, (key, entry) => entry && typeof entry === 'object' && !Array.isArray(entry)
    ? Object.fromEntries(Object.keys(entry).sort().map(name => [name, entry[name]])) : entry);
  const hashText = text => {
    let first = 0xdeadbeef;
    let second = 0x41c6ce57;
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      first = Math.imul(first ^ code, 2654435761);
      second = Math.imul(second ^ code, 1597334677);
    }
    first = Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);
    second = Math.imul(second ^ (second >>> 16), 2246822507) ^ Math.imul(first ^ (first >>> 13), 3266489909);
    return (second >>> 0).toString(16).padStart(8, '0') + (first >>> 0).toString(16).padStart(8, '0') + text.length.toString(16);
  };

  const folderPermissionMessages = {
    zh:'浏览器需要重新授权本地文件夹，请重新选择。',
    en:'The browser needs folder permission again. Choose the local folder again.',
    'zh-Hant':'瀏覽器需要重新授權本機資料夾，請重新選擇。'
  };
  const syncText = key => key === 'reauthorize' ? (folderPermissionMessages[uiSettings.language] || folderPermissionMessages.zh) : (syncMessages[uiSettings.language] || syncMessages.zh)[key];
  const runtimeMessages = {
    zh: {
      invalidLibrary:'这不是有效的 Acta 完整数据文件夹。', localFolder:'本地文件夹', unsupportedFolder:'当前平台不支持完整文件夹读写，请使用最新版 Chrome、Edge 或客户端文件夹选择器。', noFolderPermission:'没有获得文件夹读写权限。',
      localWorkspace:'本地行记数据', demoWorkspace:'演示行记数据', actaData:'行记数据', noFolderNoSave:'尚未选择文件夹；本次修改不会保存。', noSaveChanges:'不会保存更改', demoSave:'演示模式 不保存', demoStatus:'当前是演示行记数据。关闭或刷新页面后，演示内容会恢复，不会写入浏览器本地资料库。',
      savedTo:'已保存完整数据文件夹到 {0} / {1}', saveFailed:'保存失败：{0}', loaded:'已完整载入 {0} / {1}', created:'已在 {0} 创建完整数据文件夹：{1}', savedNow:'完整数据文件夹已立即保存。', reloadConfirm:'从数据文件夹重载会覆盖当前尚未保存的界面状态，是否继续？', reloaded:'已从完整数据文件夹重新载入。', exportedFolder:'完整数据文件夹已导出到 {0}。',
      settingsStored:'设置会自动保存在当前设备。', defaultSaved:'默认启动页面已保存。', compactUpdated:'列表密度已更新。', motionUpdated:'动态效果偏好已更新。', historySubtitle:'最近的操作一览', historyClear:'清空历史记录', historyClearConfirm:'再次点击确认清空', historyRestore:'恢复到此操作之前', historyJump:'跳转查看', historyRestoredToast:'已回溯到此操作之前的状态', historyUndoCreateToast:'已撤销创建',
      linkTitle:'关联项目', close:'关闭', linkHint:'选择一个项目建立双向关联；已有关系会显示在编辑器中。', restoreWorkspaceFailed:'无法恢复工作区：{0}', reauthorize:'浏览器需要重新授权工作区文件夹，请点击“选择本地文件夹”。', restoredOneDrive:'已恢复 OneDrive 同步文件夹连接。', restoreOneDriveFailed:'无法恢复 OneDrive 文件夹：{0}'
    },
    en: {
      invalidLibrary:'This is not a valid complete Acta data folder.', localFolder:'Local folder', unsupportedFolder:'This platform cannot read and write complete folders. Use the latest Chrome, Edge, or the client folder picker.', noFolderPermission:'Folder read/write permission was not granted.',
      localWorkspace:'Local Acta Data', demoWorkspace:'Demo Acta Data', actaData:'Acta Data', noFolderNoSave:'No folder selected; changes in this session will not be saved.', noSaveChanges:'Changes are not saved', demoSave:'Demo mode Not saved', demoStatus:'This is demo Acta Data. Its content resets when you close or refresh the page and is not written to browser storage.',
      savedTo:'Saved the complete data folder to {0} / {1}', saveFailed:'Save failed: {0}', loaded:'Fully loaded {0} / {1}', created:'Created the complete data folder in {0}: {1}', savedNow:'Complete data folder saved now.', reloadConfirm:'Reloading from the data folder will replace the current unsaved interface state. Continue?', reloaded:'Reloaded from the complete data folder.', exportedFolder:'Complete data folder exported to {0}.',
      settingsStored:'Settings are saved automatically on this device.', defaultSaved:'Default startup view saved.', compactUpdated:'List density updated.', motionUpdated:'Motion preference updated.', historySubtitle:'A look back at recent actions', historyClear:'Clear history', historyClearConfirm:'Click again to confirm', historyRestore:'Restore to before this action', historyJump:'Open', historyRestoredToast:'Restored to the state before this action', historyUndoCreateToast:'Creation undone',
      linkTitle:'Link item', close:'Close', linkHint:'Choose an item to create a two-way link. Existing links appear in the editor.', restoreWorkspaceFailed:'Could not restore the workspace: {0}', reauthorize:'The browser needs folder permission again. Click “Choose local folder”.', restoredOneDrive:'Restored the OneDrive sync folder connection.', restoreOneDriveFailed:'Could not restore the OneDrive folder: {0}'
    },
    'zh-Hant': {
      invalidLibrary:'這不是有效的 Acta 完整資料資料夾。', localFolder:'本機資料夾', unsupportedFolder:'目前平台不支援完整資料夾讀寫，請使用最新版 Chrome、Edge 或用戶端資料夾選擇器。', noFolderPermission:'未取得資料夾讀寫權限。',
      localWorkspace:'本機行記資料', demoWorkspace:'示範行記資料', actaData:'行記資料', noFolderNoSave:'尚未選擇資料夾；本次修改不會儲存。', noSaveChanges:'不會儲存變更', demoSave:'示範模式 不儲存', demoStatus:'目前是示範行記資料。關閉或重新整理頁面後，示範內容會還原，不會寫入瀏覽器本機資料庫。',
      savedTo:'已儲存完整資料資料夾到 {0} / {1}', saveFailed:'儲存失敗：{0}', loaded:'已完整載入 {0} / {1}', created:'已在 {0} 建立完整資料資料夾：{1}', savedNow:'完整資料資料夾已立即儲存。', reloadConfirm:'從資料資料夾重新載入會覆蓋目前尚未儲存的介面狀態，是否繼續？', reloaded:'已從完整資料資料夾重新載入。', exportedFolder:'完整資料資料夾已匯出到 {0}。',
      settingsStored:'設定會自動儲存在目前裝置。', defaultSaved:'預設啟動頁面已儲存。', compactUpdated:'清單密度已更新。', motionUpdated:'動態效果偏好已更新。', historySubtitle:'最近的操作一覽', historyClear:'清空歷史記錄', historyClearConfirm:'再次點擊確認清空', historyRestore:'恢復到此操作之前', historyJump:'跳轉查看', historyRestoredToast:'已回溯到此操作之前的狀態', historyUndoCreateToast:'已撤銷建立',
      linkTitle:'關聯項目', close:'關閉', linkHint:'選擇一個項目建立雙向關聯；已有關係會顯示在編輯器中。', restoreWorkspaceFailed:'無法還原工作區：{0}', reauthorize:'瀏覽器需要重新授權工作區資料夾，請點擊「選擇本機資料夾」。', restoredOneDrive:'已還原 OneDrive 同步資料夾連接。', restoreOneDriveFailed:'無法還原 OneDrive 資料夾：{0}'
    }
  };
  Object.assign(runtimeMessages.zh, {
    clearCacheConfirm:'将清除应用页面缓存并重新加载。笔记、待办、数据档案、同步凭据和设置都不会被删除，是否继续？',
    clearingCache:'正在保存当前档案并清除缓存…',
    clearCacheFailed:'清除缓存失败：{0}',
    cacheSyncBusy:'网盘同步正在进行，请稍候再清除缓存。'
  });
  Object.assign(runtimeMessages.en, {
    clearCacheConfirm:'The app cache will be cleared and the page reloaded. Notes, tasks, profiles, sync credentials, and settings will not be deleted. Continue?',
    clearingCache:'Saving the current profile and clearing the cache…',
    clearCacheFailed:'Could not clear the cache: {0}',
    cacheSyncBusy:'Cloud sync is in progress. Clear the cache after it finishes.'
  });
  Object.assign(runtimeMessages['zh-Hant'], {
    clearCacheConfirm:'將清除應用程式頁面快取並重新載入。筆記、待辦、資料檔案、同步憑據和設定都不會被刪除，是否繼續？',
    clearingCache:'正在儲存目前檔案並清除快取…',
    clearCacheFailed:'清除快取失敗：{0}',
    cacheSyncBusy:'網路硬碟同步正在進行，請稍候再清除快取。'
  });
  // 运行时消息按 新语言 → 英文 → 中文 兜底；未翻译的长尾文案不会露出键名。
  const uiText = (key, ...values) => values.reduce((message, value, index) => message.replace(`{${index}}`, value), (runtimeMessages[uiSettings.language] || runtimeMessages.en || runtimeMessages.zh)[key]);
  const profileMessages = {
    zh: {
      panelDescription:'每个数据档案都包含完整的归类、笔记和待办；可以保存在软件本地，也可以连接到你选择的文件夹。', newProfile:'新建空白档案', newSubtitle:'从一份没有笔记和待办的数据开始', name:'档案名称', newName:'新的行记数据', location:'保存位置', localDesktop:'软件本地', localNative:'软件本地', localBrowser:'浏览器本地缓存', localHint:'默认位置，无需选择文件夹', folder:'自选文件夹', folderHint:'创建时选择保存位置', cancel:'取消', createOpen:'创建并打开', profiles:'数据档案', count:'{0} 个档案', activeSummary:'当前：{0}', browserTitle:'浏览器本地空间有限', browserHint:'浏览器可能在空间不足或清理缓存时移除本地数据，请定期导出完整档案备份。', active:'当前', open:'打开', edit:'编辑', current:'正在使用', stats:'{0} 则笔记 {1} 个待办', saveName:'保存名称', changeLocation:'更改位置', copy:'复制', export:'导出完整档案', locationLabel:'档案位置', folderFiles:'完整档案文件夹', emptyName:'请输入档案名称。', duplicateName:'已经存在同名数据档案。', localQuota:'本地空间不足，无法保存。请先导出完整档案，再更换保存位置。', unavailable:'当前位置不可用，请编辑档案并重新选择保存位置。', created:'已创建并打开空白数据档案“{0}”。', switched:'已切换到“{0}”。', renamed:'数据档案已重命名为“{0}”。', moved:'“{0}”已复制到新的保存位置。', copied:'已创建“{0}”的本地副本。', exported:'已将“{0}”的完整档案导出到 {1}。', saved:'“{0}”已保存。', loaded:'已打开“{0}”。', initializing:'正在读取行记数据档案…', ready:'所有更改会自动保存到当前数据档案。', editHint:'修改名称或把完整档案复制到新的文件夹。', copySuffix:'副本', defaultName:'我的行记', chooseLocation:'选择文件夹后，Acta 会写入完整档案；原位置不会被删除。'
    },
    en: {
      panelDescription:'Each data profile contains all classifications, notes, and tasks. Keep it inside Acta or connect a folder you choose.', newProfile:'New blank profile', newSubtitle:'Start without any notes or tasks', name:'Profile name', newName:'New Acta Data', location:'Save location', localDesktop:'Inside Acta', localNative:'Inside Acta', localBrowser:'Browser local storage', localHint:'Default location; no folder needed', folder:'Choose a folder', folderHint:'Select a save location during creation', cancel:'Cancel', createOpen:'Create and open', profiles:'Data profiles', count:'{0} profiles', activeSummary:'Current: {0}', browserTitle:'Browser storage is limited', browserHint:'The browser may remove local data when space is low or its cache is cleared. Export complete backups regularly.', active:'Current', open:'Open', edit:'Edit', current:'In use', stats:'{0} notes {1} tasks', saveName:'Save name', changeLocation:'Change location', copy:'Duplicate', export:'Export complete profile', locationLabel:'Profile location', folderFiles:'Complete profile folder', emptyName:'Enter a profile name.', duplicateName:'A data profile with this name already exists.', localQuota:'Local storage is full. Export the complete profile, then change its save location.', unavailable:'This location is unavailable. Edit the profile and choose its save location again.', created:'Created and opened the blank profile “{0}”.', switched:'Switched to “{0}”.', renamed:'Renamed the data profile to “{0}”.', moved:'Copied “{0}” to its new save location.', copied:'Created the local copy “{0}”.', exported:'Exported the complete “{0}” profile to {1}.', saved:'Saved “{0}”.', loaded:'Opened “{0}”.', initializing:'Loading Acta data profiles…', ready:'Changes are saved automatically to the current data profile.', editHint:'Change the name or copy the complete profile to another folder.', copySuffix:'copy', defaultName:'My Acta Data', chooseLocation:'After you choose a folder, Acta writes the complete profile there. The old location is not deleted.'
    },
    'zh-Hant': {
      panelDescription:'每個資料檔案都包含完整的歸類、筆記和待辦；可以儲存在軟體本機，也可以連接到你選擇的資料夾。', newProfile:'新增空白檔案', newSubtitle:'從一份沒有筆記和待辦的資料開始', name:'檔案名稱', newName:'新的行記資料', location:'儲存位置', localDesktop:'軟體本機', localNative:'軟體本機', localBrowser:'瀏覽器本機快取', localHint:'預設位置，無需選擇資料夾', folder:'自選資料夾', folderHint:'建立時選擇儲存位置', cancel:'取消', createOpen:'建立並開啟', profiles:'資料檔案', count:'{0} 個檔案', activeSummary:'目前：{0}', browserTitle:'瀏覽器本機空間有限', browserHint:'瀏覽器可能在空間不足或清理快取時移除本機資料，請定期匯出完整檔案備份。', active:'目前', open:'開啟', edit:'編輯', current:'正在使用', stats:'{0} 則筆記 {1} 個待辦', saveName:'儲存名稱', changeLocation:'變更位置', copy:'複製', export:'匯出完整檔案', locationLabel:'檔案位置', folderFiles:'完整檔案資料夾', emptyName:'請輸入檔案名稱。', duplicateName:'已經存在同名資料檔案。', localQuota:'本機空間不足，無法儲存。請先匯出完整檔案，再變更儲存位置。', unavailable:'目前位置無法使用，請編輯檔案並重新選擇儲存位置。', created:'已建立並開啟空白資料檔案「{0}」。', switched:'已切換到「{0}」。', renamed:'資料檔案已重新命名為「{0}」。', moved:'「{0}」已複製到新的儲存位置。', copied:'已建立「{0}」的本機副本。', exported:'已將「{0}」的完整檔案匯出到 {1}。', saved:'「{0}」已儲存。', loaded:'已開啟「{0}」。', initializing:'正在讀取行記資料檔案…', ready:'所有變更會自動儲存到目前資料檔案。', editHint:'修改名稱或把完整檔案複製到新的資料夾。', copySuffix:'副本', defaultName:'我的行記', chooseLocation:'選擇資料夾後，Acta 會寫入完整檔案；原位置不會被刪除。'
    }
  };
  Object.assign(profileMessages.zh, { deleteProfile:'删除档案', lastProfile:'至少需要保留一个数据档案。', confirmDeleteLocal:'删除“{0}”将永久移除保存在软件或浏览器本地的全部档案数据，确定继续？', confirmDeleteFolder:'从列表删除“{0}”？外部文件夹中的完整档案不会被删除。', profileDeleted:'已删除数据档案“{0}”。', readExisting:'读取现有档案', readingExisting:'正在读取现有档案…', noExistingData:'此文件夹中没有找到行记数据，请选择包含 acta-manifest.json 的文件夹。', imported:'已读取并打开“{0}”。', overwriteActaWarn:'此文件夹已包含行记数据。创建空白档案将覆盖并清除其中的现有数据，是否继续？', overwriteFolderWarn:'此文件夹不是空文件夹。创建空白档案将在此文件夹中写入新的行记数据，是否继续？', refreshData:'刷新行记数据', refreshingData:'正在刷新行记数据…', dataRefreshed:'已刷新「{0}」。', refreshNoData:'还没有已保存的数据文件，保留当前内容。', loadingProfile:'正在加载「{0}」…' });
  Object.assign(profileMessages.en, { deleteProfile:'Delete profile', lastProfile:'At least one data profile must remain.', confirmDeleteLocal:'Deleting “{0}” permanently removes all profile data stored inside Acta or the browser. Continue?', confirmDeleteFolder:'Remove “{0}” from the list? The complete profile in its external folder will not be deleted.', profileDeleted:'Deleted the data profile “{0}”.', readExisting:'Read existing profile', readingExisting:'Reading existing profile…', noExistingData:'No Acta data was found in this folder. Choose a folder that contains acta-manifest.json.', imported:'Read and opened “{0}”.', overwriteActaWarn:'This folder already contains Acta data. Creating a blank profile will overwrite and clear its existing data. Continue?', overwriteFolderWarn:'This folder is not empty. Creating a blank profile will write new Acta data into it. Continue?', refreshData:'Refresh Acta data', refreshingData:'Refreshing Acta data…', dataRefreshed:'Refreshed “{0}”.', refreshNoData:'No saved data file yet; keeping the current content.', loadingProfile:'Loading “{0}”…' });
  Object.assign(profileMessages['zh-Hant'], { deleteProfile:'刪除檔案', lastProfile:'至少需要保留一個資料檔案。', confirmDeleteLocal:'刪除「{0}」將永久移除儲存在軟體或瀏覽器本機的全部檔案資料，確定繼續？', confirmDeleteFolder:'從清單刪除「{0}」？外部資料夾中的完整檔案不會被刪除。', profileDeleted:'已刪除資料檔案「{0}」。', readExisting:'讀取現有檔案', readingExisting:'正在讀取現有檔案…', noExistingData:'此資料夾中沒有找到行記資料，請選擇包含 acta-manifest.json 的資料夾。', imported:'已讀取並開啟「{0}」。', overwriteActaWarn:'此資料夾已包含行記資料。建立空白檔案將覆蓋並清除其中的現有資料，是否繼續？', overwriteFolderWarn:'此資料夾不是空資料夾。建立空白檔案將在此資料夾中寫入新的行記資料，是否繼續？', refreshData:'重新整理行記資料', refreshingData:'正在重新整理行記資料…', dataRefreshed:'已重新整理「{0}」。', refreshNoData:'尚未有已保存的資料檔案，保留目前內容。', loadingProfile:'正在載入「{0}」…' });
  Object.assign(profileMessages.zh, { backupManager:'备份管理', backupManagerSubtitle:'每日备份和覆盖前的备份都保存在软件数据文件夹中，可随时恢复', backupEmpty:'还没有可恢复的备份。每天会自动备份一份，同步覆盖和恢复数据前也会先备份。', backupUnavailable:'当前平台不支持备份管理。', backupStats:'{0} 则笔记 {1} 个待办 {2} 块计划板', restoreBackup:'恢复', backupSelectAll:'全选', backupDeleteSelected:'删除所选', backupOpenFolder:'打开备份文件夹', backupDeleteConfirm:'确定删除所选的 {0} 份备份吗？删除后无法恢复。', backupDeleted:'已删除 {0} 份备份。', backupBeforeRestore:'正在备份当前数据…', readingBackup:'正在读取备份…', restoreDialogTitle:'恢复备份', restoreDialogHint:'确认后会先自动备份当前数据，再写入所选备份的内容。', restoreCurrentTitle:'将被替换的数据', restoreBackupSideTitle:'将恢复的数据', backupRestored:'已恢复备份「{0}」。', restoreBackupFailed:'恢复失败：' });
  Object.assign(profileMessages.en, { backupManager:'Backup manager', backupManagerSubtitle:'Daily backups and backups made before overwrites live in the Acta data folder and can be restored anytime.', backupEmpty:'No backups to restore yet. Acta backs up once a day, and before every sync overwrite or restore.', backupUnavailable:'Backup management is not available on this platform.', backupStats:'{0} notes {1} tasks {2} boards', restoreBackup:'Restore', backupSelectAll:'Select all', backupDeleteSelected:'Delete selected', backupOpenFolder:'Open backups folder', backupDeleteConfirm:'Delete the {0} selected backups? This cannot be undone.', backupDeleted:'Deleted {0} backups.', backupBeforeRestore:'Backing up current data…', readingBackup:'Reading the backup…', restoreDialogTitle:'Restore backup', restoreDialogHint:'The current data is backed up automatically first, then the selected backup is written in. Review both sides before confirming.', restoreCurrentTitle:'Will be replaced', restoreBackupSideTitle:'Will be restored', backupRestored:'Restored the backup “{0}”.', restoreBackupFailed:'Restore failed: ' });
  Object.assign(profileMessages['zh-Hant'], { backupManager:'備份管理', backupManagerSubtitle:'每日備份和覆寫前的備份都儲存在軟體資料資料夾中，可隨時還原', backupEmpty:'還沒有可還原的備份。每天會自動備份一份，同步覆寫和還原資料前也會先備份。', backupUnavailable:'目前平台不支援備份管理。', backupStats:'{0} 則筆記 {1} 個待辦 {2} 塊計劃板', restoreBackup:'還原', backupSelectAll:'全選', backupDeleteSelected:'刪除所選', backupOpenFolder:'開啟備份資料夾', backupDeleteConfirm:'確定刪除所選的 {0} 份備份嗎？刪除後無法復原。', backupDeleted:'已刪除 {0} 份備份。', backupBeforeRestore:'正在備份目前資料…', readingBackup:'正在讀取備份…', restoreDialogTitle:'還原備份', restoreDialogHint:'確認後會先自動備份目前資料，再寫入所選備份的內容。', restoreCurrentTitle:'將被替換的資料', restoreBackupSideTitle:'將還原的資料', backupRestored:'已還原備份「{0}」。', restoreBackupFailed:'還原失敗：' });
  // 立即备份（行记数据 → 立即备份）：备份管理里同时存在自动备份与手动备份。
  Object.assign(profileMessages.zh, { backupNowTitle:'立即备份', backupNowHint:'选择要备份的行记数据范围。', backupScopeCurrent:'仅当前档案', backupScopeSpecific:'指定档案', backupScopeAll:'全面备份', backupNowStart:'开始备份', backupNowCurrentDesc:'将备份当前档案「{0}」。', backupNowSpecificDesc:'将备份档案「{0}」。', backupNowAllDesc:'将备份全部 {0} 个行记数据档案。', backupAllDone:'已备份 {0} 个行记数据档案。', backupAllPartial:'已备份 {0} 个行记数据档案，{1} 个失败。', createBackup:'立即备份', creatingBackup:'正在创建备份…', backupCreated:'已创建备份「{0}」。', createBackupFailed:'备份失败：', backupManagerSubtitle:'同步覆盖前的自动备份与手动创建的备份都保存在软件数据文件夹中，可随时恢复', backupEmpty:'还没有可恢复的备份。同步覆盖、恢复数据前会自动备份一份，也可以随时手动备份。' });
  Object.assign(profileMessages.en, { backupNowTitle:'Back up now', backupNowHint:'Choose what to back up.', backupScopeCurrent:'Current data', backupScopeSpecific:'Specific data', backupScopeAll:'Everything', backupNowStart:'Start backup', backupNowCurrentDesc:'Backs up the current profile “{0}”.', backupNowSpecificDesc:'Backs up the profile “{0}”.', backupNowAllDesc:'Backs up all {0} profiles.', backupAllDone:'Backed up {0} profiles.', backupAllPartial:'Backed up {0} profiles; {1} failed.', createBackup:'Back up now', creatingBackup:'Creating a backup…', backupCreated:'Created the backup “{0}”.', createBackupFailed:'Backup failed: ', backupManagerSubtitle:'Automatic backups from sync overwrites and manual backups live in the Acta data folder and can be restored anytime.', backupEmpty:'No backups to restore yet. One is created automatically before sync overwrites, and you can back up anytime.' });
  Object.assign(profileMessages['zh-Hant'], { backupNowTitle:'立即備份', backupNowHint:'選擇要備份的行記資料範圍。', backupScopeCurrent:'僅目前檔案', backupScopeSpecific:'指定檔案', backupScopeAll:'全面備份', backupNowStart:'開始備份', backupNowCurrentDesc:'將備份目前檔案「{0}」。', backupNowSpecificDesc:'將備份檔案「{0}」。', backupNowAllDesc:'將備份全部 {0} 個行記資料檔案。', backupAllDone:'已備份 {0} 個行記資料檔案。', backupAllPartial:'已備份 {0} 個行記資料檔案，{1} 個失敗。', createBackup:'立即備份', creatingBackup:'正在建立備份…', backupCreated:'已建立備份「{0}」。', createBackupFailed:'備份失敗：', backupManagerSubtitle:'同步覆寫前的自動備份與手動建立的備份都儲存在軟體資料資料夾中，可隨時還原', backupEmpty:'還沒有可還原的備份。同步覆寫、還原資料前會自動備份一份，也可以隨時手動備份。' });
  const profileText = (key, ...values) => values.reduce((message, value, index) => message.replace(`{${index}}`, value), (profileMessages[uiSettings.language] || profileMessages.zh)[key]);

  const quickCaptureMessages = {
    zh: {
      title:'速记', intro:'选好类型，写下重点，Acta 会创建并自动保存。', chooseType:'创建什么？', writeContent:'写下内容',
      todo:'待办', todoHint:'记录一个需要行动的事项', note:'笔记', noteHint:'捕捉想法、灵感或片段', itemTitle:'标题', todoTitlePlaceholder:'要完成什么？', noteTitlePlaceholder:'这则笔记讲什么？',
      checkin:'打卡待办', checkinHint:'每天打卡，养成习惯', checkinTitlePlaceholder:'要养成什么习惯？', checkinBody:'打卡说明', checkinBodyPlaceholder:'写下打卡目标或规则…', checkinBodyHint:'创建后每天打卡一次，连续天数自动统计。', createCheckin:'创建打卡待办',
      folder:'归类', start:'开始日期时间', due:'截止日期时间', clearStart:'取消开始时间', clearDue:'取消截止时间', calendarHidden:'开始或截止时间未设置，此待办将不在日历中显示。', invalidSchedule:'请输入有效日期时间，且截止时间必须晚于开始时间。', priority:'优先级', childEvents:'子事件', childEventsPlaceholder:'每行输入一个子事件…', childEventsHint:'每个非空行都会创建为一个独立子事件。', todoBody:'补充说明', todoBodyPlaceholder:'补充背景或需要记住的细节…', todoBodyHint:'创建后仍可继续添加子事件和关联内容。',
      noteBody:'笔记正文', noteBodyPlaceholder:'写下想法；支持 Markdown…', noteBodyHint:'支持标题、列表、引用、任务列表和代码块。', arrange:'安排与归类', back:'上一步', next:'下一步', stepOf:'步骤 {0} / {1}', cancel:'取消', clear:'取消', close:'关闭', shortcut:'Ctrl/⌘ + Enter 快速创建', createTodo:'创建待办', createNote:'创建笔记', titleRequired:'请先填写标题。'
    },
    en: {
      title:'Quick capture', intro:'Choose a type, capture the essentials, and Acta will create and auto-save it.', chooseType:'What are you creating?', writeContent:'Capture the details',
      todo:'Task', todoHint:'Record something that needs action', note:'Note', noteHint:'Capture an idea, spark, or fragment', itemTitle:'Title', todoTitlePlaceholder:'What needs to be done?', noteTitlePlaceholder:'What is this note about?',
      checkin:'Check-in', checkinHint:'Check in daily to build a habit', checkinTitlePlaceholder:'What habit to build?', checkinBody:'Check-in details', checkinBodyPlaceholder:'Describe the goal or rules…', checkinBodyHint:'Check in once a day; streaks are tracked automatically.', createCheckin:'Create check-in',
      folder:'Classification', start:'Start date and time', due:'Due date and time', clearStart:'Clear start time', clearDue:'Clear due time', calendarHidden:'Without both a start and due time, this task will not appear in the calendar.', invalidSchedule:'Enter valid dates and times, with the due time after the start time.', priority:'Priority', childEvents:'Sub-events', childEventsPlaceholder:'Enter one sub-event per line…', childEventsHint:'Each non-empty line becomes a separate sub-event.', todoBody:'Details', todoBodyPlaceholder:'Add context or anything worth remembering…', todoBodyHint:'You can add more sub-events and linked items after creation.',
      noteBody:'Note body', noteBodyPlaceholder:'Write your idea; Markdown is supported…', noteBodyHint:'Headings, lists, quotes, task lists, and code blocks are supported.', arrange:'Arrange and file', back:'Back', next:'Next', stepOf:'Step {0} of {1}', cancel:'Cancel', clear:'Clear', close:'Close', shortcut:'Ctrl/⌘ + Enter to create', createTodo:'Create task', createNote:'Create note', titleRequired:'Enter a title first.'
    },
    'zh-Hant': {
      title:'速記', intro:'選好類型，寫下重點，Acta 會建立並自動儲存。', chooseType:'建立什麼？', writeContent:'寫下內容',
      todo:'待辦', todoHint:'記錄一個需要行動的事項', note:'筆記', noteHint:'捕捉想法、靈感或片段', itemTitle:'標題', todoTitlePlaceholder:'要完成什麼？', noteTitlePlaceholder:'這則筆記在說什麼？',
      checkin:'打卡待辦', checkinHint:'每天打卡，養成習慣', checkinTitlePlaceholder:'要養成什麼習慣？', checkinBody:'打卡說明', checkinBodyPlaceholder:'寫下打卡目標或規則…', checkinBodyHint:'建立後每天打卡一次，連續天數自動統計。', createCheckin:'建立打卡待辦',
      folder:'歸類', start:'開始日期時間', due:'截止日期時間', clearStart:'取消開始時間', clearDue:'取消截止時間', calendarHidden:'開始或截止時間未設定，此待辦將不在日曆中顯示。', invalidSchedule:'請輸入有效日期時間，且截止時間必須晚於開始時間。', priority:'優先順序', childEvents:'子事件', childEventsPlaceholder:'每行輸入一個子事件…', childEventsHint:'每個非空行都會建立為一個獨立子事件。', todoBody:'補充說明', todoBodyPlaceholder:'補充背景或需要記住的細節…', todoBodyHint:'建立後仍可繼續新增子事件和關聯內容。',
      noteBody:'筆記正文', noteBodyPlaceholder:'寫下想法；支援 Markdown…', noteBodyHint:'支援標題、清單、引用、任務清單和程式碼區塊。', arrange:'安排與歸類', back:'上一步', next:'下一步', stepOf:'步驟 {0} / {1}', cancel:'取消', clear:'取消', close:'關閉', shortcut:'Ctrl/⌘ + Enter 快速建立', createTodo:'建立待辦', createNote:'建立筆記', titleRequired:'請先填寫標題。'
    }
  };
  const quickCaptureText = key => (quickCaptureMessages[uiSettings.language] || quickCaptureMessages.zh)[key];

  // 可编辑区粘贴统一取纯文本：input/textarea 本身只收纯文本，这里拦截
  // contenteditable 的富文本粘贴（子任务、补充说明、笔记正文），经
  // insertText 走原生撤销栈，与右键菜单的粘贴行为保持一致。
  // 点击确认区之外时复位所有待删除确认态（点击取消/确认按钮自身除外，
  // 它们在元素 handler 内自行处理）。
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element) || event.target.closest('.remove-task-zone')) return;
    document.querySelectorAll('.remove-task-zone.armed').forEach(zone => {
      zone.classList.remove('armed');
      const group = zone.querySelector('.remove-task-confirm');
      if (group) group.hidden = true;
    });
  });
  document.addEventListener('paste', event => {
    const target = event.target instanceof Element ? event.target.closest('[contenteditable="true"]') : null;
    if (!target) return;
    const text = event.clipboardData?.getData('text/plain') || '';
    if (!text) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    document.execCommand('insertText', false, text);
  });

  // 子任务完成日期的自定义悬浮框：悬停 mm/dd 日期时以浮层显示精确到秒
  // 的完成时刻（替代原生 title），离开或滚动即隐藏。
  const taskDateTip = document.createElement('div');
  taskDateTip.className = 'task-date-tip';
  taskDateTip.hidden = true;
  document.body.appendChild(taskDateTip);
  const hideTaskDateTip = () => { taskDateTip.hidden = true; };
  document.addEventListener('mouseover', event => {
    const dateEl = event.target instanceof Element ? event.target.closest('.task-done-date') : null;
    if (!dateEl || !dateEl.dataset.time) { hideTaskDateTip(); return; }
    taskDateTip.textContent = formatDateTimeSeconds(dateEl.dataset.time);
    taskDateTip.hidden = false;
    // 视觉坐标 → fixed 布局坐标（除以界面缩放）。
    const z = actaZoom();
    const rect = dateEl.getBoundingClientRect();
    const tipRect = taskDateTip.getBoundingClientRect();
    let x = (rect.left + rect.width / 2) / z - tipRect.width / z / 2;
    let y = rect.top / z - tipRect.height / z - 8;
    if (y < 8) y = rect.bottom / z + 8;
    x = Math.max(8, Math.min(x, window.innerWidth / z - tipRect.width / z - 8));
    taskDateTip.style.left = `${x}px`;
    taskDateTip.style.top = `${y}px`;
  });
  document.addEventListener('mouseout', event => {
    if (event.target instanceof Element && event.target.closest('.task-done-date')) hideTaskDateTip();
  });
  document.addEventListener('scroll', hideTaskDateTip, true);

  const clearLegacyTags = snapshot => {
    snapshot?.items?.forEach(item => { delete item.tags; });
    return snapshot;
  };

  const rendererBuildNoteMarkdown = buildNoteMarkdown;
  buildNoteMarkdown = function buildTagFreeNoteMarkdown(item) {
    return rendererBuildNoteMarkdown({ ...item, tags: [] }).replace(/^tags:.*\n/m, '');
  };

  const rendererParseImportedNote = parseImportedNote;
  parseImportedNote = function parseTagFreeImportedNote(...args) {
    const imported = rendererParseImportedNote(...args);
    delete imported.tags;
    return imported;
  };

  const classificationMessages = {
    zh: { rename:'归类名称', placeholder:'修改当前归类名称', hint:'先点击“编辑名称”，修改后再点击勾选确认；更名会应用到该归类下的全部项目。', edit:'编辑名称', confirm:'确认修改', empty:'归类名称不能为空', duplicate:'已经存在同名归类', manage:'管理归类', managerTitle:'编辑归类', cancel:'取消', remove:'删除归类', unsavedConfirm:'归类有未保存的修改，保存这些修改吗？', summary:'此归类包含 {0} 个项目；删除后会移动到“{1}”。', lastSummary:'这是最后一个归类，不能删除。', deleteConfirm:'确定删除“{0}”吗？其中 {1} 个项目会移动到“{2}”。', deleted:'归类已删除，相关项目已移动到“{0}”' },
    en: { rename:'Classification name', placeholder:'Rename this classification', hint:'Click “Edit name”, make the change, then confirm with the check button. Renaming applies to every item in this classification.', edit:'Edit name', confirm:'Confirm change', empty:'Classification name cannot be empty', duplicate:'A classification with this name already exists', manage:'Manage classification', managerTitle:'Edit classification', cancel:'Cancel', remove:'Delete classification', unsavedConfirm:'This classification has unsaved changes. Save them?', summary:'This classification contains {0} items. Deleting it moves them to “{1}”.', lastSummary:'This is the last classification and cannot be deleted.', deleteConfirm:'Delete “{0}”? Its {1} items will move to “{2}”.', deleted:'Classification deleted; related items moved to “{0}”' },
    'zh-Hant': { rename:'歸類名稱', placeholder:'修改目前歸類名稱', hint:'先點擊「編輯名稱」，修改後再點擊勾選確認；更名會套用到該歸類下的全部項目。', edit:'編輯名稱', confirm:'確認修改', empty:'歸類名稱不能為空', duplicate:'已經存在同名歸類', manage:'管理歸類', managerTitle:'編輯歸類', cancel:'取消', unsavedConfirm:'歸類有未儲存的修改，儲存這些修改嗎？', remove:'刪除歸類', summary:'此歸類包含 {0} 個項目；刪除後會移動到「{1}」。', lastSummary:'這是最後一個歸類，不能刪除。', deleteConfirm:'確定刪除「{0}」嗎？其中 {1} 個項目會移動到「{2}」。', deleted:'歸類已刪除，相關項目已移動到「{0}」' }
  };
  Object.assign(classificationMessages.zh, { color:'归类颜色', colorHint:'选择颜色后，侧栏和项目卡片会同步更新。', presets:'预设颜色', updatedToast:'归类已保存', add:'新建归类', addHint:'创建一个新的归类', manageHint:'编辑名称、自定义简称或 Emoji 与颜色', dragToReorder:'拖动调整归类顺序', menu:'归类操作', shortName:'自定义简称 / Emoji', shortHint:'输入 1–3 个文字或从右侧选择 Emoji；留空自动生成', shortAuto:'自动生成', emojiPicker:'选择 Emoji', emojiOpen:'打开 Emoji 选择器', managerTitle:'归类管理', editClassification:'编辑归类', listTitle:'归类列表', mobileTitle:'所有归类', listCount:'{0} 个归类', contentTitle:'归类内容', notesTitle:'笔记', todosTitle:'待办', noNotes:'此归类下还没有笔记', noTodos:'此归类下还没有待办', itemCount:'{0} 个内容', close:'关闭', openItem:'打开内容' });
  Object.assign(classificationMessages.en, { color:'Classification color', colorHint:'The sidebar and item cards update when you choose a color.', presets:'Preset colors', updatedToast:'Classification saved', add:'New classification', addHint:'Create a new classification', manageHint:'Edit names, custom short labels or emoji, and colors', dragToReorder:'Drag to reorder', menu:'Classification actions', shortName:'Custom label / Emoji', shortHint:'Enter 1–3 characters or choose an emoji; leave blank to generate one', shortAuto:'Auto', emojiPicker:'Choose an emoji', emojiOpen:'Open emoji picker', managerTitle:'Manage classifications', editClassification:'Edit classification', listTitle:'Classifications', mobileTitle:'All classifications', listCount:'{0} classifications', contentTitle:'Classification contents', notesTitle:'Notes', todosTitle:'Tasks', noNotes:'No notes in this classification', noTodos:'No tasks in this classification', itemCount:'{0} items', close:'Close', openItem:'Open item' });
  Object.assign(classificationMessages['zh-Hant'], { color:'歸類顏色', colorHint:'選擇顏色後，側欄和項目卡片會同步更新。', presets:'預設顏色', updatedToast:'歸類已儲存', add:'新增歸類', addHint:'建立一個新的歸類', manageHint:'編輯名稱、自訂簡稱或 Emoji 與顏色', dragToReorder:'拖動調整歸類順序', menu:'歸類操作', shortName:'自訂簡稱 / Emoji', shortHint:'輸入 1–3 個文字或從右側選擇 Emoji；留空時自動產生', shortAuto:'自動產生', emojiPicker:'選擇 Emoji', emojiOpen:'開啟 Emoji 選擇器', managerTitle:'歸類管理', editClassification:'編輯歸類', listTitle:'歸類列表', mobileTitle:'所有歸類', listCount:'{0} 個歸類', contentTitle:'歸類內容', notesTitle:'筆記', todosTitle:'待辦', noNotes:'此歸類下還沒有筆記', noTodos:'此歸類下還沒有待辦', itemCount:'{0} 個內容', close:'關閉', openItem:'開啟內容' });
  const classificationText = () => classificationMessages[uiSettings.language] || classificationMessages.zh;

  const classificationManagerDialog = byId('classificationManagerDialog');
  const mobileClassificationPanel = byId('viewTitleMenuPanel');
  const mobileClassificationTrigger = byId('viewTitleMenu');
  const quickCaptureDialog = byId('quickCaptureDialog');
  const quickCaptureForm = byId('quickCaptureForm');
  const quickCaptureTitleInput = byId('quickCaptureItemTitle');
  const quickCaptureFolder = byId('quickCaptureFolder');
  const quickCaptureStart = byId('quickCaptureStart');
  const quickCaptureDue = byId('quickCaptureDue');
  const quickCapturePriority = byId('quickCapturePriority');
  const quickCaptureTasks = byId('quickCaptureTasks');
  const quickCaptureBody = byId('quickCaptureBody');
  const quickCaptureSubmitButton = quickCaptureDialog.querySelector('.quick-capture-submit');
  const QUICK_CAPTURE_STEPS = 3;
  let quickCaptureStep = 1;
  let quickCaptureType = 'todo';
  let quickCaptureStartTouched = false;
  const classificationManagerName = byId('classificationManagerName');
  const classificationManagerShortName = byId('classificationManagerShortName');
  const classificationEmojiButton = byId('classificationEmojiButton');
  const classificationEmojiPicker = byId('classificationEmojiPicker');
  const classificationEmojiGrid = byId('classificationEmojiGrid');
  // Emoji 列表单源在 renderer（classificationEmojiList），归类管理与创建对话框共用。
  const classificationEmojis = classificationEmojiList;
  const classificationManagerColor = byId('classificationManagerColor');
  const folderActionMenu = byId('folderActionMenu');
  const folderActionsMenu = byId('folderActionsMenu');
  let classificationManagerFolderId = '';
  const animatedDialogCloseTimers = new WeakMap();

  const reduceWindowMotion = () => document.body.classList.contains('acta-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function openAnimatedDialog(dialog) {
    clearTimeout(animatedDialogCloseTimers.get(dialog));
    animatedDialogCloseTimers.delete(dialog);
    dialog.classList.remove('is-closing');
    if (!dialog.open) dialog.showModal();
  }
  // 预见式返回提交后的下一次层级关闭跳过默认动画：手势的收拢淡出
  // 已经播完这一层的退出，默认动画再播一遍就是重播（由手势 commit 设置）。
  let skipNextCloseAnimation = false;
  // renderer.js 的放射菜单关闭路径也读取该标志（跨文件全局绑定）。
  Object.defineProperty(window, '__actaSkipNextCloseAnimation', {
    get: () => skipNextCloseAnimation,
    set: value => { skipNextCloseAnimation = value === true; }
  });

  function closeAnimatedDialog(dialog) {
    if (!dialog?.open || dialog.classList.contains('is-closing')) return;
    const finish = () => {
      clearTimeout(animatedDialogCloseTimers.get(dialog));
      animatedDialogCloseTimers.delete(dialog);
      if (dialog.open) dialog.close();
      dialog.classList.remove('is-closing');
    };
    if (reduceWindowMotion() || skipNextCloseAnimation) { skipNextCloseAnimation = false; finish(); return; }
    dialog.classList.add('is-closing');
    animatedDialogCloseTimers.set(dialog, setTimeout(finish, 250));
  }

  // —— 弹窗空白处点击行为 ——
  // 设计约定：弹出窗口不因误触空白处丢内容；默认需要双击（明确的关闭
  // 意图）才触发各弹窗已有的 cancel 关闭逻辑（含传输中锁定等守卫），
  // 可在 常规设置 中改为单击关闭或完全不响应（防误触）。
  // 点击 ::backdrop 时 event.target 是 dialog 元素自身；设置面板这类 div
  // 遮罩则是遮罩元素本身——两者统一按「event.target 就是弹层表面」判定，
  // dialog 仍派发 cancel 走各自的守卫，设置面板直接 closeSettings()。
  // OOBE 是分步引导：首次启动的空白处点击不关闭；从设置里二次进入
  // （oobeDismissible）时遵循同一套空白关闭设置，点击可退出。
  const backdropClickState = { surface: null, at: 0 };
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const surface = event.target.closest('dialog, .settings-backdrop, .oobe-backdrop');
    if (!surface || event.target !== surface) return;
    const isOpen = surface instanceof HTMLDialogElement ? surface.open : surface.classList.contains('open');
    if (!isOpen) return;
    // dialog 的 rect 就是弹窗本体；div 遮罩的 rect 是整个视口，rect 检查对它
    // 没有意义——target 已经保证点击落在遮罩上而不是弹窗内容里。
    if (surface instanceof HTMLDialogElement) {
      const rect = surface.getBoundingClientRect();
      if (event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom) return;
    }
    const mode = ['none', 'single', 'double'].includes(uiSettings.backdropClose) ? uiSettings.backdropClose : 'double';
    if (mode === 'none') return;
    const dismiss = () => {
      if (surface instanceof HTMLDialogElement) {
        // 合成派发的 cancel 不会触发浏览器原生的「取消即关闭」：只有
        // 已经挂了 cancel 守卫（传输锁定等）的弹窗会 preventDefault 并
        // 自行处理；没有守卫的弹窗（如备份管理）在这里手动 close，
        // 否则双击永远关不掉（Esc 走原生路径不受影响）。
        const cancelEvent = new Event('cancel', { cancelable: true });
        surface.dispatchEvent(cancelEvent);
        if (!cancelEvent.defaultPrevented && surface.open) surface.close();
      }
      else if (surface.classList.contains('oobe-backdrop')) {
        // 二次进入的 OOBE：空白点击退出；首次启动静默（防止跳过初始化）。
        if (oobeDismissible) closeOobe();
      }
      else closeSettings();
    };
    if (mode === 'single') {
      dismiss();
      return;
    }
    const now = performance.now();
    if (backdropClickState.surface === surface && now - backdropClickState.at < 450) {
      backdropClickState.surface = null;
      // 第二击立即关闭：刚才那条「点击两次关闭窗口」的提示同步收起
      // （含顶层 popover 槽位，交给 hideToast 统一处理）。
      const hintToast = document.querySelector('#toast');
      if (hintToast?.classList.contains('show') && hintToast.querySelector('p')?.textContent === t('点击两次关闭窗口')) hideToast();
      dismiss();
    } else {
      backdropClickState.surface = surface;
      backdropClickState.at = now;
      // 双击防误触的第一下：提示需要再点一次，避免“点了没反应”的困惑。
      showToast(t('点击两次关闭窗口'), 1600);
    }
  }, true);

  function populateQuickCaptureFolders(preferredFolderId = quickCaptureFolder.value) {
    quickCaptureFolder.replaceChildren();
    const unclassified = document.createElement('option');
    unclassified.value = '';
    unclassified.textContent = t('unclassified');
    quickCaptureFolder.appendChild(unclassified);
    library.folders.forEach(folder => {
      const option = document.createElement('option');
      option.value = folder.id;
      option.textContent = folderName(folder);
      quickCaptureFolder.appendChild(option);
    });
    if (preferredFolderId === '' || getFolder(preferredFolderId)) quickCaptureFolder.value = preferredFolderId;
  }

  function setQuickCaptureType(type) {
    quickCaptureType = type === 'note' ? 'note' : type === 'checkin' ? 'checkin' : 'todo';
    quickCaptureDialog.querySelectorAll('[data-quick-type]').forEach(button => {
      const active = button.dataset.quickType === quickCaptureType;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const isTodo = quickCaptureType === 'todo';
    const isCheckin = quickCaptureType === 'checkin';
    const isPlainTodo = isTodo;
    byId('quickCaptureStartField').hidden = !isPlainTodo;
    byId('quickCaptureDueField').hidden = !isPlainTodo;
    byId('quickCapturePriorityField').hidden = !isPlainTodo;
    byId('quickCaptureTasksField').hidden = !isPlainTodo;
    const bodyKey = isTodo ? 'todoBody' : isCheckin ? 'checkinBody' : 'noteBody';
    const bodyPlaceholderKey = isTodo ? 'todoBodyPlaceholder' : isCheckin ? 'checkinBodyPlaceholder' : 'noteBodyPlaceholder';
    const bodyHintKey = isTodo ? 'todoBodyHint' : isCheckin ? 'checkinBodyHint' : 'noteBodyHint';
    const titlePlaceholderKey = isTodo ? 'todoTitlePlaceholder' : isCheckin ? 'checkinTitlePlaceholder' : 'noteTitlePlaceholder';
    const submitLabelKey = isTodo ? 'createTodo' : isCheckin ? 'createCheckin' : 'createNote';
    byId('quickCaptureBodyLabel').textContent = quickCaptureText(bodyKey);
    quickCaptureBody.placeholder = quickCaptureText(bodyPlaceholderKey);
    byId('quickCaptureBodyHint').textContent = quickCaptureText(bodyHintKey);
    quickCaptureTitleInput.placeholder = quickCaptureText(titlePlaceholderKey);
    byId('quickCaptureSubmitLabel').textContent = quickCaptureText(submitLabelKey);
    syncQuickCaptureScheduleHint();
    syncQuickCaptureSteps();
  }

  function syncQuickCaptureScheduleHint() {
    const hint = byId('quickCaptureScheduleHint');
    const isTodo = quickCaptureType === 'todo';
    const incomplete = !quickCaptureStart.value || !quickCaptureDue.value;
    hint.hidden = !isTodo || !incomplete;
    quickCaptureDue.min = quickCaptureStart.value || '';
  }

  function quickCaptureIsMobile() {
    return matchMedia('(max-width: 800px)').matches;
  }

  // 移动端分步填写：同一份 DOM 在桌面上全部展开，在手机上只显示当前步骤。
  function syncQuickCaptureSteps() {
    const mobile = quickCaptureIsMobile();
    quickCaptureDialog.querySelectorAll('[data-quick-step]').forEach(section => {
      const index = Number(section.dataset.quickStep);
      section.hidden = mobile && index !== quickCaptureStep;
      section.classList.toggle('is-active', mobile && index === quickCaptureStep);
    });
    const progress = byId('quickCaptureProgress');
    if (progress) {
      progress.hidden = !mobile;
      progress.setAttribute('aria-valuenow', String(quickCaptureStep));
      [...progress.children].forEach((segment, index) => {
        segment.classList.toggle('is-done', mobile && index + 1 < quickCaptureStep);
        segment.classList.toggle('is-active', mobile && index + 1 === quickCaptureStep);
      });
    }
    const stepLabel = byId('quickCaptureStepLabel');
    stepLabel.hidden = !mobile;
    if (mobile) stepLabel.textContent = quickCaptureText('stepOf').replace('{0}', quickCaptureStep).replace('{1}', QUICK_CAPTURE_STEPS);
    byId('quickCaptureBack').hidden = !mobile || quickCaptureStep <= 1;
    byId('quickCaptureNext').hidden = !mobile || quickCaptureStep >= QUICK_CAPTURE_STEPS;
    quickCaptureSubmitButton.hidden = mobile && quickCaptureStep < QUICK_CAPTURE_STEPS;
    byId('cancelQuickCapture').hidden = mobile;
    byId('quickCaptureShortcut').hidden = mobile;
  }

  function validateQuickCaptureStep(step) {
    if (step !== 1) return true;
    const title = quickCaptureTitleInput.value.trim();
    if (title) {
      quickCaptureTitleInput.setCustomValidity('');
      const error = byId('quickCaptureError');
      if (error.textContent === quickCaptureText('titleRequired')) error.textContent = '';
      return true;
    }
    const message = quickCaptureText('titleRequired');
    quickCaptureTitleInput.setCustomValidity(message);
    byId('quickCaptureError').textContent = message;
    quickCaptureTitleInput.reportValidity();
    quickCaptureTitleInput.focus();
    return false;
  }

  function goQuickCaptureStep(next) {
    if (!quickCaptureIsMobile()) return;
    const target = Math.min(QUICK_CAPTURE_STEPS, Math.max(1, next));
    if (target > quickCaptureStep && !validateQuickCaptureStep(quickCaptureStep)) return;
    quickCaptureDialog.dataset.stepDirection = target >= quickCaptureStep ? 'forward' : 'back';
    quickCaptureStep = target;
    syncQuickCaptureSteps();
    const body = quickCaptureDialog.querySelector('.quick-capture-body');
    if (body) body.scrollTop = 0;
    const section = quickCaptureDialog.querySelector(`[data-quick-step="${quickCaptureStep}"]`);
    const field = section?.querySelector('input:not([type="hidden"]), textarea, select');
    requestAnimationFrame(() => field?.focus({ preventScroll: true }));
  }

  function updateQuickCaptureCopy() {
    const copy = quickCaptureText;
    byId('quickCaptureTitle').textContent = copy('title');
    byId('quickCaptureIntro').textContent = copy('intro');
    byId('quickCaptureTypeLabel').textContent = copy('chooseType');
    byId('quickCaptureContentLabel').textContent = copy('writeContent');
    byId('quickCaptureArrangeLabel').textContent = copy('arrange');
    byId('quickCaptureTodoLabel').textContent = copy('todo');
    byId('quickCaptureTodoHint').textContent = copy('todoHint');
    byId('quickCaptureNoteLabel').textContent = copy('note');
    byId('quickCaptureNoteHint').textContent = copy('noteHint');
    byId('quickCaptureCheckinLabel').textContent = copy('checkin');
    byId('quickCaptureCheckinHint').textContent = copy('checkinHint');
    byId('quickCaptureItemTitleLabel').textContent = copy('itemTitle');
    byId('quickCaptureFolderLabel').textContent = copy('folder');
    byId('quickCaptureStartLabel').textContent = copy('start');
    byId('quickCaptureDueLabel').textContent = copy('due');
    byId('clearQuickCaptureStart').textContent = copy('clear');
    byId('clearQuickCaptureStart').title = copy('clearStart');
    byId('clearQuickCaptureStart').setAttribute('aria-label', copy('clearStart'));
    byId('clearQuickCaptureDue').textContent = copy('clear');
    byId('clearQuickCaptureDue').title = copy('clearDue');
    byId('clearQuickCaptureDue').setAttribute('aria-label', copy('clearDue'));
    byId('quickCaptureScheduleHint').textContent = copy('calendarHidden');
    byId('quickCapturePriorityLabel').textContent = copy('priority');
    byId('quickCaptureTasksLabel').textContent = copy('childEvents');
    quickCaptureTasks.placeholder = copy('childEventsPlaceholder');
    byId('quickCaptureTasksHint').textContent = copy('childEventsHint');
    byId('quickCapturePriority').querySelector('[value="high"]').textContent = t('high');
    byId('quickCapturePriority').querySelector('[value="medium"]').textContent = t('medium');
    byId('quickCapturePriority').querySelector('[value="low"]').textContent = t('low');
    byId('cancelQuickCapture').textContent = copy('cancel');
    byId('quickCaptureBack').textContent = copy('back');
    byId('quickCaptureNext').textContent = copy('next');
    byId('closeQuickCapture').setAttribute('aria-label', copy('close'));
    byId('quickCaptureShortcut').textContent = copy('shortcut');
    populateQuickCaptureFolders();
    setQuickCaptureType(quickCaptureType);
  }

  function openQuickCapture() {
    quickCaptureForm.reset();
    quickCaptureTitleInput.setCustomValidity('');
    byId('quickCaptureError').textContent = '';
    quickCaptureStart.value = dateTimeLocalValue(new Date());
    quickCaptureDue.value = '';
    quickCaptureStartTouched = false;
    quickCapturePriority.value = 'medium';
    quickCaptureType = 'todo';
    quickCaptureStep = 1;
    quickCaptureDialog.dataset.stepDirection = 'forward';
    updateQuickCaptureCopy();
    populateQuickCaptureFolders('');
    byId('createMenu').classList.remove('open');
    openAnimatedDialog(quickCaptureDialog);
    requestAnimationFrame(() => quickCaptureTitleInput.focus());
  }

  quickCaptureDialog.querySelectorAll('[data-quick-type]').forEach(button => button.addEventListener('click', () => {
    setQuickCaptureType(button.dataset.quickType);
    quickCaptureTitleInput.focus();
  }));
  byId('closeQuickCapture').addEventListener('click', () => closeAnimatedDialog(quickCaptureDialog));
  byId('cancelQuickCapture').addEventListener('click', () => closeAnimatedDialog(quickCaptureDialog));
  byId('quickCaptureBack').addEventListener('click', () => goQuickCaptureStep(quickCaptureStep - 1));
  byId('quickCaptureNext').addEventListener('click', () => goQuickCaptureStep(quickCaptureStep + 1));
  matchMedia('(max-width: 800px)').addEventListener('change', () => {
    if (quickCaptureDialog.open) syncQuickCaptureSteps();
  });
  // 设计约定：弹出窗口不因点击空白处而关闭，避免误触丢失已输入的内容；
  // 关闭只通过明确的关闭/取消按钮或 Esc。
  quickCaptureDialog.addEventListener('cancel', event => { event.preventDefault(); closeAnimatedDialog(quickCaptureDialog); });
  quickCaptureTitleInput.addEventListener('input', () => {
    quickCaptureTitleInput.setCustomValidity('');
    byId('quickCaptureError').textContent = '';
  });
  quickCaptureStart.addEventListener('input', () => {
    quickCaptureStartTouched = true;
    byId('quickCaptureError').textContent = '';
    syncQuickCaptureScheduleHint();
  });
  quickCaptureDue.addEventListener('input', () => {
    byId('quickCaptureError').textContent = '';
    syncQuickCaptureScheduleHint();
  });
  byId('clearQuickCaptureStart').addEventListener('click', () => {
    quickCaptureStart.value = '';
    quickCaptureStartTouched = true;
    syncQuickCaptureScheduleHint();
  });
  byId('clearQuickCaptureDue').addEventListener('click', () => {
    quickCaptureDue.value = '';
    syncQuickCaptureScheduleHint();
  });
  quickCaptureForm.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      quickCaptureForm.requestSubmit();
    }
  });
  quickCaptureForm.addEventListener('submit', event => {
    event.preventDefault();
    if (quickCaptureIsMobile() && quickCaptureStep < QUICK_CAPTURE_STEPS) {
      goQuickCaptureStep(quickCaptureStep + 1);
      return;
    }
    const title = quickCaptureTitleInput.value.trim();
    if (!title) {
      const message = quickCaptureText('titleRequired');
      quickCaptureTitleInput.setCustomValidity(message);
      byId('quickCaptureError').textContent = message;
      quickCaptureTitleInput.reportValidity();
      quickCaptureTitleInput.focus();
      return;
    }
    const created = new Date();
    const now = created.toISOString();
    const folderId = quickCaptureFolder.value === '' ? '' : (getFolder(quickCaptureFolder.value) ? quickCaptureFolder.value : '');
    const base = { id:uid(), type:quickCaptureType === 'note' ? 'note' : 'todo', folderId, title, linkedIds:[], createdAt:now, updatedAt:now };
    const content = quickCaptureBody.value.trim();
    const childEvents = quickCaptureTasks.value.split(/\r?\n/).map(text => text.trim()).filter(Boolean);
    const startAt = quickCaptureStart.value ? (quickCaptureStartTouched ? dateTimeLocalISO(quickCaptureStart.value) : now) : '';
    const dueAt = dateTimeLocalISO(quickCaptureDue.value);
    if (quickCaptureType === 'todo' && ((quickCaptureStart.value && !startAt) || (quickCaptureDue.value && !dueAt) || (startAt && dueAt && dueAt <= startAt))) {
      byId('quickCaptureError').textContent = quickCaptureText('invalidSchedule');
      return;
    }
    const item = quickCaptureType === 'note'
      ? { ...base, body:content ? markdownToNoteHTML(content) : '<p><br></p>' }
      : quickCaptureType === 'checkin'
        ? { ...base, checkin:true, checkins:{}, priority:'medium', notes:content, tasks:[], completed:false }
        : { ...base, startAt, dueAt, priority:['high', 'medium', 'low'].includes(quickCapturePriority.value) ? quickCapturePriority.value : 'medium', notes:content, tasks:childEvents.map(text => ({ id:uid(), text, done:false })), completed:false };
    library.items.unshift(item);
    persist();
    renderAll();
    logHistory(item.checkin ? 'checkin-created' : item.type === 'note' ? 'note-created' : 'todo-created', item.title, item.id);
    closeAnimatedDialog(quickCaptureDialog);
    showToast(`${t('itemCreated')} ${item.checkin ? t('checkinTodo') : t(item.type)}`);
  });

  const normalizedClassificationColor = color => /^#[0-9a-f]{6}$/i.test(String(color || '')) ? String(color).toUpperCase() : '#526B55';
  function syncClassificationManagerColor() {
    const color = normalizedClassificationColor(classificationManagerColor.value);
    byId('classificationManagerColorValue').textContent = color;
    byId('classificationColorPresets').querySelectorAll('[data-classification-color]').forEach(button => {
      const active = button.dataset.classificationColor.toUpperCase() === color;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function formatClassificationMessage(template, ...values) {
    return values.reduce((message, value, index) => message.replace(`{${index}}`, value), template);
  }

  const normalizedFolderShortName = normalizeFolderShortName;
  function renderMobileClassifications() {
    const copy = classificationText();
    const list = byId('mobileClassificationList');
    list.setAttribute('aria-label', `${t('inbox')} ${copy.mobileTitle}`);
    // 收集箱固定排在最前：从任意归类进入后都能在同一处切回全部内容。
    const inboxCount = activeItems().filter(item => !isTodoComplete(item)).length;
    const inboxRow = `<div class="mobile-classification-row is-inbox ${currentView === 'inbox' ? 'active' : ''}">
      <button class="mobile-classification-open" type="button" data-view="inbox">
        <i class="folder-dot"><svg><use href="#i-inbox"/></svg></i>
        <span><strong>${escapeHTML(t('inbox'))}</strong><small>${escapeHTML(formatClassificationMessage(copy.itemCount, inboxCount))}</small></span><em>${inboxCount}</em>
      </button>
    </div>`;
    const folderRows = library.folders.length
      ? library.folders.map(folder => {
        const count = library.items.filter(item => item.folderId === folder.id && !isTrashed(item)).length;
        const shortName = folderShortName(folder);
        const shortNameClasses = ['folder-short-name', folderShortNameUsesEmoji(shortName) ? 'is-emoji' : '', folderShortSegments(shortName).length > 2 ? 'is-long' : ''].filter(Boolean).join(' ');
        const name = folderName(folder);
        return `<div class="mobile-classification-row ${currentView === `folder:${folder.id}` ? 'active' : ''}" style="--folder-color:${escapeHTML(normalizedClassificationColor(folder.color))}">
          <button class="mobile-classification-open" type="button" data-view="folder:${escapeHTML(folder.id)}">
            <i class="folder-dot"><b class="${shortNameClasses}">${escapeHTML(shortName)}</b></i>
            <span><strong>${escapeHTML(name)}</strong><small>${escapeHTML(formatClassificationMessage(copy.itemCount, count))}</small></span><em>${count}</em>
          </button>
          <button class="mobile-classification-edit" type="button" data-classification-edit="${escapeHTML(folder.id)}" title="${escapeHTML(copy.editClassification)}" aria-label="${escapeHTML(`${copy.editClassification}：${name}`)}"><svg><use href="#i-edit"/></svg></button>
        </div>`;
      }).join('')
      : `<button class="mobile-classification-empty" type="button" data-classification-add><svg><use href="#i-plus"/></svg><span>${escapeHTML(copy.add)}</span></button>`;
    list.innerHTML = inboxRow + folderRows;
  }
  let mobileClassificationCloseTimer = 0;
  function openMobileClassifications() {
    clearTimeout(mobileClassificationCloseTimer);
    renderMobileClassifications();
    mobileClassificationPanel.hidden = false;
    mobileClassificationTrigger.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => {
      mobileClassificationPanel.classList.add('is-open');
      byId('mobileClassificationList').querySelector('.mobile-classification-row.active .mobile-classification-open, .mobile-classification-open, .mobile-classification-empty')?.focus({ preventScroll: true });
    });
  }
  function closeMobileClassifications(restoreFocus = false) {
    mobileClassificationPanel.classList.remove('is-open');
    mobileClassificationTrigger.setAttribute('aria-expanded', 'false');
    clearTimeout(mobileClassificationCloseTimer);
    mobileClassificationCloseTimer = setTimeout(() => {
      if (!mobileClassificationPanel.classList.contains('is-open')) mobileClassificationPanel.hidden = true;
    }, 220);
    if (restoreFocus) mobileClassificationTrigger.focus();
  }
  function toggleMobileClassifications() {
    if (mobileClassificationPanel.classList.contains('is-open')) closeMobileClassifications();
    else openMobileClassifications();
  }
  function updateFolderActionCopy() {
    const copy = classificationText();
    const mobileViewLabel = appearanceText('查看归类');
    folderActionsMenu.title = copy.menu;
    folderActionsMenu.setAttribute('aria-label', copy.menu);
    mobileClassificationTrigger.title = mobileViewLabel;
    mobileClassificationTrigger.setAttribute('aria-label', mobileViewLabel);
    const mobileDataLabel = appearanceText('行记数据');
    byId('folderMenuAddTitle').textContent = copy.add;
    byId('folderMenuAddHint').textContent = copy.addHint;
    byId('folderMenuManageTitle').textContent = copy.manage;
    byId('folderMenuManageHint').textContent = copy.manageHint;
  }
  mobileClassificationTrigger.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    toggleMobileClassifications();
  });
  byId('viewTitle').addEventListener('click', event => {
    if (!matchMedia('(max-width: 800px)').matches) return;
    if (!document.body.classList.contains('inbox-view') && !document.body.classList.contains('folder-view')) return;
    event.stopPropagation();
    toggleMobileClassifications();
  });
  byId('mobileClassificationList').addEventListener('click', event => {
    const addButton = event.target.closest('[data-classification-add]');
    if (addButton) {
      event.preventDefault();
      event.stopPropagation();
      closeMobileClassifications();
      byId('addFolder').click();
      return;
    }
    const editButton = event.target.closest('[data-classification-edit]');
    if (editButton) {
      event.preventDefault();
      event.stopPropagation();
      closeMobileClassifications();
      openClassificationManager(editButton.dataset.classificationEdit);
      return;
    }
    if (event.target.closest('[data-view^="folder:"], [data-view="inbox"]')) closeMobileClassifications();
  });
  document.addEventListener('click', event => {
    if (!mobileClassificationPanel.classList.contains('is-open')) return;
    if (event.target.closest('#viewTitleMenuPanel, #viewTitleMenu, #viewTitle')) return;
    closeMobileClassifications();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !mobileClassificationPanel.classList.contains('is-open') || isImeComposing(event)) return;
    event.preventDefault();
    closeMobileClassifications(true);
  });
  document.addEventListener('acta:view-changed', () => {
    if (mobileClassificationPanel.classList.contains('is-open')) closeMobileClassifications();
  });
  function closeFolderActionMenu() {
    folderActionMenu.classList.remove('open');
    folderActionMenu.setAttribute('aria-hidden', 'true');
    folderActionsMenu.setAttribute('aria-expanded', 'false');
  }
  function toggleFolderActionMenu() {
    if (!document.body.classList.contains('sidebar-collapsed')) return;
    if (folderActionMenu.classList.contains('open')) { closeFolderActionMenu(); return; }
    // 视觉差 → sidebar 内 absolute 布局值（除以界面缩放）。
    const z = actaZoom();
    const triggerRect = folderActionsMenu.getBoundingClientRect();
    const sidebarRect = byId('primarySidebar').getBoundingClientRect();
    const top = Math.max(8, Math.min((triggerRect.top - sidebarRect.top) / z - 4, sidebarRect.height / z - 126));
    folderActionMenu.style.setProperty('--folder-menu-top', `${top}px`);
    folderActionMenu.classList.add('open');
    folderActionMenu.setAttribute('aria-hidden', 'false');
    folderActionsMenu.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => folderActionMenu.querySelector('button')?.focus());
  }

  function renderClassificationManagerItems(items, emptyCopy) {
    if (!items.length) return `<div class="classification-manager-empty"><svg><use href="#i-folder"/></svg><span>${escapeHTML(emptyCopy)}</span></div>`;
    return [...items]
      .sort((first, second) => new Date(second.updatedAt) - new Date(first.updatedAt))
      .map(item => {
        const done = item.type === 'todo' && isTodoComplete(item);
        const completedTasks = item.type === 'todo' ? (item.tasks || []).filter(task => task.done).length : 0;
        const totalTasks = item.type === 'todo' ? (item.tasks || []).length : 0;
        const title = item.title?.trim() || t(item.type === 'todo' ? 'untitledTodo' : 'untitledNote');
        const preview = itemPreview(item);
        const meta = item.type === 'todo' && totalTasks ? `${completedTasks}/${totalTasks}` : formatDate(item.updatedAt, true);
        return `<button class="classification-content-item ${done ? 'completed' : ''}" type="button" data-classification-item="${escapeHTML(item.id)}" title="${escapeHTML(classificationText().openItem)}">
          <span class="classification-content-state"><svg><use href="#i-${item.type === 'todo' ? 'check' : 'note'}"/></svg></span>
          <span><strong>${escapeHTML(title)}</strong><small>${escapeHTML(preview)}</small></span><em>${escapeHTML(meta)}</em>
        </button>`;
      }).join('');
  }

  // 归类列表行：拖柄 + 色点 + 名称计数 + 箭头。渲染与自动保存后的
  // 局部刷新共用同一模板。
  const classificationManagerRow = entry => {
    const itemCount = library.items.filter(item => item.folderId === entry.id && !isTrashed(item)).length;
    return `<button type="button" data-classification-folder="${escapeHTML(entry.id)}" class="${entry.id === classificationManagerFolderId ? 'active' : ''}" style="--folder-color:${escapeHTML(normalizedClassificationColor(entry.color))}">
      <i class="classification-manager-grip" data-folder-grip title="${escapeHTML(classificationText().dragToReorder)}" aria-label="${escapeHTML(classificationText().dragToReorder)}"><svg><use href="#i-grip"/></svg></i><i class="folder-dot"></i><span><strong>${escapeHTML(folderName(entry))}</strong><small>${escapeHTML(formatClassificationMessage(classificationText().itemCount, itemCount))}</small></span><svg><use href="#i-chevron"/></svg>
    </button>`;
  };

  function renderClassificationManager() {
    const copy = classificationText();
    closeClassificationEmojiPicker();
    let folder = getFolder(classificationManagerFolderId);
    if (!folder) {
      folder = library.folders[0];
      classificationManagerFolderId = folder?.id || '';
    }
    if (!folder) return;
    const folderItems = library.items.filter(item => item.folderId === folder.id && !isTrashed(item));
    const notes = folderItems.filter(item => item.type === 'note');
    const todos = folderItems.filter(item => item.type === 'todo');
    const fallback = library.folders.find(entry => entry.id !== folder.id);
    byId('classificationManagerTitle').textContent = copy.managerTitle;
    byId('classificationManagerListTitle').textContent = copy.listTitle;
    byId('classificationManagerListCount').textContent = formatClassificationMessage(copy.listCount, library.folders.length);
    byId('classificationManagerList').setAttribute('aria-label', copy.listTitle);
    byId('classificationManagerContentTitle').textContent = copy.contentTitle;
    byId('classificationManagerNotesTitle').textContent = copy.notesTitle;
    byId('classificationManagerTodosTitle').textContent = copy.todosTitle;
    byId('classificationManagerNotesCount').textContent = notes.length;
    byId('classificationManagerTodosCount').textContent = todos.length;
    byId('classificationManagerLabel').textContent = copy.rename;
    byId('classificationManagerShortLabel').textContent = copy.shortName;
    byId('classificationManagerShortHint').textContent = copy.shortHint;
    byId('classificationEmojiPickerTitle').textContent = copy.emojiPicker;
    byId('classificationEmojiAuto').textContent = copy.shortAuto;
    classificationEmojiButton.title = copy.emojiOpen;
    classificationEmojiButton.setAttribute('aria-label', copy.emojiOpen);
    byId('classificationManagerColorLabel').textContent = copy.color;
    byId('classificationManagerColorHint').textContent = copy.colorHint;
    byId('classificationColorPresets').setAttribute('aria-label', copy.presets);
    byId('closeClassificationManager').setAttribute('aria-label', appearanceText('关闭'));
    byId('deleteClassification').querySelector('span').textContent = copy.remove;
    byId('cancelClassificationManager').textContent = copy.close;
    byId('classificationManagerList').innerHTML = library.folders.map(classificationManagerRow).join('');
    classificationManagerName.value = folderName(folder);
    classificationManagerShortName.value = normalizedFolderShortName(folder.shortName);
    classificationManagerShortName.placeholder = `${copy.shortAuto} ${folderShortName({ ...folder, shortName:'' })}`;
    syncClassificationEmojiSelection();
    classificationManagerColor.value = normalizedClassificationColor(folder.color);
    syncClassificationManagerColor();
    classificationManagerName.setCustomValidity('');
    byId('classificationManagerSummary').textContent = fallback
      ? formatClassificationMessage(copy.summary, folderItems.length, folderName(fallback))
      : copy.lastSummary;
    byId('deleteClassification').disabled = !fallback;
    byId('classificationManagerNotes').innerHTML = renderClassificationManagerItems(notes, copy.noNotes);
    byId('classificationManagerTodos').innerHTML = renderClassificationManagerItems(todos, copy.noTodos);
    const manageFolders = byId('manageFolders');
    manageFolders.title = copy.manage;
    manageFolders.setAttribute('aria-label', copy.manage);
    const addFolder = byId('addFolder');
    addFolder.title = copy.add;
    addFolder.setAttribute('aria-label', copy.add);
    updateFolderActionCopy();
  }

  function openClassificationManager(folderId) {
    const preferredFolder = getFolder(folderId)
      || (currentView.startsWith('folder:') ? getFolder(currentView.slice('folder:'.length)) : null)
      || library.folders[0];
    if (!preferredFolder) return;
    classificationManagerFolderId = preferredFolder.id;
    renderClassificationManager();
    if (!classificationManagerDialog.open) openAnimatedDialog(classificationManagerDialog);
    requestAnimationFrame(() => {
      const activeFolder = byId('classificationManagerList').querySelector('.active');
      activeFolder?.focus();
      if (matchMedia('(max-width: 760px)').matches) activeFolder?.scrollIntoView({ block:'nearest', inline:'center' });
    });
  }

  function syncClassificationEmojiSelection() {
    const value = normalizedFolderShortName(classificationManagerShortName.value);
    const selectedEmoji = folderShortNameUsesEmoji(value) ? value : '';
    classificationEmojiButton.textContent = selectedEmoji || '🙂';
    classificationEmojiGrid.querySelectorAll('[data-classification-emoji]').forEach(button => {
      button.setAttribute('aria-selected', String(button.dataset.classificationEmoji === selectedEmoji));
    });
  }

  function closeClassificationEmojiPicker(restoreFocus = false) {
    if (classificationEmojiPicker.hidden) return;
    classificationEmojiPicker.hidden = true;
    classificationEmojiButton.setAttribute('aria-expanded', 'false');
    if (restoreFocus) classificationEmojiButton.focus();
  }

  function openClassificationEmojiPicker() {
    const copy = classificationText();
    classificationEmojiGrid.innerHTML = classificationEmojis.map(emoji => `<button type="button" role="option" data-classification-emoji="${emoji}" aria-label="${escapeHTML(`${copy.emojiPicker}: ${emoji}`)}">${emoji}</button>`).join('');
    syncClassificationEmojiSelection();
    classificationEmojiPicker.hidden = false;
    classificationEmojiButton.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => {
      const target = classificationEmojiGrid.querySelector('[aria-selected="true"]') || classificationEmojiGrid.querySelector('button');
      target?.focus();
    });
  }

  // 归类管理：调整即自动保存（名称 / 简称在提交时机生效——失焦、Enter、
  // Emoji 选择；颜色拖动去抖 280ms、预设即时）。校验不过（空名 / 重名）
  // 的变动不会被保存，留在输入框上标错；关闭时若有这类未保存变动，询问
  // 用户是否保存。
  function autoSaveClassificationManager() {
    const folder = getFolder(classificationManagerFolderId);
    if (!folder) return false;
    const copy = classificationText();
    const nextName = classificationManagerName.value.trim();
    if (!nextName) {
      classificationManagerName.setCustomValidity(copy.empty);
      classificationManagerName.reportValidity();
      return false;
    }
    if (library.folders.some(entry => entry.id !== folder.id && folderName(entry).trim().toLocaleLowerCase() === nextName.toLocaleLowerCase())) {
      classificationManagerName.setCustomValidity(copy.duplicate);
      classificationManagerName.reportValidity();
      return false;
    }
    classificationManagerName.setCustomValidity('');
    folder.name = nextName;
    const nextShortName = normalizedFolderShortName(classificationManagerShortName.value);
    if (nextShortName) folder.shortName = nextShortName;
    else delete folder.shortName;
    folder.color = normalizedClassificationColor(classificationManagerColor.value);
    delete folder.nameKey;
    persist();
    renderAll();
    refreshClassificationManagerList();
    return true;
  }

  // 左侧归类列表的名称与计数随自动保存同步：只重绘列表本身，不动
  // 输入框——正在编辑的内容与焦点不被打断。
  function refreshClassificationManagerList() {
    const copy = classificationText();
    byId('classificationManagerListCount').textContent = formatClassificationMessage(copy.listCount, library.folders.length);
    byId('classificationManagerList').innerHTML = library.folders.map(classificationManagerRow).join('');
  }

  // 是否有未保存的变动：输入框内容与已保存的归类状态不一致。
  const classificationManagerDirty = () => {
    const folder = getFolder(classificationManagerFolderId);
    if (!folder) return false;
    return classificationManagerName.value.trim() !== folderName(folder)
      || normalizedFolderShortName(classificationManagerShortName.value) !== normalizedFolderShortName(folder.shortName)
      || normalizedClassificationColor(classificationManagerColor.value) !== normalizedClassificationColor(folder.color);
  };

  // 关闭统一入口：无未保存变动直接关；有则询问——保存成功即关（保存
  // 仍被校验拦下则留在对话框，错误已在输入框上标出），放弃则把输入框
  // 回退到已保存状态再关。
  const requestCloseClassificationManager = () => {
    if (!classificationManagerDirty()) {
      closeAnimatedDialog(classificationManagerDialog);
      return;
    }
    const copy = classificationText();
    if (confirm(copy.unsavedConfirm)) {
      if (autoSaveClassificationManager()) {
        showToast(copy.updatedToast);
        closeAnimatedDialog(classificationManagerDialog);
      }
    } else {
      renderClassificationManager();
      closeAnimatedDialog(classificationManagerDialog);
    }
  };

  folderActionsMenu.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    toggleFolderActionMenu();
  });
  folderActionMenu.addEventListener('click', event => {
    const action = event.target.closest('[data-folder-menu-action]')?.dataset.folderMenuAction;
    if (!action) return;
    event.stopPropagation();
    closeFolderActionMenu();
    if (action === 'add') byId('addFolder').click();
    if (action === 'manage') byId('manageFolders').click();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('#folderActionMenu,#folderActionsMenu')) closeFolderActionMenu();
  });
  document.addEventListener('keydown', event => {
    if (!isImeComposing(event) && event.key === 'Escape' && folderActionMenu.classList.contains('open')) closeFolderActionMenu();
  });
  byId('manageFolders').addEventListener('click', () => openClassificationManager());
  classificationManagerList.addEventListener('click', event => {
    // 拖柄不吃行点击：点拖柄只拖动，不切换归类。
    if (event.target.closest('[data-folder-grip]')) { event.stopPropagation(); return; }
    const folderButton = event.target.closest('[data-classification-folder]');
    if (!folderButton) return;
    classificationManagerFolderId = folderButton.dataset.classificationFolder;
    renderClassificationManager();
    requestAnimationFrame(() => {
      const activeFolder = byId('classificationManagerList').querySelector('.active');
      activeFolder?.focus();
      if (matchMedia('(max-width: 760px)').matches) activeFolder?.scrollIntoView({ block:'nearest', inline:'center' });
    });
  });
  // 拖拽调整归类顺序：拖柄按下捕获指针、行 1:1 跟随，越过相邻行中线即
  // 换位（与工具栏设置的入口排序同一交互）；松手把 DOM 顺序写回
  // library.folders 并持久化——侧栏、移动端归类列表与筛选选项全部跟随。
  const classificationDragState = { row: null, host: null, startY: 0, active: false, moved: false, movedId: '' };
  classificationManagerList.addEventListener('pointerdown', event => {
    const handle = event.target.closest('[data-folder-grip]');
    const row = event.target.closest('[data-classification-folder]');
    if (!handle || !row) return;
    event.preventDefault();
    event.stopPropagation();
    try { handle.setPointerCapture(event.pointerId); } catch { /* 指针已释放时按普通流处理 */ }
    classificationDragState.row = row;
    classificationDragState.host = classificationManagerList;
    classificationDragState.startY = event.clientY;
    classificationDragState.active = true;
    classificationDragState.moved = false;
    classificationDragState.movedId = row.dataset.classificationFolder;
    row.classList.add('is-dragging');
  });
  document.addEventListener('pointermove', event => {
    if (!classificationDragState.active || !classificationDragState.row) return;
    // dy 是视觉位移，transform 是布局值：除以界面缩放才是 1:1 跟手
    // （zoom=1 时恒等，下同）。
    const dy = (event.clientY - classificationDragState.startY) / actaZoom();
    classificationDragState.row.style.transform = `translateY(${dy}px)`;
    // 以「行中线越过邻行中线」为换位判据：找出第一条中线在拖拽行中线
    // 之后的行插到它之前，没有则落到末尾；落位后重置位移基准，1:1 不跳变。
    const rect = classificationDragState.row.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const others = [...classificationDragState.host.querySelectorAll('[data-classification-folder]')].filter(el => el !== classificationDragState.row);
    let anchor = null;
    for (const other of others) {
      const otherRect = other.getBoundingClientRect();
      if (midY < otherRect.top + otherRect.height / 2) { anchor = other; break; }
    }
    const alreadyPlaced = anchor ? classificationDragState.row.nextElementSibling === anchor : !classificationDragState.row.nextElementSibling;
    if (!alreadyPlaced) {
      if (anchor) classificationDragState.host.insertBefore(classificationDragState.row, anchor);
      else classificationDragState.host.appendChild(classificationDragState.row);
      classificationDragState.startY = event.clientY;
      classificationDragState.row.style.transform = 'translateY(0)';
      classificationDragState.moved = true;
    }
  });
  const classificationDragFinish = () => {
    if (!classificationDragState.active) return;
    const { row, host, moved, movedId } = classificationDragState;
    row?.classList.remove('is-dragging');
    if (row) row.style.transform = '';
    classificationDragState.row = null;
    classificationDragState.host = null;
    classificationDragState.active = false;
    if (!host || !moved || !movedId) return;
    const order = [...host.querySelectorAll('[data-classification-folder]')].map(el => el.dataset.classificationFolder);
    if (order.join() === library.folders.map(entry => entry.id).join()) return;
    const byId = new Map(library.folders.map(entry => [entry.id, entry]));
    library.folders = order.map(id => byId.get(id)).filter(Boolean);
    persist();
    renderAll();
    refreshClassificationManagerList();
    // 重绘后把焦点还给被拖动的行，键盘位置与视觉一致。
    byId('classificationManagerList').querySelector(`[data-classification-folder="${CSS.escape(movedId)}"]`)?.focus();
  };
  document.addEventListener('pointerup', classificationDragFinish);
  document.addEventListener('pointercancel', classificationDragFinish);
  byId('classificationManagerDialog').addEventListener('cancel', event => {
    event.preventDefault();
    requestCloseClassificationManager();
  });
  byId('classificationManagerDialog').addEventListener('click', event => {
    const itemButton = event.target.closest('[data-classification-item]');
    if (!itemButton) return;
    currentView = `folder:${classificationManagerFolderId}`;
    selectedId = itemButton.dataset.classificationItem;
    searchQuery = '';
    byId('searchInput').value = '';
    mobileEditorOpen = true;
    closeAnimatedDialog(classificationManagerDialog);
    renderAll();
  });
  byId('closeClassificationManager').addEventListener('click', requestCloseClassificationManager);
  byId('cancelClassificationManager').addEventListener('click', requestCloseClassificationManager);
  // 自动保存的提交时机：名称 / 简称失焦或 Enter 即保存；颜色拖动去抖、
  // 预设与 Emoji 选择即时保存。
  classificationManagerName.addEventListener('change', () => autoSaveClassificationManager());
  classificationManagerShortName.addEventListener('change', () => autoSaveClassificationManager());
  classificationManagerName.addEventListener('input', () => classificationManagerName.setCustomValidity(''));
  classificationManagerName.addEventListener('input', () => {
    const folder = getFolder(classificationManagerFolderId);
    if (!folder || classificationManagerShortName.value.trim()) return;
    classificationManagerShortName.placeholder = `${classificationText().shortAuto} ${folderShortName({ ...folder, name:classificationManagerName.value.trim(), nameKey:null, shortName:'' })}`;
  });
  classificationManagerShortName.addEventListener('input', () => {
    const normalized = normalizedFolderShortName(classificationManagerShortName.value);
    if (classificationManagerShortName.value !== normalized) classificationManagerShortName.value = normalized;
    syncClassificationEmojiSelection();
  });
  classificationEmojiButton.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    if (classificationEmojiPicker.hidden) openClassificationEmojiPicker();
    else closeClassificationEmojiPicker(true);
  });
  classificationEmojiGrid.addEventListener('click', event => {
    const option = event.target.closest('[data-classification-emoji]');
    if (!option) return;
    classificationManagerShortName.value = normalizedFolderShortName(option.dataset.classificationEmoji);
    classificationManagerShortName.dispatchEvent(new Event('input', { bubbles:true }));
    autoSaveClassificationManager();
    closeClassificationEmojiPicker(true);
  });
  byId('classificationEmojiAuto').addEventListener('click', () => {
    classificationManagerShortName.value = '';
    classificationManagerShortName.dispatchEvent(new Event('input', { bubbles:true }));
    autoSaveClassificationManager();
    closeClassificationEmojiPicker(true);
  });
  classificationEmojiGrid.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
    const options = [...classificationEmojiGrid.querySelectorAll('button')];
    const current = Math.max(0, options.indexOf(document.activeElement));
    const columns = 8;
    const next = event.key === 'Home' ? 0
      : event.key === 'End' ? options.length - 1
      : event.key === 'ArrowLeft' ? current - 1
      : event.key === 'ArrowRight' ? current + 1
      : event.key === 'ArrowUp' ? current - columns
      : current + columns;
    event.preventDefault();
    options[Math.max(0, Math.min(options.length - 1, next))]?.focus();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest?.('#classificationEmojiPicker,#classificationEmojiButton')) closeClassificationEmojiPicker();
  });
  classificationManagerDialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || classificationEmojiPicker.hidden) return;
    event.preventDefault();
    event.stopPropagation();
    closeClassificationEmojiPicker(true);
  }, true);
  let classificationColorSaveTimer = 0;
  classificationManagerColor.addEventListener('input', () => {
    syncClassificationManagerColor();
    // 拖动取色器时 input 连续触发：去抖保存，预览即时。
    clearTimeout(classificationColorSaveTimer);
    classificationColorSaveTimer = setTimeout(() => autoSaveClassificationManager(), 280);
  });
  classificationManagerColor.addEventListener('change', () => {
    clearTimeout(classificationColorSaveTimer);
    autoSaveClassificationManager();
  });
  byId('classificationColorPresets').addEventListener('click', event => {
    const preset = event.target.closest('[data-classification-color]');
    if (!preset) return;
    classificationManagerColor.value = normalizedClassificationColor(preset.dataset.classificationColor);
    syncClassificationManagerColor();
    clearTimeout(classificationColorSaveTimer);
    autoSaveClassificationManager();
  });
  classificationManagerName.addEventListener('keydown', event => {
    if (isImeComposing(event)) return;
    if (event.key === 'Enter') { event.preventDefault(); autoSaveClassificationManager(); }
    if (event.key === 'Escape') { event.preventDefault(); requestCloseClassificationManager(); }
  });
  classificationManagerShortName.addEventListener('keydown', event => {
    if (isImeComposing(event)) return;
    if (event.key === 'Enter') { event.preventDefault(); autoSaveClassificationManager(); }
    if (event.key === 'Escape') { event.preventDefault(); requestCloseClassificationManager(); }
  });
  byId('deleteClassification').addEventListener('click', () => {
    const folder = getFolder(classificationManagerFolderId);
    const fallback = library.folders.find(entry => entry.id !== folder?.id);
    if (!folder || !fallback) return;
    const copy = classificationText();
    const itemCount = library.items.filter(item => item.folderId === folder.id && !isTrashed(item)).length;
    if (!confirm(formatClassificationMessage(copy.deleteConfirm, folderName(folder), itemCount, folderName(fallback)))) return;
    const movedAt = new Date().toISOString();
    library.items.forEach(item => { if (item.folderId === folder.id) { item.folderId = fallback.id; item.updatedAt = movedAt; } });
    library.folders = library.folders.filter(entry => entry.id !== folder.id);
    if (currentView === `folder:${folder.id}`) currentView = `folder:${fallback.id}`;
    classificationManagerFolderId = fallback.id;
    persist();
    renderAll();
    renderClassificationManager();
    showToast(formatClassificationMessage(copy.deleted, folderName(fallback)));
  });

  const todoMetaMessages = {
    zh: { edit:'编辑', collapse:'收起', confirm:'确认时间设置', schedule:'时间安排', created:'创建日期时间', start:'开始日期时间', due:'截止日期时间', startShort:'开始', dueShort:'截止', clear:'取消', notSet:'未设置', immutable:'创建时间不可更改', invalid:'请输入有效日期时间，且截止时间必须晚于开始时间。', calendarHidden:'开始或截止时间未设置，此待办将不在日历中显示。', taskSchedule:'子待办时间', taskScheduleHint:'为单个子待办单独设置开始与截止时间，排了期的子待办会按自己的时间出现在日历上。', taskScheduleSet:'设置时间' },
    en: { edit:'Edit', collapse:'Collapse', confirm:'Confirm time settings', schedule:'Schedule', created:'Created date and time', start:'Start date and time', due:'Due date and time', startShort:'Start', dueShort:'Due', clear:'Clear', notSet:'Not set', immutable:'The creation time cannot be changed', invalid:'Enter valid dates and times, with the due time after the start time.', calendarHidden:'Without both a start and due time, this task will not appear in the calendar.', taskSchedule:'Subtask schedule', taskScheduleHint:'Set a start and due time for an individual subtask; scheduled subtasks appear on the calendar in their own slot.', taskScheduleSet:'Set schedule' },
    'zh-Hant': { edit:'編輯', collapse:'收合', confirm:'確認時間設定', schedule:'時間安排', created:'建立日期時間', start:'開始日期時間', due:'截止日期時間', startShort:'開始', dueShort:'截止', clear:'取消', notSet:'未設定', immutable:'建立時間不可更改', invalid:'請輸入有效日期時間，且截止時間必須晚於開始時間。', calendarHidden:'開始或截止時間未設定，此待辦將不在日曆中顯示。', taskSchedule:'子待辦時間', taskScheduleHint:'為單個子待辦單獨設定開始與截止時間，排了期的子待辦會按自己的時間出現在日曆上。', taskScheduleSet:'設定時間' }
  };
  const todoMetaText = () => todoMetaMessages[uiSettings.language] || todoMetaMessages.zh;

  // —— 子待办排期（与父待办同结构，行内 pill 与属性面板两处共用）——
  // 展示口径：两端齐且截止>开始用日历同款区间文案；只设一端时标注
  // 是开始还是截止；都未设回退「未设置」。
  const taskScheduleValue = task => {
    if (taskIsScheduled(task)) return calendarTodoTime(task);
    const start = validDate(task.startAt);
    const due = validDate(task.dueAt);
    const copy = todoMetaText();
    if (start) return `${copy.startShort} ${formatListDateTime(start)}`;
    if (due) return `${copy.dueShort} ${formatListDateTime(due)}`;
    return copy.notSet;
  };
  const taskScheduleHasValue = task => Boolean(validDate(task.startAt) || validDate(task.dueAt));
  const taskScheduleOverdue = task => Boolean(task && !task.done && taskIsScheduled(task) && new Date(task.dueAt) < new Date());
  // 属性面板里每条子待办的行：收起时只显示文本 + 当前值 + 编辑入口，
  // 展开后才是两行 datetime 输入（值在展开时写入，与父级排期一致）。
  const subtaskScheduleRowMarkup = task => {
    const copy = todoMetaText();
    const label = task.text || t('taskPlaceholder');
    return `<div class="subtask-schedule-row" data-subtask-schedule="${escapeHTML(task.id)}">
      <div class="subtask-schedule-summary">
        <span class="subtask-schedule-text" title="${escapeHTML(label)}">${escapeHTML(label)}</span>
        <span class="subtask-schedule-value${taskScheduleHasValue(task) ? '' : ' is-empty'}">${escapeHTML(taskScheduleValue(task))}</span>
        <button class="subtask-schedule-toggle" type="button" aria-expanded="false" aria-label="${escapeHTML(copy.taskScheduleSet)}">${escapeHTML(copy.edit)}</button>
      </div>
      <div class="subtask-schedule-editor" hidden>
        <div class="schedule-editor-row"><label for="subtaskScheduleStart-${escapeHTML(task.id)}">${escapeHTML(copy.startShort)}</label><button type="button" data-subtask-schedule-clear="start">${escapeHTML(copy.clear)}</button><input id="subtaskScheduleStart-${escapeHTML(task.id)}" data-subtask-schedule-input="start" type="datetime-local" step="1" value=""/></div>
        <div class="schedule-editor-row"><label for="subtaskScheduleDue-${escapeHTML(task.id)}">${escapeHTML(copy.dueShort)}</label><button type="button" data-subtask-schedule-clear="due">${escapeHTML(copy.clear)}</button><input id="subtaskScheduleDue-${escapeHTML(task.id)}" data-subtask-schedule-input="due" type="datetime-local" step="1" value=""/></div>
        <p class="meta-error" hidden>${escapeHTML(copy.invalid)}</p>
        <button class="subtask-schedule-confirm" type="button" title="${escapeHTML(copy.confirm)}" aria-label="${escapeHTML(copy.confirm)}"><svg><use href="#i-check"/></svg></button>
      </div>
    </div>`;
  };

  createItem = function createItemWithSchedule(type) {
    if (type === 'quick') { openQuickCapture(); return; }
    if (type !== 'note' && type !== 'todo' && type !== 'checkin') return;
    const now = new Date().toISOString();
    const currentFolder = currentView.startsWith('folder:') ? currentView.split(':')[1] : 'ideas';
    const base = {
      id: uid(), type: type === 'checkin' ? 'todo' : type, folderId: type === 'note' ? (getFolder(currentFolder) ? currentFolder : library.folders[0]?.id) : '',
      title: type === 'note' ? t('untitledNote') : (type === 'checkin' ? t('checkinTodo') : t('untitledTodo')), linkedIds: [], createdAt: now, updatedAt: now
    };
    const item = type === 'note'
      ? { ...base, body: '<p><br></p>' }
      : type === 'checkin'
        // 打卡式待办：checkins 以本地日期（todayISO 同款 YYYY-MM-DD）为键
        // 记录每天的打卡状态；checkinDuration 是打卡持续天数（0 = 不设期限），
        // 设了持续即自动排出开始 / 截止时间——超过截止整卡视为已完成。
        ? { ...base, priority:'medium', notes:'', tasks:[], completed:false, checkin:true, checkins:{}, checkinDuration: 21, startAt: now, dueAt: new Date(new Date(now).setDate(new Date(now).getDate() + 20)).toISOString() }
        : { ...base, startAt:now, dueAt:'', priority:'medium', notes:'', tasks:[{ id:uid(), text:'', done:false }], completed:false };
    library.items.unshift(item);
    selectedId = item.id;
    mobileEditorOpen = true;
    resetListFilters(type);
    currentFilter = 'all';
    searchQuery = '';
    byId('searchInput').value = '';
    persist();
    renderAll();
    logHistory(type === 'note' ? 'note-created' : type === 'checkin' ? 'checkin-created' : 'todo-created', item.title, item.id);
    byId('createMenu').classList.remove('open');
    showToast(`${t('itemCreated')} ${type === 'checkin' ? t('checkinTodo') : t(type)}`);
    requestAnimationFrame(() => byId('editorTitle')?.select());
  };

  classificationField = function selectableClassificationField(item) {
    const currentFolder = getFolder(item.folderId);
    return `<div class="meta-field classification-field">
      <div class="meta-field-heading">
        <label for="classificationFolder"><svg><use href="#i-folder"/></svg>${t('classify')}</label>
      </div>
      <div class="classification-controls classification-select-only">
        <select id="classificationFolder" aria-label="${t('classify')}">
          <option value="" ${currentFolder ? '' : 'selected'}>${escapeHTML(t('unclassified'))}</option>
          ${library.folders.map(folder => `<option value="${escapeHTML(folder.id)}" ${folder.id === item.folderId ? 'selected' : ''}>${escapeHTML(folderName(folder))}</option>`).join('')}
        </select>
      </div>
    </div>`;
  };

  const itemMetaMessages = {
    zh: { open:'编辑时间安排、优先级和归类', noteOpen:'编辑归类', close:'关闭属性设置', panel:'项目属性' },
    en: { open:'Edit schedule, priority, and classification', noteOpen:'Edit classification', close:'Close item properties', panel:'Item properties' },
    'zh-Hant': { open:'編輯時間安排、優先順序和歸類', noteOpen:'編輯歸類', close:'關閉屬性設定', panel:'項目屬性' }
  };
  const itemMetaText = () => itemMetaMessages[uiSettings.language] || itemMetaMessages.zh;

  function itemQuickActionsField(item) {
    const actions = item.type === 'todo' ? [
      { action:'toggle-complete', icon:'i-check', label: isTodoComplete(item) ? t('metaReopen') : t('metaMarkComplete') },
      { action:'copy-title', icon:'i-copy', label: t('metaCopyTitle') },
      { action:'copy-content', icon:'i-note', label: t('metaCopyNotes') },
      ...(todoIsScheduled(item) ? [{ action:'view-calendar', icon:'i-calendar', label: t('metaViewCalendar') }] : []),
      { action:'trash', icon:'i-trash', label: t('metaTrash'), danger:true }
    ] : [
      { action:'copy-title', icon:'i-copy', label: t('metaCopyTitle') },
      { action:'copy-content', icon:'i-note', label: t('metaCopyBody') },
      { action:'copy-markdown', icon:'i-markdown', label: t('metaCopyMarkdown') },
      { action:'trash', icon:'i-trash', label: t('metaTrash'), danger:true }
    ];
    return `<div class="meta-field quick-actions-field">
      <div class="meta-field-heading"><label><svg><use href="#i-spark"/></svg>${escapeHTML(t('metaQuickActions'))}</label></div>
      <div class="meta-quick-actions">
        ${actions.map(action => `<button type="button" data-meta-action="${action.action}" class="${action.danger ? 'is-danger' : ''}"><svg><use href="#${action.icon}"/></svg><span>${escapeHTML(action.label)}</span></button>`).join('')}
      </div>
    </div>`;
  }

  function itemMetaPopover(item) {
    const copy = itemMetaText();
    if (item.type === 'note') {
      return `<div class="item-meta-popover note-meta-popover" id="itemMetaPopover" role="group" aria-label="${escapeHTML(copy.panel)}" hidden>${itemQuickActionsField(item)}${classificationField(item)}</div>`;
    }
    const metaCopy = todoMetaText();
    const startLabel = item.startAt ? formatDateTimeSeconds(item.startAt) : metaCopy.notSet;
    const dueLabel = item.dueAt ? formatDateTimeSeconds(item.dueAt) : metaCopy.notSet;
    // 打卡待办的持续天数决定开始 / 截止（startAt + 持续天数）；常规待办
    // 才有「未排期不进日历」的提示。
    const scheduleIncomplete = item.checkin ? false : (!item.startAt || !item.dueAt);
    const checkinDurationField = item.checkin ? `
      <div class="meta-field checkin-duration-field">
        <label for="checkinDurationInput"><svg><use href="#i-clock"/></svg>${escapeHTML(t('checkinDurationSetting'))}</label>
        <div class="checkin-duration-input">
          <input id="checkinDurationInput" type="number" min="0" max="3650" step="1" value="${Math.max(0, Math.round(Number(item.checkinDuration) || 0))}"/>
          <span>${escapeHTML(t('checkinDays'))}</span>
        </div>
        <small>${escapeHTML(t('checkinDurationHint'))}</small>
      </div>` : '';
    // 子待办时间区块：打卡待办没有子任务列表，直接省略；空文本且未排期
    // 的占位行（新建待办自带的那一行）也不进入列表。
    const subtaskScheduleField = item.checkin ? '' : (() => {
      const rows = (item.tasks || []).filter(task => String(task.text || '').trim() || taskScheduleHasValue(task));
      if (!rows.length) return '';
      return `<div class="meta-field subtask-schedule-field">
        <div class="meta-field-heading">
          <label><svg><use href="#i-ordered-list"/></svg>${escapeHTML(metaCopy.taskSchedule)}</label>
        </div>
        <small>${escapeHTML(metaCopy.taskScheduleHint)}</small>
        <div class="subtask-schedule-list">${rows.map(task => subtaskScheduleRowMarkup(task)).join('')}</div>
      </div>`;
    })();
    return `<div class="item-meta-popover todo-meta-grid" id="itemMetaPopover" role="group" aria-label="${escapeHTML(copy.panel)}" hidden>
      <div class="meta-field schedule-field">
        <div class="meta-field-heading">
          <label><svg><use href="#i-calendar"/></svg>${escapeHTML(metaCopy.schedule)}</label>
          <span class="meta-field-actions">
            <button class="meta-edit-button" id="editSchedule" type="button"><svg><use href="#i-edit"/></svg><span>${escapeHTML(metaCopy.edit)}</span></button>
            <button class="meta-confirm-button" id="confirmSchedule" type="button" title="${escapeHTML(metaCopy.confirm)}" aria-label="${escapeHTML(metaCopy.confirm)}" hidden><svg><use href="#i-check"/></svg></button>
          </span>
        </div>
        <div class="schedule-created-row">
          <span><b>${escapeHTML(metaCopy.created)}</b><time id="todoCreatedAt" datetime="${escapeHTML(item.createdAt)}">${escapeHTML(formatDateTimeSeconds(item.createdAt))}</time></span>
          <small>${escapeHTML(metaCopy.immutable)}</small>
        </div>
        <div class="schedule-display" id="scheduleDisplay">
          <span ${item.startAt ? '' : 'hidden'}><b>${escapeHTML(metaCopy.start)}</b><time id="scheduleStartValue" datetime="${escapeHTML(item.startAt || '')}">${escapeHTML(startLabel)}</time></span>
          <span ${item.dueAt ? '' : 'hidden'}><b>${escapeHTML(metaCopy.due)}</b><time id="scheduleDueValue" datetime="${escapeHTML(item.dueAt || '')}">${escapeHTML(dueLabel)}</time></span>
        </div>
        <div class="schedule-editor" id="scheduleEditor" hidden>
          <div class="schedule-editor-row"><label for="todoStartAt">${escapeHTML(metaCopy.start)}</label><button id="clearTodoStartAt" type="button">${escapeHTML(metaCopy.clear)}</button><input id="todoStartAt" type="datetime-local" step="1" value="${escapeHTML(dateTimeLocalValue(item.startAt))}" /></div>
          <div class="schedule-editor-row"><label for="todoDueAt">${escapeHTML(metaCopy.due)}</label><button id="clearTodoDueAt" type="button">${escapeHTML(metaCopy.clear)}</button><input id="todoDueAt" type="datetime-local" step="1" value="${escapeHTML(dateTimeLocalValue(item.dueAt))}" /></div>
        </div>
        <p class="schedule-warning" id="scheduleWarning" ${scheduleIncomplete ? '' : 'hidden'}>${escapeHTML(metaCopy.calendarHidden)}</p>
        <p class="meta-error" id="scheduleError" hidden>${escapeHTML(metaCopy.invalid)}</p>
      </div>
      ${subtaskScheduleField}
      ${checkinDurationField}
      <div class="meta-field priority-field"><label><svg><use href="#i-spark"/></svg>${t('priority')}</label><div class="priority-options">
        ${['high','medium','low'].map(value => `<button type="button" data-priority="${value}" class="${item.priority === value ? 'active' : ''}">${t(value)}</button>`).join('')}
      </div></div>
      ${classificationField(item)}
      ${itemQuickActionsField(item)}
    </div>`;
  }

  const rendererEditorTop = editorTop;
  editorTop = function editorTopWithItemMeta(item) {
    const copy = itemMetaText();
    const openLabel = item.type === 'todo' ? copy.open : copy.noteOpen;
    let top = rendererEditorTop(item).replace(/<button title="[^"]*"><svg><use href="#i-more"\/><\/svg><\/button>/, `<button id="itemMetaButton" type="button" title="${escapeHTML(openLabel)}" aria-label="${escapeHTML(openLabel)}" aria-controls="itemMetaPopover" aria-expanded="false"><svg><use href="#i-more"/></svg></button>`);
    if (item.type === 'note') {
      const exportStart = top.indexOf('<button id="exportNote"');
      const exportEnd = exportStart < 0 ? -1 : top.indexOf('</button>', exportStart) + '</button>'.length;
      if (exportEnd > 0) {
        const focusAction = `<button id="focusNoteEditor" type="button" title="${escapeHTML(t('focusMode'))}" aria-label="${escapeHTML(t('focusMode'))}" aria-pressed="false"><svg><use href="#i-focus"/></svg></button>`;
        top = `${top.slice(0, exportEnd)}${focusAction}${top.slice(exportEnd)}`;
      }
    }
    const closingIndex = top.lastIndexOf('</div>');
    if (closingIndex < 0) return top;
    return `${top.slice(0, closingIndex)}${itemMetaPopover(item)}${top.slice(closingIndex)}`;
  };

  noteEditor = function noteEditorWithMetaMenu(item) {
    const text = stripHTML(item.body);
    const toolButton = (attributes, icon, label, className = '') => `<button type="button"${className ? ` class="${className}"` : ''} ${attributes} title="${escapeHTML(label)}" aria-label="${escapeHTML(label)}"><svg><use href="#${icon}"/></svg><span class="note-tool-label">${escapeHTML(label)}</span></button>`;
    const toolbar = `<div class="note-toolbar" data-toolbar-position="${escapeHTML(uiSettings.noteToolbarPosition)}" aria-label="${t('format')}">
      <select class="note-block-format" id="noteBlockFormat" title="${t('paragraph')}" aria-label="${t('paragraph')}"><option value="p">${t('paragraph')}</option><option value="h1">${t('heading1')}</option><option value="h2">${t('heading2')}</option><option value="h3">${t('heading3')}</option></select>
      ${toolButton('data-command="bold"', 'i-bold', t('bold'))}
      ${toolButton('data-command="italic"', 'i-italic', t('italic'))}
      ${toolButton('data-command="strikeThrough"', 'i-strike', t('strike'))}
      ${toolButton('data-note-action="highlight"', 'i-highlight', t('highlight'))}
      ${toolButton('data-note-action="inline-code"', 'i-code', t('inlineCode'))}
      <span class="toolbar-divider"></span>
      ${toolButton('data-command="insertUnorderedList"', 'i-list', t('bulletList'))}
      ${toolButton('data-command="insertOrderedList"', 'i-ordered-list', t('numberedList'))}
      ${toolButton('data-note-action="task-list"', 'i-task-list', t('taskList'))}
      ${toolButton('data-command="formatBlock" data-value="blockquote"', 'i-quote', t('quote'))}
      ${toolButton('data-command="formatBlock" data-value="pre"', 'i-code-block', t('codeBlock'))}
      ${toolButton('data-command="insertHorizontalRule"', 'i-divider', t('horizontalRule'))}
      <span class="toolbar-divider"></span>
      ${toolButton('data-note-action="link"', 'i-link', t('link'))}
      ${toolButton('data-command="unlink"', 'i-unlink', t('unlink'))}
      <span class="toolbar-divider"></span>
      ${toolButton('data-command="undo"', 'i-undo', t('undo'))}
      ${toolButton('data-command="redo"', 'i-redo', t('redo'))}
      ${toolButton('data-note-action="toggle-markdown"', 'i-markdown', t('markdownSource'), 'markdown-mode-toggle')}
    </div>`;
    const toolbarAtTop = uiSettings.noteToolbarPosition === 'top';
    return `<article class="editor-wrap note-editor" data-editor-id="${escapeHTML(item.id)}">
      <header class="note-focus-header">
        <span class="note-focus-mark"><svg><use id="noteFocusModeIcon" href="#i-note"/></svg></span>
        <span><small id="noteFocusModeLabel">${escapeHTML(t('richText'))}</small><strong id="noteFocusTitle">${escapeHTML(item.title || t('untitledNote'))}</strong><time id="noteFocusUpdatedAt" datetime="${escapeHTML(item.updatedAt)}"><svg><use href="#i-clock"/></svg>${escapeHTML(t('modified'))} ${escapeHTML(formatDateTimeSeconds(item.updatedAt))}</time></span>
        <button id="exitFocusNoteEditor" type="button" title="${escapeHTML(t('focusModeExit'))}" aria-label="${escapeHTML(t('focusModeExit'))}"><svg><use href="#i-focus-exit"/></svg><span>${escapeHTML(t('focusModeExit'))}</span></button>
      </header>
      ${editorTop(item)}
      <textarea class="editor-title" id="editorTitle" rows="1" placeholder="${t('untitledNote')}">${escapeHTML(item.title)}</textarea>
      <div class="editor-subline note-date-line">
        <time id="noteCreatedAt" datetime="${escapeHTML(item.createdAt)}"><svg><use href="#i-calendar"/></svg>${t('created')} ${formatDateTimeSeconds(item.createdAt)}</time>
        <time id="noteUpdatedAt" datetime="${escapeHTML(item.updatedAt)}"><svg><use href="#i-clock"/></svg>${t('modified')} ${formatDateTimeSeconds(item.updatedAt)}</time>
      </div>
      ${linkedItemsSection(item)}
      ${toolbarAtTop ? toolbar : ''}
      <div class="note-body" id="noteBody" contenteditable="true" inputmode="text" spellcheck="true" autocapitalize="sentences" data-placeholder="${t('notePlaceholder')}">${item.body || ''}</div>
      <textarea class="note-markdown-source" id="noteMarkdownSource" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${t('markdownSource')}" hidden></textarea>
      <div class="note-footer"><span id="noteStats">${text.split(/\s+/).filter(Boolean).length} ${t('words')} ${text.length} ${t('chars')}</span><span id="noteFormatMode">Acta / Markdown-ready</span></div>
      ${toolbarAtTop ? '' : toolbar}
    </article>`;
  };

  // 打卡式待办的日期与连击统计：checkins 以本地日期为键，跨天/时区口径
  // 与 renderer.js 的 todayISO() 一致。streak 从今天（未打卡则从昨天）
  // 起往回数连续打卡的天数。
  const localDateKey = date => {
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date - offset).toISOString().slice(0, 10);
  };
  const checkinStats = item => {
    const checkins = item.checkins || {};
    const todayKey = localDateKey(new Date());
    let streak = 0;
    const cursor = new Date();
    if (!checkins[todayKey]) cursor.setDate(cursor.getDate() - 1);
    while (checkins[localDateKey(cursor)]) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
    const total = Object.keys(checkins).filter(key => checkins[key]).length;
    const week = [];
    for (let index = 6; index >= 0; index -= 1) {
      const day = new Date();
      day.setDate(day.getDate() - index);
      const key = localDateKey(day);
      week.push({ key, day, hit: Boolean(checkins[key]), today: index === 0 });
    }
    // 打卡持续：起始日 + 持续天数 = 结束日；持续为 0 表示不设期限。
    const startKey = item.startAt ? localDateKey(new Date(item.startAt)) : (item.createdAt ? localDateKey(new Date(item.createdAt)) : '');
    const duration = Math.max(0, Math.round(Number(item.checkinDuration) || 0));
    const endKey = duration > 0 && startKey ? checkinAddDays(startKey, duration - 1) : '';
    const expired = Boolean(endKey && todayKey > endKey);
    return { todayKey, todayDone: Boolean(checkins[todayKey]), streak, total, week, startKey, duration, endKey, expired };
  };

  // 打卡月历：year/month 为本地月份（1–12），返回完整月网格（周一起始、
  // 前后补位），每天带打卡状态 / 今天 / 起止范围标记。
  const checkinMonthGrid = (item, year, month) => {
    const checkins = item.checkins || {};
    const todayKey = localDateKey(new Date());
    const stats = checkinStats(item);
    const first = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const startWeekday = (first.getDay() + 6) % 7; // 周一 = 0
    const cells = [];
    for (let index = 0; index < startWeekday; index += 1) cells.push({ blank: true });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      cells.push({
        key, day,
        hit: Boolean(checkins[key]),
        today: key === todayKey,
        inRange: Boolean(stats.startKey && key >= stats.startKey && (!stats.endKey || key <= stats.endKey)),
        out: Boolean(stats.startKey && (key < stats.startKey || (stats.endKey && key > stats.endKey)))
      });
    }
    while (cells.length % 7) cells.push({ blank: true });
    return cells;
  };
  const checkinAddDays = (key, days) => {
    const date = new Date(`${key}T12:00:00`);
    date.setDate(date.getDate() + days);
    return localDateKey(date);
  };

  todoEditor = function enhancedTodoEditor(item) {
    const tasks = item.tasks || [];
    const completed = tasks.filter(task => task.done).length;
    const progress = tasks.length ? Math.round(completed / tasks.length * 100) : (isTodoComplete(item) ? 100 : 0);
    const metaCopy = todoMetaText();
    const startLabel = item.startAt ? formatDateTimeSeconds(item.startAt) : metaCopy.notSet;
    const dueLabel = item.dueAt ? formatDateTimeSeconds(item.dueAt) : metaCopy.notSet;
    const ordered = item.taskOrder === 'ordered';
    // 无序模式把已完成子任务沉到列表末尾的折叠分组里（taskRowHTML 同时
    // 服务活跃区与该分组）；有序模式保持编号原位布局不变。分组内按完成
    // 时间排序，方向由设置（subtaskDoneSort）控制，分组头最右侧可切换。
    const doneTasks = tasks.filter(task => task.done);
    const doneDirection = uiSettings.subtaskDoneSort === 'desc' ? -1 : 1;
    const sortedDoneTasks = [...doneTasks].sort((a, b) =>
      String(a.completedAt || '').localeCompare(String(b.completedAt || '')) * doneDirection);
    // 子待办行的时间列：排了期显示紧凑区间 pill（逾期未完成为红色信号），
    // 未排期是时钟图标按钮（悬停 / 聚焦行时才现身，与移动按钮同一克制
    // 口径）。点击都在行内展开开始 / 截止输入面板（grid 第二行跨全列）。
    const taskScheduleCellHTML = task => {
      const scheduled = taskIsScheduled(task);
      const toggleTitle = `${metaCopy.taskSchedule}${task.text ? ` · ${task.text}` : ''}`;
      return `<span class="task-schedule">
            <button class="task-schedule-toggle${scheduled ? ' has-time' : ''}${taskScheduleOverdue(task) ? ' is-overdue' : ''}" type="button" title="${escapeHTML(toggleTitle)}" aria-label="${escapeHTML(toggleTitle)}" aria-expanded="false">${scheduled ? `<time>${escapeHTML(calendarTodoTime(task))}</time>` : '<svg><use href="#i-clock"/></svg>'}</button>
          </span>
          <div class="task-schedule-panel" hidden>
            <div class="schedule-editor-row"><label for="taskScheduleStart-${escapeHTML(task.id)}">${escapeHTML(metaCopy.startShort)}</label><button type="button" data-task-schedule-clear="start">${escapeHTML(metaCopy.clear)}</button><input id="taskScheduleStart-${escapeHTML(task.id)}" data-task-schedule-input="start" type="datetime-local" step="1" value=""/></div>
            <div class="schedule-editor-row"><label for="taskScheduleDue-${escapeHTML(task.id)}">${escapeHTML(metaCopy.dueShort)}</label><button type="button" data-task-schedule-clear="due">${escapeHTML(metaCopy.clear)}</button><input id="taskScheduleDue-${escapeHTML(task.id)}" data-task-schedule-input="due" type="datetime-local" step="1" value=""/></div>
            <p class="meta-error" hidden>${escapeHTML(metaCopy.invalid)}</p>
            <div class="task-schedule-actions"><button class="task-schedule-confirm" type="button" title="${escapeHTML(metaCopy.confirm)}" aria-label="${escapeHTML(metaCopy.confirm)}"><svg><use href="#i-check"/></svg></button></div>
          </div>`;
    };
    const taskRowHTML = (task, index) => `<div class="task-row${ordered ? ' is-ordered' : ''} ${task.done ? 'done' : ''}" data-task-id="${escapeHTML(task.id)}" style="animation-delay:${index * 35}ms">
          <i class="task-done-date"${task.done && task.completedAt && uiSettings.subtaskCompletedDates !== false ? ` data-time="${escapeHTML(task.completedAt)}">${escapeHTML(formatMonthDay(task.completedAt))}</i>` : ' aria-hidden="true"></i>'}
          ${ordered ? `<i class="task-order-index" title="${escapeHTML(t('taskDragHint'))}" aria-hidden="true">${index + 1}</i>` : ''}
          <button class="task-check"><svg><use href="#i-check"/></svg></button>
          <div class="task-text" contenteditable="true" inputmode="text" spellcheck="true" autocapitalize="sentences" data-placeholder="${t('taskPlaceholder')}">${escapeHTML(task.text)}</div>
          ${ordered ? `<span class="task-move"><button class="move-task-up" type="button" title="${escapeHTML(t('taskMoveUp'))}" aria-label="${escapeHTML(t('taskMoveUp'))}"><svg><use href="#i-chevron"/></svg></button><button class="move-task-down" type="button" title="${escapeHTML(t('taskMoveDown'))}" aria-label="${escapeHTML(t('taskMoveDown'))}"><svg><use href="#i-chevron"/></svg></button></span>` : ''}
          ${taskScheduleCellHTML(task)}
          <span class="remove-task-zone">
            <button class="remove-task" type="button"><svg><use href="#i-close"/></svg></button>
            <span class="remove-task-confirm" hidden>
              <button class="confirm-remove-task" type="button" title="${escapeHTML(t('confirm'))}" aria-label="${escapeHTML(t('confirm'))}"><svg><use href="#i-check"/></svg></button>
              <button class="cancel-remove-task" type="button" title="${escapeHTML(t('cancel'))}" aria-label="${escapeHTML(t('cancel'))}"><svg><use href="#i-close"/></svg></button>
            </span>
          </span>
        </div>`;
    if (item.checkin) {
      const stats = checkinStats(item);
      return `<article class="editor-wrap todo-editor checkin-editor" data-editor-id="${escapeHTML(item.id)}">
      ${editorTop(item)}
      <textarea class="editor-title" id="editorTitle" rows="1" placeholder="${t('untitledTodo')}">${escapeHTML(item.title)}</textarea>
      <div class="editor-subline todo-time-line" aria-label="${escapeHTML(metaCopy.schedule)}">
        <time id="todoCreatedAtSummary" datetime="${escapeHTML(item.createdAt)}"><svg><use href="#i-calendar"/></svg><b>${escapeHTML(metaCopy.created)}</b><span>${escapeHTML(formatDateTimeSeconds(item.createdAt))}</span></time>
        <time id="todoStartAtSummary" datetime="${escapeHTML(item.startAt || '')}" ${item.startAt ? '' : 'hidden'}><svg><use href="#i-clock"/></svg><b>${escapeHTML(metaCopy.start)}</b><span>${escapeHTML(startLabel)}</span></time>
        <time id="todoDueAtSummary" datetime="${escapeHTML(item.dueAt || '')}" ${item.dueAt ? '' : 'hidden'}><svg><use href="#i-clock"/></svg><b>${escapeHTML(metaCopy.due)}</b><span>${escapeHTML(dueLabel)}</span></time>
        <button class="checkin-schedule-edit" id="checkinScheduleEdit" type="button" title="${escapeHTML(metaCopy.edit)}" aria-label="${escapeHTML(metaCopy.edit)}"><svg><use href="#i-edit"/></svg><span>${escapeHTML(item.startAt && item.dueAt ? metaCopy.edit : metaCopy.schedule)}</span></button>
      </div>
      ${linkedItemsSection(item)}
      <section class="checkin-section" aria-label="${escapeHTML(t('checkinTodo'))}">
        <div class="checkin-main">
          <button class="checkin-button${stats.todayDone ? ' done' : ''}" id="checkinToggle" type="button" aria-pressed="${stats.todayDone}" ${stats.expired ? 'disabled' : ''} title="${stats.todayDone ? escapeHTML(t('checkinUndo')) : escapeHTML(t('checkinToday'))}"><svg><use href="#i-check"/></svg></button>
          <div class="checkin-summary">
            <b>${escapeHTML(stats.expired ? t('checkinExpiredDone') : (stats.todayDone ? t('checkinDone') : t('checkinTodoYet')))}</b>
            <span>${escapeHTML(t('checkinStreak'))} <em>${stats.streak}</em> ${escapeHTML(t('checkinDays'))} ${escapeHTML(t('checkinTotal'))} ${stats.total} ${escapeHTML(t('checkinDays'))}${stats.duration > 0 ? ` ${escapeHTML(t('checkinDurationLabel', Math.min(stats.total, stats.duration)))} / ${stats.duration} ${escapeHTML(t('checkinDays'))}` : ''}</span>
          </div>
        </div>
        <div class="checkin-week" role="img" aria-label="${escapeHTML(t('checkinRecent'))}">
          ${stats.week.map(entry => `<i class="${entry.hit ? 'hit' : ''}${entry.today ? ' today' : ''}" title="${escapeHTML(entry.key)}">${entry.day.getDate()}</i>`).join('')}
        </div>
        <div class="checkin-calendar" id="checkinCalendar">
          <div class="checkin-calendar-head">
            <button type="button" id="checkinCalendarPrev" class="is-prev" title="${escapeHTML(t('previousMonth'))}" aria-label="${escapeHTML(t('previousMonth'))}"><svg><use href="#i-chevron"/></svg></button>
            <b id="checkinCalendarTitle"></b>
            <button type="button" id="checkinCalendarNext" title="${escapeHTML(t('nextMonth'))}" aria-label="${escapeHTML(t('nextMonth'))}"><svg><use href="#i-chevron"/></svg></button>
          </div>
          <div class="checkin-calendar-weekdays" aria-hidden="true">${['一','二','三','四','五','六','日'].map(day => `<i>${day}</i>`).join('')}</div>
          <div class="checkin-calendar-grid" id="checkinCalendarGrid"></div>
        </div>
      </section>
      <section class="note-block"><h2>${t('description')}</h2><div class="todo-notes" id="todoNotes" contenteditable="true" inputmode="text" spellcheck="true" autocapitalize="sentences" data-placeholder="${t('descriptionPlaceholder')}">${escapeHTML(item.notes || '').replace(/\n/g, '<br>')}</div></section>
    </article>`;
    }
    return `<article class="editor-wrap todo-editor${ordered ? ' ordered-tasks' : ''}" data-editor-id="${escapeHTML(item.id)}">
      ${editorTop(item)}
      <textarea class="editor-title" id="editorTitle" rows="1" placeholder="${t('untitledTodo')}">${escapeHTML(item.title)}</textarea>
      <div class="editor-subline todo-time-line" aria-label="${escapeHTML(metaCopy.schedule)}">
        <time id="todoCreatedAtSummary" datetime="${escapeHTML(item.createdAt)}"><svg><use href="#i-calendar"/></svg><b>${escapeHTML(metaCopy.created)}</b><span>${escapeHTML(formatDateTimeSeconds(item.createdAt))}</span></time>
        <time id="todoStartAtSummary" datetime="${escapeHTML(item.startAt || '')}" ${item.startAt ? '' : 'hidden'}><svg><use href="#i-clock"/></svg><b>${escapeHTML(metaCopy.start)}</b><span>${escapeHTML(startLabel)}</span></time>
        <time id="todoDueAtSummary" datetime="${escapeHTML(item.dueAt || '')}" ${item.dueAt ? '' : 'hidden'}><svg><use href="#i-clock"/></svg><b>${escapeHTML(metaCopy.due)}</b><span>${escapeHTML(dueLabel)}</span></time>
      </div>
      ${linkedItemsSection(item)}
      <div class="progress-head"><h2>${t('progress')}</h2><span>${completed} / ${tasks.length} ${progress}% ${t('done')}</span><span class="task-head-tools"><button class="task-tool-button" id="exportTasks" type="button" title="${escapeHTML(t('exportTasks'))}" aria-label="${escapeHTML(t('exportTasks'))}"><svg><use href="#i-upload"/></svg></button><button class="task-tool-button" id="bulkAddTask" type="button" title="${escapeHTML(t('bulkAddTask'))}" aria-label="${escapeHTML(t('bulkAddTask'))}"><svg><use href="#i-lightning"/></svg></button><button class="task-order-toggle${ordered ? ' active' : ''}" id="taskOrderToggle" type="button" aria-pressed="${ordered}" title="${escapeHTML(t('taskOrderHint'))}" aria-label="${escapeHTML(t('taskOrderHint'))}"><svg><use href="#i-ordered-list"/></svg></button></span></div>
      <div class="progress-track"><i style="width:${progress}%"></i></div>
      <div class="task-list" id="taskList">
        ${ordered
          ? tasks.map((task, index) => taskRowHTML(task, index)).join('')
          : tasks.filter(task => !task.done).map((task, index) => taskRowHTML(task, index)).join('')
            + (doneTasks.length ? `<div class="task-done-section" id="taskDoneSection">
          <div class="task-done-head">
            <button type="button" class="task-done-toggle" id="taskDoneToggle" aria-expanded="false" title="${escapeHTML(t('done'))}"><svg aria-hidden="true"><use href="#i-chevron"/></svg><span>${escapeHTML(t('done'))} ${doneTasks.length}</span></button>
            <button type="button" class="task-done-sort${doneDirection < 0 ? ' is-desc' : ''}" id="taskDoneSort" aria-pressed="${doneDirection < 0}" title="${escapeHTML(t('taskDoneSortHint'))}" aria-label="${escapeHTML(t('taskDoneSortHint'))}"><svg aria-hidden="true"><use href="#i-sort"/></svg></button>
          </div>
          <div class="task-done-group" id="taskDoneGroup" hidden>${sortedDoneTasks.map((task, index) => taskRowHTML(task, index)).join('')}</div>
        </div>` : '')}
      </div>
      <button class="add-task" id="addTask"><span><svg><use href="#i-plus"/></svg></span>${t('addTask')}</button>
      <section class="note-block"><h2>${t('description')}</h2><div class="todo-notes" id="todoNotes" contenteditable="true" inputmode="text" spellcheck="true" autocapitalize="sentences" data-placeholder="${t('descriptionPlaceholder')}">${escapeHTML(item.notes || '').replace(/\n/g, '<br>')}</div></section>
    </article>`;
  };

  bindTodoEditor = function bindEnhancedTodoEditor(item) {
    const editSchedule = byId('editSchedule');
    const confirmSchedule = byId('confirmSchedule');
    const scheduleDisplay = byId('scheduleDisplay');
    const scheduleEditor = byId('scheduleEditor');
    const scheduleError = byId('scheduleError');
    const scheduleWarning = byId('scheduleWarning');
    const startInput = byId('todoStartAt');
    const dueInput = byId('todoDueAt');
    const metaCopy = todoMetaText();
    // 子待办排期的两处入口（行内 pill / 属性面板行）互为镜像，但谁都不
    // 重建编辑器：确认后按 taskId 就地同步另一处的显示，避免读到旧值。
    const syncTaskScheduleViews = taskId => {
      const task = (item.tasks || []).find(entry => entry.id === taskId);
      if (!task) return;
      const toggle = document.querySelector(`.task-row[data-task-id="${CSS.escape(taskId)}"] .task-schedule-toggle`);
      if (toggle) {
        const scheduled = taskIsScheduled(task);
        toggle.classList.toggle('has-time', scheduled);
        toggle.classList.toggle('is-overdue', taskScheduleOverdue(task));
        toggle.innerHTML = scheduled ? `<time>${escapeHTML(calendarTodoTime(task))}</time>` : '<svg><use href="#i-clock"/></svg>';
      }
      const valueEl = document.querySelector(`.subtask-schedule-row[data-subtask-schedule="${CSS.escape(taskId)}"] .subtask-schedule-value`);
      if (valueEl) {
        valueEl.textContent = taskScheduleValue(task);
        valueEl.classList.toggle('is-empty', !taskScheduleHasValue(task));
      }
    };

    const syncScheduleWarning = () => {
      scheduleWarning.hidden = Boolean(startInput.value && dueInput.value);
      dueInput.min = startInput.value || '';
    };
    const setScheduleEditing = editing => {
      editSchedule.hidden = editing;
      confirmSchedule.hidden = !editing;
      scheduleDisplay.hidden = editing;
      scheduleEditor.hidden = !editing;
      scheduleError.hidden = true;
      editSchedule.setAttribute('aria-expanded', String(editing));
      if (editing) requestAnimationFrame(() => startInput.focus());
    };

    editSchedule.addEventListener('click', () => {
      startInput.value = dateTimeLocalValue(item.startAt);
      dueInput.value = dateTimeLocalValue(item.dueAt);
      syncScheduleWarning();
      setScheduleEditing(true);
    });

    const clearScheduleInput = input => {
      input.value = '';
      scheduleError.hidden = true;
      syncScheduleWarning();
      input.focus();
    };
    byId('clearTodoStartAt').addEventListener('click', () => clearScheduleInput(startInput));
    byId('clearTodoDueAt').addEventListener('click', () => clearScheduleInput(dueInput));
    [startInput, dueInput].forEach(input => input.addEventListener('input', () => {
      scheduleError.hidden = true;
      syncScheduleWarning();
    }));

    confirmSchedule.addEventListener('click', () => {
      const nextStartAt = dateTimeLocalISO(startInput.value);
      const nextDueAt = dateTimeLocalISO(dueInput.value);
      if ((startInput.value && !nextStartAt) || (dueInput.value && !nextDueAt) || (nextStartAt && nextDueAt && nextDueAt <= nextStartAt)) {
        scheduleError.hidden = false;
        return;
      }
      item.startAt = nextStartAt;
      item.dueAt = nextDueAt;
      delete item.due;
      delete item.dueTime;
      delete item.durationMinutes;
      const startValue = byId('scheduleStartValue');
      const dueValue = byId('scheduleDueValue');
      const syncDisplayValue = (timeEl, value) => {
        if (!timeEl) return;
        timeEl.dateTime = value || '';
        timeEl.textContent = value ? formatDateTimeSeconds(value) : metaCopy.notSet;
        timeEl.parentElement?.toggleAttribute('hidden', !value);
      };
      syncDisplayValue(startValue, item.startAt);
      syncDisplayValue(dueValue, item.dueAt);
      const syncSummaryTime = (id, value) => {
        const summary = byId(id);
        if (!summary) return;
        summary.dateTime = value || '';
        summary.querySelector('span').textContent = value ? formatDateTimeSeconds(value) : metaCopy.notSet;
        summary.toggleAttribute('hidden', !value);
      };
      syncSummaryTime('todoStartAtSummary', item.startAt);
      syncSummaryTime('todoDueAtSummary', item.dueAt);
      scheduleWarning.hidden = Boolean(item.startAt && item.dueAt);
      touchItem(item);
      renderList();
      renderSidebar();
      setScheduleEditing(false);
    });

    [startInput, dueInput].forEach(input => input.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); confirmSchedule.click(); }
      if (event.key === 'Escape') { event.preventDefault(); setScheduleEditing(false); }
    }));

    // —— 属性面板里的「子待办时间」：每条子待办独立展开 / 确认，确认 ——
    // —— 后就地更新行内显示并刷新列表（日历）。打卡待办没有该区块。 ——
    $$('.subtask-schedule-row').forEach(rowEl => {
      const task = (item.tasks || []).find(entry => entry.id === rowEl.dataset.subtaskSchedule);
      if (!task) return;
      const toggle = $('.subtask-schedule-toggle', rowEl);
      const editor = $('.subtask-schedule-editor', rowEl);
      const valueEl = $('.subtask-schedule-value', rowEl);
      const startInput2 = $('[data-subtask-schedule-input="start"]', rowEl);
      const dueInput2 = $('[data-subtask-schedule-input="due"]', rowEl);
      const errorEl = $('.meta-error', rowEl);
      const syncRow = () => {
        valueEl.textContent = taskScheduleValue(task);
        valueEl.classList.toggle('is-empty', !taskScheduleHasValue(task));
      };
      const setRowEditing = open => {
        editor.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? metaCopy.collapse : metaCopy.edit;
        if (open) {
          startInput2.value = dateTimeLocalValue(task.startAt);
          dueInput2.value = dateTimeLocalValue(task.dueAt);
          dueInput2.min = startInput2.value || '';
          errorEl.hidden = true;
          requestAnimationFrame(() => startInput2.focus());
        }
      };
      toggle.addEventListener('click', () => setRowEditing(editor.hidden));
      const clearSubtaskInput = input => {
        input.value = '';
        errorEl.hidden = true;
        dueInput2.min = startInput2.value || '';
        input.focus();
      };
      $('[data-subtask-schedule-clear="start"]', rowEl).addEventListener('click', () => clearSubtaskInput(startInput2));
      $('[data-subtask-schedule-clear="due"]', rowEl).addEventListener('click', () => clearSubtaskInput(dueInput2));
      const confirmSubtaskSchedule = () => {
        const nextStart = dateTimeLocalISO(startInput2.value);
        const nextDue = dateTimeLocalISO(dueInput2.value);
        if ((startInput2.value && !nextStart) || (dueInput2.value && !nextDue) || (nextStart && nextDue && nextDue <= nextStart)) {
          errorEl.hidden = false;
          return;
        }
        if (nextStart) task.startAt = nextStart; else delete task.startAt;
        if (nextDue) task.dueAt = nextDue; else delete task.dueAt;
        touchItem(item);
        syncRow();
        syncTaskScheduleViews(task.id);
        setRowEditing(false);
        renderList();
        renderSidebar();
      };
      $('.subtask-schedule-confirm', rowEl).addEventListener('click', confirmSubtaskSchedule);
      [startInput2, dueInput2].forEach(input => {
        input.addEventListener('input', () => {
          errorEl.hidden = true;
          dueInput2.min = startInput2.value || '';
        });
        input.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); confirmSubtaskSchedule(); }
          if (event.key === 'Escape') { event.preventDefault(); setRowEditing(false); }
        });
      });
    });

    $$('.priority-options button').forEach(button => button.addEventListener('click', () => {
      item.priority = button.dataset.priority;
      touchItem(item);
      $$('.priority-options button').forEach(entry => entry.classList.toggle('active', entry === button));
      renderList();
    }));

    if (item.checkin) {
      // 打卡持续天数：0 = 不设期限；改动即重排开始 / 截止（开始日保持
      // 原值，截止 = 开始 + 持续 - 1），清零时清除排期。
      const durationInput = byId('checkinDurationInput');
      durationInput?.addEventListener('change', () => {
        const value = Math.max(0, Math.min(3650, Math.round(Number(durationInput.value) || 0)));
        durationInput.value = value;
        item.checkinDuration = value;
        if (value > 0) {
          const start = item.startAt ? new Date(item.startAt) : new Date();
          if (!item.startAt) item.startAt = start.toISOString();
          const due = new Date(start);
          due.setDate(due.getDate() + value - 1);
          due.setHours(23, 59, 59, 0);
          item.dueAt = due.toISOString();
        } else {
          delete item.startAt;
          delete item.dueAt;
        }
        if (item.completed && !checkinStats(item).expired) delete item.completed;
        touchItem(item);
        renderEditor(); renderList();
      });

      // —— 打卡月历（完整日历）：默认当前月，可前后翻页 ——
      let calendarCursor = new Date();
      const renderCheckinCalendar = () => {
        const grid = byId('checkinCalendarGrid');
        const title = byId('checkinCalendarTitle');
        if (!grid || !title) return;
        const year = calendarCursor.getFullYear();
        const month = calendarCursor.getMonth() + 1;
        title.textContent = `${year}年${month}月`;
        grid.innerHTML = checkinMonthGrid(item, year, month).map(cell => cell.blank
          ? '<i class="is-blank"></i>'
          : `<i class="${cell.hit ? 'hit' : ''}${cell.today ? ' today' : ''}${cell.inRange ? '' : ' out'}" title="${escapeHTML(cell.key)}">${cell.day}</i>`).join('');
      };
      byId('checkinCalendarPrev')?.addEventListener('click', () => { calendarCursor.setMonth(calendarCursor.getMonth() - 1); renderCheckinCalendar(); });
      byId('checkinCalendarNext')?.addEventListener('click', () => { calendarCursor.setMonth(calendarCursor.getMonth() + 1); renderCheckinCalendar(); });
      renderCheckinCalendar();

      // 打卡持续结束：超过截止时间的打卡待办默认完成——首次打开编辑器
      // 时把 completed 落盘（保留全部打卡记录，重开即撤销）。
      const statsForExpiry = checkinStats(item);
      if (statsForExpiry.expired && !item.completed) {
        item.completed = true;
        item.completedAt = new Date().toISOString();
        touchItem(item);
        renderList();
      }

      byId('checkinScheduleEdit').addEventListener('click', event => {
        // 阻止本次点击继续冒泡：document 上的「面板外点击」监听会把
        // 刚由 metaButton.click() 打开的属性面板立即误判关闭。
        event.stopPropagation();
        const metaButton = byId('itemMetaButton');
        if (metaButton && !metaButton.classList.contains('is-open')) metaButton.click();
      });
      byId('checkinToggle').addEventListener('click', event => {
        const button = event.currentTarget;
        const checkins = item.checkins || (item.checkins = {});
        const undo = Boolean(checkins[localDateKey(new Date())]);
        const snapshotBefore = JSON.parse(JSON.stringify(item));
        if (undo) delete checkins[localDateKey(new Date())];
        else checkins[localDateKey(new Date())] = true;
        logHistory(undo ? 'checkin-undo' : 'checkin', item.title || t('checkinTodo'), item.id, snapshotBefore);
        touchItem(item);
        showTodoBurst(button, undo);
        renderEditor(); renderList();
      });
    } else {
      const ordered = item.taskOrder === 'ordered';
      const moveTask = (taskId, direction) => {
        const index = item.tasks.findIndex(entry => entry.id === taskId);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= item.tasks.length) return;
        const [entry] = item.tasks.splice(index, 1);
        item.tasks.splice(target, 0, entry);
        touchItem(item);
        renderEditor(); renderList();
        const rows = $$('.task-row');
        rows[target]?.classList.add('is-new');
      };
      byId('taskOrderToggle').addEventListener('click', () => {
        item.taskOrder = ordered ? 'unordered' : 'ordered';
        touchItem(item);
        renderEditor(); renderList();
      });
      // —— 子待办之间的键盘导航 ——
      // ↑/↓ 在子待办行之间移动焦点，落点光标停在文本末尾。多行子任务
      // （Shift+Enter 换行）内仍先用方向键在行内移动，只有光标已到达
      // 第一行/最后一行才跳出行——键盘顺序与视觉顺序一致，不跳过折叠组。
      const caretOnEdgeLine = (element, edge) => {
        if (!element.textContent) return true; // 空行视为首末行，可直接跳出。
        const selection = getSelection();
        if (!selection || !selection.rangeCount) return true;
        const range = selection.getRangeAt(0);
        if (!range.collapsed) return false;
        const rects = range.getClientRects();
        if (!rects.length) return true;
        const caret = rects[0];
        const textRect = element.getBoundingClientRect();
        const lineHeight = caret.height || parseFloat(getComputedStyle(element).lineHeight) || 16;
        return edge === 'first'
          ? caret.top - textRect.top < lineHeight * 0.6
          : textRect.bottom - caret.bottom < lineHeight * 0.6;
      };
      const moveTaskFocus = (currentRow, step, event) => {
        const rows = $$('.task-row');
        const target = rows[rows.indexOf(currentRow) + step];
        const targetText = target ? $('.task-text', target) : null;
        if (!targetText) return false;
        targetText.focus();
        const range = document.createRange();
        range.selectNodeContents(targetText);
        range.collapse(false); // 光标定位到待办的最后一个字符之后。
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        event.preventDefault();
        return true;
      };
      const taskRows = $$('.task-row');
      taskRows.forEach(row => {
        const task = item.tasks.find(entry => entry.id === row.dataset.taskId);
        $('.task-check', row).addEventListener('click', () => {
          const snapshotBefore = JSON.parse(JSON.stringify(item));
          task.done = !task.done;
          if (task.done) task.completedAt = new Date().toISOString();
          else delete task.completedAt;
          // 有序模式勾选某一步：此前所有未勾选的步骤一并完成（各记各自
          // 的完成时刻），已勾选的保持原样不覆写；撤回只撤当前这一步。
          if (ordered && task.done) {
            const taskIndex = item.tasks.indexOf(task);
            item.tasks.forEach((entry, entryIndex) => {
              if (entryIndex >= taskIndex || entry.done) return;
              entry.done = true;
              entry.completedAt = new Date().toISOString();
              logHistory('subtask-completed', item.title || t('untitledTodo'), item.id, snapshotBefore);
              const earlierRow = taskRows[entryIndex];
              earlierRow?.classList.add('done');
              const earlierDate = earlierRow?.querySelector('.task-done-date');
              if (earlierDate) {
                earlierDate.dataset.time = entry.completedAt;
                earlierDate.textContent = formatMonthDay(entry.completedAt);
              }
            });
          }
          item.completed = (item.tasks || []).length > 0 && item.tasks.every(entry => entry.done);
          // 勾选/撤回的过渡完全交给 CSS（grid 模板平移、日期淡入、勾选
          // 弹出）：不重建编辑器，快速撤回时过渡从当前插值状态连续反向，
          // 而不是被重建瞬跳到终态。进度数字、进度条与列表卡片就地更新。
          row.classList.toggle('done', task.done);
          // 完成 / 撤回会改变逾期信号的成立条件，时间 pill 就地跟进。
          $('.task-schedule-toggle', row)?.classList.toggle('is-overdue', taskScheduleOverdue(task));
          // 就地同步日期元素：勾选时写入 mm/dd 与原始时刻（编辑器不再
          // 重建，模板不会重渲染，必须在展开的占位列里填上内容）；撤回
          // 时保留文本，让它随列收合与透明度一起淡出即可。
          const dateEl = row.querySelector('.task-done-date');
          if (dateEl && task.done && task.completedAt && uiSettings.subtaskCompletedDates !== false) {
            dateEl.dataset.time = task.completedAt;
            dateEl.textContent = formatMonthDay(task.completedAt);
          }
          if (task.done) logHistory('subtask-completed', item.title || t('untitledTodo'), item.id, snapshotBefore);
          else logHistory('subtask-reopened', item.title || t('untitledTodo'), item.id, snapshotBefore);
          row.classList.remove('task-toggle-motion');
          requestAnimationFrame(() => row.classList.add('task-toggle-motion'));
          touchItem(item);
          const editor = document.querySelector(`.editor-wrap[data-editor-id="${CSS.escape(item.id)}"]`);
          const tasks = item.tasks || [];
          const doneCount = tasks.filter(entry => entry.done).length;
          const progress = tasks.length ? Math.round(doneCount / tasks.length * 100) : (item.completed ? 100 : 0);
          const progressLabel = editor?.querySelector('.progress-head span');
          if (progressLabel) progressLabel.textContent = `${doneCount} / ${tasks.length} ${progress}% ${t('done')}`;
          const progressBar = editor?.querySelector('.progress-track i');
          if (progressBar) progressBar.style.width = `${progress}%`;
          // 撤回时取消在飞的置底淡出/滑入，避免 fill 透明度把行钉在隐形态。
          if (!task.done && row.__fadeAnimation) { row.__fadeAnimation.cancel(); row.__fadeAnimation = null; }
          // 「已完成 N」计数在勾选瞬间就同步（移入折叠分组是延迟后的
          // 观感收尾，计数不必等它）。
          const doneSectionNow = byId('taskDoneSection');
          const toggleNow = byId('taskDoneToggle');
          if (doneSectionNow && toggleNow) {
            toggleNow.hidden = doneCount === 0;
            doneSectionNow.hidden = doneCount === 0;
            toggleNow.querySelector('span').textContent = `${t('done')} ${doneCount}`;
          }
          updateCard(item);
          renderList();
          renderSidebar();
          // 无序模式：勾选后行原地停留（与列表的已完成待办共用同一套
          // 延迟偏好），延迟结束按折叠分组的状态收尾——分组展开时完成行
          // 与上方腾位的行从原位 FLIP 滑入，分组折叠时行淡出后移入；撤回
          // 时移出分组并复位在飞动画。移动的是同一节点，事件绑定保持有效。
          // 快速连点以最后一次状态为准；首次完成时分组尚未渲染，淡出后
          // 重建编辑器生成折叠分组（重建会把完成行归位，无需逐行搬移）。
          if (!ordered) {
            clearTimeout(row.__taskMoveTimer);
            const animateSink = uiSettings.completedTodoSink !== false && !reduceWindowMotion();
            const sinkDelay = animateSink ? Math.round((Number(uiSettings.completedTodoSinkDelay) || 1) * 1000) : 620;
            const fadeRowOut = () => {
              row.__fadeAnimation = row.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-out', fill: 'forwards' });
            };
            const syncToggleCount = () => {
              const sectionNow = byId('taskDoneSection');
              const toggleNow = byId('taskDoneToggle');
              if (!sectionNow || !toggleNow) return;
              const doneCountNow = item.tasks.filter(entry => entry.done).length;
              toggleNow.hidden = doneCountNow === 0;
              sectionNow.hidden = doneCountNow === 0;
              toggleNow.querySelector('span').textContent = `${t('done')} ${doneCountNow}`;
            };
            const moveWithFlip = move => {
              const rows = animateSink ? [...byId('taskList').querySelectorAll('.task-row')] : [];
              const previousRects = new Map(rows.map(entry => [entry, entry.getBoundingClientRect()]));
              move();
              rows.forEach(entry => {
                const previous = previousRects.get(entry);
                if (!previous) return;
                const current = entry.getBoundingClientRect();
                // rect 差是视觉位移，animate 的 transform 是布局值。
                const dx = (previous.left - current.left) / actaZoom();
                const dy = (previous.top - current.top) / actaZoom();
                if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
                try { entry.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 480, easing: 'cubic-bezier(.16, 1, .3, 1)' }); } catch { /* 动画失败不影响落位 */ }
              });
            };
            row.__taskMoveTimer = setTimeout(() => {
              if (!row.isConnected) return;
              const doneSection = byId('taskDoneSection');
              const doneGroupEl = byId('taskDoneGroup');
              const toggleEl = byId('taskDoneToggle');
              if (task.done && !doneSection) {
                if (!animateSink) { renderEditor(); return; }
                fadeRowOut();
                setTimeout(() => {
                  if (!task.done || !row.isConnected) return;
                  row.__fadeAnimation = null;
                  renderEditor();
                }, 260);
                return;
              }
              if (!doneSection || !doneGroupEl || !toggleEl) return;
              if (task.done) {
                if (doneGroupEl.hidden) {
                  // 折叠态：行淡出后移入分组，其后腾位的行平滑补位，观感
                  // 与列表的收集箱收尾一致。
                  if (!animateSink) {
                    doneGroupEl.appendChild(row);
                    syncToggleCount();
                    return;
                  }
                  fadeRowOut();
                  setTimeout(() => {
                    if (!task.done || !row.isConnected) return;
                    const group = byId('taskDoneGroup');
                    if (!group) return;
                    moveWithFlip(() => group.appendChild(row));
                    row.__fadeAnimation = null;
                    row.getAnimations().forEach(animation => animation.cancel());
                    syncToggleCount();
                  }, 260);
                  return;
                }
                // 展开态：完成行从原位平滑滑入分组，用户展开的状态保持。
                moveWithFlip(() => doneGroupEl.appendChild(row));
                syncToggleCount();
              } else if (doneGroupEl.contains(row)) {
                row.__fadeAnimation = null;
                moveWithFlip(() => doneSection.parentNode.insertBefore(row, doneSection));
                syncToggleCount();
              }
            }, sinkDelay);
          }
        });
        $('.task-text', row).addEventListener('input', event => {
          // innerText (unlike textContent) keeps the line breaks the user
          // typed with Shift+Enter; trailing breaks are editor artifacts.
          task.text = event.target.innerText.replace(/\r/g, '').replace(/\n+$/, '');
          touchItem(item); updateCard(item);
        });
        $('.task-text', row).addEventListener('keydown', event => {
          if (isImeComposing(event)) return;
          // Shift+Enter 在行内换行；Enter 直接新增下一条子任务。
          if (event.shiftKey && event.key === 'Enter') {
            event.preventDefault();
            document.execCommand('insertLineBreak');
            return;
          }
          if (event.key === 'Enter') { event.preventDefault(); addTask(item); return; }
          const textEl = $('.task-text', row);
          if (event.key === 'ArrowUp' && caretOnEdgeLine(textEl, 'first')) moveTaskFocus(row, -1, event);
          else if (event.key === 'ArrowDown' && caretOnEdgeLine(textEl, 'last')) moveTaskFocus(row, 1, event);
        });
        if (ordered) {
          $('.move-task-up', row).addEventListener('click', () => moveTask(task.id, -1));
          $('.move-task-down', row).addEventListener('click', () => moveTask(task.id, 1));
        }
        // —— 子待办行内排期：pill / 时钟按钮展开行内面板，确认就地把 ——
        // —— 时间写回 task 并同步按钮外观；校验与父级排期同一口径。 ——
        const scheduleToggle = $('.task-schedule-toggle', row);
        const schedulePanel = $('.task-schedule-panel', row);
        if (scheduleToggle && schedulePanel) {
          const scheduleStart = $('[data-task-schedule-input="start"]', schedulePanel);
          const scheduleDue = $('[data-task-schedule-input="due"]', schedulePanel);
          const scheduleError = $('.meta-error', schedulePanel);
          const syncScheduleToggle = () => {
            const scheduled = taskIsScheduled(task);
            scheduleToggle.classList.toggle('has-time', scheduled);
            scheduleToggle.classList.toggle('is-overdue', taskScheduleOverdue(task));
            scheduleToggle.innerHTML = scheduled ? `<time>${escapeHTML(calendarTodoTime(task))}</time>` : '<svg><use href="#i-clock"/></svg>';
          };
          const setSchedulePanel = open => {
            schedulePanel.hidden = !open;
            scheduleToggle.setAttribute('aria-expanded', String(open));
            scheduleToggle.classList.toggle('is-open', open);
            if (open) {
              scheduleStart.value = dateTimeLocalValue(task.startAt);
              scheduleDue.value = dateTimeLocalValue(task.dueAt);
              scheduleDue.min = scheduleStart.value || '';
              scheduleError.hidden = true;
              requestAnimationFrame(() => scheduleStart.focus());
            }
          };
          scheduleToggle.addEventListener('click', () => setSchedulePanel(schedulePanel.hidden));
          const clearScheduleInput = input => {
            input.value = '';
            scheduleError.hidden = true;
            scheduleDue.min = scheduleStart.value || '';
            input.focus();
          };
          $('[data-task-schedule-clear="start"]', schedulePanel).addEventListener('click', () => clearScheduleInput(scheduleStart));
          $('[data-task-schedule-clear="due"]', schedulePanel).addEventListener('click', () => clearScheduleInput(scheduleDue));
          const confirmTaskSchedule = () => {
            const nextStart = dateTimeLocalISO(scheduleStart.value);
            const nextDue = dateTimeLocalISO(scheduleDue.value);
            if ((scheduleStart.value && !nextStart) || (scheduleDue.value && !nextDue) || (nextStart && nextDue && nextDue <= nextStart)) {
              scheduleError.hidden = false;
              return;
            }
            if (nextStart) task.startAt = nextStart; else delete task.startAt;
            if (nextDue) task.dueAt = nextDue; else delete task.dueAt;
            touchItem(item);
            syncScheduleToggle();
            syncTaskScheduleViews(task.id);
            setSchedulePanel(false);
            renderList();
            renderSidebar();
          };
          $('.task-schedule-confirm', schedulePanel).addEventListener('click', confirmTaskSchedule);
          [scheduleStart, scheduleDue].forEach(input => {
            input.addEventListener('input', () => {
              scheduleError.hidden = true;
              scheduleDue.min = scheduleStart.value || '';
            });
            input.addEventListener('keydown', event => {
              if (event.key === 'Enter') { event.preventDefault(); confirmTaskSchedule(); }
              if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setSchedulePanel(false); }
            });
          });
        }
        const zone = $('.remove-task-zone', row);
        const confirmGroup = $('.remove-task-confirm', row);
        // armed 切换同时控制确认组的 hidden 属性（CSS 依赖它隐藏/显示）。
        const setArmed = on => {
          zone.classList.toggle('armed', on);
          if (confirmGroup) confirmGroup.hidden = !on;
        };
        const disarmRow = () => setArmed(false);
        $('.remove-task', row).addEventListener('click', () => {
          // 同一时刻只允许一行处于确认态：展开新确认前复位其他行。
          taskRows.forEach(other => {
            if (other === row) return;
            other.classList.remove('armed');
            const otherGroup = other.querySelector('.remove-task-confirm');
            if (otherGroup) otherGroup.hidden = true;
          });
          setArmed(true);
          $('.confirm-remove-task', row).focus();
        });
        $('.cancel-remove-task', row).addEventListener('click', disarmRow);
        $('.confirm-remove-task', row).addEventListener('click', () => {
          logHistory('subtask-removed', item.title || t('untitledTodo'), item.id, JSON.parse(JSON.stringify(item)));
          item.tasks = item.tasks.filter(entry => entry.id !== task.id);
          item.completed = item.tasks.length > 0 && item.tasks.every(entry => entry.done);
          touchItem(item); renderEditor(); renderList(); renderSidebar();
        });
      });
      // 无序模式的折叠分组开关：默认收起，点击展开/收起已完成子任务。
      const doneToggle = byId('taskDoneToggle');
      const doneGroup = byId('taskDoneGroup');
      doneToggle?.addEventListener('click', () => {
        const open = doneGroup.hidden;
        doneGroup.hidden = !open;
        doneToggle.classList.toggle('is-open', open);
        doneToggle.setAttribute('aria-expanded', String(open));
      });
      // 已完成子任务按完成时间正/倒序切换：仅重排分组内已有节点（不重建
      // 事件绑定），并用 FLIP 动画从原位滑到新位，展开状态保持不变。
      const doneSortButton = byId('taskDoneSort');
      doneSortButton?.addEventListener('click', () => {
        const next = uiSettings.subtaskDoneSort === 'desc' ? 'asc' : 'desc';
        uiSettings.subtaskDoneSort = next;
        saveUISettings();
        doneSortButton.classList.toggle('is-desc', next === 'desc');
        doneSortButton.setAttribute('aria-pressed', String(next === 'desc'));
        if (!doneGroup || doneGroup.hidden) return;
        const direction = next === 'desc' ? -1 : 1;
        const rows = new Map([...doneGroup.children].map(entry => [entry.dataset.taskId, entry]));
        const order = [...(item.tasks || [])].filter(entry => entry.done)
          .sort((a, b) => String(a.completedAt || '').localeCompare(String(b.completedAt || '')) * direction);
        if (!order.length) return;
        const previousRects = new Map([...doneGroup.children].map(entry => [entry, entry.getBoundingClientRect()]));
        order.forEach(entry => { const node = rows.get(entry.id); if (node) doneGroup.appendChild(node); });
        if (!reduceWindowMotion()) {
          [...doneGroup.children].forEach(entry => {
            const previous = previousRects.get(entry);
            if (!previous) return;
            const dy = (previous.top - entry.getBoundingClientRect().top) / actaZoom(); // 视觉差 → 布局值
            if (Math.abs(dy) < 2) return;
            try { entry.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translate(0, 0)' }], { duration: 420, easing: 'cubic-bezier(.16, 1, .3, 1)' }); } catch { /* 动画失败不影响落位 */ }
          });
        }
      });
      byId('addTask').addEventListener('click', () => addTask(item));
      byId('bulkAddTask')?.addEventListener('click', () => openBulkTaskDialog(item));
      byId('exportTasks')?.addEventListener('click', () => openExportTasksDialog(item));
      if (ordered) {
        // 拖动行首序号快速重排：用 Pointer Events 自实现（WebView2 对
        // 页面内 HTML5 拖放的支持不可靠），按住序号后原行半透明跟随
        // 指针，目标行按中点显示插入指示线，松手落位。capture 保证
        // 指针移出行外仍持续跟踪，touch-action 防止触屏拖动时滚动。
        const taskList = byId('taskList');
        let drag = null;
        const clearDropMarks = () => taskList.querySelectorAll('.task-row').forEach(entry => entry.classList.remove('dragging', 'drop-above', 'drop-below'));
        const settle = event => {
          if (!drag) return;
          const { id, overId, below, row } = drag;
          row.style.transform = '';
          drag = null;
          clearDropMarks();
          if (!overId || overId === id) return;
          const from = item.tasks.findIndex(entry => entry.id === id);
          let to = item.tasks.findIndex(entry => entry.id === overId) + (below ? 1 : 0);
          if (from < 0 || to < 0) return;
          if (from < to) to -= 1;
          const [moved] = item.tasks.splice(from, 1);
          item.tasks.splice(to, 0, moved);
          touchItem(item);
          renderEditor(); renderList();
          $$('.task-row')[to]?.classList.add('is-new');
        };
        taskList.addEventListener('pointerdown', event => {
          const handle = event.target instanceof Element ? event.target.closest('.task-order-index') : null;
          if (!handle || !event.isPrimary) return;
          const row = handle.closest('.task-row');
          if (!row) return;
          event.preventDefault();
          try { handle.setPointerCapture(event.pointerId); } catch { /* 合成事件或指针已释放时静默 */ }
          drag = { id: row.dataset.taskId, row, overId: null, below: false, startY: event.clientY };
          row.classList.add('dragging');
        });
        taskList.addEventListener('pointermove', event => {
          if (!drag) return;
          // 视觉位移 → 布局值（除以界面缩放），保证 1:1 跟手。
          drag.row.style.transform = `translateY(${(event.clientY - drag.startY) / actaZoom()}px)`;
          const rows = [...taskList.querySelectorAll('.task-row')];
          // 拖动行自身随指针位移（transform 影响其矩形），必须排除，
          // 否则指针永远命中自己、永远无法标记其他行的插入位置。
          const overRow = rows.find(entry => {
            if (entry.dataset.taskId === drag.id) return false;
            const rect = entry.getBoundingClientRect();
            return event.clientY >= rect.top && event.clientY <= rect.bottom;
          });
          rows.forEach(entry => entry.classList.remove('drop-above', 'drop-below'));
          if (!overRow || overRow.dataset.taskId === drag.id) { drag.overId = null; return; }
          const rect = overRow.getBoundingClientRect();
          drag.below = event.clientY >= rect.top + rect.height / 2;
          drag.overId = overRow.dataset.taskId;
          overRow.classList.add(drag.below ? 'drop-below' : 'drop-above');
        });
        taskList.addEventListener('pointerup', settle);
        taskList.addEventListener('pointercancel', settle);
      }
    }
    byId('todoNotes').addEventListener('input', event => {
      // innerText (unlike textContent) keeps the line breaks the user sees, so re-rendering
      // the editor (e.g. after adding a subtask) no longer collapses them.
      item.notes = event.target.innerText.replace(/\r/g, '').replace(/\n+$/, '');
      touchItem(item);
      updateCard(item);
    });
  };

  const rendererBindEditor = bindEditor;
  bindEditor = function bindSelectableClassification(item) {
    rendererBindEditor(item);
  };

  // 新建子待办的入场动效：addTask 会整体重建编辑器，其余行被
  // acta-steady 抑制重放，这里单独给新行叠加一次滑入加高亮的入场
  // 动画；顺序模式下的移动复用同一动画落位。新行按 addTask 返回的
  // id 定位——无序模式底部还有折叠分组，取最后一行会命中已完成行。
  const rendererAddTask = addTask;
  addTask = function addTaskWithMotion(item) {
    const snapshotBefore = JSON.parse(JSON.stringify(item));
    const taskId = rendererAddTask(item);
    logHistory('subtask-added', item.title || t('untitledTodo'), item.id, snapshotBefore);
    const row = typeof taskId === 'string'
      ? document.querySelector(`.task-row[data-task-id="${CSS.escape(taskId)}"]`)
      : $$('.task-row').at(-1);
    if (!row) return;
    row.classList.add('is-new');
    row.addEventListener('animationend', () => row.classList.remove('is-new'), { once: true });
  };

  // —— 子任务批量添加与导出 ——
  // 两个轻量对话框复用 relation-dialog 的骨架，动态创建、用完即毁。
  // 批量添加把非空行逐条转为子任务追加到列表尾部，记为一次撤销历史；
  // 新行复用 is-new 入场动画并按行级联延迟。
  const parseTaskLines = value => String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);

  const openBulkTaskDialog = item => {
    document.querySelector('.bulk-task-dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.className = 'relation-dialog bulk-task-dialog';
    dialog.innerHTML = `
      <header class="relation-dialog-head"><span><svg><use href="#i-lightning"/></svg></span><h3>${escapeHTML(t('bulkAddTask'))}</h3><button class="relation-dialog-close" type="button" aria-label="${escapeHTML(t('cancel'))}"><svg><use href="#i-close"/></svg></button></header>
      <form class="relation-dialog-body" method="dialog" novalidate>
        <p class="bulk-task-hint">${escapeHTML(t('bulkAddTaskHint'))}</p>
        <textarea class="bulk-task-input" rows="7" placeholder="${escapeHTML(t('bulkAddPlaceholder'))}"></textarea>
        <div class="settings-actions">
          <button type="button" class="settings-button secondary" data-bulk-cancel>${escapeHTML(t('cancel'))}</button>
          <button type="submit" class="settings-button" data-bulk-submit disabled><svg><use href="#i-plus"/></svg><span>${escapeHTML(t('bulkAddTask'))}</span></button>
        </div>
      </form>`;
    const form = dialog.querySelector('form');
    const textarea = dialog.querySelector('.bulk-task-input');
    const submit = dialog.querySelector('[data-bulk-submit]');
    const syncSubmit = () => {
      const count = parseTaskLines(textarea.value).length;
      submit.disabled = count === 0;
      submit.querySelector('span').textContent = count ? uiText('bulkAddConfirm', count) : t('bulkAddTask');
    };
    let bulkFinished = false;
    // 关闭走与静态弹窗同一套 is-closing 动画（250ms）后再移除节点；
    // 减少动态效果时 closeAnimatedDialog 直接关闭。
    const finish = () => {
      if (bulkFinished) return;
      bulkFinished = true;
      closeAnimatedDialog(dialog);
      setTimeout(() => dialog.remove(), 270);
    };
    dialog.querySelector('[data-bulk-cancel]').addEventListener('click', finish);
    dialog.querySelector('.relation-dialog-close').addEventListener('click', finish);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
    textarea.addEventListener('input', syncSubmit);
    textarea.addEventListener('keydown', event => {
      if (isImeComposing(event)) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); form.requestSubmit(); }
    });
    dialog.addEventListener('submit', event => {
      event.preventDefault();
      const lines = parseTaskLines(textarea.value);
      if (!lines.length) return;
      const snapshotBefore = JSON.parse(JSON.stringify(item));
      const newIds = lines.map(line => {
        const task = { id: uid(), text: line, done: false };
        item.tasks.push(task);
        return task.id;
      });
      item.completed = item.tasks.length > 0 && item.tasks.every(entry => entry.done);
      touchItem(item);
      logHistory('subtask-added', item.title || t('untitledTodo'), item.id, snapshotBefore);
      renderEditor(); renderList(); renderSidebar();
      newIds.forEach((id, index) => {
        const row = document.querySelector(`.task-row[data-task-id="${CSS.escape(id)}"]`);
        if (!row) return;
        row.style.animationDelay = `${Math.min(index, 12) * 35}ms`;
        row.classList.add('is-new');
        row.addEventListener('animationend', () => { row.classList.remove('is-new'); row.style.animationDelay = ''; }, { once: true });
      });
      finish();
      showToast(uiText('bulkAddDone', lines.length));
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    textarea.focus();
  };

  // 子任务文本可能含 Shift+Enter 换行；导出以「每条一行」为语义，
  // 行内换行折叠为空格，避免破坏纯文本行与 Markdown 列表结构。
  const taskExportText = task => String(task?.text || '').replace(/\s*\r?\n\s*/g, ' ').trim();
  // 中文序号：个位十进制转汉字，支持到 9999 足够覆盖任何待办清单。
  const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const cnNumber = value => {
    if (value <= 0 || value >= 10000) return String(value);
    const units = ['', '十', '百', '千'];
    let result = '';
    let zeroPending = false;
    for (let place = 3; place >= 0; place -= 1) {
      const digit = Math.floor(value / 10 ** place) % 10;
      if (!digit) { zeroPending = result.length > 0; continue; }
      if (zeroPending) result += '零';
      zeroPending = false;
      // 十位上的一：口語習慣「十二」而非「一十二」，其余数位正常展开。
      result += (place === 1 && digit === 1 && !result ? '' : CN_DIGITS[digit]) + units[place];
    }
    return result;
  };
  const exportNumberPrefix = (style, index) => {
    const number = index + 1;
    if (style === 'dot') return `${number}. `;
    if (style === 'dunhao') return `${number}、`;
    if (style === 'cn') return `${cnNumber(number)}、`;
    if (style === 'paren') return `(${number}) `;
    return '';
  };
  const taskExportContent = (item, format, options = {}) => {
    // scope：'all' 全部 / 'done' 仅已完成 / 'undone' 仅未完成；
    // 旧调用传的 includeDone 布尔仍被接住（false ≙ 仅未完成）。
    const scope = options.scope || (options.includeDone === false ? 'undone' : 'all');
    const numbering = options.numbering || 'none';
    const tasks = (item.tasks || []).filter(task => scope === 'all' || (scope === 'done' ? Boolean(task.done) : !task.done));
    const render = (task, index) => {
      const text = `${exportNumberPrefix(numbering, index)}${taskExportText(task)}`;
      if (format !== 'checklist') return text;
      const mark = task.done ? 'x' : ' ';
      // 有序号时直接用 Markdown 有序列表语法（1. [x] …），无序号保留原任务语法。
      return numbering === 'none' ? `- [${mark}] ${taskExportText(task)}` : `${exportNumberPrefix(numbering, index).trim()} [${mark}] ${taskExportText(task)}`;
    };
    return tasks.map(render).join('\n');
  };
  // 与 note-export 相同的测试钩子：供冒烟/验证脚本检查导出内容。
  window.__actaTasksExportTest = { taskExportContent, cnNumber };

  const exportTasksToFile = async (item, content, extension) => {
    const base = portableFileName(item.title || t('untitledTodo')).replace(/\.md$/i, '');
    try {
      const result = await getNoteFileBridge().exportText(`${base}-subtasks.${extension}`, content);
      if (result) showToast(t('tasksExported'));
    } catch (error) {
      showToast(`${t('exportFailed')}: ${error?.message || error}`);
    }
  };

  const openExportTasksDialog = item => {
    if (!(item.tasks || []).length) { showToast(t('tasksExportEmpty')); return; }
    document.querySelector('.export-tasks-dialog')?.remove();
    const dialog = document.createElement('dialog');
    dialog.className = 'relation-dialog export-tasks-dialog';
    dialog.innerHTML = `
      <header class="relation-dialog-head"><span><svg><use href="#i-upload"/></svg></span><h3>${escapeHTML(t('exportTasks'))}</h3><button class="relation-dialog-close" type="button" aria-label="${escapeHTML(t('cancel'))}"><svg><use href="#i-close"/></svg></button></header>
      <form class="relation-dialog-body export-tasks-body" method="dialog" novalidate>
        <div class="export-tasks-layout">
          <div class="export-tasks-controls">
            <p class="bulk-task-hint">${escapeHTML(t('exportTasksHint'))}</p>
            <div class="export-tasks-format" role="radiogroup" aria-label="${escapeHTML(t('exportFormatTitle'))}">
              <label><input type="radio" name="taskExportFormat" value="lines" checked/><span><b>${escapeHTML(t('exportFormatLines'))}</b><small>${escapeHTML(t('exportFormatLinesHint'))}</small></span></label>
              <label><input type="radio" name="taskExportFormat" value="checklist"/><span><b>${escapeHTML(t('exportFormatChecklist'))}</b><small>${escapeHTML(t('exportFormatChecklistHint'))}</small></span></label>
            </div>
            <div class="export-tasks-options">
              <div class="export-tasks-scope" role="group" aria-label="${escapeHTML(t('exportScope'))}">
                <span>${escapeHTML(t('exportScope'))}</span>
                <div class="board-import-seg">
                  <button type="button" data-task-scope="all" class="active">${escapeHTML(t('exportScopeAll'))}</button>
                  <button type="button" data-task-scope="done">${escapeHTML(t('exportScopeDone'))}</button>
                  <button type="button" data-task-scope="undone">${escapeHTML(t('exportScopeUndone'))}</button>
                </div>
              </div>
              <label class="export-tasks-numbering"><span>${escapeHTML(t('exportNumbering'))}</span><select name="taskExportNumbering">
                <option value="none">${escapeHTML(t('exportNumberingNone'))}</option>
                <option value="dot">${escapeHTML(t('exportNumberingDot'))}</option>
                <option value="dunhao">${escapeHTML(t('exportNumberingDunhao'))}</option>
                <option value="cn">${escapeHTML(t('exportNumberingCn'))}</option>
                <option value="paren">${escapeHTML(t('exportNumberingParen'))}</option>
              </select></label>
            </div>
          </div>
          <section class="export-tasks-preview" aria-label="${escapeHTML(t('exportPreview'))}">
            <header class="export-tasks-preview-head"><b>${escapeHTML(t('exportPreview'))}</b><em class="export-tasks-preview-count"></em></header>
            <pre class="export-tasks-preview-text" tabindex="0"></pre>
          </section>
        </div>
        <div class="settings-actions">
          <button type="button" class="settings-button secondary" data-export-copy><svg><use href="#i-copy"/></svg><span>${escapeHTML(t('exportCopyClipboard'))}</span></button>
          <button type="button" class="settings-button secondary" data-export-txt><span>${escapeHTML(t('exportTasksTxt'))}</span></button>
          <button type="button" class="settings-button" data-export-md><span>${escapeHTML(t('exportTasksMd'))}</span></button>
        </div>
      </form>`;
    const currentFormat = () => dialog.querySelector('input[name="taskExportFormat"]:checked')?.value || 'lines';
    const currentOptions = () => ({
      scope: dialog.querySelector('[data-task-scope].active')?.dataset.taskScope || 'all',
      numbering: dialog.querySelector('select[name="taskExportNumbering"]')?.value || 'none'
    });
    // 右侧预览与左侧选项同源：都是 taskExportContent 按当前格式 / 范围 /
    // 序号现算的一行行文字，改任一选项立即重排，导出前就能看清结果。
    const previewText = dialog.querySelector('.export-tasks-preview-text');
    const previewCount = dialog.querySelector('.export-tasks-preview-count');
    const syncPreview = () => {
      const content = taskExportContent(item, currentFormat(), currentOptions());
      const lines = content ? content.split('\n').length : 0;
      previewCount.textContent = lines ? t('exportPreviewCount').replace('{0}', lines) : '';
      previewText.textContent = content || t('exportPreviewEmpty');
      previewText.classList.toggle('is-empty', !lines);
    };
    let exportFinished = false;
    // 关闭动画与批量添加弹窗同款：is-closing 250ms 后再移除节点。
    const finish = () => {
      if (exportFinished) return;
      exportFinished = true;
      closeAnimatedDialog(dialog);
      setTimeout(() => dialog.remove(), 270);
    };
    dialog.querySelector('.relation-dialog-close').addEventListener('click', finish);
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(); });
    dialog.querySelectorAll('[data-task-scope]').forEach(button => button.addEventListener('click', () => {
      dialog.querySelectorAll('[data-task-scope]').forEach(entry => entry.classList.toggle('active', entry === button));
      syncPreview();
    }));
    dialog.querySelectorAll('input[name="taskExportFormat"]').forEach(input => input.addEventListener('change', syncPreview));
    dialog.querySelector('select[name="taskExportNumbering"]').addEventListener('change', syncPreview);
    dialog.querySelector('[data-export-copy]').addEventListener('click', async () => {
      await contextClipboardWrite(taskExportContent(item, currentFormat(), currentOptions()));
      showToast(t('copied'));
    });
    dialog.querySelector('[data-export-txt]').addEventListener('click', async () => {
      await exportTasksToFile(item, taskExportContent(item, currentFormat(), currentOptions()), 'txt');
      finish();
    });
    dialog.querySelector('[data-export-md]').addEventListener('click', async () => {
      await exportTasksToFile(item, taskExportContent(item, currentFormat(), currentOptions()), 'md');
      finish();
    });
    syncPreview();
    document.body.appendChild(dialog);
    dialog.showModal();
  };

  // 打卡式待办的卡片预览显示今天的打卡状态与连续天数。
  const rendererItemPreview = itemPreview;
  itemPreview = function checkinAwareItemPreview(item) {
    if (item?.type === 'todo' && item.checkin) {
      const stats = checkinStats(item);
      const status = stats.todayDone ? t('checkinDone') : t('checkinTodoYet');
      return stats.streak ? `${status} ${t('checkinStreak')} ${stats.streak} ${t('checkinDays')}` : status;
    }
    return rendererItemPreview(item);
  };

  const closeItemMetaPopover = (restoreFocus = false) => {
    const panel = byId('itemMetaPopover');
    const button = byId('itemMetaButton');
    if (!panel || !button || panel.hidden || panel.classList.contains('is-closing')) return;
    button.classList.remove('is-open');
    button.setAttribute('aria-expanded', 'false');
    const item = getItem();
    const copy = itemMetaText();
    const label = item?.type === 'todo' ? copy.open : copy.noteOpen;
    button.title = label;
    button.setAttribute('aria-label', label);
    const finish = () => {
      clearTimeout(animatedDialogCloseTimers.get(panel));
      animatedDialogCloseTimers.delete(panel);
      if (panel.isConnected) {
        panel.hidden = true;
        panel.classList.remove('is-closing');
      }
      if (restoreFocus && button.isConnected) button.focus();
    };
    if (reduceWindowMotion()) { finish(); return; }
    panel.classList.add('is-closing');
    animatedDialogCloseTimers.set(panel, setTimeout(finish, 220));
  };

  document.addEventListener('click', event => {
    const button = event.target.closest?.('#itemMetaButton');
    if (button) {
      event.preventDefault();
      const panel = byId('itemMetaPopover');
      if (!panel) return;
      const opening = panel.hidden || panel.classList.contains('is-closing');
      if (opening) {
        clearTimeout(animatedDialogCloseTimers.get(panel));
        animatedDialogCloseTimers.delete(panel);
        panel.classList.remove('is-closing');
        panel.hidden = false;
        button.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        button.title = itemMetaText().close;
        button.setAttribute('aria-label', itemMetaText().close);
      } else closeItemMetaPopover();
      return;
    }
    // 日期时间选择器（.acdt-panel）与自定义下拉（.acx-menu）的弹层挂在
    // 面板外（body/dialog），点击它们属于面板内的选择操作，不应收起面板。
    // 弹层会在 click 处理中同步重建内容（原 target 脱离 DOM，closest 失效），
    // 因此改用事件派发时的传播路径快照 composedPath 判断归属。
    const path = event.composedPath?.();
    const insideSurface = path
      ? path.some(node => node instanceof Element && (node.id === 'itemMetaPopover' || node.classList.contains('acdt-panel') || node.classList.contains('acx-menu')))
      : Boolean(event.target.closest?.('#itemMetaPopover, .acdt-panel, .acx-menu'));
    if (!insideSurface) closeItemMetaPopover();
  });
  document.addEventListener('keydown', event => {
    if (isImeComposing(event)) return;
    if (event.key === 'Escape' && !byId('itemMetaPopover')?.hidden) closeItemMetaPopover(true);
  });

  const copyTextToClipboard = async text => {
    try {
      if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
    } catch { /* Fall through to the execCommand fallback. */ }
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch { return false; }
  };

  document.addEventListener('click', event => {
    const actionButton = event.target.closest?.('[data-meta-action]');
    if (!actionButton) return;
    const item = getItem();
    if (!item || isTrashed(item)) return;
    event.preventDefault();
    closeItemMetaPopover();
    const action = actionButton.dataset.metaAction;
    const copyAndReport = async text => {
      const ok = await copyTextToClipboard(text);
      showToast(ok ? t('copied') : t('copyFailed'));
    };
    if (action === 'toggle-complete') {
      setTodoCompletion(item, !isTodoComplete(item));
      renderAll();
      showToast(isTodoComplete(item) ? t('done') : t('reopenTask'));
      return;
    }
    if (action === 'copy-title') { copyAndReport(item.title || ''); return; }
    if (action === 'copy-content') { copyAndReport(item.type === 'note' ? stripHTML(item.body) : (item.notes || '')); return; }
    if (action === 'copy-markdown') { copyAndReport(item.type === 'note' ? noteHTMLToMarkdown(item.body) : (item.notes || '')); return; }
    if (action === 'view-calendar') {
      calendarCursor = todoStartDate(item) || calendarDate(todayISO());
      currentView = 'calendar';
      calendarMotion = 'enter';
      resetListFilters();
      renderAll();
      return;
    }
    if (action === 'trash') {
      (async () => {
        const choice = await askItemDelete(item);
        if (!choice) return;
        if (choice === 'trash') {
          item.deletedAt = new Date().toISOString();
          unlinkForTrash(item);
          // 移入回收站后回到空态：不再自动打开列表里的下一条。
          selectedId = null;
          persist();
          renderAll();
          return;
        }
        destroyItems([item.id]);
        showToast(t('destroyed'));
      })();
    }
  });

  function syncMergedTodoNavigation() {
    const todoNavigation = document.querySelector('.smart-nav [data-view="todos"]');
    const onTodoView = currentView === 'todos';
    document.body.classList.remove('hide-type-filters');
    document.body.classList.toggle('merged-todo-view', onTodoView);
    if (todoNavigation) todoNavigation.classList.toggle('active', currentView === 'todos');

    document.querySelectorAll('.item-card').forEach(card => {
      if (!card.querySelector('.type-pill.note')) return;
      const tagCount = [...card.querySelectorAll('.card-bottom > span')].find(node => node.querySelector('use[href="#i-tag"]'));
      tagCount?.remove();
    });
  }

  const rendererRenderList = renderList;
  renderList = function renderMergedMobileList() {
    rendererRenderList();
    syncMergedTodoNavigation();
  };

  matchMedia('(max-width: 800px)').addEventListener?.('change', syncMergedTodoNavigation);

  function showSyncNotice(message, state = '', hold = false) {
    const notice = byId('syncNotice');
    clearTimeout(autoSyncNoticeTimer);
    notice.querySelector('span').textContent = message;
    notice.className = `sync-notice show ${state}`;
    if (!hold) autoSyncNoticeTimer = setTimeout(() => notice.classList.remove('show'), state === 'error' ? 5200 : 3200);
  }


  function openHandleDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('acta.workspace.handles', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('handles');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function storeDirectoryHandle(key, handle) {
    if (!('indexedDB' in window)) return;
    const database = await openHandleDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('handles', 'readwrite');
      transaction.objectStore('handles').put(handle, key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }

  async function readDirectoryHandle(key) {
    if (!('indexedDB' in window)) return null;
    const database = await openHandleDatabase();
    const handle = await new Promise((resolve, reject) => {
      const request = database.transaction('handles').objectStore('handles').get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return handle;
  }

  async function removeDirectoryHandle(key) {
    if (!('indexedDB' in window)) return;
    const database = await openHandleDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('handles', 'readwrite');
      transaction.objectStore('handles').delete(key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }

  function parseLibraryPayload(raw) {
    const payload = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const candidate = payload?.format === 'acta-library' ? payload.library : payload;
    if (!candidate || !Array.isArray(candidate.items) || !Array.isArray(candidate.folders)) throw new Error(uiText('invalidLibrary'));
    return clearLegacyTags(normalizeLibrary(candidate));
  }

  const itemFileBaseName = item => {
    const bytes = new TextEncoder().encode(String(item.id || 'item'));
    const encodedId = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
    return `item-${encodedId || '00'}`;
  };
  const itemFileName = item => `${itemFileBaseName(item)}.json`;
  // 计划板文件名：board-<id>.json。id 来自前端 uid（字母数字与连字符），
  // 做一次白名单清理，保证跨平台文件名安全。
  const boardFileName = board => `board-${String(board?.id || uid()).replace(/[^A-Za-z0-9-]/g, '') || '00'}.json`;

  function createDataFolderDocuments(librarySnapshot) {
    const snapshot = clearLegacyTags(JSON.parse(JSON.stringify(librarySnapshot)));
    const syncedAt = new Date().toISOString();
    const notes = snapshot.items.filter(item => item.type === 'note').map(item => {
      const { body = '', ...configuration } = item;
      const baseName = itemFileBaseName(item);
      return {
        id:item.id, markdownFile:`${baseName}.md`, configFile:`${baseName}.json`, updatedAt:item.updatedAt || '',
        markdown:noteHTMLToMarkdown(body),
        config:{ format:'acta-note-config', version:1, contentFile:`${baseName}.md`, item:configuration }
      };
    });
    const todos = snapshot.items.filter(item => item.type === 'todo').map(item => ({
      id: item.id, file: itemFileName(item), updatedAt: item.updatedAt || '',
      document: { format:'acta-todo', version:1, item }
    }));
    // 计划板每个板一个文件：板名、组件摆放、文本、标注、笔迹与板的样式
    // 全部在内。不带 boards 字段的历史档案会在这里以空列表补齐（v3 → v5
    // 迁移），「格式里没有计划板」与「用户删掉了所有计划板」由此可以区分。
    const boardFiles = (Array.isArray(snapshot.boards) ? snapshot.boards : []).map(board => ({
      id: board.id, file: boardFileName(board), updatedAt: board.updatedAt || '',
      document: { format:'acta-board', version:1, board }
    }));
    return {
      manifest: {
        format:'acta-data-folder', version:dataFolderVersion, libraryVersion:snapshot.version || 1, syncedAt,
        classifications:classificationsFile,
        boards:boardsDirectoryName,
        boardFiles:boardFiles.map(({ id, file, updatedAt }) => ({ id, file, updatedAt })),
        history:historyFile,
        notes:notes.map(({ id, markdownFile, configFile, updatedAt }) => ({ id, markdown:markdownFile, config:configFile, updatedAt })),
        todos:todos.map(({ id, file, updatedAt }) => ({ id, file, updatedAt })),
        itemOrder:snapshot.items.map(item => item.id)
      },
      classifications: { format:'acta-classifications', version:1, folders:snapshot.folders || [] },
      boardFiles,
      notes,
      todos,
      history: { format:'acta-history', version:1, entries: historyForSnapshot(librarySnapshot) }
    };
  }

  // —— 历史记录与档案层的桥 ——
  // 运行时数组由 renderer 持有（logHistory 的高频写入路径），档案层在
  // 生成文档 / 保存时取快照、加载后灌回运行时。桥缺失（极端启动顺序）
  // 时历史保持内存态，不阻塞数据读写。
  const currentProfileHistory = () => {
    const bridge = window.__actaHistoryBridge;
    if (!bridge?.current) return [];
    try { return bridge.current().slice(0, bridge.limit || 500); } catch { return []; }
  };
  // 把一份档案的历史灌回运行时；旧版不分档案的全局历史键在首个激活的
  // 档案处一次性并入（并入后即删除，天然只迁移一次），之后随档案保存。
  const applyProfileHistory = entries => {
    let next = Array.isArray(entries) ? entries : [];
    if (!next.length) {
      try {
        const legacy = JSON.parse(localStorage.getItem(legacyHistoryFile) || 'null');
        if (Array.isArray(legacy) && legacy.length) next = legacy;
      } catch { /* 旧键损坏则忽略 */ }
    }
    try { localStorage.removeItem(legacyHistoryFile); } catch { /* 无此键时忽略 */ }
    window.__actaHistoryBridge?.apply?.(next);
  };

  // 读取一份档案不等于切换到它（备份、复制、冲突检查都会读非当前档案）：
  // 载入的历史先挂在快照上，由 replaceLibrary 真正换入时才灌回运行时；
  // 保存非当前档案的快照时也用它自己的历史，而不是当前档案的。
  const snapshotHistory = new WeakMap();
  const attachHistory = (snapshot, entries) => {
    snapshotHistory.set(snapshot, Array.isArray(entries) ? entries : []);
    return snapshot;
  };
  const historyForSnapshot = snapshot => snapshotHistory.get(snapshot) || currentProfileHistory();

  // —— 档案体检：单个文件读不出来时，其余内容照常可用 ——
  // 规则：读不出来的文件不删除、清单里继续登记，文件修好或晚到后会自动
  // 回来；笔记只坏了配置、正文还在时，用正文重建。每个文件夹的体检结果
  // 记在 folderHealth，保存时据此保留这些条目。
  const folderHealth = new Map();
  const isRecord = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  function salvagePortableBundle(payload) {
    const files = payload.files || {};
    const manifest = { ...files[dataManifestFile] };
    const noteFiles = { ...files[notesDirectoryName] };
    const todoFiles = files[todosDirectoryName] || {};
    const boardFiles = files[boardsDirectoryName] || {};
    const missing = new Set(payload.missing || []);
    const health = { damaged:new Set(payload.damaged || []), lost:[], recovered:[], skippedFiles:new Set(), keep:{ notes:[], todos:[], boardFiles:[] } };
    const skip = (collection, entry, names, title = '') => {
      health.keep[collection].push(entry);
      names.filter(Boolean).forEach(name => health.skippedFiles.add(name));
      if (!names.some(name => health.damaged.has(name))) health.damaged.add(names.find(Boolean) || '');
      health.lost.push(title || names.find(Boolean) || '');
    };
    const validItem = (document, type) => {
      const item = document?.item || document;
      return isRecord(item) && item.type === type && item.id ? item : null;
    };
    manifest.notes = (manifest.notes || []).filter(entry => {
      if (!entry.config || !entry.markdown) {
        if (validItem(noteFiles[entry.file], 'note')) return true;
        skip('notes', entry, [entry.file]);
        return false;
      }
      const item = validItem(noteFiles[entry.config], 'note');
      const body = noteFiles[entry.markdown];
      if (item && typeof body === 'string') return true;
      // 正文缺失时绝不能当成空正文读进来——下一次保存就会把它坐实。
      if (typeof body !== 'string' || !body.trim() || missing.has(entry.config)) {
        skip('notes', entry, [entry.config, entry.markdown], item?.title);
        return false;
      }
      const encoded = String(entry.config).replace(/^item-|\.json$/g, '');
      let id = entry.id || '';
      if (!id) {
        try { id = new TextDecoder().decode(Uint8Array.from(encoded.match(/../g) || [], pair => parseInt(pair, 16))); } catch { id = ''; }
      }
      const heading = body.split('\n').map(line => line.replace(/^[#>*\-\s]+/, '').trim()).find(Boolean) || '';
      const title = `${safetyText('recoveredPrefix')}${heading.slice(0, 40)}`;
      noteFiles[entry.config] = { item:{ id:id || uid(), type:'note', title, folderId:'', updatedAt:entry.updatedAt || new Date().toISOString() } };
      health.damaged.add(entry.config);
      health.recovered.push(title);
      return true;
    });
    manifest.todos = (manifest.todos || []).filter(entry => {
      if (validItem(todoFiles[entry.file], 'todo')) return true;
      skip('todos', entry, [entry.file]);
      return false;
    });
    if (Number(manifest.version) >= dataFolderVersion) {
      manifest.boardFiles = (manifest.boardFiles || []).filter(entry => {
        const board = boardFiles[entry.file]?.board || boardFiles[entry.file];
        if (isRecord(board) && board.id) return true;
        skip('boardFiles', entry, [entry.file]);
        return false;
      });
    }
    let classifications = files[classificationsFile];
    if (health.damaged.has(classificationsFile)) {
      // 归类名单坏了：按条目里记录的归类编号补出占位归类，分组关系不丢。
      const ids = new Set([...Object.values(noteFiles), ...Object.values(todoFiles)]
        .map(document => (document?.item || document)?.folderId).filter(id => typeof id === 'string' && id));
      classifications = { format:'acta-classifications', version:1, folders:[...ids].map((id, index) => ({ id, name:`${safetyText('recoveredFolder')} ${index + 1}` })) };
    }
    health.damaged.delete('');
    return {
      health: health.damaged.size ? health : null,
      payload: { ...payload, files: { ...files, [dataManifestFile]:manifest, [notesDirectoryName]:noteFiles, [classificationsFile]:classifications } }
    };
  }

  // 保存时把读不出来的条目继续登记在清单里（同 id 已有新内容的除外）。
  function keepDamagedEntries(manifest, health) {
    if (!health) return [];
    const ids = new Set(manifest.itemOrder || []);
    ['notes', 'todos', 'boardFiles'].forEach(collection => {
      const present = new Set(manifest[collection].map(entry => entry.file || entry.config));
      manifest[collection] = [...manifest[collection], ...health.keep[collection].filter(entry => !ids.has(entry.id) && !present.has(entry.file || entry.config))];
    });
    return [...health.skippedFiles];
  }

  function libraryFromDataFolderDocuments(documents) {
    const { manifest, classifications, notes = [], todos = [], boards } = documents || {};
    if (manifest?.format !== 'acta-data-folder' || Number(manifest.version) < 2) throw new Error(uiText('invalidLibrary'));
    const folders = classifications?.format === 'acta-classifications' && Array.isArray(classifications.folders)
      ? classifications.folders : (Array.isArray(classifications) ? classifications : null);
    if (!folders) throw new Error(uiText('invalidLibrary'));
    // 计划板：只有档案里真的带了 boards 字段才覆盖（空数组代表「没有板」）；
    // 完全没带的旧档案保持 undefined，交给上层沿用当前内存里的板，
    // 不让读取一次旧档案就把计划板清空。
    const boardList = Array.isArray(boards?.boards) ? boards.boards : (Array.isArray(boards) ? boards : undefined);
    const unwrapItem = (document, expectedType) => {
      const item = document?.item || document;
      if (!item || item.type !== expectedType || !item.id) throw new Error(uiText('invalidLibrary'));
      return item;
    };
    const unwrapNote = document => {
      if (document?.config && Object.prototype.hasOwnProperty.call(document, 'markdown')) {
        const configuration = document.config?.item || document.config;
        if (!configuration || configuration.type !== 'note' || !configuration.id) throw new Error(uiText('invalidLibrary'));
        return { ...configuration, body:markdownToNoteHTML(String(document.markdown || '')) };
      }
      return unwrapItem(document, 'note');
    };
    const items = [
      ...notes.map(unwrapNote),
      ...todos.map(document => unwrapItem(document, 'todo'))
    ];
    const itemMap = new Map(items.map(item => [item.id, item]));
    const ordered = (manifest.itemOrder || []).map(id => itemMap.get(id)).filter(Boolean);
    items.forEach(item => { if (!ordered.includes(item)) ordered.push(item); });
    const restored = { version:manifest.libraryVersion || 1, folders, items:ordered };
    if (boardList) restored.boards = boardList;
    return clearLegacyTags(normalizeLibrary(restored));
  }

  function createPortableDataFolderBundle(librarySnapshot, health = null) {
    const documents = createDataFolderDocuments(librarySnapshot);
    const skippedFiles = keepDamagedEntries(documents.manifest, health);
    return {
      ...(skippedFiles.length ? { skippedFiles } : {}),
      format:'acta-data-folder-bundle', version:dataFolderVersion,
      files: {
        [dataManifestFile]: documents.manifest,
        [classificationsFile]: documents.classifications,
        [boardsDirectoryName]: Object.fromEntries(documents.boardFiles.map(entry => [entry.file, entry.document])),
        [notesDirectoryName]: Object.fromEntries(documents.notes.flatMap(entry => [[entry.configFile, entry.config], [entry.markdownFile, entry.markdown]])),
        [todosDirectoryName]: Object.fromEntries(documents.todos.map(entry => [entry.file, entry.document])),
        [historyFile]: documents.history
      }
    };
  }

  function parsePortableDataFolderBundle(payload) {
    if (payload?.format !== 'acta-data-folder-bundle') return parseLibraryPayload(payload);
    if (payload.damaged?.length) ({ payload } = salvagePortableBundle(payload));
    const files = payload.files || {};
    const manifest = files[dataManifestFile];
    const noteFiles = files[notesDirectoryName] || {};
    const todoFiles = files[todosDirectoryName] || {};
    // 计划板：v5 是 boards/ 目录下每板一个文件，按 manifest.boardFiles 清单
    // 组装；v3/v4 仍是单一 boards.json。
    let boards;
    if (Number(payload.version) >= dataFolderVersion || Number(manifest?.version) >= dataFolderVersion) {
      const boardDocuments = files[boardsDirectoryName] || {};
      const list = (manifest?.boardFiles || [])
        .map(entry => boardDocuments[entry.file])
        .filter(Boolean)
        .map(document => document?.board || document);
      boards = { format:'acta-boards', version:1, boards:list };
    } else {
      boards = files[boardsFile];
    }
    return attachHistory(libraryFromDataFolderDocuments({
      manifest,
      classifications:files[classificationsFile],
      boards,
      notes:(manifest?.notes || []).map(entry => entry.config && entry.markdown
        ? { config:noteFiles[entry.config], markdown:noteFiles[entry.markdown] ?? '' }
        : noteFiles[entry.file]),
      todos:(manifest?.todos || []).map(entry => todoFiles[entry.file])
    }), files[historyFile]?.entries);
  }

  async function writeJSONFile(directory, name, value) {
    const fileHandle = await directory.getFileHandle(name, { create:true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(value, null, 2));
    await writable.close();
  }

  async function writeTextFile(directory, name, value) {
    const fileHandle = await directory.getFileHandle(name, { create:true });
    const writable = await fileHandle.createWritable();
    await writable.write(String(value || ''));
    await writable.close();
  }

  async function readJSONFile(directory, name) {
    const fileHandle = await directory.getFileHandle(name);
    const file = await fileHandle.getFile();
    return JSON.parse(await file.text());
  }

  async function readTextFile(directory, name) {
    const fileHandle = await directory.getFileHandle(name);
    return (await fileHandle.getFile()).text();
  }

  // 只清理上一份清单登记过、且不在保留名单里的文件：认不出的、晚到的、
  // 读不出来的文件都留在原处。
  async function removeStaleItemFiles(directory, expectedFiles, removable) {
    if (!directory.entries || !directory.removeEntry) return;
    const stale = [];
    for await (const [name, entry] of directory.entries()) {
      if (entry.kind === 'file' && /^(?:item|board)-[A-Za-z0-9-]+\.(?:json|md)$/i.test(name) && !expectedFiles.has(name) && removable.has(name)) stale.push(name);
    }
    for (const name of stale) await directory.removeEntry(name);
  }

  async function saveDataFolder(handle, librarySnapshot, health = null) {
    const documents = createDataFolderDocuments(librarySnapshot);
    const skippedFiles = keepDamagedEntries(documents.manifest, health);
    const previous = await readJSONFile(handle, dataManifestFile).catch(() => null);
    const removable = new Set(['notes', 'todos', 'boardFiles']
      .flatMap(collection => Array.isArray(previous?.[collection]) ? previous[collection] : [])
      .flatMap(entry => [entry.config, entry.markdown, entry.file]).filter(Boolean));
    skippedFiles.forEach(name => removable.delete(name));
    const notesDirectory = await handle.getDirectoryHandle(notesDirectoryName, { create:true });
    const todosDirectory = await handle.getDirectoryHandle(todosDirectoryName, { create:true });
    const boardsDirectory = await handle.getDirectoryHandle(boardsDirectoryName, { create:true });
    await Promise.all(documents.notes.flatMap(entry => [
      writeJSONFile(notesDirectory, entry.configFile, entry.config),
      writeTextFile(notesDirectory, entry.markdownFile, entry.markdown)
    ]));
    await Promise.all(documents.todos.map(entry => writeJSONFile(todosDirectory, entry.file, entry.document)));
    // 计划板先落盘（每板一个文件），清单最后写：读的一方永远看不到
    // 「清单已升级、板还没写」的半成品。
    await Promise.all(documents.boardFiles.map(entry => writeJSONFile(boardsDirectory, entry.file, entry.document)));
    await writeJSONFile(handle, classificationsFile, documents.classifications);
    await writeJSONFile(handle, historyFile, documents.history);
    await writeJSONFile(handle, dataManifestFile, documents.manifest);
    await removeStaleItemFiles(notesDirectory, new Set(documents.notes.flatMap(entry => [entry.configFile, entry.markdownFile])), removable);
    await removeStaleItemFiles(todosDirectory, new Set(documents.todos.map(entry => entry.file)), removable);
    await removeStaleItemFiles(boardsDirectory, new Set(documents.boardFiles.map(entry => entry.file)), removable);
  }

  // 网页版直接读写的文件夹：先读成与客户端相同的数据包再统一解析，坏文件
  // 的处理规则因此完全一致。返回 { library, health }。
  async function loadDataFolder(handle) {
    let manifest;
    try {
      manifest = await readJSONFile(handle, dataManifestFile);
    } catch (error) {
      if (error?.name !== 'NotFoundError') throw error;
      const legacyPayload = await readJSONFile(handle, legacyLibraryFile);
      const legacyLibrary = parseLibraryPayload(legacyPayload);
      await saveDataFolder(handle, legacyLibrary);
      return { library:legacyLibrary, health:null };
    }
    const damaged = [];
    const missing = [];
    const tolerate = async (name, task) => {
      try { return await task(); }
      catch (error) {
        if (error?.name === 'NotFoundError') missing.push(name);
        else if (!(error instanceof SyntaxError)) throw error;
        damaged.push(name);
        return undefined;
      }
    };
    const directoryFor = async name => {
      try { return await handle.getDirectoryHandle(name); }
      catch (error) { if (error?.name !== 'NotFoundError') throw error; return null; }
    };
    const readAll = async (directoryName, names) => {
      const directory = await directoryFor(directoryName);
      const result = {};
      await Promise.all(names.filter(Boolean).map(async name => {
        const value = await tolerate(name, () => {
          if (!directory) throw Object.assign(new Error(name), { name:'NotFoundError' });
          return /\.md$/i.test(name) ? readTextFile(directory, name) : readJSONFile(directory, name);
        });
        if (value !== undefined) result[name] = value;
      }));
      return result;
    };
    const files = { [dataManifestFile]:manifest };
    files[classificationsFile] = await tolerate(classificationsFile, () => readJSONFile(handle, manifest.classifications || classificationsFile));
    files[notesDirectoryName] = await readAll(notesDirectoryName, (manifest.notes || []).flatMap(entry => entry.config && entry.markdown ? [entry.config, entry.markdown] : [entry.file]));
    files[todosDirectoryName] = await readAll(todosDirectoryName, (manifest.todos || []).map(entry => entry.file));
    if (Number(manifest.version) >= dataFolderVersion) {
      // v5 起按 manifest.boardFiles 清单从 boards/ 目录逐板读取。
      files[boardsDirectoryName] = await readAll(boardsDirectoryName, (manifest.boardFiles || []).map(entry => entry.file));
    } else {
      try { files[boardsFile] = await readJSONFile(handle, manifest.boards || boardsFile); }
      catch (error) { if (error?.name !== 'NotFoundError') throw error; }
    }
    // 操作历史读不出来不影响内容。
    files[historyFile] = await readJSONFile(handle, manifest.history || historyFile).catch(() => undefined);
    const { payload, health } = salvagePortableBundle({ format:'acta-data-folder-bundle', version:Number(manifest.version), files, damaged, missing });
    delete payload.damaged;
    const loadedLibrary = parsePortableDataFolderBundle(payload);
    // v4 及更早的档案没有 boards/ 目录：首次读取后立即补写，把计划板
    // 迁移为逐板文件，并清掉旧位置的 boards.json。
    if (Number(manifest.version) < dataFolderVersion) {
      await saveDataFolder(handle, loadedLibrary, health);
      try { await handle.removeEntry(boardsFile); } catch { /* 旧档案本就没有该文件 */ }
    }
    return { library:loadedLibrary, health };
  }

  function createWebFolderAdapter(handle, kind) {
    return {
      kind: 'web', handle, label: handle.name || uiText('localFolder'),
      health: () => folderHealth.get(handle) || null,
      save: librarySnapshot => saveDataFolder(handle, librarySnapshot, folderHealth.get(handle)),
      load: async () => {
        const { library:loadedLibrary, health } = await loadDataFolder(handle);
        folderHealth.set(handle, health);
        return loadedLibrary;
      },
      version: async () => {
        try {
          const file = await (await handle.getFileHandle(dataManifestFile)).getFile();
          return `${file.lastModified}:${file.size}`;
        } catch (error) {
          if (error?.name === 'NotFoundError') return '';
          throw error;
        }
      }
    };
  }

  function createNativeFolderAdapter(folder, bridge, label = folder) {
    return {
      kind: 'native', folder, label,
      health: () => folderHealth.get(folder) || null,
      save: librarySnapshot => bridge.uploadLibrary(folder, createPortableDataFolderBundle(librarySnapshot, folderHealth.get(folder))),
      load: async () => {
        let payload = (await bridge.downloadLibrary(folder)).library;
        let health = null;
        if (payload?.format === 'acta-data-folder-bundle' && isRecord(payload.files?.[dataManifestFile])) {
          ({ payload, health } = salvagePortableBundle(payload));
          delete payload.damaged;
        }
        const loadedLibrary = parsePortableDataFolderBundle(payload);
        folderHealth.set(folder, health);
        // v3 及更早的档案没有计划板文件：读进来后立刻回写一次，档案升到 v4。
        if (payload?.format !== 'acta-data-folder-bundle'
          || Number(payload.version) < dataFolderVersion
          || Number(payload?.files?.[dataManifestFile]?.version) < dataFolderVersion) {
          await bridge.uploadLibrary(folder, createPortableDataFolderBundle(loadedLibrary, health));
        }
        return loadedLibrary;
      },
      version: async () => ''
    };
  }

  const profileLibraryStorageKey = id => `acta.data.profile.${id}.v1`;
  // 本地档案的历史独立键：历史跟随档案（切档案即换历史），与档案数据
  // 分键存储，互不挤占配额。
  const profileHistoryStorageKey = id => `acta.data.profile.${id}.history.v1`;
  const createBlankLibrary = () => {
    const blank = createDefaultLibrary();
    blank.items = [];
    // 空白档案从空的操作历史开始，不沿用当前档案的。
    return attachHistory(clearLegacyTags(normalizeLibrary(blank)), []);
  };

  function localProfileLocation() {
    if (window.actaDesktop) return profileText('localDesktop');
    if (window.Capacitor?.Plugins) return profileText('localNative');
    return profileText('localBrowser');
  }

  function createLocalProfileAdapter(profile) {
    return {
      kind:'local', label:localProfileLocation(), profile,
      save:async librarySnapshot => {
        const history = { format:'acta-history', version:1, entries:historyForSnapshot(librarySnapshot) };
        const storeHistory = entries => localStorage.setItem(profileHistoryStorageKey(profile.id), JSON.stringify({ ...history, entries }));
        try {
          localStorage.setItem(profileLibraryStorageKey(profile.id), JSON.stringify(clearLegacyTags(JSON.parse(JSON.stringify(librarySnapshot)))));
          // 内容已经存好；空间不够时先缩短操作历史，不把它算作保存失败。
          try { storeHistory(history.entries); }
          catch { try { storeHistory(history.entries.slice(0, 40)); } catch { /* 历史保留上一次的 */ } }
        }
        catch (error) {
          if (error?.name === 'QuotaExceededError' || error?.code === 22) throw new Error(profileText('localQuota'));
          throw error;
        }
      },
      load:async () => {
        const raw = localStorage.getItem(profileLibraryStorageKey(profile.id));
        if (!raw) {
          const error = new Error('Profile data not found');
          error.name = 'NotFoundError';
          throw error;
        }
        let history;
        try { history = JSON.parse(localStorage.getItem(profileHistoryStorageKey(profile.id)) || 'null'); } catch { history = null; }
        return attachHistory(parseLibraryPayload(raw), history?.entries);
      },
      version:async () => profile.updatedAt || ''
    };
  }

  async function platformRequest(url, options = {}) {
    const desktopRequest = window.actaDesktop?.webDavRequest;
    if (desktopRequest) {
      const result = await desktopRequest(url, {
        method:options.method || 'GET', headers:options.headers || {}, body:options.body
      });
      const headerEntries = Object.entries(result.headers || {});
      return {
        ok:result.status >= 200 && result.status < 300,
        status:result.status,
        headers:{ get:name => headerEntries.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1] || null },
        text:async () => result.body || ''
      };
    }
    const nativeHttp = window.Capacitor?.Plugins?.CapacitorHttp;
    if (nativeHttp?.request && window.Capacitor?.isNativePlatform?.()) {
      const result = await nativeHttp.request({
        url, method:options.method || 'GET', headers:options.headers || {}, data:options.body,
        responseType:'text', connectTimeout:30000, readTimeout:30000, disableRedirects:false
      });
      const headerEntries = Object.entries(result.headers || {});
      const raw = typeof result.data === 'string' ? result.data : JSON.stringify(result.data ?? '');
      return {
        ok:result.status >= 200 && result.status < 300,
        status:result.status,
        headers:{ get:name => headerEntries.find(([key]) => key.toLowerCase() === name.toLowerCase())?.[1] || null },
        text:async () => raw
      };
    }
    return fetch(url, options);
  }

  function describeWebDavNetworkError(error, requestUrl) {
    const message = String(error?.message || error || 'Unknown network error');
    if (!/failed to fetch|networkerror|load failed|network request failed/i.test(message)) return message;
    let target;
    try { target = new URL(requestUrl); } catch { return syncText('webDavNetwork'); }
    if (location.protocol === 'https:' && target.protocol === 'http:') return syncText('webDavMixedContent');
    const nativeTransport = Boolean(window.actaDesktop?.webDavRequest || (window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.CapacitorHttp));
    return nativeTransport ? syncText('webDavNetwork') : syncText('webDavCors');
  }

  async function runWithConcurrency(values, limit, worker) {
    let cursor = 0;
    const runners = Array.from({ length:Math.min(limit, values.length) }, async () => {
      while (cursor < values.length) {
        const index = cursor++;
        await worker(values[index], index);
      }
    });
    await Promise.all(runners);
  }

  function normalizeWebDavServer(value) {
    const raw = String(value || '').trim();
    const url = new URL(raw);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error(syncText('invalidWebDavUrl'));
    url.username = '';
    url.password = '';
    url.hash = '';
    url.search = '';
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url.toString();
  }

  function webDavAuthorization(username, password) {
    if (!username && !password) return '';
    const bytes = new TextEncoder().encode(`${username}:${password}`);
    let binary = '';
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return `Basic ${btoa(binary)}`;
  }

  function createWebDavAdapter(configuration) {
    const config = {
      server:normalizeWebDavServer(configuration.server),
      username:String(configuration.username || ''),
      password:String(configuration.password || '')
    };
    const baseUrl = new URL(config.server);
    const resourceUrl = path => {
      const url = new URL(baseUrl.toString());
      const encodedPath = String(path || '').split('/').filter(Boolean).map(encodeURIComponent).join('/');
      url.pathname = `${baseUrl.pathname}${encodedPath}${path && String(path).endsWith('/') ? '/' : ''}`;
      return url.toString();
    };
    const auth = webDavAuthorization(config.username, config.password);

    async function request(path = '', options = {}) {
      const headers = { ...(options.headers || {}) };
      if (auth) headers.Authorization = auth;
      const targetUrl = resourceUrl(path);
      let response;
      try {
        response = await platformRequest(targetUrl, {
          method:options.method || 'GET',
          headers,
          body:options.body,
          cache:'no-store',
          redirect:'follow'
        });
      } catch (error) {
        throw new Error(describeWebDavNetworkError(error, targetUrl));
      }
      const raw = options.method === 'HEAD' ? '' : await response.text();
      const accepted = response.ok || (options.allow || []).includes(response.status);
      if (!accepted) {
        const error = new Error(`WebDAV HTTP ${response.status}${raw ? `: ${raw.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)}` : ''}`);
        error.status = response.status;
        if (response.status === 404) error.name = 'NotFoundError';
        throw error;
      }
      return { response, raw };
    }

    async function ensureCollection(path = '') {
      try {
        await request(path, {
          method:'PROPFIND',
          headers:{ Depth:'0', 'Content-Type':'application/xml; charset=utf-8' },
          body:'<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>'
        });
        return;
      } catch (error) {
        if (error.status !== 404) throw error;
      }
      await request(path, { method:'MKCOL', allow:[201, 405] });
    }

    async function readJSON(path) {
      const { raw } = await request(path, { headers:{ Accept:'application/json' } });
      return JSON.parse(raw);
    }

    async function readText(path) {
      const { raw } = await request(path, { headers:{ Accept:'text/markdown, text/plain' } });
      return raw;
    }

    async function writeJSON(path, value) {
      await request(path, {
        method:'PUT',
        headers:{ 'Content-Type':'application/json; charset=utf-8' },
        body:JSON.stringify(value, null, 2)
      });
    }

    async function writeText(path, value) {
      await request(path, {
        method:'PUT',
        headers:{ 'Content-Type':'text/markdown; charset=utf-8' },
        body:String(value || '')
      });
    }

    async function listCollection(path) {
      const { raw } = await request(path, {
        method:'PROPFIND',
        headers:{ Depth:'1', 'Content-Type':'application/xml; charset=utf-8' },
        body:'<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>'
      });
      const documentNode = new DOMParser().parseFromString(raw, 'application/xml');
      return [...documentNode.getElementsByTagNameNS('DAV:', 'href')].map(node => {
        try {
          const pathname = new URL(node.textContent, baseUrl).pathname.replace(/\/$/, '');
          return decodeURIComponent(pathname.slice(pathname.lastIndexOf('/') + 1));
        } catch { return ''; }
      }).filter(Boolean);
    }

    async function cleanCollection(path, expectedFiles) {
      const stale = (await listCollection(path)).filter(name => /^(?:item|board)-[A-Za-z0-9-]+\.(?:json|md)$/i.test(name) && !expectedFiles.has(name));
      await runWithConcurrency(stale, 3, name => request(`${path}/${name}`, { method:'DELETE', allow:[204, 404] }));
    }

    async function save(librarySnapshot) {
      const documents = createDataFolderDocuments(librarySnapshot);
      await ensureCollection('');
      await Promise.all([
        ensureCollection(notesDirectoryName + '/'),
        ensureCollection(todosDirectoryName + '/'),
        ensureCollection(boardsDirectoryName + '/')
      ]);
      await runWithConcurrency([
        ...documents.notes.flatMap(entry => [
          { path:`${notesDirectoryName}/${entry.configFile}`, value:entry.config, type:'json' },
          { path:`${notesDirectoryName}/${entry.markdownFile}`, value:entry.markdown, type:'text' }
        ]),
        ...documents.todos.map(entry => ({ path:`${todosDirectoryName}/${entry.file}`, value:entry.document, type:'json' })),
        ...documents.boardFiles.map(entry => ({ path:`${boardsDirectoryName}/${entry.file}`, value:entry.document, type:'json' }))
      ], 4, entry => entry.type === 'text' ? writeText(entry.path, entry.value) : writeJSON(entry.path, entry.value));
      await writeJSON(classificationsFile, documents.classifications);
      await writeJSON(historyFile, documents.history);
      await writeJSON(dataManifestFile, documents.manifest);
      await Promise.all([
        cleanCollection(notesDirectoryName + '/', new Set(documents.notes.flatMap(entry => [entry.configFile, entry.markdownFile]))),
        cleanCollection(todosDirectoryName + '/', new Set(documents.todos.map(entry => entry.file))),
        cleanCollection(boardsDirectoryName + '/', new Set(documents.boardFiles.map(entry => entry.file)))
      ]);
      // 旧档案的 boards.json 已迁移进 boards/ 目录：清掉旧位置，避免两份数据。
      await request(boardsFile, { method:'DELETE', allow:[204, 404] });
    }

    async function load() {
      const manifest = await readJSON(dataManifestFile);
      const classifications = await readJSON(manifest.classifications || classificationsFile);
      const notes = new Array((manifest.notes || []).length);
      const todos = new Array((manifest.todos || []).length);
      await runWithConcurrency(manifest.notes || [], 4, async (entry, index) => {
        notes[index] = entry.config && entry.markdown
          ? { config:await readJSON(`${notesDirectoryName}/${entry.config}`), markdown:await readText(`${notesDirectoryName}/${entry.markdown}`) }
          : await readJSON(`${notesDirectoryName}/${entry.file}`);
      });
      await runWithConcurrency(manifest.todos || [], 4, async (entry, index) => { todos[index] = await readJSON(`${todosDirectoryName}/${entry.file}`); });
      let boards;
      if (Number(manifest.version) >= dataFolderVersion) {
        // v5 起按 manifest.boardFiles 清单从 boards/ 目录逐板读取。
        const boardDocuments = new Array((manifest.boardFiles || []).length);
        await runWithConcurrency(manifest.boardFiles || [], 4, async (entry, index) => {
          boardDocuments[index] = await readJSON(`${boardsDirectoryName}/${entry.file}`);
        });
        boards = { format:'acta-boards', version:1, boards:boardDocuments.map(document => document?.board || document) };
      } else {
        try { boards = await readJSON(manifest.boards || boardsFile); }
        catch (error) { if (error.status !== 404) throw error; }
      }
      let history;
      try { history = await readJSON(manifest.history || historyFile); }
      catch (error) { if (error.status !== 404) throw error; }
      const loadedLibrary = attachHistory(libraryFromDataFolderDocuments({ manifest, classifications, notes, todos, boards }), history?.entries);
      if (Number(manifest.version) < dataFolderVersion) await save(loadedLibrary);
      return loadedLibrary;
    }

    // '' 表示网盘上还没有数据；'present' 表示有数据但服务器不提供版本标记，
    // 调用方须读内容比对，不能当作没变化。
    async function version() {
      try {
        const { response } = await request(dataManifestFile, { method:'HEAD' });
        return response.headers.get('ETag') || response.headers.get('Last-Modified') || 'present';
      } catch (error) {
        if (error.status === 404) return '';
        throw error;
      }
    }

    return {
      kind:'webdav',
      label:config.server,
      config,
      probe:async () => {
        await ensureCollection('');
        await Promise.all([ensureCollection(notesDirectoryName + '/'), ensureCollection(todosDirectoryName + '/')]);
        return true;
      },
      save,
      load,
      version
    };
  }

  async function chooseFolderAdapter(kind, handleKey = '') {
    const bridge = getSyncBridge();
    const chooseNativeFolder = async () => {
      const selection = await bridge.chooseSyncFolder();
      if (!selection) return null;
      const folder = typeof selection === 'string' ? selection : (selection.folder || selection.uri);
      if (!folder) return null;
      return createNativeFolderAdapter(folder, bridge, typeof selection === 'string' ? selection : (selection.label || selection.name || folder));
    };
    if (bridge && window.Capacitor?.isNativePlatform?.()) return chooseNativeFolder();
    if (window.showDirectoryPicker) {
      try {
        const pickerId = `acta-${String(kind).replace(/[^a-z0-9_-]/gi, '-').slice(0, 48)}`;
        const handle = await window.showDirectoryPicker({ id:pickerId, mode:'readwrite', startIn:'documents' });
        if (handle.requestPermission && await handle.requestPermission({ mode:'readwrite' }) !== 'granted') throw new Error(uiText('noFolderPermission'));
        if (handleKey) await storeDirectoryHandle(handleKey, handle);
        return createWebFolderAdapter(handle, kind);
      } catch (error) {
        if (error?.name === 'AbortError') return null;
        if (!bridge || !['SecurityError', 'NotSupportedError'].includes(error?.name)) throw error;
      }
    }
    if (bridge) return chooseNativeFolder();
    throw new Error(uiText('unsupportedFolder'));
  }

  // 载入的数据没有携带计划板（v3 及更早的档案、旧的 acta-library.json、
  // 旧设备推来的同步包）时，保留当前内存里的板子，并让下一次保存把它们
  // 写进档案——「读一次旧档案」不再等于「计划板全部清空」。
  let boardsCarriedFromLegacySource = false;
  // 每次编辑或换入数据都递增：耗时的下载 / 备份结束时据此发现「这期间又有
  // 新内容」，不拿旧结果覆盖。
  let libraryRevision = 0;
  // 有编辑还没有成功写进档案（含等待中的 320 毫秒与失败后的重试期）。
  let workspaceDirty = false;
  let workspaceSaveError = null;
  let workspaceRetryTimer = null;

  function replaceLibrary(nextLibrary, options = {}) {
    const next = clearLegacyTags(normalizeLibrary(nextLibrary));
    if (!Array.isArray(next.boards)) {
      const carried = Array.isArray(library?.boards) ? library.boards : [];
      if (carried.length) {
        next.boards = carried;
        // 同步回原始快照：多处调用随后会把「刚载入的那份数据」原样存回档案，
        // 只在 next 上补板子会被那次保存重新写成空板。
        if (nextLibrary && typeof nextLibrary === 'object') nextLibrary.boards = carried;
        boardsCarriedFromLegacySource = true;
      }
    }
    library = next;
    libraryRevision += 1;
    if (snapshotHistory.has(nextLibrary)) applyProfileHistory(snapshotHistory.get(nextLibrary));
    statsSelection.clear();
    // 换了一份数据不等于选中了内容：保持空态，等用户自己点开。
    selectedId = null;
    // 刷新（下拉刷新 / 刷新按钮）传 keepView：数据更新不改变用户所在视图
    // 与筛选——收集箱里「所有笔记 / 所有待办」的类型筛选、其他筛选与搜索
    // 词都保持，只有归类视图的归类已被删时回落收集箱。数据替换类调用
    // （导入 / 下载 / 局域网接收 / 切换档案）保持默认，回到收集箱并清筛选。
    if (options.keepView !== true) {
      currentView = 'inbox';
      resetListFilters();
      searchQuery = '';
      byId('searchInput').value = '';
      // 行内类型分段与面板的选中态由随后的 renderAll → syncListFilterUI 同步。
    } else {
      if (currentView.startsWith('folder:') && !getFolder(currentView.slice(7))) currentView = 'inbox';
    }
    mobileEditorOpen = false;
    renderAll();
  }

  // 承接来的计划板只在内存里，必须立刻回写档案，否则下次启动又只剩空板。
  function persistCarriedBoards() {
    if (!boardsCarriedFromLegacySource) return;
    boardsCarriedFromLegacySource = false;
    persist();
  }

  const activeDataProfile = () => dataProfiles.find(profile => profile.id === uiSettings.activeDataProfileId) || null;
  const dataProfileById = id => dataProfiles.find(profile => profile.id === id) || null;
  const profileLocation = profile => profile?.storage === 'local' ? localProfileLocation() : (profile?.label || profile?.folder || profileText('folder'));
  const profileStats = (profile, snapshot = null) => {
    const source = snapshot?.items || [];
    if (snapshot) {
      profile.noteCount = source.filter(item => item.type === 'note' && !isTrashed(item)).length;
      profile.todoCount = source.filter(item => item.type === 'todo' && !isTrashed(item)).length;
      profile.updatedAt = new Date().toISOString();
    }
    return { notes:Number(profile.noteCount) || 0, todos:Number(profile.todoCount) || 0 };
  };

  function saveDataProfileRegistry() {
    uiSettings.dataProfiles = dataProfiles.map(profile => ({ ...profile }));
    saveUISettings();
  }

  function uniqueProfileName(baseName) {
    const normalizedBase = String(baseName || profileText('newName')).trim() || profileText('newName');
    if (!dataProfiles.some(profile => profile.name.toLocaleLowerCase() === normalizedBase.toLocaleLowerCase())) return normalizedBase;
    let index = 2;
    while (dataProfiles.some(profile => profile.name.toLocaleLowerCase() === `${normalizedBase} ${index}`.toLocaleLowerCase())) index += 1;
    return `${normalizedBase} ${index}`;
  }

  function applyAdapterToProfile(profile, adapter, handleKey = profile.handleKey || '') {
    if (adapter.kind === 'local') {
      profile.storage = 'local';
      delete profile.folder;
      delete profile.handleKey;
      profile.label = localProfileLocation();
      return;
    }
    profile.storage = 'folder';
    profile.label = adapter.label;
    if (adapter.kind === 'native') {
      profile.folder = adapter.folder;
      delete profile.handleKey;
    } else {
      profile.handleKey = handleKey;
      delete profile.folder;
    }
  }

  async function adapterForDataProfile(profile, interactive = false) {
    if (!profile || profile.storage === 'local') return createLocalProfileAdapter(profile);
    const bridge = getSyncBridge();
    if (profile.folder && bridge) return createNativeFolderAdapter(profile.folder, bridge, profile.label || profile.folder);
    if (profile.handleKey) {
      const handle = await readDirectoryHandle(profile.handleKey);
      if (!handle) throw new Error(profileText('unavailable'));
      let permission = handle.queryPermission ? await handle.queryPermission({ mode:'readwrite' }) : 'granted';
      if (permission !== 'granted' && interactive && handle.requestPermission) permission = await handle.requestPermission({ mode:'readwrite' });
      if (permission !== 'granted') throw new Error(profileText('unavailable'));
      return createWebFolderAdapter(handle, 'profile');
    }
    throw new Error(profileText('unavailable'));
  }

  async function inspectFolderAdapter(adapter) {
    if (adapter.kind === 'web') {
      const handle = adapter.handle;
      const sample = [];
      let hasActaData = false;
      let empty = true;
      for await (const [name] of handle.entries()) {
        empty = false;
        if (name === dataManifestFile || name === legacyLibraryFile) hasActaData = true;
        if (sample.length < 20) sample.push(name);
      }
      return { empty, hasActaData, sample };
    }
    if (adapter.kind === 'native') {
      const bridge = getSyncBridge();
      if (bridge?.inspectFolder) {
        try {
          const result = await bridge.inspectFolder(adapter.folder);
          if (result && typeof result.empty === 'boolean') return { empty: result.empty, hasActaData: Boolean(result.hasActaData), sample: Array.isArray(result.sample) ? result.sample : [] };
        } catch { /* fall back to downloadLibrary detection below */ }
      }
      try { await bridge.downloadLibrary(adapter.folder); return { empty:false, hasActaData:true, sample:[] }; }
      catch { return { empty:true, hasActaData:false, sample:[] }; }
    }
    return { empty:true, hasActaData:false, sample:[] };
  }

  // 不能选文件夹的浏览器：导出是单个 .json，这里负责把它读回来。
  async function importEmergencyCopy(status) {
    const file = await new Promise(resolve => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', () => resolve(input.files?.[0] || null), { once:true });
      input.addEventListener('cancel', () => resolve(null), { once:true });
      input.click();
    });
    if (!file) return;
    const snapshot = parsePortableDataFolderBundle(JSON.parse(await file.text()));
    const profile = await saveSnapshotAsProfile(snapshot, file.name.replace(/\.json$/i, ''));
    await activateDataProfile(profile.id, { notify:false });
    setStatus(status, profileText('imported', profile.name), 'success');
  }

  async function saveSnapshotAsProfile(snapshot, baseName) {
    const profile = { id:uid(), name:uniqueProfileName(baseName), storage:'local', label:localProfileLocation(), noteCount:0, todoCount:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
    profileStats(profile, snapshot);
    await createLocalProfileAdapter(profile).save(snapshot);
    dataProfiles.push(profile);
    saveDataProfileRegistry();
    renderDataProfiles();
    return profile;
  }

  async function readExistingProfile() {
    const status = byId('workspaceStatus');
    try {
      if (!getSyncBridge() && !window.showDirectoryPicker) { await importEmergencyCopy(status); return; }
      setStatus(status, profileText('readingExisting'), '');
      const profileId = uid();
      const handleKey = `profile:${profileId}`;
      const adapter = await chooseFolderAdapter('profile', handleKey);
      if (!adapter) { setStatus(status, profileText('ready'), 'success'); return; }
      const inspect = await inspectFolderAdapter(adapter);
      if (!inspect.hasActaData) {
        if (handleKey) await removeDirectoryHandle(handleKey).catch(() => {});
        setStatus(status, profileText('noExistingData', adapter.label || profileText('folder')), 'error');
        return;
      }
      const snapshot = await adapter.load();
      const profile = { id:profileId, name:uniqueProfileName(adapter.label || profileText('newName')), storage:'folder', label:adapter.label, noteCount:0, todoCount:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
      applyAdapterToProfile(profile, adapter, handleKey);
      profileStats(profile, snapshot);
      dataProfiles.push(profile);
      saveDataProfileRegistry();
      await activateDataProfile(profile.id, { adapter, notify:false });
      setStatus(status, profileText('imported', profile.name), 'success');
    } catch (error) {
      setStatus(status, error.message, 'error');
    }
  }

  function renderDataProfiles() {
    const copy = profileMessages[uiSettings.language] || profileMessages.zh;
    const active = activeDataProfile();
    byId('newDataProfile').querySelector('span').textContent = copy.newProfile;
    byId('readDataProfile').querySelector('span').textContent = copy.readExisting;
    byId('refreshDataProfile').querySelector('span').textContent = copy.refreshData;
    // 备份入口三件套（页面上的立即备份、面板里的立即备份、备份管理）跟随语言。
    [byId('createDataBackup'), byId('createBackupInline')].forEach(button => {
      const label = button?.querySelector('span');
      if (label) label.textContent = copy.createBackup;
    });
    const backupManagerLabel = byId('backupManagerButton')?.querySelector('span');
    if (backupManagerLabel) backupManagerLabel.textContent = copy.backupManager;
    const backupManagerTitle = byId('backupManagerTitle');
    if (backupManagerTitle) backupManagerTitle.textContent = copy.backupManager;
    const backupManagerSubtitle = byId('backupManagerSubtitle');
    if (backupManagerSubtitle) backupManagerSubtitle.textContent = copy.backupManagerSubtitle;
    byId('newDataProfileTitle').textContent = copy.newProfile;
    byId('newDataProfileNameLabel').textContent = copy.name;
    byId('newDataProfileStorageLabel').textContent = copy.location;
    byId('newDataProfileLocalLabel').textContent = localProfileLocation();
    byId('newDataProfileFolderLabel').textContent = copy.folder;
    byId('cancelDataProfile').textContent = copy.cancel;
    byId('confirmDataProfile').querySelector('span').textContent = copy.createOpen;
    byId('dataProfileListTitle').textContent = copy.profiles;
    byId('dataProfileCount').textContent = profileText('count', dataProfiles.length);
    byId('activeDataProfileSummary').textContent = active ? profileText('activeSummary', active.name) : '';
    const browserNotice = byId('browserStorageNotice');
    browserNotice.hidden = Boolean(window.actaDesktop || window.Capacitor?.Plugins);
    browserNotice.querySelector('b').textContent = copy.browserTitle;
    browserNotice.querySelector('span').textContent = copy.browserHint;
    const list = byId('dataProfileList');
    list.innerHTML = dataProfiles.map((profile, index) => {
      const isActive = profile.id === active?.id;
      const editing = profile.id === editingDataProfileId;
      const stats = profileStats(profile);
      const location = profileLocation(profile);
      return `<article class="data-profile-card${isActive ? ' active' : ''}${editing ? ' editing' : ''}" role="listitem" data-profile-id="${escapeHTML(profile.id)}" style="--profile-delay:${Math.min(index * 45, 220)}ms">
        <div class="data-profile-card-main">
          <span class="data-profile-card-icon"><svg><use href="#i-${profile.storage === 'local' ? 'database' : 'folder'}"/></svg></span>
          <div class="data-profile-card-copy"><div class="data-profile-card-title"><b>${escapeHTML(profile.name)}</b>${isActive ? `<span class="data-profile-active-badge">${escapeHTML(copy.active)}</span>` : ''}</div><span class="data-profile-card-path" title="${escapeHTML(location)}">${escapeHTML(location)}</span><small class="data-profile-card-meta">${escapeHTML(profileText('stats', stats.notes, stats.todos))}</small></div>
          <div class="data-profile-card-actions"><button class="data-profile-action ${isActive ? 'current' : 'primary'}" type="button" data-profile-action="switch" ${isActive ? 'disabled' : ''}><svg><use href="#i-${isActive ? 'check' : 'database'}"/></svg><span>${escapeHTML(isActive ? copy.current : copy.open)}</span></button><button class="data-profile-action" type="button" data-profile-action="edit" aria-expanded="${editing}"><svg><use href="#i-edit"/></svg><span>${escapeHTML(copy.edit)}</span></button></div>
        </div>
        <div class="data-profile-editor"><div class="data-profile-editor-inner"><div class="data-profile-edit-grid"><input class="data-profile-edit-name" data-profile-name-input value="${escapeHTML(profile.name)}" maxlength="60" aria-label="${escapeHTML(copy.name)}"/><button class="data-profile-action primary" type="button" data-profile-action="save-name"><svg><use href="#i-check"/></svg><span>${escapeHTML(copy.saveName)}</span></button></div><div class="data-profile-location-row"><svg><use href="#i-${profile.storage === 'local' ? 'database' : 'folder'}"/></svg><span><b>${escapeHTML(copy.locationLabel)}</b><small title="${escapeHTML(location)}">${escapeHTML(location)}</small></span><button class="data-profile-action" type="button" data-profile-action="change-location"><svg><use href="#i-folder"/></svg><span>${escapeHTML(copy.changeLocation)}</span></button></div><div class="data-profile-editor-actions"><button class="data-profile-action danger" type="button" data-profile-action="delete" ${dataProfiles.length <= 1 ? 'disabled' : ''} title="${escapeHTML(dataProfiles.length <= 1 ? copy.lastProfile : copy.deleteProfile)}"><svg><use href="#i-trash"/></svg><span>${escapeHTML(copy.deleteProfile)}</span></button><button class="data-profile-action" type="button" data-profile-action="copy"><svg><use href="#i-copy"/></svg><span>${escapeHTML(copy.copy)}</span></button><button class="data-profile-action" type="button" data-profile-action="export"><svg><use href="#i-upload"/></svg><span>${escapeHTML(copy.export)}</span></button></div></div></div>
      </article>`;
    }).join('');
    if (editingDataProfileId) requestAnimationFrame(() => list.querySelector(`[data-profile-id="${CSS.escape(editingDataProfileId)}"] [data-profile-name-input]`)?.focus());
    lanProfilesChangedHook?.();
  }

  function updateWorkspaceUI() {
    const profile = activeDataProfile();
    const connected = Boolean(profile && workspaceAdapter);
    const displayName = profile?.name || uiText('actaData');
    byId('workspaceButton').querySelector('b').textContent = displayName;
    const cardStatus = byId('workspaceCardStatus');
    cardStatus.textContent = profile ? profileLocation(profile) : profileText('initializing');
    cardStatus.className = `workspace-card-status ${connected ? 'connected' : 'demo'}`;
    window.actaDataName = displayName;
  }

  async function queueWorkspaceSave(librarySnapshot = JSON.parse(JSON.stringify(library))) {
    const profile = activeDataProfile();
    const adapter = workspaceAdapter;
    if (!profile || !adapter) throw new Error(profileText('unavailable'));
    const snapshot = clearLegacyTags(JSON.parse(JSON.stringify(librarySnapshot)));
    const revision = libraryRevision;
    profileStats(profile, snapshot);
    workspaceWriteQueue = workspaceWriteQueue.catch(() => {}).then(() => adapter.save(snapshot)).then(() => {
      if (libraryRevision === revision) workspaceDirty = false;
      workspaceSaveError = null;
      clearTimeout(workspaceRetryTimer);
      clearAppAlert('save');
      saveDataProfileRegistry();
      // 局域网同步服务在运行时保持快照最新，“发送到对方”始终是当前内容。
      lanSyncUpdateMeta();
    });
    return workspaceWriteQueue;
  }

  async function flushCurrentDataProfile() {
    clearTimeout(saveTimer);
    if (workspaceAdapter && activeDataProfile()) await queueWorkspaceSave();
  }

  // 重新读取档案前先把还没落盘的编辑写进去；写不进去就不读，免得丢掉它们。
  async function settleUnsavedEdits() {
    if (workspaceDirty) await flushCurrentDataProfile();
  }

  persist = function persistWorkspace() {
    const saveState = byId('saveState');
    clearLegacyTags(library);
    libraryRevision += 1;
    workspaceDirty = true;
    scheduleAutomaticSync();
    saveState.textContent = t('saving');
    saveState.classList.add('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { void saveWorkspaceNow(); }, 320);
  };

  // 把当前内容写进档案。失败时亮起常驻提示条并每 15 秒自动重试，直到写进去。
  async function saveWorkspaceNow() {
    const saveState = byId('saveState');
    clearTimeout(saveTimer);
    clearTimeout(workspaceRetryTimer);
    const revision = libraryRevision;
    try {
      try { saveRendererSettings(); } catch (error) { reportSettingsSaveFailure(error); }
      await queueWorkspaceSave();
      if (libraryRevision !== revision) return true;
      saveState.textContent = t('saved');
      saveState.classList.remove('saving');
      return true;
    } catch (error) {
      saveState.textContent = uiText('saveFailed', '').replace(/[:：]\s*$/, '');
      saveState.classList.remove('saving');
      setStatus(byId('workspaceStatus'), error.message || String(error), 'error');
      reportWorkspaceSaveFailure(error);
      return false;
    }
  }

  function reportWorkspaceSaveFailure(error) {
    workspaceSaveError = error;
    clearTimeout(workspaceRetryTimer);
    workspaceRetryTimer = setTimeout(() => { if (workspaceSaveError) void saveWorkspaceNow(); }, 15000);
    setAppAlert('save', {
      tone:'danger',
      title:safetyText('saveFailTitle'),
      detail:safetyText('saveFailDetail', error?.message || String(error)),
      actions:[
        { label:safetyText('retry'), primary:true, run:saveWorkspaceNow },
        { label:safetyText('exportCopy'), run:exportEmergencyCopy }
      ]
    });
  }

  // 把屏幕上的内容另存到用户选的位置，不依赖原来的保存位置。
  async function exportEmergencyCopy() {
    const snapshot = clearLegacyTags(JSON.parse(JSON.stringify(library)));
    try {
      if (getSyncBridge() || window.showDirectoryPicker) {
        const adapter = await chooseFolderAdapter('export');
        if (!adapter) return;
        if ((await inspectFolderAdapter(adapter)).hasActaData) throw new Error(safetyText('exportNotEmpty'));
        await adapter.save(snapshot);
      } else {
        const url = URL.createObjectURL(new Blob([JSON.stringify(createPortableDataFolderBundle(snapshot))], { type:'application/json' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `Acta-${localDayKey()}.json`;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
      showToast(safetyText('exportDone'));
    } catch (error) { showSyncNotice(error.message || String(error), 'error'); }
  }

  // 网页版关闭页面前，还有没存进去的内容就让浏览器先问一句。
  if (!window.actaDesktop && !window.Capacitor?.isNativePlatform?.()) {
    window.addEventListener('beforeunload', event => { if (workspaceSaveError) event.preventDefault(); });
  }

  // The debounced save plus the async write queue can outlive a closed window or a
  // backgrounded tab, so flush pending edits on pagehide. Local profiles finish
  // synchronously inside the call; folder profiles fire the write and let it land.
  const flushPendingSaves = () => {
    clearTimeout(saveTimer);
    clearTimeout(autoSyncSaveTimer);
    autoSyncSaveTimer = null;
    if (workspaceDirty) flushCurrentDataProfile().catch(reportWorkspaceSaveFailure);
  };
  window.addEventListener('pagehide', flushPendingSaves);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingSaves();
  });

  function missingLibraryFile(error) {
    return error?.name === 'NotFoundError' || /ENOENT|not found|没有 (acta-library|acta-manifest)|不存在|Profile data not found/i.test(error?.message || '');
  }

  async function activateDataProfile(profileId, { adapter = null, createIfMissing = false, notify = true, interactive = false } = {}) {
    const profile = dataProfileById(profileId);
    if (!profile) return;
    const previousId = uiSettings.activeDataProfileId;
    // 加载中提示：文件夹 / 远程档案的读取可能明显耗时，先落一行状态；
    // 失败时各调用点的 catch 会以错误状态覆盖，成功时由结果提示接管。
    if (previousId && previousId !== profileId) {
      setStatus(byId('workspaceStatus'), profileText('loadingProfile', profile.name), '');
    }
    if (workspaceAdapter && previousId && previousId !== profileId) await flushCurrentDataProfile();
    const nextAdapter = adapter || await adapterForDataProfile(profile, interactive);
    let snapshot;
    try { snapshot = await nextAdapter.load(); }
    catch (error) {
      // 曾经有内容的档案突然找不到了（移动硬盘没插、文件夹被移走）：
      // 不能就地新建一份空的顶上，如实报错。
      const known = profileStats(profile);
      if (!createIfMissing || !missingLibraryFile(error)) throw error;
      if (known.notes + known.todos > 0) throw new Error(safetyText('dataMissing', profileLocation(profile)));
      snapshot = createBlankLibrary();
      await nextAdapter.save(snapshot);
    }
    workspaceAdapter = nextAdapter;
    uiSettings.activeDataProfileId = profile.id;
    settings.syncFolder = nextAdapter.kind === 'native' ? nextAdapter.folder : '';
    uiSettings.workspaceLabel = nextAdapter.label;
    profile.label = profile.storage === 'local' ? localProfileLocation() : nextAdapter.label;
    profileStats(profile, snapshot);
    dataProfiles.forEach(entry => { if (entry.standInFor === profile.id) delete entry.standInFor; });
    saveDataProfileRegistry();
    try { saveRendererSettings(); } catch (error) { reportSettingsSaveFailure(error); }
    replaceLibrary(snapshot);
    updateWorkspaceUI();
    renderDataProfiles();
    byId('saveState').textContent = t('saved');
    byId('saveState').classList.remove('saving');
    workspaceDirty = false;
    workspaceSaveError = null;
    clearTimeout(workspaceRetryTimer);
    clearAppAlert('save');
    persistCarriedBoards();
    if (previousId !== profile.id) clearAppAlert('damaged');
    reportFolderHealth(profile, nextAdapter);
    reportStandInProfile(profile);
    if (notify) setStatus(byId('workspaceStatus'), profileText(previousId === profile.id ? 'loaded' : 'switched', profile.name), 'success');
  }

  async function loadDataProfileSnapshot(profile, interactive = true) {
    if (profile.id === activeDataProfile()?.id) {
      await flushCurrentDataProfile();
      return clearLegacyTags(JSON.parse(JSON.stringify(library)));
    }
    return (await adapterForDataProfile(profile, interactive)).load();
  }

  function setDataProfileCreateOpen(open) {
    const form = byId('dataProfileCreate');
    form.classList.toggle('open', open);
    form.setAttribute('aria-hidden', String(!open));
    byId('newDataProfile').setAttribute('aria-expanded', String(open));
    if (open) {
      byId('newDataProfileName').value = uniqueProfileName(profileText('newName'));
      document.querySelector('input[name="newDataProfileStorage"][value="local"]').checked = true;
      requestAnimationFrame(() => byId('newDataProfileName').select());
    }
  }

  async function initializeDataProfiles() {
    const records = Array.isArray(uiSettings.dataProfiles) ? uiSettings.dataProfiles : [];
    dataProfiles = records.filter(profile => profile && typeof profile.id === 'string').map(profile => ({ storage:'local', name:profileText('defaultName'), noteCount:0, todoCount:0, ...profile }));
    if (!dataProfiles.length) {
      let legacyHandle = null;
      if (!savedNativeWorkspace) legacyHandle = await readDirectoryHandle('workspace').catch(() => null);
      const id = uid();
      const profile = { id, name:uiSettings.workspaceLabel || profileText('defaultName'), storage:savedNativeWorkspace || legacyHandle ? 'folder' : 'local', label:uiSettings.workspaceLabel || localProfileLocation(), noteCount:library.items.filter(item => item.type === 'note' && !isTrashed(item)).length, todoCount:library.items.filter(item => item.type === 'todo' && !isTrashed(item)).length, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
      if (savedNativeWorkspace) profile.folder = savedNativeWorkspace;
      else if (legacyHandle) { profile.handleKey = 'workspace'; profile.label = legacyHandle.name || profileText('folder'); }
      dataProfiles.push(profile);
      uiSettings.activeDataProfileId = id;
      if (profile.storage === 'local') await createLocalProfileAdapter(profile).save(library);
      saveDataProfileRegistry();
    }
    if (!dataProfileById(uiSettings.activeDataProfileId)) uiSettings.activeDataProfileId = dataProfiles[0].id;
    renderDataProfiles();
    updateWorkspaceUI();
    try {
      await activateDataProfile(uiSettings.activeDataProfileId, { createIfMissing:true, notify:false });
      setStatus(byId('workspaceStatus'), profileText('ready'), 'success');
    } catch (error) {
      // 原档案打不开：原样保留在列表里，先用一份空的临时档案接住新内容，
      // 并用常驻提示说清楚。临时档案只建一份，下次再遇到直接复用。
      const failed = activeDataProfile();
      let standIn = dataProfiles.find(entry => entry.standIn && entry.storage === 'local' && entry.id !== failed?.id);
      if (!standIn) {
        standIn = { id:uid(), standIn:true, name:uniqueProfileName(safetyText('standInName')), storage:'local', label:localProfileLocation(), createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(), noteCount:0, todoCount:0 };
        dataProfiles.push(standIn);
        // 首次从旧版升级时内存里可能是旧版的本地内容，一并接住。
        await createLocalProfileAdapter(standIn).save(records.length ? createBlankLibrary() : library);
      }
      standIn.standInFor = failed?.id || '';
      standIn.standInReason = error.message || String(error);
      await activateDataProfile(standIn.id, { notify:false });
      setStatus(byId('workspaceStatus'), standIn.standInReason, 'error');
    }
  }

  // 当前打开的是临时档案时提示原档案的情况，并给出重试入口。
  function reportStandInProfile(profile) {
    const original = profile.standInFor && dataProfileById(profile.standInFor);
    if (!original) { clearAppAlert('open'); return; }
    setAppAlert('open', {
      tone:'danger',
      title:safetyText('openFailTitle', original.name),
      detail:safetyText('openFailDetail', profile.standInReason || '', profile.name),
      actions:[
        { label:safetyText('reopen'), primary:true, run:async () => {
          try { await activateDataProfile(original.id, { interactive:true }); }
          catch (error) { showSyncNotice(error.message || String(error), 'error'); }
        } },
        { label:safetyText('viewProfiles'), run:() => openSettings('workspace') }
      ]
    });
  }

  // 有文件读不出来时提示一次；同一批文件不会每次启动都重复提醒。
  function reportFolderHealth(profile, adapter) {
    const health = adapter?.health?.();
    const signature = health ? [...health.damaged].sort().join('|') : '';
    if (!health) clearAppAlert('damaged');
    if (signature === (profile.damageNoticed || '')) return;
    profile.damageNoticed = signature;
    saveDataProfileRegistry();
    if (!health) return;
    const names = list => list.slice(0, 3).join(uiSettings.language === 'en' ? ', ' : '、') + (list.length > 3 ? '…' : '');
    const lines = [
      health.lost.length ? safetyText('damagedLost', health.lost.length, names(health.lost)) : '',
      health.recovered.length ? safetyText('damagedRecovered', health.recovered.length) : '',
      health.damaged.has(classificationsFile) ? safetyText('damagedFolders') : '',
      health.damaged.has(dataManifestFile) ? safetyText('damagedManifest') : ''
    ].filter(Boolean);
    setAppAlert('damaged', {
      tone:'warning', title:safetyText('damagedTitle', profile.name), detail:lines.join(' '),
      actions:[{ label:safetyText('viewBackups'), primary:true, run:() => { openSettings('workspace'); openBackupManager(); } }]
    });
  }

  byId('workspaceButton').addEventListener('click', () => openSettings('workspace'));
  byId('newDataProfile').addEventListener('click', () => setDataProfileCreateOpen(!byId('dataProfileCreate').classList.contains('open')));
  byId('cancelDataProfile').addEventListener('click', () => setDataProfileCreateOpen(false));
  byId('readDataProfile').addEventListener('click', readExistingProfile);

  // 刷新行记数据：从当前档案的存储位置重新读取并重绘界面；
  // 尚未生成数据文件的新档案保留当前内容。
  let dataProfileRefreshing = false;
  async function refreshActiveDataProfile() {
    if (dataProfileRefreshing) return;
    const profile = activeDataProfile();
    if (!profile) return;
    dataProfileRefreshing = true;
    const status = byId('workspaceStatus');
    try {
      setStatus(status, profileText('refreshingData'), '');
      await settleUnsavedEdits();
      const adapter = await adapterForDataProfile(profile, false);
      const revision = libraryRevision;
      const snapshot = await adapter.load();
      if (libraryRevision !== revision) throw new Error(safetyText('editedMeanwhile'));
      replaceLibrary(snapshot, { keepView: true });
      reportFolderHealth(profile, adapter);
      profileStats(profile, snapshot);
      saveDataProfileRegistry();
      renderDataProfiles();
      updateWorkspaceUI();
      lanSyncUpdateMeta();
      persistCarriedBoards();
      setStatus(status, profileText('dataRefreshed', profile.name), 'success');
    } catch (error) {
      if (missingLibraryFile(error)) setStatus(status, profileText('refreshNoData'), '');
      else setStatus(status, error.message, 'error');
    } finally {
      dataProfileRefreshing = false;
    }
  }
  byId('refreshDataProfile').addEventListener('click', () => { void refreshActiveDataProfile(); });
  byId('confirmDataProfile').addEventListener('click', async () => {
    const name = byId('newDataProfileName').value.trim();
    const storage = document.querySelector('input[name="newDataProfileStorage"]:checked')?.value || 'local';
    if (!name) { byId('newDataProfileName').focus(); setStatus(byId('workspaceStatus'), profileText('emptyName'), 'error'); return; }
    if (dataProfiles.some(profile => profile.name.toLocaleLowerCase() === name.toLocaleLowerCase())) { byId('newDataProfileName').focus(); setStatus(byId('workspaceStatus'), profileText('duplicateName'), 'error'); return; }
    const profile = { id:uid(), name, storage, label:localProfileLocation(), noteCount:0, todoCount:0, createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
    try {
      const handleKey = `profile:${profile.id}`;
      const adapter = storage === 'local' ? createLocalProfileAdapter(profile) : await chooseFolderAdapter('profile', handleKey);
      if (!adapter) return;
      if (storage !== 'local') {
        const inspect = await inspectFolderAdapter(adapter);
        if (!inspect.empty) {
          const warning = profileText(inspect.hasActaData ? 'overwriteActaWarn' : 'overwriteFolderWarn', adapter.label || profileText('folder'));
          if (!window.confirm(warning)) {
            if (handleKey) await removeDirectoryHandle(handleKey).catch(() => {});
            return;
          }
        }
      }
      applyAdapterToProfile(profile, adapter, handleKey);
      await adapter.save(createBlankLibrary());
      dataProfiles.push(profile);
      saveDataProfileRegistry();
      await activateDataProfile(profile.id, { adapter, notify:false });
      setDataProfileCreateOpen(false);
      setStatus(byId('workspaceStatus'), profileText('created', profile.name), 'success');
    } catch (error) { setStatus(byId('workspaceStatus'), error.message, 'error'); }
  });
  byId('newDataProfileName').addEventListener('keydown', event => {
    if (!isImeComposing(event) && event.key === 'Enter') { event.preventDefault(); byId('confirmDataProfile').click(); }
  });

  // —— 备份管理：列出软件数据文件夹 backups/ 下的备份，可把指定备份 ——
  // 恢复到当前档案。覆盖前先走 LAN 同步的备份通道把当前数据存一份，
  // 与「同步覆盖前自动备份」保持同一安全底线。
  let backupEntries = [];
  let backupRestoring = false;
  const backupSelection = new Set();

  // 多选工具栏：删除按钮的可用态与计数、全选框的勾选态随选择集合同步。
  const syncBackupToolbar = () => {
    const toolbar = byId('backupToolbar');
    if (!toolbar) return;
    toolbar.hidden = !backupEntries.length;
    byId('backupDeleteSelected').disabled = !backupSelection.size || backupRestoring;
    byId('backupDeleteLabel').textContent = backupSelection.size
      ? `${profileText('backupDeleteSelected')} (${backupSelection.size})`
      : profileText('backupDeleteSelected');
    const selectAll = byId('backupSelectAll');
    if (selectAll) selectAll.checked = backupEntries.length > 0 && backupSelection.size === backupEntries.length;
  };

  const lanFormatBackupBytes = value => {
    const bytes = Number(value) || 0;
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${bytes} B`;
  };

  const formatBackupTime = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(uiSettings.language === 'en' ? 'en' : uiSettings.language === 'zh-Hant' ? 'zh-TW' : 'zh', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false }).format(date);
  };

  function renderBackupList() {
    const list = byId('backupList');
    if (!list) return;
    if (!backupEntries.length) {
      list.innerHTML = `<p class="backup-empty">${escapeHTML(profileText('backupEmpty'))}</p>`;
      return;
    }
    list.innerHTML = backupEntries.map((entry, index) => `
      <article class="backup-entry" role="listitem" data-backup-path="${escapeHTML(entry.path)}" style="--backup-delay:${Math.min(index * 30, 150)}ms">
        <label class="backup-entry-select"><input type="checkbox" data-backup-select="${escapeHTML(entry.path)}" ${backupSelection.has(entry.path) ? 'checked' : ''} aria-label="${escapeHTML(`${profileText('backupDeleteSelected')}: ${entry.name}`)}"/></label>
        <span class="backup-entry-icon"><svg><use href="#i-clock"/></svg></span>
        <div class="backup-entry-copy">
          <b title="${escapeHTML(entry.name)}">${escapeHTML(entry.name)}</b>
          <small>${escapeHTML([formatBackupTime(entry.createdAt), profileText('backupStats', entry.notes || 0, entry.todos || 0, entry.boards || 0), lanFormatBackupBytes(entry.bytes)].filter(Boolean).join(' · '))}</small>
        </div>
        <button class="data-profile-action primary" type="button" data-backup-restore="${escapeHTML(entry.path)}"><svg><use href="#i-undo"/></svg><span>${escapeHTML(profileText('restoreBackup'))}</span></button>
      </article>`).join('');
    syncBackupToolbar();
  }

  async function refreshBackupList() {
    const status = byId('backupManagerStatus');
    const bridge = getSyncBridge();
    if (!bridge?.listBackups) {
      backupEntries = [];
      renderBackupList();
      setStatus(status, profileText('backupUnavailable'), '');
      return;
    }
    try {
      const result = await bridge.listBackups();
      backupEntries = Array.isArray(result) ? result : (Array.isArray(result?.backups) ? result.backups : []);
      renderBackupList();
      setStatus(status, backupEntries.length ? '' : profileText('backupEmpty'), '');
    } catch (error) {
      backupEntries = [];
      renderBackupList();
      setStatus(status, error.message || String(error), 'error');
    }
  }

  function openBackupManager() {
    backupSelection.clear();
    // 打开备份文件夹：桌面端（有 opener 通道）才显示按钮。
    const openFolderButton = byId('backupOpenFolder');
    if (openFolderButton) openFolderButton.hidden = !window.actaDesktop?.openPath || !window.actaDesktop?.resolveBackupsDir;
    byId('backupManagerDialog')?.showModal();
    setStatus(byId('backupManagerStatus'), profileText('readingBackup'), '');
    renderBackupList();
    void refreshBackupList();
  }

  // 备份数据包的轻量统计：直接读文件清单计数（不走完整解析——解析会
  // 顺带应用备份内的操作历史，确认前不应有副作用）。
  const restoreBundleStats = bundle => {
    const files = bundle?.files || {};
    const manifest = files[dataManifestFile] || {};
    let boards = 0;
    if (Number(bundle?.version) >= dataFolderVersion || Number(manifest?.version) >= dataFolderVersion) {
      boards = Array.isArray(manifest?.boardFiles) ? manifest.boardFiles.length : 0;
    } else {
      const legacy = files[boardsFile];
      boards = Array.isArray(legacy?.boards) ? legacy.boards.length : 0;
    }
    return {
      notes: Array.isArray(manifest.notes) ? manifest.notes.length : 0,
      todos: Array.isArray(manifest.todos) ? manifest.todos.length : 0,
      boards
    };
  };

  // 恢复确认详情：左「将被替换的数据」（当前档案）右「将恢复的数据」（所选
  // 备份），确认后才进入覆盖流程。
  function openRestoreBackupDialog(entry, profile, backupStats, currentStats) {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'relation-dialog backup-restore-dialog';
      dialog.innerHTML = `
        <header class="relation-dialog-head"><span><svg><use href="#i-undo"/></svg></span><div><h3>${escapeHTML(profileText('restoreDialogTitle'))}</h3><small>${escapeHTML(profileText('restoreDialogHint'))}</small></div><button class="relation-dialog-close" type="button" aria-label="${escapeHTML(profileText('cancel'))}"><svg><use href="#i-close"/></svg></button></header>
        <div class="relation-dialog-body backup-restore-compare">
          <div class="backup-restore-side is-current">
            <b>${escapeHTML(profileText('restoreCurrentTitle'))}</b>
            <strong title="${escapeHTML(profile.name)}">${escapeHTML(profile.name)}</strong>
            <small>${escapeHTML(profileText('backupStats', currentStats.notes, currentStats.todos, currentStats.boards))}</small>
          </div>
          <span class="backup-restore-arrow" aria-hidden="true"><svg><use href="#i-chevron"/></svg></span>
          <div class="backup-restore-side is-backup">
            <b>${escapeHTML(profileText('restoreBackupSideTitle'))}</b>
            <strong title="${escapeHTML(entry.name)}">${escapeHTML(entry.name)}</strong>
            <small>${escapeHTML([profileText('backupStats', backupStats.notes, backupStats.todos, backupStats.boards), formatBackupTime(entry.createdAt)].filter(Boolean).join(' · '))}</small>
          </div>
        </div>
        <footer class="settings-actions">
          <button type="button" class="settings-button secondary" data-restore-cancel>${escapeHTML(t('cancel'))}</button>
          <button type="button" class="settings-button" data-restore-confirm><svg><use href="#i-undo"/></svg><span>${escapeHTML(profileText('restoreBackup'))}</span></button>
        </footer>`;
      const finish = value => {
        dialog.close();
        dialog.remove();
        resolve(value);
      };
      dialog.querySelector('.relation-dialog-close').addEventListener('click', () => finish(false));
      dialog.querySelector('[data-restore-cancel]').addEventListener('click', () => finish(false));
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
      dialog.querySelector('[data-restore-confirm]').addEventListener('click', () => finish(true));
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }

  async function restoreDataBackup(entry) {
    if (backupRestoring) return;
    const profile = activeDataProfile();
    if (!profile) return;
    const status = byId('backupManagerStatus');
    // 先读出备份内容做统计：详情对话框让用户核对「将被替换」与「将恢复」
    // 两侧的数据，确认后才进入覆盖流程。
    try {
      setStatus(status, profileText('readingBackup'), '');
      const bridge = getSyncBridge();
      if (!bridge?.readBackup) throw new Error(profileText('backupUnavailable'));
      const bundle = await bridge.readBackup(entry.path);
      const backupStats = restoreBundleStats(bundle);
      const currentStats = {
        notes: library.items.filter(item => item.type === 'note').length,
        todos: library.items.filter(item => item.type === 'todo').length,
        boards: Array.isArray(library.boards) ? library.boards.length : 0
      };
      setStatus(status, '', '');
      const confirmed = await openRestoreBackupDialog(entry, profile, backupStats, currentStats);
      if (!confirmed) return;
    } catch (error) {
      setStatus(status, `${profileText('restoreBackupFailed')}${error.message || error}`, 'error');
      return;
    }
    backupRestoring = true;
    try {
      setStatus(status, profileText('backupBeforeRestore'), '');
      await writeBackup(await loadDataProfileSnapshot(profile, false), profile.name, 'sync');
      setStatus(status, profileText('readingBackup'), '');
      const bridge = getSyncBridge();
      if (!bridge?.readBackup) throw new Error(profileText('backupUnavailable'));
      const bundle = await bridge.readBackup(entry.path);
      const restored = parsePortableDataFolderBundle(bundle);
      const adapter = await adapterForDataProfile(profile, false);
      await adapter.save(restored);
      await activateDataProfile(profile.id, { adapter, notify:false });
      setStatus(status, profileText('backupRestored', entry.name), 'success');
    } catch (error) {
      setStatus(status, `${profileText('restoreBackupFailed')}${error.message || error}`, 'error');
    } finally {
      backupRestoring = false;
    }
  }

  // —— 立即备份（行记数据 / 备份管理）：把当前档案写成一份标准数据档案
  // 文件夹放进 backups/。桌面端走专用命令（落在根目录、不进 LAN 备份的
  // 轮换清理）；移动端与尚未更新的桌面端退化为 LAN 备份通道，仍是一份
  // 完整备份，只是命名与保留策略跟随同步备份。
  let backupCreating = false;

  // 立即备份范围选择：仅当前档案 / 指定档案（下拉选取）/ 全面备份（全部
  // 档案逐一备份）。确认后按范围执行，取消不做任何事。
  function openBackupNowDialog(profile) {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.className = 'relation-dialog backup-now-dialog';
      const scopeDescriptions = {
        current: profileText('backupNowCurrentDesc', profile.name),
        all: profileText('backupNowAllDesc', dataProfiles.length)
      };
      let mode = 'current';
      dialog.innerHTML = `
        <header class="relation-dialog-head"><span><svg><use href="#i-database"/></svg></span><div><h3>${escapeHTML(profileText('backupNowTitle'))}</h3><small>${escapeHTML(profileText('backupNowHint'))}</small></div><button class="relation-dialog-close" type="button" aria-label="${escapeHTML(t('cancel'))}"><svg><use href="#i-close"/></svg></button></header>
        <div class="relation-dialog-body">
          <div class="board-import-seg" role="group" data-backup-scope>
            <button type="button" data-scope="current" class="active">${escapeHTML(profileText('backupScopeCurrent'))}</button>
            <button type="button" data-scope="specific">${escapeHTML(profileText('backupScopeSpecific'))}</button>
            <button type="button" data-scope="all">${escapeHTML(profileText('backupScopeAll'))}</button>
          </div>
          <div class="backup-now-target" hidden>
            <label for="backupNowProfile">${escapeHTML(profileText('backupScopeSpecific'))}</label>
            <select id="backupNowProfile" data-backup-profile>
              ${dataProfiles.map(entry => `<option value="${escapeHTML(entry.id)}"${entry.id === profile.id ? ' selected' : ''}>${escapeHTML(entry.name)}</option>`).join('')}
            </select>
          </div>
          <p class="backup-now-desc" data-backup-desc>${escapeHTML(scopeDescriptions.current)}</p>
        </div>
        <footer class="settings-actions">
          <button type="button" class="settings-button secondary" data-backup-now-cancel>${escapeHTML(t('cancel'))}</button>
          <button type="button" class="settings-button" data-backup-now-confirm><svg><use href="#i-database"/></svg><span>${escapeHTML(profileText('backupNowStart'))}</span></button>
        </footer>`;
      const desc = dialog.querySelector('[data-backup-desc]');
      const targetRow = dialog.querySelector('.backup-now-target');
      const syncDesc = () => {
        const selectedName = dialog.querySelector('[data-backup-profile]')?.selectedOptions?.[0]?.textContent || profile.name;
        desc.textContent = mode === 'current' ? scopeDescriptions.current
          : mode === 'specific' ? profileText('backupNowSpecificDesc', selectedName)
          : scopeDescriptions.all;
        targetRow.hidden = mode !== 'specific';
      };
      dialog.querySelector('[data-backup-scope]').addEventListener('click', event => {
        const button = event.target.closest('[data-scope]');
        if (!button || button.dataset.scope === mode) return;
        mode = button.dataset.scope;
        dialog.querySelectorAll('[data-scope]').forEach(entry => entry.classList.toggle('active', entry === button));
        syncDesc();
      });
      dialog.querySelector('[data-backup-profile]').addEventListener('change', syncDesc);
      const finish = value => {
        dialog.close();
        dialog.remove();
        resolve(value);
      };
      dialog.querySelector('.relation-dialog-close').addEventListener('click', () => finish(null));
      dialog.querySelector('[data-backup-now-cancel]').addEventListener('click', () => finish(null));
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
      dialog.querySelector('[data-backup-now-confirm]').addEventListener('click', () => {
        const profileId = dialog.querySelector('[data-backup-profile]')?.value || profile.id;
        finish({ mode, profileId });
      });
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }

  // 单个档案的立即备份：快照 → 标准数据档案包 → 桌面专用命令优先，
  // 移动端 / 未更新桌面退化到 LAN 备份通道。返回备份目录名。
  const backupOneProfile = async (profile, lanBridge) => {
    const bundle = createPortableDataFolderBundle(await loadDataProfileSnapshot(profile, false));
    let created = null;
    if (window.actaDesktop?.createBackup) created = await window.actaDesktop.createBackup(bundle, profile.name);
    if (!created) created = await lanBridge.backupLocal(bundle, profile.name, 'manual');
    return String(created?.path || '').split(/[\\/]/).filter(Boolean).pop() || profile.name;
  };

  // 自动备份写入口：kind 为 daily / sync，各自按档案轮换。
  const canWriteBackup = () => Boolean(window.actaDesktop?.createBackup || window.actaMobileLan?.lanSync?.backupLocal);
  function writeBackup(snapshot, name, kind) {
    const bundle = createPortableDataFolderBundle(snapshot);
    if (window.actaDesktop?.createBackup) return window.actaDesktop.createBackup(bundle, name, kind);
    if (window.actaMobileLan?.lanSync?.backupLocal) return window.actaMobileLan.lanSync.backupLocal(bundle, name, kind);
    throw new Error(profileText('backupUnavailable'));
  }

  // 覆盖前留底。网页版没有备份文件夹，改存为一份固定的本地副本档案，
  // 每次覆盖同一份。留底失败就抛错，调用方据此放弃覆盖。
  async function keepCopyBeforeOverwrite(snapshot, name, sourceId) {
    if (!(snapshot.items || []).length && !(snapshot.boards || []).length) return;
    if (canWriteBackup()) { await writeBackup(snapshot, name, 'sync'); return; }
    const existing = dataProfiles.find(entry => entry.syncCopyOf === sourceId && entry.id !== activeDataProfile()?.id);
    if (existing) {
      await createLocalProfileAdapter(existing).save(snapshot);
      profileStats(existing, snapshot);
      saveDataProfileRegistry();
      renderDataProfiles();
      return;
    }
    const copy = await saveSnapshotAsProfile(snapshot, `${name} ${safetyText('beforeSyncSuffix')}`);
    copy.syncCopyOf = sourceId;
    saveDataProfileRegistry();
  }

  // —— 每日自动备份 ——
  // 每个档案每天最多一份，内容没变就不重复存——这样留下的 7 份是 7 个
  // 不同时刻的内容。空档案不备份，免得挤掉有内容的旧备份。
  let dailyBackupRunning = false;
  async function runDailyBackups() {
    if (dailyBackupRunning || !uiSettings.dailyBackup || !canWriteBackup() || !workspaceAdapter) return;
    dailyBackupRunning = true;
    const today = localDayKey();
    try {
      const log = isRecord(uiSettings.dailyBackupLog) ? uiSettings.dailyBackupLog : {};
      const next = Object.fromEntries(Object.entries(log).filter(([id]) => dataProfileById(id)));
      for (const profile of [...dataProfiles]) {
        if (next[profile.id]?.day === today) continue;
        const isActive = profile.id === activeDataProfile()?.id;
        try {
          const snapshot = isActive ? library : await (await adapterForDataProfile(profile, false)).load();
          if (!snapshot.items.length && !snapshot.boards?.length) continue;
          const print = hashText(stableText([snapshot.items, snapshot.folders, snapshot.boards || []]));
          if (next[profile.id]?.print !== print) await writeBackup(snapshot, profile.name, 'daily');
          next[profile.id] = { day:today, print };
          if (isActive) clearAppAlert('backup');
        } catch (error) {
          // 没打开的档案可能只是硬盘没插，下次再试；当前档案备份失败要说。
          if (isActive) setAppAlert('backup', {
            tone:'warning', title:safetyText('dailyFailTitle'), detail:safetyText('dailyFailDetail', error.message || String(error)),
            actions:[{ label:safetyText('retry'), primary:true, run:runDailyBackups }]
          });
        }
      }
      uiSettings.dailyBackupLog = next;
      saveUISettings();
    } finally { dailyBackupRunning = false; }
  }
  const dailyBackupSetting = byId('dailyBackupSetting');
  if (dailyBackupSetting) {
    byId('dailyBackupGroup').hidden = !canWriteBackup();
    dailyBackupSetting.checked = uiSettings.dailyBackup !== false;
    dailyBackupSetting.addEventListener('change', () => {
      uiSettings.dailyBackup = dailyBackupSetting.checked;
      saveUISettings();
      setStatus(byId('workspaceStatus'), safetyText(uiSettings.dailyBackup ? 'dailyOn' : 'dailyOff'), 'success');
      if (uiSettings.dailyBackup) void runDailyBackups();
      else clearAppAlert('backup');
    });
  }

  async function createDataBackupNow(statusNode) {
    const profile = activeDataProfile();
    const status = statusNode || byId('workspaceStatus');
    if (!profile || !status) return;
    // 浏览器（纯网页版）没有任何落盘通道：直接说清楚，而不是报「备份失败」。
    const lanBridge = window.actaDesktop?.lanSync || window.actaMobileLan?.lanSync;
    if (!window.actaDesktop?.createBackup && !lanBridge?.backupLocal) {
      setStatus(status, profileText('backupUnavailable'), '');
      return;
    }
    const choice = await openBackupNowDialog(profile);
    if (!choice) return;
    if (backupCreating) return;
    const buttons = [byId('createDataBackup'), byId('createBackupInline')].filter(Boolean);
    backupCreating = true;
    buttons.forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
    setStatus(status, profileText('creatingBackup'), '');
    try {
      if (choice.mode === 'all') {
        // 全面备份：全部档案逐一快照落盘，逐份计数——部分失败也如实回执。
        let ok = 0;
        let failed = 0;
        for (const entry of dataProfiles) {
          try {
            await backupOneProfile(entry, lanBridge);
            ok += 1;
          } catch {
            failed += 1;
          }
        }
        if (byId('backupManagerDialog')?.open) await refreshBackupList();
        const summary = failed ? profileText('backupAllPartial', ok, failed) : profileText('backupAllDone', ok);
        setStatus(status, summary, failed ? 'error' : 'success');
        showToast(summary);
      } else {
        const target = choice.mode === 'specific'
          ? (dataProfiles.find(entry => entry.id === choice.profileId) || profile)
          : profile;
        const name = await backupOneProfile(target, lanBridge);
        if (byId('backupManagerDialog')?.open) await refreshBackupList();
        setStatus(status, profileText('backupCreated', name), 'success');
        // 全局 toast：即使用户已离开行记数据页，也能看到备份成功。
        showToast(profileText('backupCreated', name));
      }
    } catch (error) {
      setStatus(status, `${profileText('createBackupFailed')}${error.message || error}`, 'error');
    } finally {
      backupCreating = false;
      buttons.forEach(button => { button.disabled = false; button.removeAttribute('aria-busy'); });
    }
  }

  byId('createDataBackup')?.addEventListener('click', () => { void createDataBackupNow(byId('workspaceStatus')); });
  byId('createBackupInline')?.addEventListener('click', () => { void createDataBackupNow(byId('backupManagerStatus')); });
  byId('backupOpenFolder')?.addEventListener('click', async () => {
    // 定位备份文件夹：路径由 Rust 解析（不存在则创建），系统文件管理器打开。
    try {
      const path = await window.actaDesktop?.resolveBackupsDir?.();
      if (path) await window.actaDesktop.openPath(path);
    } catch { /* 打开失败时静默——文件夹不存在等场景已在 Rust 侧创建兜底 */ }
  });
  byId('backupManagerButton')?.addEventListener('click', openBackupManager);
  byId('closeBackupManager')?.addEventListener('click', () => byId('backupManagerDialog')?.close());
  // 多选删除：勾选 → 工具栏计数；删除前再次询问用户确认。
  byId('backupSelectAll')?.addEventListener('change', event => {
    backupSelection.clear();
    if (event.target.checked) backupEntries.forEach(entry => backupSelection.add(entry.path));
    renderBackupList();
  });
  byId('backupList')?.addEventListener('change', event => {
    const checkbox = event.target.closest('[data-backup-select]');
    if (!checkbox) return;
    if (checkbox.checked) backupSelection.add(checkbox.dataset.backupSelect);
    else backupSelection.delete(checkbox.dataset.backupSelect);
    syncBackupToolbar();
  });
  byId('backupDeleteSelected')?.addEventListener('click', async () => {
    if (backupRestoring || !backupSelection.size) return;
    const paths = [...backupSelection];
    if (!window.confirm(profileText('backupDeleteConfirm', paths.length))) return;
    const status = byId('backupManagerStatus');
    try {
      const bridge = getSyncBridge();
      if (!bridge?.deleteBackups) throw new Error(profileText('backupUnavailable'));
      const deleted = await bridge.deleteBackups(paths);
      backupSelection.clear();
      await refreshBackupList();
      setStatus(status, profileText('backupDeleted', deleted.length), 'success');
    } catch (error) {
      setStatus(status, `${profileText('restoreBackupFailed')}${error.message || error}`, 'error');
    }
  });
  byId('backupList')?.addEventListener('click', event => {
    const button = event.target.closest('[data-backup-restore]');
    if (!button) return;
    const entry = backupEntries.find(item => item.path === button.dataset.backupRestore);
    if (entry) void restoreDataBackup(entry);
  });

  byId('dataProfileList').addEventListener('click', async event => {
    const button = event.target.closest('[data-profile-action]');
    const card = event.target.closest('[data-profile-id]');
    if (!button || !card) return;
    const profile = dataProfileById(card.dataset.profileId);
    if (!profile) return;
    const action = button.dataset.profileAction;
    try {
      if (action === 'edit') {
        editingDataProfileId = editingDataProfileId === profile.id ? '' : profile.id;
        renderDataProfiles();
        return;
      }
      if (action === 'delete') {
        if (dataProfiles.length <= 1) throw new Error(profileText('lastProfile'));
        const confirmation = profileText(profile.storage === 'local' ? 'confirmDeleteLocal' : 'confirmDeleteFolder', profile.name);
        if (!window.confirm(confirmation)) return;
        const wasActive = profile.id === activeDataProfile()?.id;
        const fallback = wasActive ? dataProfiles.find(entry => entry.id !== profile.id) : null;
        let fallbackAdapter = null;
        if (wasActive) {
          clearTimeout(saveTimer);
          await workspaceWriteQueue.catch(() => {});
          fallbackAdapter = await adapterForDataProfile(fallback, true);
          await fallbackAdapter.load();
        }
        if (profile.storage === 'local') localStorage.removeItem(profileLibraryStorageKey(profile.id));
        if (profile.handleKey) await removeDirectoryHandle(profile.handleKey).catch(() => {});
        dataProfiles = dataProfiles.filter(entry => entry.id !== profile.id);
        editingDataProfileId = '';
        if (wasActive) {
          workspaceAdapter = null;
          uiSettings.activeDataProfileId = '';
          settings.syncFolder = '';
          saveDataProfileRegistry();
          await activateDataProfile(fallback.id, { adapter:fallbackAdapter, notify:false });
        } else {
          saveDataProfileRegistry();
          renderDataProfiles();
        }
        updateWorkspaceUI();
        setStatus(byId('workspaceStatus'), profileText('profileDeleted', profile.name), 'success');
        return;
      }
      if (action === 'switch') {
        // 加载反馈：按钮进入禁用 + 旋转态，与状态行的「加载中」同帧出现，
        // 大档案 / 文件夹档案的读取不再像无响应。
        button.disabled = true;
        button.classList.add('is-loading');
        try { await activateDataProfile(profile.id, { interactive:true }); }
        finally { button.disabled = false; button.classList.remove('is-loading'); }
        return;
      }
      if (action === 'save-name') {
        const name = card.querySelector('[data-profile-name-input]').value.trim();
        if (!name) throw new Error(profileText('emptyName'));
        if (dataProfiles.some(entry => entry.id !== profile.id && entry.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error(profileText('duplicateName'));
        profile.name = name;
        profile.updatedAt = new Date().toISOString();
        saveDataProfileRegistry();
        updateWorkspaceUI();
        editingDataProfileId = '';
        renderDataProfiles();
        setStatus(byId('workspaceStatus'), profileText('renamed', name), 'success');
        return;
      }
      if (action === 'change-location') {
        const snapshot = await loadDataProfileSnapshot(profile, true);
        const handleKey = profile.handleKey || `profile:${profile.id}`;
        const adapter = await chooseFolderAdapter('profile', handleKey);
        if (!adapter) return;
        await adapter.save(snapshot);
        applyAdapterToProfile(profile, adapter, handleKey);
        profileStats(profile, snapshot);
        if (profile.id === activeDataProfile()?.id) {
          workspaceAdapter = adapter;
          settings.syncFolder = adapter.kind === 'native' ? adapter.folder : '';
          saveRendererSettings();
        }
        saveDataProfileRegistry();
        updateWorkspaceUI();
        renderDataProfiles();
        setStatus(byId('workspaceStatus'), profileText('moved', profile.name), 'success');
        return;
      }
      if (action === 'copy') {
        const snapshot = await loadDataProfileSnapshot(profile, true);
        const copyProfile = { id:uid(), name:uniqueProfileName(`${profile.name} ${profileText('copySuffix')}`), storage:'local', label:localProfileLocation(), createdAt:new Date().toISOString(), updatedAt:new Date().toISOString() };
        profileStats(copyProfile, snapshot);
        await createLocalProfileAdapter(copyProfile).save(snapshot);
        dataProfiles.push(copyProfile);
        saveDataProfileRegistry();
        renderDataProfiles();
        setStatus(byId('workspaceStatus'), profileText('copied', copyProfile.name), 'success');
        return;
      }
      if (action === 'export') {
        const snapshot = await loadDataProfileSnapshot(profile, true);
        const adapter = await chooseFolderAdapter('export');
        if (!adapter) return;
        await adapter.save(snapshot);
        setStatus(byId('workspaceStatus'), profileText('exported', profile.name, adapter.label), 'success');
      }
    } catch (error) { setStatus(byId('workspaceStatus'), error.message, 'error'); }
  });

  const dataProfilesReady = initializeDataProfiles();
  // 启动稳定后做当天的备份；长时间不关的窗口每半小时看一次是否跨天。
  dataProfilesReady.then(() => {
    setTimeout(() => { void runDailyBackups(); }, 12000);
    setInterval(() => { void runDailyBackups(); }, 30 * 60000);
  }).catch(() => {});
  let settingsCloseTimer = 0;

  function openSettings(page = 'general') {
    clearTimeout(settingsCloseTimer);
    settingsCloseTimer = 0;
    settingsModal.classList.remove('is-closing');
    settingsModal.classList.add('open');
    settingsModal.setAttribute('aria-hidden', 'false');
    switchSettingsPage(page);
    syncLanguageChoice();
    applySettingsTranslation();
    updateOneDriveUI();
  }

  function closeSettings() {
    if (!settingsModal.classList.contains('open') || settingsModal.classList.contains('is-closing')) return;
    settingsModal.setAttribute('aria-hidden', 'true');
    const finish = () => {
      clearTimeout(settingsCloseTimer);
      settingsCloseTimer = 0;
      settingsModal.classList.remove('open', 'is-closing');
    };
    if (reduceWindowMotion() || skipNextCloseAnimation) {
      const predicted = skipNextCloseAnimation;
      skipNextCloseAnimation = false;
      // 预见式返回：收拢淡出已是退出动画。遮罩与窗口的过渡都挂在基类上
      // （backdrop 的 opacity .24s、window 的 transform .32s），移除 open
      // 时若不先把「无过渡」刷进计算样式，它们会当着用户的面再播一遍。
      if (predicted) {
        const win = settingsModal.querySelector('.settings-window');
        settingsModal.style.transition = 'none';
        if (win) win.style.transition = 'none';
        finish();
        void settingsModal.offsetWidth;
        requestAnimationFrame(() => {
          settingsModal.style.removeProperty('transition');
          if (win) win.style.removeProperty('transition');
        });
        return;
      }
      finish();
      return;
    }
    settingsModal.classList.add('is-closing');
    settingsCloseTimer = setTimeout(finish, 250);
  }

  function switchSettingsPage(page) {
    document.querySelectorAll('[data-settings-page]').forEach(button => button.classList.toggle('active', button.dataset.settingsPage === page));
    document.querySelectorAll('[data-settings-panel]').forEach(panel => panel.classList.toggle('active', panel.dataset.settingsPanel === page));
    // 行记数据页内嵌的数据统计随切换刷新，保证容量与计数是最新值。
    if (page === 'workspace') void refreshDataStats();
  }

  byId('settingsButton').addEventListener('click', () => openSettings('general'));
  byId('mobileListSettings').addEventListener('click', event => {
    event.preventDefault();
    openSettings('general');
  }, true);
  // 头部左上角的返回钮：退出设置页（右上不再另设关闭按钮）。
  byId('settingsBack')?.addEventListener('click', closeSettings);
  // 弹出窗口不因点击空白处而关闭（设计约定）：设置面板内容较多，误点空白
  // 丢失浏览位置代价高；关闭只通过关闭按钮或 Esc。
  document.querySelectorAll('[data-settings-page]').forEach(button => button.addEventListener('click', () => switchSettingsPage(button.dataset.settingsPage)));
  document.addEventListener('keydown', event => {
    if (isImeComposing(event) || event.key !== 'Escape') return;
    // 有模态弹窗在最上层时（如局域网同步页），Esc 交给弹窗自己的 cancel 处理，
    // 不要连带关闭它下面的设置页。
    if (document.querySelector('dialog[open]')) return;
    closeSettings();
  });

  // 注意仓库归属是 MogroWangStudio：此前写成 MogroWang 导致检查永远 404。
  const ACTA_RELEASES_URL = 'https://github.com/MogroWangStudio/Acta/releases';
  // 列表端点一次拿全部近期 Release（latest 端点永远只给正式版，测试通道
  // 拿不到 beta）。预发布判定与应用端/CI 同源：tag 含 '-' 即预发布。
  const ACTA_RELEASES_LIST_API = 'https://api.github.com/repos/MogroWangStudio/Acta/releases?per_page=15';
  const updateMessages = {
    zh: { checking:'正在检查更新…', latest:'当前已是最新版本（{version}）。', available:'发现新版本 {remote}，{link}。', noRelease:'尚未在 GitHub 上发布版本，{link}。', error:'检查更新失败：{detail}', downloadLink:'前往下载', releasesLink:'查看发布页',
      probing:'正在测速…', probeAssetFail:'无法获取用于测速的下载地址：{detail}', probeLine:'{label}：{kbps} KB/s（{sec}s，{mb} MB）', probeFailLine:'{label}：无法访问（HTTP {status}）', probeErrorLine:'{label}：测速失败：{detail}', probeFaster:'更快', probeDirectLabel:'GitHub 直链', probeProxyLabel:'GitHub-proxy',
      versionCurrent:'正在使用', versionPrerelease:'测试版',
      versionLoading:'正在读取发布记录…', versionEmpty:'这个通道还没有可安装的发布。', versionError:'读取发布记录失败：{detail}',
      versionUpgrade:'升级到此版本', versionDowngrade:'降级到此版本', versionReinstall:'重新安装', versionDownload:'前往下载',
      versionNotesMore:'展开全部', versionNotesLess:'收起', versionNotesEmpty:'（这个版本没有填写更新说明）', versionHint:'当前 v{version}',
      versionDowngradeTitle:'降级会覆盖当前程序', versionDowngradeBody:'旧版本可能读不懂新版本写入的数据（数据档案格式、计划板、后来新增的字段）。一旦用旧版本保存，新版本里的内容可能永久丢失，再升级也找不回来。建议先到「行记数据」里立即备份再继续。', versionDowngradeConfirm:'我已备份，仍然降级', versionCancel:'取消', },
    en: { checking:'Checking for updates…', latest:'Acta is up to date ({version}).', available:'A new version {remote} is available. {link}.', noRelease:'No releases have been published on GitHub yet. {link}.', error:'Update check failed: {detail}', downloadLink:'Get the update', releasesLink:'View releases',
      probing:'Probing speed…', probeAssetFail:'Could not resolve a download URL for the speed test: {detail}', probeLine:'{label}: {kbps} KB/s ({sec}s, {mb} MB)', probeFailLine:'{label}: unreachable (HTTP {status})', probeErrorLine:'{label}: probe failed: {detail}', probeFaster:'faster', probeDirectLabel:'GitHub direct', probeProxyLabel:'GitHub-proxy',
      versionCurrent:'In use', versionPrerelease:'Beta',
      versionLoading:'Reading release history…', versionEmpty:'No installable releases on this channel yet.', versionError:'Could not read release history: {detail}',
      versionUpgrade:'Upgrade to this version', versionDowngrade:'Downgrade to this version', versionReinstall:'Reinstall', versionDownload:'Open download',
      versionNotesMore:'Show all', versionNotesLess:'Show less', versionNotesEmpty:'(no release notes for this version)', versionHint:'Current v{version}',
      versionDowngradeTitle:'Downgrading replaces the app', versionDowngradeBody:'An older build may not understand data written by this one (archive format, boards, fields added later). Once the old build saves, newer content can be lost for good — upgrading again will not bring it back. Back up first from “Acta data”.', versionDowngradeConfirm:'I have a backup, downgrade', versionCancel:'Cancel', },
    'zh-Hant': { checking:'正在檢查更新…', latest:'目前已是最新版本（{version}）。', available:'發現新版本 {remote}，{link}。', noRelease:'尚未在 GitHub 上發佈版本，{link}。', error:'檢查更新失敗：{detail}', downloadLink:'前往下載', releasesLink:'查看發佈頁',
      probing:'正在測速…', probeAssetFail:'無法取得用於測速的下載地址：{detail}', probeLine:'{label}：{kbps} KB/s（{sec}s，{mb} MB）', probeFailLine:'{label}：無法存取（HTTP {status}）', probeErrorLine:'{label}：測速失敗：{detail}', probeFaster:'更快', probeDirectLabel:'GitHub 直連', probeProxyLabel:'GitHub-proxy',
      versionCurrent:'正在使用', versionPrerelease:'測試版',
      versionLoading:'正在讀取發佈記錄…', versionEmpty:'這個通道還沒有可安裝的發佈。', versionError:'讀取發佈記錄失敗：{detail}',
      versionUpgrade:'升級到此版本', versionDowngrade:'降級到此版本', versionReinstall:'重新安裝', versionDownload:'前往下載',
      versionNotesMore:'展開全部', versionNotesLess:'收起', versionNotesEmpty:'（這個版本沒有填寫更新說明）', versionHint:'目前 v{version}',
      versionDowngradeTitle:'降級會覆蓋目前程式', versionDowngradeBody:'舊版本可能讀不懂新版本寫入的資料（資料檔案格式、計畫板、後來新增的欄位）。一旦用舊版本儲存，新版本裡的內容可能永久遺失，再升級也找不回來。建議先到「行記資料」立即備份再繼續。', versionDowngradeConfirm:'我已備份，仍然降級', versionCancel:'取消', }
  };
  let aboutUpdateState = 'idle';
  let aboutUpdateVars = {};
  const updateText = (key, vars = {}) => {
    let message = (updateMessages[uiSettings.language] || updateMessages.zh)[key] || key;
    for (const [name, value] of Object.entries(vars)) message = message.replace(`{${name}}`, value);
    return message;
  };
  const currentActaVersion = () => (byId('aboutVersion')?.textContent || '').trim();
  // 版本号提取保留预发布后缀（4.3.0-beta10）——只取 \d+\.\d+\.\d+ 会把
  // beta 段吃掉，两个 beta 之间就再也分不出先后。
  const extractActaVersion = value => {
    const match = String(value || '').match(/(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/);
    return match ? match[1] : '';
  };
  const parseActaVersion = value => {
    const match = extractActaVersion(value).match(/(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
    return match
      ? { core: [Number(match[1]), Number(match[2]), Number(match[3])], pre: match[4] ? match[4].toLowerCase() : '' }
      : { core: [0, 0, 0], pre: '' };
  };
  // 预发布段 token 化：beta10 → [beta, 10]，beta.2 → [beta, 2]。
  const preReleaseTokens = pre => String(pre).split(/[.-]/)
    .flatMap(part => part.match(/\d+|\D+/g) || [])
    .filter(Boolean);
  const comparePreToken = (a, b) => {
    const numericA = /^\d+$/.test(a);
    const numericB = /^\d+$/.test(b);
    if (numericA && numericB) return Number(a) - Number(b);
    // semver：数字段小于同位置的非数字段（1 < alpha）。
    if (numericA) return -1;
    if (numericB) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  };
  // semver 比较：数字段逐位比；同版本号时正式版大于一切预发布；预发布段
  // 逐 token 比，连续数字按数值比（beta10 > beta9，而不是 "beta10" < "beta9"）。
  const compareActaVersion = (a, b) => {
    const va = parseActaVersion(a);
    const vb = parseActaVersion(b);
    for (let i = 0; i < 3; i++) if (va.core[i] !== vb.core[i]) return va.core[i] - vb.core[i];
    if (!va.pre && !vb.pre) return 0;
    if (!va.pre) return 1;
    if (!vb.pre) return -1;
    const tokensA = preReleaseTokens(va.pre);
    const tokensB = preReleaseTokens(vb.pre);
    for (let i = 0; i < Math.min(tokensA.length, tokensB.length); i++) {
      const difference = comparePreToken(tokensA[i], tokensB[i]);
      if (difference) return difference;
    }
    return tokensA.length - tokensB.length;
  };
  function renderUpdateStatus() {
    const el = byId('aboutUpdateStatus');
    if (!el) return;
    if (aboutUpdateState === 'idle') { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.classList.remove('ok', 'error');
    if (aboutUpdateState === 'error') el.classList.add('error');
    else if (aboutUpdateState === 'available' || aboutUpdateState === 'latest') el.classList.add('ok');
    // The url/remote values come from the GitHub API; whitelist the host and escape
    // before they reach an href or the innerHTML template.
    const safeReleaseHref = value => (
      typeof value === 'string' && /^https:\/\/(github\.com|api\.github\.com)\//i.test(value)
        ? escapeHTML(value)
        : escapeHTML(ACTA_RELEASES_URL)
    );
    const linkHtml = (url, key) => `<a href="${safeReleaseHref(url)}" target="_blank" rel="noopener">${updateText(key)}</a>`;
    if (aboutUpdateState === 'available') {
      const remote = escapeHTML(extractActaVersion(aboutUpdateVars.remote) || aboutUpdateVars.remote || '');
      el.innerHTML = updateText('available', { remote, link: linkHtml(aboutUpdateVars.url || ACTA_RELEASES_URL, 'downloadLink') });
    } else if (aboutUpdateState === 'noRelease') {
      el.innerHTML = updateText('noRelease', { link: linkHtml(ACTA_RELEASES_URL, 'releasesLink') });
    } else if (aboutUpdateState === 'error') {
      el.textContent = updateText('error', { detail: aboutUpdateVars.detail || '' });
    } else {
      el.textContent = updateText(aboutUpdateState, aboutUpdateVars);
    }
  }
  function setUpdateStatus(state, vars = {}) {
    aboutUpdateState = state;
    aboutUpdateVars = vars;
    renderUpdateStatus();
  }
  // 当前更新通道（settings.updateChannel，更新通道下拉维护；脏值归 stable）。
  // settings 是 renderer.js 的顶层 let——经典脚本的全局词法声明，裸标识符
  // 可达；window.settings 不存在（let 不挂 window）。
  const activeUpdateChannel = () => (settings?.updateChannel === 'beta' ? 'beta' : 'stable');
  async function checkForUpdates() {
    const btn = byId('aboutCheckUpdate');
    if (btn) { btn.classList.add('checking'); btn.disabled = true; }
    setUpdateStatus('checking');
    const channel = activeUpdateChannel();
    try {
      // 桌面端走 Rust 命令：按通道返回分平台安装包信息，确认后进入应用内
      // 更新流程（下载 → 读秒 → 重启 → 更新向导）；否则退回网页式的发布页链接。
      if (window.actaDesktop?.checkAppUpdate) {
        const info = await window.actaDesktop.checkAppUpdate(channel);
        if (!info) {
          setUpdateStatus('latest', { version: currentActaVersion() });
        } else {
          setUpdateStatus('available', { remote: info.version, url: info.url });
          window.actaUpdater?.open(info);
        }
        return;
      }
      // Android 原生更新：直接检查 Release 的安装包资产，确认后下载并拉起安装器。
      if (window.actaMobileUpdater) {
        const mobileInfo = await window.actaMobileUpdater.checkUpdate(currentActaVersion(), channel);
        if (!mobileInfo) {
          setUpdateStatus('latest', { version: currentActaVersion() });
        } else {
          setUpdateStatus('available', { remote: mobileInfo.version, url: mobileInfo.htmlUrl || ACTA_RELEASES_URL });
          window.actaMobileUpdater.open(mobileInfo);
        }
        return;
      }
      // 纯网页端：列表端点按通道过滤——stable 跳过预发布（tag 含 '-' 或
      // prerelease 标记），beta 全收。不取列表首个：GitHub 按发布时间排序，
      // 补发/先发的 beta 会排在更高版本前面，这里按 semver 取最大者。
      const response = await fetch(ACTA_RELEASES_LIST_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const releases = await response.json();
      const candidates = (Array.isArray(releases) ? releases : []).filter(release => {
        const isPrerelease = Boolean(release.prerelease) || String(release.tag_name || '').includes('-');
        return channel === 'beta' || !isPrerelease;
      });
      if (!candidates.length) {
        setUpdateStatus('noRelease');
        return;
      }
      const newest = candidates.reduce((best, release) => {
        const version = extractActaVersion(release.tag_name) || extractActaVersion(release.name);
        if (!version) return best;
        if (!best) return { release, version };
        return compareActaVersion(version, best.version) > 0 ? { release, version } : best;
      }, null);
      if (!newest) {
        setUpdateStatus('noRelease');
        return;
      }
      const remote = newest.version;
      const url = newest.release.html_url || ACTA_RELEASES_URL;
      if (compareActaVersion(remote, currentActaVersion()) > 0) setUpdateStatus('available', { remote, url });
      else setUpdateStatus('latest', { version: currentActaVersion() });
    } catch (err) {
      setUpdateStatus('error', { detail: (err && err.message) ? err.message : String(err) });
    } finally {
      if (btn) { btn.classList.remove('checking'); btn.disabled = false; }
    }
  }
  byId('aboutCheckUpdate')?.addEventListener('click', checkForUpdates);

  // 更新通道下拉：写回 settings.updateChannel 并持久化（renderer 的 persist
  // 一并保存设置与数据），检查更新时桌面/网页分支共用该值。
  const updateChannelSetting = byId('updateChannelSetting');
  if (updateChannelSetting) {
    updateChannelSetting.value = activeUpdateChannel();
    updateChannelSetting.addEventListener('change', () => {
      if (!settings) return;
      settings.updateChannel = updateChannelSetting.value === 'beta' ? 'beta' : 'stable';
      persist?.();
      refreshVersionHistoryIfOpen();
    });
  }

  // —— 版本列表 ——
  // 「关于 → 版本列表」把近期 Release 按 semver 从新到旧列出来，每一行都能
  // 直接安装：比当前新的走升级、比当前旧的走降级、同版本是重装。桌面端复用
  // 应用内更新流程（下载 → 读秒 → 更新向导），Android 交给系统安装器，纯
  // 网页端只能给发布页链接。
  // 降级确认就地展开在被点的那一行下面——警告必须贴在它要拦的动作上，
  // 而不是弹第二个窗口让人对着两份文案做决定。
  const versionHistoryDialog = byId('versionHistoryDialog');
  let versionEntries = [];
  let versionRequestId = 0;
  let confirmingDowngrade = '';
  const expandedNotes = new Set();

  const releaseDirection = version => {
    const difference = compareActaVersion(version, currentActaVersion());
    return difference > 0 ? 'up' : difference < 0 ? 'down' : 'same';
  };
  const formatReleaseDate = value => {
    const stamp = Date.parse(value || '');
    if (!Number.isFinite(stamp)) return '';
    const date = new Date(stamp);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const formatReleaseSize = bytes => (Number(bytes) > 0 ? `${(Number(bytes) / (1024 * 1024)).toFixed(1)} MB` : '');
  const releaseCanInstall = entry => entry.installable && Boolean(entry.url);

  function setVersionStatus(key, vars = {}, isError = false) {
    const node = byId('versionHistoryStatus');
    if (!node) return;
    if (!key) { node.hidden = true; node.textContent = ''; node.classList.remove('is-error'); return; }
    node.hidden = false;
    node.classList.toggle('is-error', isError);
    node.textContent = updateText(key, vars);
  }

  function syncVersionChannelSwitch() {
    const channel = activeUpdateChannel();
    byId('versionChannelSwitch')?.querySelectorAll('[data-version-channel]').forEach(button => {
      const active = button.dataset.versionChannel === channel;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const hint = byId('versionHistoryHint');
    if (hint) hint.textContent = updateText('versionHint', { version: currentActaVersion() });
  }

  function versionRowHTML(entry) {
    const direction = releaseDirection(entry.version);
    const isCurrent = direction === 'same';
    const badge = isCurrent
      ? `<span class="version-badge is-current">${escapeHTML(updateText('versionCurrent'))}</span>`
      : entry.prerelease ? `<span class="version-badge is-beta">${escapeHTML(updateText('versionPrerelease'))}</span>` : '';
    const label = isCurrent
      ? updateText('versionReinstall')
      : direction === 'down' ? updateText('versionDowngrade') : updateText('versionUpgrade');
    const action = releaseCanInstall(entry)
      ? `<button type="button" class="settings-button ${direction === 'up' ? '' : 'secondary'} version-install-button" data-version-install="${escapeHTML(entry.version)}">${escapeHTML(label)}</button>`
      : `<button type="button" class="settings-button secondary version-install-button" data-version-link="${escapeHTML(entry.htmlUrl || ACTA_RELEASES_URL)}">${escapeHTML(updateText('versionDownload'))}</button>`;
    const size = formatReleaseSize(entry.size);
    const confirming = confirmingDowngrade === entry.version;
    // 先收成几行，点「展开全部」看完整说明。
    const notes = releaseNotesHTML(entry.notes) || `<p>${escapeHTML(updateText('versionNotesEmpty'))}</p>`;
    const expanded = expandedNotes.has(entry.version);
    return `<article class="version-row${isCurrent ? ' is-current' : ''}">
      <div class="version-row-head"><b>v${escapeHTML(entry.version)}</b>${badge}<time>${escapeHTML(formatReleaseDate(entry.publishedAt))}</time></div>
      <div class="version-notes release-notes${expanded ? ' is-expanded' : ''}">${notes}</div>
      <button type="button" class="version-notes-toggle" data-version-notes="${escapeHTML(entry.version)}" aria-expanded="${expanded}" hidden>${escapeHTML(updateText(expanded ? 'versionNotesLess' : 'versionNotesMore'))}</button>
      <div class="version-row-actions">${size ? `<span class="version-size">${escapeHTML(size)}</span>` : ''}${action}</div>
      ${confirming ? `<div class="version-downgrade">
        <p><b>${escapeHTML(updateText('versionDowngradeTitle'))}</b><br>${escapeHTML(updateText('versionDowngradeBody'))}</p>
        <div class="version-downgrade-actions">
          <button type="button" class="settings-button secondary" data-version-cancel>${escapeHTML(updateText('versionCancel'))}</button>
          <button type="button" class="settings-button danger" data-version-confirm="${escapeHTML(entry.version)}">${escapeHTML(updateText('versionDowngradeConfirm'))}</button>
        </div>
      </div>` : ''}
    </article>`;
  }

  function renderVersionRows() {
    const body = byId('versionHistoryBody');
    if (!body) return;
    if (!versionEntries.length) {
      body.innerHTML = `<p class="version-history-status">${escapeHTML(updateText('versionEmpty'))}</p>`;
      return;
    }
    body.innerHTML = versionEntries.map(versionRowHTML).join('');
    // 只有真的放不下时才给展开按钮。
    body.querySelectorAll('.version-notes').forEach(notes => {
      notes.nextElementSibling.hidden = !notes.classList.contains('is-expanded') && notes.scrollHeight <= notes.clientHeight + 2;
    });
  }

  async function fetchVersionEntries(channel) {
    if (window.actaDesktop?.listAppReleases) {
      const list = await window.actaDesktop.listAppReleases(channel);
      return (Array.isArray(list) ? list : []).map(entry => ({
        version: String(entry.version || ''),
        notes: entry.notes || '',
        publishedAt: entry.published_at || '',
        prerelease: Boolean(entry.prerelease),
        size: Number(entry.size) || 0,
        url: entry.url || '',
        assetName: entry.asset_name || '',
        htmlUrl: entry.html_url || ACTA_RELEASES_URL,
        installable: Boolean(entry.url)
      })).filter(entry => entry.version);
    }
    // 网页 / Android：直接读 GitHub 列表。Android 只认带安卓包的发布（能把
    // 包交给系统安装器）；网页端一律只给发布页链接。
    const response = await fetch(ACTA_RELEASES_LIST_API, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const releases = await response.json();
    const mobile = Boolean(window.actaMobileUpdater);
    return (Array.isArray(releases) ? releases : []).map(release => {
      const version = extractActaVersion(release.tag_name) || extractActaVersion(release.name);
      const prerelease = Boolean(release.prerelease) || String(release.tag_name || '').includes('-');
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const asset = mobile
        ? assets.find(item => typeof item.name === 'string' && /^Acta-.*-android-.*\.zip$/.test(item.name))
        : null;
      return {
        version,
        notes: String(release.body || '').slice(0, 20000),
        publishedAt: release.published_at || '',
        prerelease,
        size: Number(asset?.size) || 0,
        url: asset?.browser_download_url || '',
        assetName: asset?.name || '',
        htmlUrl: release.html_url || ACTA_RELEASES_URL,
        installable: Boolean(mobile && asset?.browser_download_url)
      };
    }).filter(entry => entry.version && (channel === 'beta' || !entry.prerelease))
      .sort((a, b) => compareActaVersion(b.version, a.version));
  }

  async function loadVersionEntries() {
    const requestId = ++versionRequestId;
    confirmingDowngrade = '';
    setVersionStatus('versionLoading');
    const body = byId('versionHistoryBody');
    if (body) body.innerHTML = '';
    try {
      const entries = await fetchVersionEntries(activeUpdateChannel());
      if (requestId !== versionRequestId) return;
      versionEntries = entries;
      setVersionStatus(null);
      renderVersionRows();
    } catch (error) {
      if (requestId !== versionRequestId) return;
      versionEntries = [];
      setVersionStatus('versionError', { detail: (error && error.message) ? error.message : String(error) }, true);
    }
  }

  function refreshVersionHistoryIfOpen() {
    if (!versionHistoryDialog?.open) return;
    syncVersionChannelSwitch();
    void loadVersionEntries();
  }

  function openVersionHistory() {
    if (!versionHistoryDialog) return;
    syncVersionChannelSwitch();
    if (!versionHistoryDialog.open) versionHistoryDialog.showModal();
    void loadVersionEntries();
  }

  function closeVersionHistory() {
    versionHistoryDialog?.close();
  }

  function installReleaseEntry(entry) {
    const info = {
      version: entry.version,
      notes: entry.notes,
      url: entry.url,
      asset_name: entry.assetName,
      size: entry.size,
      prerelease: entry.prerelease
    };
    closeVersionHistory();
    if (window.actaDesktop?.downloadAppUpdate && window.actaUpdater?.install) {
      window.actaUpdater.install(info);
      return;
    }
    if (window.actaMobileUpdater && releaseCanInstall(entry)) {
      window.actaMobileUpdater.open({ ...info, htmlUrl: entry.htmlUrl });
      return;
    }
    window.open(entry.htmlUrl || ACTA_RELEASES_URL, '_blank', 'noopener');
  }

  byId('aboutVersionList')?.addEventListener('click', openVersionHistory);
  byId('versionHistoryClose')?.addEventListener('click', closeVersionHistory);
  byId('closeVersionHistory')?.addEventListener('click', closeVersionHistory);
  byId('versionChannelSwitch')?.addEventListener('click', event => {
    const button = event.target.closest('[data-version-channel]');
    if (!button || !settings) return;
    const next = button.dataset.versionChannel === 'beta' ? 'beta' : 'stable';
    settings.updateChannel = next;
    persist?.();
    if (updateChannelSetting) updateChannelSetting.value = next;
    syncVersionChannelSwitch();
    void loadVersionEntries();
  });
  byId('versionHistoryBody')?.addEventListener('click', event => {
    const toggle = event.target.closest('[data-version-notes]');
    if (toggle) {
      const notes = toggle.previousElementSibling;
      const expanded = notes.classList.toggle('is-expanded');
      if (expanded) expandedNotes.add(toggle.dataset.versionNotes); else expandedNotes.delete(toggle.dataset.versionNotes);
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.textContent = updateText(expanded ? 'versionNotesLess' : 'versionNotesMore');
      return;
    }
    const install = event.target.closest('[data-version-install]');
    if (install) {
      const entry = versionEntries.find(item => item.version === install.dataset.versionInstall);
      if (!entry) return;
      // 降级先就地展开警告，第二次点击（「我已备份」）才真正开始下载。
      if (releaseDirection(entry.version) === 'down' && confirmingDowngrade !== entry.version) {
        confirmingDowngrade = entry.version;
        renderVersionRows();
        return;
      }
      installReleaseEntry(entry);
      return;
    }
    if (event.target.closest('[data-version-cancel]')) {
      confirmingDowngrade = '';
      renderVersionRows();
      return;
    }
    const confirm = event.target.closest('[data-version-confirm]');
    if (confirm) {
      const entry = versionEntries.find(item => item.version === confirm.dataset.versionConfirm);
      if (entry) installReleaseEntry(entry);
      return;
    }
    const link = event.target.closest('[data-version-link]');
    if (link) window.open(link.dataset.versionLink, '_blank', 'noopener');
  });
  versionHistoryDialog?.addEventListener('close', () => { confirmingDowngrade = ''; });

  // —— 下载来源与测速 ——
  // 来源存 settings.downloadSource（github = GitHub Raw 直链 / proxy = 在下载
  // 链接前拼 gh-proxy.org 前缀，拼接发生在 updater.js 的下载入口与下面的
  // 测速流程）。测速用 Rust 命令各读 1 MB 计时，比较两条线路的可用性与速度；
  // 仅桌面端提供（网页端 fetch 跨域受限）。
  const GH_PROXY_PREFIX = 'https://gh-proxy.org/';
  const activeDownloadSource = () => (settings?.downloadSource === 'proxy' ? 'proxy' : 'github');
  const downloadSourceSetting = byId('downloadSourceSetting');
  if (downloadSourceSetting) {
    downloadSourceSetting.value = activeDownloadSource();
    downloadSourceSetting.addEventListener('change', () => {
      if (!settings) return;
      settings.downloadSource = downloadSourceSetting.value === 'proxy' ? 'proxy' : 'github';
      persist?.();
    });
  }
  const setProbeStatus = (message, vars = {}) => {
    const el = byId('downloadProbeStatus');
    if (!el) return;
    if (message === null) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = updateText(message, vars);
  };
  const formatProbeLine = (labelKey, probe, faster) => {
    const mb = (probe.bytes / (1024 * 1024)).toFixed(1);
    return updateText('probeLine', { label: updateText(labelKey), kbps: probe.kbps, sec: (probe.elapsed_ms / 1000).toFixed(1), mb }) + (faster ? ` · ${updateText('probeFaster')}` : '');
  };
  // 测速样本地址：优先取最近 Release 里当前平台资产的 browser_download_url
  // （只测链路，不关心版本是否比当前新；资产统一是
  // Acta-<版本>-<平台>-<架构>.zip）。api.github.com 的未认证额度按 IP 计
  // （60 次/小时），撞上额度就会返回 403——上一版把这一次接口失败当成整场
  // 测速失败，用户只看到「HTTP 403」。这里的取舍是：
  //   1) 发现结果在内存里缓存 10 分钟，连点测速不再反复打接口；
  //   2) 接口失败/限流/资产缺失时退回仓库内一份固定存在的样本文件，
  //      两条线路照常各测各的——测速测的是链路，不该被一次 403 拦死。
  const PROBE_SAMPLE_FALLBACK = 'https://raw.githubusercontent.com/MogroWangStudio/Acta/main/public/lib/pdf-lib.min.js';
  const PROBE_SAMPLE_TTL = 10 * 60 * 1000;
  let probeSampleCache = { url: '', at: 0 };
  async function probeSampleUrl() {
    if (probeSampleCache.url && Date.now() - probeSampleCache.at < PROBE_SAMPLE_TTL) return probeSampleCache.url;
    const isMac = /Mac/i.test(navigator.userAgent) && !/iPhone|iPad/i.test(navigator.userAgent);
    const assetSuffix = isMac ? '-macos-arm64.zip' : '-windows-x64.zip';
    try {
      const response = await fetch('https://api.github.com/repos/MogroWangStudio/Acta/releases?per_page=10', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
      if (!response.ok) return PROBE_SAMPLE_FALLBACK;
      const releases = await response.json();
      const assetUrl = (Array.isArray(releases) ? releases : [])
        .flatMap(release => (Array.isArray(release.assets) ? release.assets : []))
        .find(asset => typeof asset.name === 'string' && asset.name.endsWith(assetSuffix))
        ?.browser_download_url;
      if (!assetUrl) return PROBE_SAMPLE_FALLBACK;
      probeSampleCache = { url: assetUrl, at: Date.now() };
      return assetUrl;
    } catch {
      return PROBE_SAMPLE_FALLBACK;
    }
  }
  async function runDownloadProbe() {
    const btn = byId('downloadProbeButton');
    if (!btn || btn.disabled || !window.actaDesktop?.probeDownloadSpeed) return;
    btn.disabled = true;
    setProbeStatus('probing');
    try {
      const assetUrl = await probeSampleUrl();
      // 两条线路各自兜底：一路失败（慢网断流、代理失效）不影响另一路的
      // 结果展示——Promise.all 一败俱败是上一版「测速无显示」的帮凶之一。
      const probeRoute = async url => {
        try {
          return { probe: await window.actaDesktop.probeDownloadSpeed(url) };
        } catch (error) {
          return { error: (error && error.message) ? error.message : String(error) };
        }
      };
      const [direct, proxied] = await Promise.all([
        probeRoute(assetUrl),
        probeRoute(GH_PROXY_PREFIX + assetUrl)
      ]);
      const bothOk = Boolean(direct.probe?.ok && proxied.probe?.ok);
      const directFaster = bothOk && direct.probe.kbps > proxied.probe.kbps;
      const proxyFaster = bothOk && proxied.probe.kbps > direct.probe.kbps;
      const renderRoute = (labelKey, result, faster) => {
        const label = updateText(labelKey);
        if (result.error) return updateText('probeErrorLine', { label, detail: result.error });
        if (!result.probe?.ok) return updateText('probeFailLine', { label, status: result.probe?.status ?? 0 });
        return formatProbeLine(labelKey, result.probe, faster);
      };
      const lines = [
        renderRoute('probeDirectLabel', direct, directFaster),
        renderRoute('probeProxyLabel', proxied, proxyFaster)
      ];
      const el = byId('downloadProbeStatus');
      // 结果与「正在测速…」共用这一行：渲染结果即取代加载文案。这里不能再
      // 调 setProbeStatus(null)——它会把承载结果的同一行整个藏掉，表现就是
      // 「测速后没有任何显示」。
      if (el) { el.hidden = false; el.innerHTML = lines.map(line => escapeHTML(line)).join('<br>'); }
    } catch (err) {
      setProbeStatus('probeAssetFail', { detail: (err && err.message) ? err.message : String(err) });
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  const downloadProbeButton = byId('downloadProbeButton');
  if (downloadProbeButton) {
    // 测速是桌面端能力（Rust 命令读流计时）；网页端不出这个按钮。
    downloadProbeButton.hidden = !window.actaDesktop?.probeDownloadSpeed;
    downloadProbeButton.addEventListener('click', runDownloadProbe);
  }

  // —— 工作室字标跳转 ——安卓 WebView 不处理 target="_blank"：改走
  // ActaSync.openExternal（ACTION_VIEW）；桌面由 tauri-bridge 的全局
  // 锚点拦截接管，浏览器走默认新标签。
  const STUDIO_SITE = 'https://www.mogrowangstudio.top';
  // —— 自定义取色器（安卓）：原生 <input type=color> 的系统取色器在
  // Android WebView 上不可控（无 confirm、无法回退），改用自绘的
  // HSV 三滑杆 + 预设色板弹窗；桌面保持原生取色器。 ——
  const hexToHsv = hex => {
    const match = String(hex).trim().match(/^#([\da-f]{6})$/i);
    if (!match) return { h: 152, s: .31, v: .42 };
    const r = parseInt(match[1].slice(0, 2), 16) / 255;
    const g = parseInt(match[1].slice(2, 4), 16) / 255;
    const b = parseInt(match[1].slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta) {
      if (max === r) h = ((g - b) / delta) % 6;
      else if (max === g) h = (b - r) / delta + 2;
      else h = (r - g) / delta + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    return { h, s: max ? delta / max : 0, v: max };
  };
  const hsvToHex = (h, s, v) => {
    const channel = n => {
      const k = (n + h / 60) % 6;
      const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, '0');
    };
    return `#${channel(5)}${channel(3)}${channel(1)}`.toLowerCase();
  };
  const COLOR_PICKER_PRESETS = ['#526b55', '#b96051', '#4f86a8', '#987329', '#7a7799', '#a87876', '#4f759b', '#8a6fa8', '#b26b5e', '#b58a3b', '#4f8a7b', '#2b2e29', '#6d7168', '#f4e2c8', '#dcebdd', '#fbfaf6'];
  const colorPickerState = { input: null, initial: '', hsv: { h: 0, s: 0, v: 0 }, exact: null };

  const colorPickerApply = (input, hex, final = false) => {
    if (input.value !== hex) input.value = hex;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (final) input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  const closeColorPicker = () => {
    const dialog = document.querySelector('.color-picker-dialog');
    if (!dialog) return;
    dialog.classList.add('is-closing');
    setTimeout(() => dialog.remove(), 200);
  };

  const openColorPicker = input => {
    closeColorPicker();
    const initial = /^#[\da-f]{6}$/i.test(input.value) ? input.value.toLowerCase() : '#526b55';
    colorPickerState.input = input;
    colorPickerState.initial = initial;
    colorPickerState.hsv = hexToHsv(initial);
    const dialog = document.createElement('dialog');
    dialog.className = 'relation-dialog color-picker-dialog';
    const presetButtons = COLOR_PICKER_PRESETS.map(color => `<button type="button" class="color-picker-swatch${color === initial ? ' is-current' : ''}" data-color-preset="${color}" style="background:${color}" aria-label="${color}"></button>`).join('');
    dialog.innerHTML = `
      <header class="relation-dialog-head"><span class="color-picker-preview"><svg><use href="#i-palette"/></svg></span><div><h3>${appearanceText('选择颜色')}</h3><small class="color-picker-hex">${initial}</small></div><button class="relation-dialog-close" data-color-picker-close type="button" aria-label="${appearanceText('取消')}"><svg><use href="#i-close"/></svg></button></header>
      <div class="relation-dialog-body color-picker-body">
        <div class="color-picker-presets">${presetButtons}</div>
        <div class="color-picker-slider hue"><input type="range" min="0" max="360" step="1" data-picker-hue aria-label="${appearanceText('选择颜色')}"/></div>
        <div class="color-picker-slider saturation"><input type="range" min="0" max="100" step="1" data-picker-saturation/></div>
        <div class="color-picker-slider value"><input type="range" min="0" max="100" step="1" data-picker-value/></div>
      </div>
      <footer class="settings-actions color-picker-actions"><button type="button" class="settings-button secondary" data-color-picker-cancel>${appearanceText('取消')}</button><button type="button" class="settings-button" data-color-picker-confirm>${appearanceText('确认')}</button></footer>`;
    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeColorPicker(); });
    const hexLabel = dialog.querySelector('.color-picker-hex');
    const preview = dialog.querySelector('.color-picker-preview');
    const hueInput = dialog.querySelector('[data-picker-hue]');
    const satInput = dialog.querySelector('[data-picker-saturation]');
    const valInput = dialog.querySelector('[data-picker-value]');
    const render = () => {
      const { h, s, v } = colorPickerState.hsv;
      const hex = colorPickerState.exact || hsvToHex(h, s, v);
      hueInput.value = String(h);
      satInput.value = String(Math.round(s * 100));
      valInput.value = String(Math.round(v * 100));
      satInput.parentElement.style.background = `linear-gradient(to right, ${hsvToHex(h, 0, v)}, ${hsvToHex(h, 100, v)})`;
      valInput.parentElement.style.background = `linear-gradient(to right, #000, ${hsvToHex(h, s, 100)})`;
      hexLabel.textContent = hex;
      preview.style.background = hex;
      colorPickerApply(input, hex);
    };
    const onSlider = () => {
      colorPickerState.hsv = { h: Number(hueInput.value), s: Number(satInput.value) / 100, v: Number(valInput.value) / 100 };
      colorPickerState.exact = null;
      render();
    };
    [hueInput, satInput, valInput].forEach(slider => slider.addEventListener('input', onSlider));
    dialog.querySelector('.color-picker-presets').addEventListener('click', event => {
      const swatch = event.target.closest('[data-color-preset]');
      if (!swatch) return;
      colorPickerState.hsv = hexToHsv(swatch.dataset.colorPreset);
      colorPickerState.exact = swatch.dataset.colorPreset.toLowerCase();
      render();
    });
    dialog.querySelector('[data-color-picker-close]').addEventListener('click', closeColorPicker);
    dialog.querySelector('[data-color-picker-cancel]').addEventListener('click', () => {
      colorPickerApply(input, initial);
      closeColorPicker();
    });
    dialog.querySelector('[data-color-picker-confirm]').addEventListener('click', () => {
      colorPickerApply(input, input.value, true);
      closeColorPicker();
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) { event.preventDefault(); colorPickerApply(input, initial); closeColorPicker(); } });
    render();
  };

  // 安卓客户端拦截所有取色器激活：preventDefault 挡住原生取色器，
  // 打开自绘弹窗。桌面（原生取色器体验良好）不受影响。
  document.addEventListener('click', event => {
    if (!document.documentElement.classList.contains('acta-native-mobile')) return;
    if (!(event.target instanceof Element)) return;
    const input = event.target.closest('input[type="color"]')
      || event.target.closest('label')?.querySelector('input[type="color"]')
      || null;
    if (!input || input.disabled) return;
    event.preventDefault();
    event.stopPropagation();
    openColorPicker(input);
  }, true);

  byId('aboutStudioLink')?.addEventListener('click', event => {
    const openExternal = window.Capacitor?.Plugins?.ActaSync?.openExternal;
    if (openExternal) {
      event.preventDefault();
      openExternal({ url: STUDIO_SITE }).catch(() => {});
    }
  });

  const brandButton = document.querySelector('.brand');
  let logoMotionFrame = 0;
  let logoMotionTimer = 0;
  const playLogoMotion = () => {
    cancelAnimationFrame(logoMotionFrame);
    clearTimeout(logoMotionTimer);
    brandButton.classList.remove('logo-pulse');
    logoMotionFrame = requestAnimationFrame(() => {
      brandButton.classList.add('logo-pulse');
      logoMotionTimer = window.setTimeout(() => brandButton.classList.remove('logo-pulse'), 620);
    });
  };
  // —— 彩蛋：2.5 秒内连点左上角 logo 的阶梯解锁 ——
  // 5 次：印章式回弹 + 纸屑飘落 + 一句致意（入门档）；
  // 12 次：侧栏导航自上而下跳一遍「波浪」；
  // 20 次：全屏砸下「已阅」大印章（带当日日期）。
  // 同一轮连点内逐级推进（stage 记录已触发到的档位），2.5 秒无点击
  // 整轮重置、从头解锁；减少动态效果（设置或系统偏好）时各档只留
  // toast，不动效。
  let brandTapCount = 0;
  let brandTapLast = 0;
  let brandEggStage = 0;
  const brandEggReduced = () => document.body.classList.contains('acta-reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const brandEggCopy = {
    zh: { wave:'侧栏也会跳舞。', final:'最高彩蛋解锁！', sealWord:'已阅', sealDate:'记于' },
    en: { wave:'The sidebar dances too.', final:'Top easter egg unlocked!', sealWord:'NOTED', sealDate:'on' },
    'zh-Hant': { wave:'側欄也會跳舞。', final:'最高彩蛋解鎖！', sealWord:'已閱', sealDate:'記於' }
  };
  const brandEggText = key => (brandEggCopy[uiSettings.language] || brandEggCopy.en || brandEggCopy.zh)[key];
  const brandEggConfetti = origin => {
    const layer = document.createElement('div');
    layer.className = 'brand-egg-confetti';
    const palette = ['#526b55', '#a8c3a5', '#daa03c', '#b96051', '#efe9d8'];
    for (let index = 0; index < 26; index += 1) {
      const piece = document.createElement('i');
      piece.style.setProperty('--x', `${Math.round((origin.x + (Math.random() - 0.5) * 260) / actaZoom())}px`); // 视觉 → 布局
      piece.style.setProperty('--fall', `${(1.7 + Math.random() * 1.5).toFixed(2)}s`);
      piece.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 130)}px`);
      piece.style.setProperty('--spin', `${Math.round((Math.random() - 0.5) * 720)}deg`);
      piece.style.setProperty('--size', `${(5 + Math.random() * 7).toFixed(1)}px`);
      piece.style.background = palette[index % palette.length];
      piece.style.animationDelay = `${(Math.random() * 0.3).toFixed(2)}s`;
      layer.appendChild(piece);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 3800);
  };
  const playBrandEgg = () => {
    if (!brandEggReduced()) {
      brandButton.classList.remove('logo-pulse');
      brandButton.classList.add('brand-stamp');
      setTimeout(() => brandButton.classList.remove('brand-stamp'), 950);
      const rect = brandButton.getBoundingClientRect();
      brandEggConfetti({ x: rect.left + rect.width / 2, y: rect.top + rect.height * 0.4 });
    }
    showToast(t('brandEgg'), 3600);
  };
  // 12 次：侧栏波浪——可见的导航入口自上而下依次弹跳一拍。
  const playNavWave = () => {
    showToast(brandEggText('wave'), 2400);
    if (brandEggReduced()) return;
    [...document.querySelectorAll('#smartNav button')]
      .filter(button => !button.classList.contains('nav-page-hidden'))
      .forEach((button, index) => {
        setTimeout(() => {
          button.classList.add('brand-egg-wave');
          setTimeout(() => button.classList.remove('brand-egg-wave'), 560);
        }, index * 72);
      });
  };
  // 20 次：全屏「已阅」大印章——旋转砸下、轻震、停留后淡去。
  const playGrandSeal = () => {
    showToast(brandEggText('final'), 2800);
    if (brandEggReduced()) return;
    const now = new Date();
    const stamp = document.createElement('div');
    stamp.className = 'brand-egg-seal';
    stamp.innerHTML = `<i aria-hidden="true"></i><b>${brandEggText('sealWord')}</b><small>${brandEggText('sealDate')} ${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}</small>`;
    document.body.appendChild(stamp);
    setTimeout(() => stamp.classList.add('is-fading'), 1600);
    setTimeout(() => stamp.remove(), 2200);
  };
  const brandEggSteps = [
    { count: 5, play: playBrandEgg },
    { count: 12, play: playNavWave },
    { count: 20, play: playGrandSeal }
  ];
  brandButton.addEventListener('click', () => {
    playLogoMotion();
    const now = Date.now();
    if (now - brandTapLast > 2500) { brandTapCount = 0; brandEggStage = 0; }
    brandTapLast = now;
    brandTapCount += 1;
    if (brandEggStage >= brandEggSteps.length) return;
    const step = brandEggSteps[brandEggStage];
    if (brandTapCount < step.count) return;
    brandEggStage += 1;
    step.play();
  });
  brandButton.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); playLogoMotion(); }
  });

  const sidebarToggle = byId('sidebarToggle');
  const dataRefreshButtons = [byId('dataRefreshButton'), byId('mobileDataRefresh')].filter(Boolean);
  const sidebarToggleCopy = {
    zh: { collapse:'收起左侧功能栏', expand:'展开左侧功能栏' },
    en: { collapse:'Collapse sidebar', expand:'Expand sidebar' },
    'zh-Hant': { collapse:'收起左側功能列', expand:'展開左側功能列' }
  };
  const dataRefreshCopy = {
    zh: { title:'刷新数据', syncLoading:'正在从数据同步位置刷新…', localLoading:'正在重新读取当前行记数据…', syncDone:'已从数据同步位置刷新', localDone:'当前行记数据已刷新', failed:'刷新失败：' },
    en: { title:'Refresh data', syncLoading:'Refreshing from the data sync location…', localLoading:'Reloading the current Acta Data…', syncDone:'Refreshed from the data sync location', localDone:'Current Acta Data refreshed', failed:'Refresh failed: ' },
    'zh-Hant': { title:'重新整理資料', syncLoading:'正在從資料同步位置重新整理…', localLoading:'正在重新讀取目前行記資料…', syncDone:'已從資料同步位置重新整理', localDone:'目前行記資料已重新整理', failed:'重新整理失敗：' }
  };
  let dataRefreshBusy = false;
  let dataRefreshStatusTimer = 0;
  const updateSidebarToggleLabel = () => {
    const collapsed = document.body.classList.contains('sidebar-collapsed');
    const copy = sidebarToggleCopy[uiSettings.language] || sidebarToggleCopy.zh;
    const label = collapsed ? copy.expand : copy.collapse;
    sidebarToggle.title = label;
    sidebarToggle.setAttribute('aria-label', label);
    sidebarToggle.setAttribute('aria-expanded', String(!collapsed));
  };
  const updateDataRefreshLabel = () => {
    const copy = dataRefreshCopy[uiSettings.language] || dataRefreshCopy.zh;
    dataRefreshButtons.forEach(button => {
      button.title = copy.title;
      button.setAttribute('aria-label', copy.title);
    });
  };
  const settleDataRefreshStatus = message => {
    const saveState = byId('saveState');
    clearTimeout(dataRefreshStatusTimer);
    saveState.textContent = message;
    saveState.classList.remove('saving');
    dataRefreshStatusTimer = window.setTimeout(() => {
      if (!saveState.classList.contains('saving') && saveState.textContent === message) saveState.textContent = t('saved');
    }, 1600);
  };
  const refreshCurrentData = async () => {
    if (dataRefreshBusy) return;
    dataRefreshBusy = true;
    const copy = dataRefreshCopy[uiSettings.language] || dataRefreshCopy.zh;
    const saveState = byId('saveState');
    const syncAdapter = activateSelectedCloudAdapter();
    const source = syncAdapter ? 'sync' : 'profile';
    dataRefreshButtons.forEach(button => {
      button.dataset.refreshSource = source;
      button.disabled = true;
      button.classList.add('is-refreshing');
      button.setAttribute('aria-busy', 'true');
    });
    saveState.textContent = source === 'sync' ? copy.syncLoading : copy.localLoading;
    saveState.classList.add('saving');
    clearTimeout(autoSyncSaveTimer);
    autoSyncSaveTimer = null;
    try {
      if (syncAdapter) {
        // 与自动同步同一套判断：网盘更新了才载入，本机有没上传的修改就保留。
        if (await syncWithCloud('refresh') === 'failed') throw Object.assign(new Error(byId('oneDriveStatus').textContent), { reported:true });
        updateWorkspaceUI();
        renderDataProfiles();
      } else {
        const profile = activeDataProfile();
        if (!profile) throw new Error(profileText('unavailable'));
        await settleUnsavedEdits();
        const adapter = workspaceAdapter || await adapterForDataProfile(profile, true);
        const revision = libraryRevision;
        const snapshot = await adapter.load();
        if (libraryRevision !== revision) throw new Error(safetyText('editedMeanwhile'));
        workspaceAdapter = adapter;
        profileStats(profile, snapshot);
        saveDataProfileRegistry();
        replaceLibrary(snapshot, { keepView: true });
        reportFolderHealth(profile, adapter);
        updateWorkspaceUI();
        renderDataProfiles();
        setStatus(byId('workspaceStatus'), copy.localDone, 'success');
        showSyncNotice(copy.localDone);
      }
      // 旧档案没有计划板文件时，刚载入的数据里补上了本机的板子——这一次是
      // 修复而不是普通刷新，必须落盘，否则下次启动又回到空板。
      persistCarriedBoards();
      settleDataRefreshStatus(source === 'sync' ? copy.syncDone : copy.localDone);
    } catch (error) {
      if (error.reported) { settleDataRefreshStatus(error.message); return; }
      const message = `${copy.failed}${error.message}`;
      settleDataRefreshStatus(message);
      if (source === 'sync') setStatus(byId('oneDriveStatus'), message, 'error');
      else setStatus(byId('workspaceStatus'), message, 'error');
      showSyncNotice(message, 'error');
    } finally {
      dataRefreshBusy = false;
      dataRefreshButtons.forEach(button => {
        button.disabled = false;
        button.classList.remove('is-refreshing');
        button.removeAttribute('aria-busy');
      });
    }
  };
  let sidebarResizeTimer = 0;
  const applySidebarCollapse = collapsed => {
    closeFolderActionMenu();
    uiSettings.sidebarCollapsed = Boolean(collapsed);
    document.body.classList.toggle('sidebar-collapsed', uiSettings.sidebarCollapsed);
    // 折叠/展开瞬间挂上 .sidebar-resizing 驱动工作区列宽过渡，动画结束后移除，
    // 避免视图切换的 grid 变化也被动画化。
    document.body.classList.add('sidebar-resizing');
    clearTimeout(sidebarResizeTimer);
    sidebarResizeTimer = setTimeout(() => document.body.classList.remove('sidebar-resizing'), 620);
    updateSidebarToggleLabel();
  };
  applySidebarCollapse(uiSettings.sidebarCollapsed);
  updateDataRefreshLabel();
  dataRefreshButtons.forEach(button => button.addEventListener('click', refreshCurrentData));

  /* ===================== 移动端下拉刷新当前行记数据 =====================
     列表顶端下拉 → 阻尼跟手 → 越过阈值松手触发 refreshCurrentData（与刷新按钮同一数据链路，
     只读不回写）。跟随与回弹均为非线性：前段线性后段越拉越重的阻尼映射 + 带回弹的弹簧过渡。 */
  const pullIndicator = byId('pullRefreshIndicator');
  const pullList = byId('itemList');
  if (pullIndicator && pullList) {
    const pullMobileQuery = window.matchMedia('(max-width: 760px)');
    const PULL_ENGAGE = 7;    // 确认向下意图的死区，避免误触
    const PULL_TRIGGER = 48;  // 触发刷新的位移
    const PULL_HOLD = 46;     // 刷新中驻留位置
    let pullStartY = 0, pullStartX = 0, pullArmed = false, pullEngaged = false;
    let pullShift = 0, pullBusy = false, pullFrame = 0;

    // 阻尼映射：前 24px 线性跟手，之后越拉越重，渐进收敛。
    const pullDamped = raw => {
      const soft = 24;
      if (raw <= soft) return raw;
      const extra = raw - soft;
      return soft + extra * (soft / (soft + extra * 0.55));
    };
    const pullPaint = () => {
      pullFrame = 0;
      pullIndicator.style.setProperty('--pull-shift', `${(pullShift / actaZoom()).toFixed(1)}px`); // 视觉 → 布局
      pullIndicator.style.setProperty('--pull-grow', (0.88 + 0.12 * Math.min(1, pullShift / PULL_TRIGGER)).toFixed(3));
      // 环形进度：拉动时描边满圈即触发点。
      const progress = Math.min(1, pullShift / PULL_TRIGGER);
      pullIndicator.style.setProperty('--pull-progress', progress.toFixed(3));
      pullIndicator.style.opacity = Math.min(1, pullShift / 40).toFixed(3);
      // 到达触发点的边沿轻震一下：不用看指示器也知道「松手就刷新」。
      const wasReady = pullIndicator.classList.contains('is-ready');
      pullIndicator.classList.toggle('is-ready', pullShift >= PULL_TRIGGER);
      if (!wasReady && pullShift >= PULL_TRIGGER) {
        try { navigator.vibrate?.(10); } catch { /* 无振动能力静默 */ }
      }
    };
    const pullPaintSoon = () => { if (!pullFrame) pullFrame = requestAnimationFrame(pullPaint); };
    const pullReset = () => {
      pullShift = 0;
      pullPaint();
    };
    pullList.addEventListener('touchstart', event => {
      if (!pullMobileQuery.matches || pullBusy) return;
      // 汇总板的画布手势占满中栏（列表本体不滚动），竖直拖动是平移而不是下拉刷新。
      if (document.body.classList.contains('board-view')) return;
      if (pullList.scrollTop > 0) { pullArmed = false; return; }
      pullArmed = true;
      pullStartY = event.touches[0].clientY;
      pullStartX = event.touches[0].clientX;
    }, { passive: true });
    pullList.addEventListener('touchmove', event => {
      if (!pullArmed || pullBusy) return;
      const touch = event.touches[0];
      const dy = touch.clientY - pullStartY;
      const dx = touch.clientX - pullStartX;
      if (!pullEngaged) {
        if (dy <= PULL_ENGAGE) return;
        if (Math.abs(dx) > dy * 0.9) { pullArmed = false; return; } // 横向滑动不进入下拉
        pullEngaged = true;
        pullIndicator.classList.add('is-pulling');
      }
      event.preventDefault(); // 下拉期间接管滚动
      pullShift = pullDamped(dy - PULL_ENGAGE);
      pullPaintSoon();
    }, { passive: false });
    const pullFinish = async () => {
      if (!pullEngaged) { pullArmed = false; return; }
      pullEngaged = false;
      pullArmed = false;
      pullIndicator.classList.remove('is-pulling'); // 恢复过渡，回弹走弹簧曲线
      if (pullShift >= PULL_TRIGGER && !dataRefreshBusy) {
        pullBusy = true;
        pullShift = PULL_HOLD;
        pullPaint();
        pullIndicator.classList.add('is-refreshing');
        try {
          await refreshCurrentData();
          await new Promise(resolve => setTimeout(resolve, 380)); // 驻留片刻，完成状态可见
        } finally {
          pullIndicator.classList.remove('is-refreshing', 'is-ready');
          pullReset();
          setTimeout(() => { pullBusy = false; }, 500); // 等回弹收尾再放行下一次
        }
      } else {
        pullReset();
      }
    };
    pullList.addEventListener('touchend', pullFinish, { passive: true });
    pullList.addEventListener('touchcancel', pullFinish, { passive: true });

    /* ===================== 移动端列表底部弹性 =====================
       列表划到底部后继续上滑：内容按同一阻尼映射跟手位移，松手以带回弹的
       弹簧曲线归位。与下拉刷新对称互斥（一个在顶一个在底）；iOS 滚动容器
       自带橡皮筋，检测后跳过以免双重弹性。 */
    const isIosDevice = /iP(hone|ad|od)/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const BOTTOM_ENGAGE = 5;  // 确认上滑意图的死区
    let bottomEngaged = false, bottomStartY = 0, bottomEngageY = 0, bottomShift = 0, bottomFrame = 0;
    // 位移作用在内容层（.list-body）而不是滚动容器：容器不动，滚动口
    // 裁剪始终有效，内容不会越出列表区域盖住顶部固定栏。板视图没有
    // 包装层，回落到容器本身（其弹性已被守卫跳过）。
    const bottomBody = () => pullList.querySelector('.list-body') || pullList;
    const bottomPaint = () => {
      bottomFrame = 0;
      bottomBody().style.transform = `translateY(${(-bottomShift / actaZoom()).toFixed(1)}px)`; // 视觉 → 布局
    };
    const bottomRelease = () => {
      if (!bottomEngaged) return;
      bottomEngaged = false;
      bottomShift = 0;
      const body = bottomBody();
      body.style.transition = 'transform .55s cubic-bezier(.22, 1.2, .36, 1)';
      bottomPaint();
      setTimeout(() => { body.style.transition = ''; }, 560);
    };
    pullList.addEventListener('touchstart', event => {
      if (!pullMobileQuery.matches || isIosDevice || pullBusy) return;
      if (document.body.classList.contains('board-view')) return;
      bottomEngaged = false;
      bottomStartY = event.touches[0].clientY;
    }, { passive: true });
    pullList.addEventListener('touchmove', event => {
      if (!pullMobileQuery.matches || isIosDevice || pullBusy) return;
      if (document.body.classList.contains('board-view')) return;
      const touch = event.touches[0];
      const atBottom = pullList.scrollTop + pullList.clientHeight >= pullList.scrollHeight - 1;
      if (!bottomEngaged) {
        if (!atBottom) return;
        if (bottomStartY - touch.clientY <= BOTTOM_ENGAGE) return;
        bottomEngaged = true;
        bottomEngageY = touch.clientY;
        event.preventDefault();
        return;
      }
      event.preventDefault();
      bottomShift = pullDamped(bottomEngageY - touch.clientY);
      if (!bottomFrame) bottomFrame = requestAnimationFrame(bottomPaint);
    }, { passive: false });
    pullList.addEventListener('touchend', bottomRelease, { passive: true });
    pullList.addEventListener('touchcancel', bottomRelease, { passive: true });

    // —— 底部惯性触底回弹 ——
    // 快速上滑松手后列表靠惯性滚到底：手指已离开，touch 弹性链路不在，
    // 列表会硬停在底缘。用 scroll 事件的速度估计检测「带速度触底」，
    // 触发一次过冲回弹（与触摸中的弹性同一条视觉语言）。Android 12+
    // 的系统 stretch 已被列表的 overscroll-behavior: contain 关闭，
    // 两套效果不会叠加。
    let bottomScrollY = 0, bottomScrollT = 0, bottomVelocity = 0;
    pullList.addEventListener('scroll', () => {
      const now = performance.now();
      const dt = now - bottomScrollT;
      if (dt > 0 && dt < 120) bottomVelocity = (pullList.scrollTop - bottomScrollY) / dt;
      bottomScrollY = pullList.scrollTop;
      bottomScrollT = now;
      if (pullBusy || bottomEngaged || isIosDevice) return;
      if (document.body.classList.contains('board-view')) return;
      if (pullList.classList.contains('bottom-bounce')) return;
      const atBottom = pullList.scrollTop + pullList.clientHeight >= pullList.scrollHeight - 1;
      // 触底且仍有明显的向下滚动速度（px/ms）：过冲幅度按速度映射。
      if (atBottom && bottomVelocity > 0.55) {
        const shift = Math.min(56, Math.max(12, Math.round(bottomVelocity * 80)));
        bottomVelocity = 0;
        pullList.style.setProperty('--bottom-bounce', `${(-shift / actaZoom()).toFixed(1)}px`); // 视觉 → 布局
        pullList.classList.add('bottom-bounce');
        setTimeout(() => pullList.classList.remove('bottom-bounce'), 470);
      }
    }, { passive: true });
    // 触摸重新落下时终止进行中的回弹动画，交还给 touch 弹性链路。
    pullList.addEventListener('touchstart', () => {
      if (pullList.classList.contains('bottom-bounce')) pullList.classList.remove('bottom-bounce');
    }, { passive: true });
  }
  sidebarToggle.addEventListener('click', () => {
    byId('createMenu').classList.remove('open');
    applySidebarCollapse(!uiSettings.sidebarCollapsed);
    saveUISettings();
  });

  /* ===================== 行记数据统计弹窗 ===================== */
  const dataStatsCopy = {
    zh: { loading:'正在统计当前数据档案…', failed:'统计失败：', localHint:'软件本地档案：大小按存储内容估算。' },
    en: { loading:'Measuring the active data profile…', failed:'Failed to measure: ', localHint:'Local profile: size is estimated from stored content.' },
    'zh-Hant': { loading:'正在統計目前資料檔案…', failed:'統計失敗：', localHint:'軟體本地檔案：大小按儲存內容估算。' }
  };
  const formatDataSize = bytes => {
    if (!Number.isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    for (const [unit, size] of [['GB', 1024 ** 3], ['MB', 1024 ** 2], ['KB', 1024]]) {
      if (bytes >= size) {
        const value = bytes / size;
        return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${unit}`;
      }
    }
    return `${Math.round(bytes)} B`;
  };
  const estimateFolderHandleSize = async handle => {
    let totalBytes = 0;
    let fileCount = 0;
    const walk = async directory => {
      for await (const entry of directory.values()) {
        if (entry.kind === 'directory') await walk(entry);
        else {
          const file = await entry.getFile();
          totalBytes += file.size;
          fileCount += 1;
        }
      }
    };
    await walk(handle);
    return { totalBytes, fileCount };
  };
  async function refreshDataStats() {
    const copy = dataStatsCopy[uiSettings.language] || dataStatsCopy.zh;
    const statusEl = byId('dataStatsStatus');
    const pathEl = byId('dataStatsPath');
    ['dataStatsSize', 'dataStatsFiles', 'dataStatsNotes', 'dataStatsTodos', 'dataStatsClassifications', 'dataStatsTrash']
      .forEach(id => { byId(id).textContent = '—'; });
    pathEl.textContent = '—';
    statusEl.textContent = '';
    const fillCounts = () => {
      byId('dataStatsNotes').textContent = String(library.items.filter(item => item.type === 'note' && !isTrashed(item)).length);
      byId('dataStatsTodos').textContent = String(library.items.filter(item => item.type === 'todo' && !isTrashed(item)).length);
      byId('dataStatsClassifications').textContent = String(library.folders.length);
      byId('dataStatsTrash').textContent = String(library.items.filter(isTrashed).length);
    };
    fillCounts();
    try {
      const profile = activeDataProfile();
      const adapter = workspaceAdapter || await adapterForDataProfile(profile, true);
      const location = profile?.storage === 'local' ? localProfileLocation() : (adapter.label || profile?.folder || '');
      pathEl.textContent = location;
      let size = null;
      if (profile?.storage === 'folder') {
        if (adapter.kind === 'native' && window.actaDesktop?.dataFolderStats) {
          const stats = await window.actaDesktop.dataFolderStats(adapter.folder);
          size = { totalBytes: Number(stats.totalBytes) || 0, fileCount: Number(stats.fileCount) || 0 };
        } else if (adapter.kind === 'native' && !window.actaDesktop) {
          // 安卓：ActaSync 桥的 dataFolderStats（SAF 遍历文件总大小与文件数）。
          const nativeStats = window.Capacitor?.Plugins?.ActaSync?.dataFolderStats;
          if (nativeStats) {
            const stats = await nativeStats({ folder: adapter.folder });
            size = { totalBytes: Number(stats?.totalBytes) || 0, fileCount: Number(stats?.fileCount) || 0 };
          }
        } else if (adapter.kind === 'web' && adapter.handle?.values) {
          size = await estimateFolderHandleSize(adapter.handle);
        }
      } else if (profile?.storage === 'local') {
        const raw = localStorage.getItem(profileLibraryStorageKey(profile.id)) || '';
        // 本地档案没有磁盘文件：按数据档案的标准格式折算等效文件数
        //（清单 + 归类清单 + 每则笔记的 md/json 两份 + 每个待办一份 +
        // 每块计划板一份，含回收站中的条目），与文件夹档案的磁盘计数
        // 口径一致，不再显示「—」。
        size = {
          totalBytes: new Blob([raw]).size,
          fileCount: 2
            + library.items.filter(item => item.type === 'note').length * 2
            + library.items.filter(item => item.type === 'todo').length
            + (Array.isArray(library.boards) ? library.boards.length : 0)
        };
        statusEl.textContent = copy.localHint;
      }
      fillCounts();
      if (size) {
        byId('dataStatsSize').textContent = formatDataSize(size.totalBytes);
        byId('dataStatsFiles').textContent = Number.isFinite(size.fileCount) ? String(size.fileCount) : '—';
      }
    } catch (error) {
      statusEl.textContent = `${copy.failed}${error.message || error}`;
    }
  }

  // 历史记录弹窗：活动流式行列表（行间 hairline 分隔），层级只靠字号
  // 与间距——描述为主文字、相对化时间戳靠右弱化，不加类型图标等无
  // 信息量的图形。可回溯条目右侧常驻回溯按钮：点击一次在原位展开
  // 确认按钮，再次点击才执行，误触其他区域或另一条目时复位。
  const historyDialog = byId('historyDialog');
  const historyList = byId('historyList');
  const historyEmpty = byId('historyEmpty');
  let clearHistoryArmed = false;
  let clearHistoryTimer = null;
  // 列表里显示缩短的时刻（今天只看时分，更早带日期，往年带年份），
  // 悬停 title 保留精确到秒的完整时间。
  const formatHistoryTime = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const hm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    if (date.toDateString() === now.toDateString()) return hm;
    const md = `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
    return date.getFullYear() === now.getFullYear() ? `${md} ${hm}` : `${date.getFullYear()}/${md} ${hm}`;
  };
  const renderHistory = () => {
    historyList.innerHTML = historyEntries.map(entry => {
      const restorable = Boolean(entry.snapshot);
      const target = entry.targetId ? library.items.find(item => item.id === entry.targetId && !isTrashed(item)) : null;
      // 有快照的条目可恢复到操作之前；无快照但项目仍在的条目仅跳转查看。
      const action = restorable ? 'restore' : target ? 'jump' : 'none';
      const actionLabel = action === 'restore' ? uiText('historyRestore') : uiText('historyJump');
      const entryAction = action === 'none' ? '<span class="history-entry-action" aria-hidden="true"></span>'
        : `<span class="history-entry-action"><button class="history-undo" type="button" title="${escapeHTML(actionLabel)}" aria-label="${escapeHTML(actionLabel)}"><svg><use href="#i-undo"/></svg></button><span class="history-jump" hidden><button class="history-jump-confirm" type="button">${escapeHTML(actionLabel)}</button></span></span>`;
      return `<li class="history-entry${action === 'none' ? '' : ' with-target'}" data-history-id="${escapeHTML(entry.id)}" data-action="${action}" data-target-id="${escapeHTML(entry.targetId || '')}"><div class="history-copy"><span>${escapeHTML(historyText(entry))}</span></div><time datetime="${escapeHTML(entry.at)}" title="${escapeHTML(formatDateTimeSeconds(entry.at))}">${escapeHTML(formatHistoryTime(entry.at))}</time>${entryAction}</li>`;
    }).join('');
    historyEmpty.hidden = historyEntries.length > 0;
    byId('historySubtitle').textContent = `${uiText('historySubtitle')} ${historyEntries.length} / 500`;
  };
  // 点击条目或回溯按钮：先在行内展开确认按钮（二级确认），确认后执行
  // 回溯 / 跳转并关闭历史弹窗；目标已删除的条目不可点击。
  const disarmHistoryRow = () => {
    historyList.querySelectorAll('.history-entry.armed').forEach(entry => {
      entry.classList.remove('armed');
      const jump = entry.querySelector('.history-jump');
      if (jump) jump.hidden = true;
    });
  };
  historyList.addEventListener('click', event => {
    const entryEl = event.target instanceof Element ? event.target.closest('.history-entry.with-target') : null;
    if (!entryEl) {
      disarmHistoryRow();
      return;
    }
    const jump = entryEl.querySelector('.history-jump');
    if (!jump) return;
    if (!entryEl.classList.contains('armed')) {
      historyList.querySelectorAll('.history-entry.armed').forEach(other => {
        if (other !== entryEl) {
          other.classList.remove('armed');
          const otherJump = other.querySelector('.history-jump');
          if (otherJump) otherJump.hidden = true;
        }
      });
      entryEl.classList.add('armed');
      jump.hidden = false;
      jump.querySelector('.history-jump-confirm')?.focus();
      return;
    }
    const action = entryEl.dataset.action;
    const targetId = entryEl.dataset.targetId;
    entryEl.classList.remove('armed');
    jump.hidden = true;
    if (action === 'restore') {
      const snapshot = historyEntries.find(entry => entry.id === (entryEl.dataset.historyId || ''))?.snapshot
        || historyEntries.find(entry => entry.targetId === targetId && entry.snapshot)?.snapshot;
      if (!snapshot) return;
      // 回溯 = 把该项目恢复到此操作之前；项目已不存在（撤销创建的逆）
      // 时重新插入，随后打开它让用户立即看到恢复结果。
      const index = library.items.findIndex(item => item.id === snapshot.id);
      if (index >= 0) library.items[index] = JSON.parse(JSON.stringify(snapshot));
      else library.items.push(JSON.parse(JSON.stringify(snapshot)));
      persist();
      renderAll();
      openItem(snapshot.id);
      closeAnimatedDialog(historyDialog);
      showToast(uiText('historyRestoredToast'));
      return;
    }
    if (targetId) openItem(targetId);
    closeAnimatedDialog(historyDialog);
  });
  byId('historyButton').addEventListener('click', () => {
    clearHistoryArmed = false;
    byId('clearHistory').classList.remove('is-danger');
    byId('clearHistory').querySelector('span')?.replaceChildren(document.createTextNode(uiText('historyClear')));
    renderHistory();
    openAnimatedDialog(historyDialog);
  });
  byId('closeHistory').addEventListener('click', () => closeAnimatedDialog(historyDialog));
  // 弹出窗口不因点击空白处而关闭（设计约定），关闭只通过关闭按钮或 Esc。
  historyDialog.addEventListener('cancel', event => { event.preventDefault(); closeAnimatedDialog(historyDialog); });
  byId('clearHistory').addEventListener('click', () => {
    if (!clearHistoryArmed) {
      clearHistoryArmed = true;
      byId('clearHistory').classList.add('is-danger');
      byId('clearHistory').querySelector('span')?.replaceChildren(document.createTextNode(uiText('historyClearConfirm')));
      clearTimeout(clearHistoryTimer);
      clearHistoryTimer = setTimeout(() => {
        clearHistoryArmed = false;
        byId('clearHistory').classList.remove('is-danger');
        byId('clearHistory').querySelector('span')?.replaceChildren(document.createTextNode(uiText('historyClear')));
      }, 3000);
      return;
    }
    historyEntries.length = 0;
    try { localStorage.removeItem('acta.history.v1'); } catch { }
    clearHistoryArmed = false;
    byId('clearHistory').classList.remove('is-danger');
    byId('clearHistory').querySelector('span')?.replaceChildren(document.createTextNode(uiText('historyClear')));
    renderHistory();
  });


  const mobileEdgeQuery = matchMedia('(max-width: 800px)');
  const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileEdgeTimers = new WeakMap();
  let mobileEdgeGesture = null;
  const mobileEdgeSurfaceSelector = '.item-list, .editor-pane, .settings-content, .settings-nav';

  document.addEventListener('pointerup', event => {
    if (!mobileEdgeQuery.matches || event.pointerType === 'mouse') return;
    const card = event.target.closest?.('.item-card');
    if (!card) return;
    requestAnimationFrame(() => {
      card.classList.remove('active');
      card.blur();
    });
  }, true);

  const mobileEdgeTargetFor = surface => {
    if (surface.classList.contains('editor-pane')) return surface.querySelector('.editor-wrap');
    if (surface.classList.contains('settings-content')) return surface.querySelector('.settings-panel.active');
    return surface;
  };

  const clearMobileEdgeTarget = target => {
    if (!target) return;
    clearTimeout(mobileEdgeTimers.get(target));
    mobileEdgeTimers.delete(target);
    target.classList.remove('mobile-edge-dragging', 'mobile-edge-returning', 'mobile-edge-target');
    target.style.removeProperty('translate');
  };

  document.addEventListener('touchstart', event => {
    if (!mobileEdgeQuery.matches || reducedMotionQuery.matches || document.body.classList.contains('acta-reduce-motion') || event.touches.length !== 1) return;
    const surface = event.target.closest?.(mobileEdgeSurfaceSelector);
    if (!surface || (surface.classList.contains('editor-pane') && !surface.classList.contains('mobile-open'))) return;
    // 计划板的画布手势占满中栏：竖直拖动是平移画布，不能再套一层列表边缘弹性，
    // 否则画布会被整体上下拖动（看起来像页面在滑）。编辑器与设置页不在此列。
    if (document.body.classList.contains('board-view') && surface.classList.contains('item-list')) return;
    // 笔记沉浸模式：整窗是固定编辑器，只有正文区（.note-body）自己滚动。
    // 这里再套整页边缘弹性会把顶栏与底部格式工具条一起拖动——看起来就像
    // 整个页面在滑。让正文区的原生滚动独自负责。
    if (surface.classList.contains('editor-pane') && document.body.classList.contains('note-focus-mode')) return;
    const target = mobileEdgeTargetFor(surface);
    if (!target) return;
    clearMobileEdgeTarget(target);
    target.classList.add('mobile-edge-target', 'mobile-edge-dragging');
    const touch = event.touches[0];
    mobileEdgeGesture = {
      surface, target, startX: touch.clientX, startY: touch.clientY,
      lastY: touch.clientY, axis: '', edgeDistance: 0, offset: 0, active: false, frame: 0
    };
  }, { passive: true });

  document.addEventListener('touchmove', event => {
    const gesture = mobileEdgeGesture;
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const totalX = touch.clientX - gesture.startX;
    const totalY = touch.clientY - gesture.startY;
    const stepY = touch.clientY - gesture.lastY;
    gesture.lastY = touch.clientY;
    if (!gesture.axis && Math.max(Math.abs(totalX), Math.abs(totalY)) >= 5) gesture.axis = Math.abs(totalY) >= Math.abs(totalX) ? 'vertical' : 'horizontal';
    if (gesture.axis !== 'vertical') return;

    const { surface, target } = gesture;
    const atTop = surface.scrollTop <= .5;
    const atBottom = surface.scrollTop + surface.clientHeight >= surface.scrollHeight - .5;
    const pullingTop = atTop && stepY > 0;
    const pullingBottom = atBottom && stepY < 0;
    if (!pullingTop && !pullingBottom) {
      gesture.edgeDistance = 0;
      gesture.offset = 0;
      gesture.active = false;
      target.style.translate = '0px 0px';
      return;
    }

    if (event.cancelable) event.preventDefault();
    if ((pullingTop && gesture.edgeDistance < 0) || (pullingBottom && gesture.edgeDistance > 0)) gesture.edgeDistance = 0;
    gesture.edgeDistance += stepY;
    const direction = gesture.edgeDistance < 0 ? -1 : 1;
    gesture.offset = direction * Math.min(22, Math.sqrt(Math.abs(gesture.edgeDistance)) * 2.05);
    gesture.active = true;
    if (!gesture.frame) gesture.frame = requestAnimationFrame(() => {
      gesture.frame = 0;
      if (target.isConnected) target.style.translate = `0px ${gesture.offset.toFixed(2)}px`;
    });
  }, { passive: false });

  const releaseMobileEdge = () => {
    const gesture = mobileEdgeGesture;
    mobileEdgeGesture = null;
    if (!gesture) return;
    cancelAnimationFrame(gesture.frame);
    const { target } = gesture;
    if (!target.isConnected || !gesture.active) { clearMobileEdgeTarget(target); return; }
    target.style.translate = `0px ${gesture.offset.toFixed(2)}px`;
    target.classList.remove('mobile-edge-dragging');
    target.classList.add('mobile-edge-returning');
    requestAnimationFrame(() => { if (target.isConnected) target.style.translate = '0px 0px'; });
    const timer = window.setTimeout(() => clearMobileEdgeTarget(target), 430);
    mobileEdgeTimers.set(target, timer);
  };
  document.addEventListener('touchend', releaseMobileEdge, { passive: true });
  document.addEventListener('touchcancel', releaseMobileEdge, { passive: true });

  const listResizer = byId('listResizer');
  const applyListWidth = value => {
    uiSettings.listPaneWidth = Math.max(330, Math.min(620, Number(value) || 330));
    document.documentElement.style.setProperty('--list-pane-width', `${uiSettings.listPaneWidth}px`);
  };
  applyListWidth(uiSettings.listPaneWidth);
  listResizer.addEventListener('pointerdown', event => {
    if (matchMedia('(max-width: 800px)').matches) return;
    event.preventDefault();
    listResizer.setPointerCapture(event.pointerId);
    listResizer.classList.add('dragging');
    const startX = event.clientX;
    const startWidth = uiSettings.listPaneWidth;
    const move = moveEvent => applyListWidth(startWidth + (moveEvent.clientX - startX) / actaZoom()); // 视觉 → 布局
    const end = () => {
      listResizer.classList.remove('dragging');
      listResizer.removeEventListener('pointermove', move);
      listResizer.removeEventListener('pointerup', end);
      listResizer.removeEventListener('pointercancel', end);
      saveUISettings();
    };
    listResizer.addEventListener('pointermove', move);
    listResizer.addEventListener('pointerup', end);
    listResizer.addEventListener('pointercancel', end);
  });

  function currentLanguage() {
    return uiSettings.language;
  }

  function syncLanguageChoice() {
    const option = document.querySelector(`input[name="actaLanguage"][value="${currentLanguage()}"]`);
    if (option) option.checked = true;
  }

  const rendererTranslateStaticUI = translateStaticUI;
  translateStaticUI = function translateActaInterface() {
    rendererTranslateStaticUI();
    document.documentElement.lang = settings.language === 'zh' ? 'zh-CN' : settings.language;
    applySettingsTranslation();
    updateSidebarToggleLabel();
    updateDataRefreshLabel();
    renderUpdateStatus();
  };

  const rendererFormatDate = formatDate;
  formatDate = function formatLocalizedDate(value, short = false) {
    if (settings.language !== 'zh-Hant') return rendererFormatDate(value, short);
    if (!value) return t('noDate');
    const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
    const today = new Date(`${todayISO()}T12:00:00`);
    const difference = Math.round((date - today) / 86400000);
    if (difference === 0) return t('today');
    if (difference === -1) return t('yesterday');
    return new Intl.DateTimeFormat('zh-Hant', short ? { month:'short', day:'numeric' } : { year:'numeric', month:'short', day:'numeric' }).format(date);
  };

  function applyInterfaceLanguage(locale, notify = false) {
    uiSettings.language = locale;
    settings.language = locale;
    saveUISettings();
    saveRendererSettings();
    renderAll();
    syncLanguageChoice();
    setTimeout(() => {
      updateWorkspaceUI();
      renderDataProfiles();
      updateOneDriveUI();
      updateQuickCaptureCopy();
      const classificationCopy = classificationText();
      byId('manageFolders').title = classificationCopy.manage;
      byId('manageFolders').setAttribute('aria-label', classificationCopy.manage);
      byId('addFolder').title = classificationCopy.add;
      byId('addFolder').setAttribute('aria-label', classificationCopy.add);
      updateFolderActionCopy();
      if (classificationManagerDialog.open) renderClassificationManager();
      lanAutomationRenderHook?.();
      setStatus(byId('generalStatus'), uiText('settingsStored'));
    }, 0);
    if (notify) showToast(t('languageChanged'));
  }

  document.querySelectorAll('input[name="actaLanguage"]').forEach(option => option.addEventListener('change', () => {
    if (!option.checked || option.value === currentLanguage()) return;
    applyInterfaceLanguage(option.value, true);
  }));
  applyInterfaceLanguage(uiSettings.language);

  const defaultViewSetting = byId('defaultViewSetting');
  const todoDensitySetting = byId('todoDensitySetting');
  const reduceMotionSetting = byId('reduceMotionSetting');
  defaultViewSetting.value = uiSettings.defaultView;
  // 列表排版三档（标准 / 紧凑 / 极致）：旧布尔键 compact 一次性迁移——
  // true → 紧凑，false/缺省 → 标准；compact 键继续同步维护以兼容旧版回读。
  if (!['compact', 'extreme'].includes(uiSettings.todoListDensity)) {
    uiSettings.todoListDensity = uiSettings.compact ? 'compact' : 'standard';
  }
  uiSettings.compact = uiSettings.todoListDensity !== 'standard';
  todoDensitySetting.value = uiSettings.todoListDensity;
  reduceMotionSetting.checked = Boolean(uiSettings.reduceMotion);
  const backdropCloseSetting = byId('backdropCloseSetting');
  backdropCloseSetting.value = ['none', 'single', 'double'].includes(uiSettings.backdropClose) ? uiSettings.backdropClose : 'double';
  backdropCloseSetting.addEventListener('change', () => {
    uiSettings.backdropClose = backdropCloseSetting.value;
    saveUISettings();
  });

  // —— 工具栏：桌面侧边栏显隐 + 移动底栏槽位 ——
  // 「所有待办」与「所有笔记」默认不在桌面侧栏显示；移动底栏两侧固定为
  // 收集箱、日历，右侧两个槽位由用户在设置中替换。
  // 页面入口的图标描线层：每个按钮只写一份主图标，这里再复制一份作为
  // 覆盖层。主图标始终可见，CSS 只让覆盖层在选中时描线；切换时主图标
  // 淡变颜色、旧描线淡出，不会出现选中/未选中之间的硬切。
  function prepareNavIconTraces() {
    document.querySelectorAll('.nav-section button > span > svg').forEach(svg => {
      if (svg.parentElement?.classList.contains('nav-icon')) return;
      const stack = document.createElement('span');
      stack.className = 'nav-icon';
      svg.replaceWith(stack);
      stack.appendChild(svg);
      const trace = svg.cloneNode(true);
      trace.classList.add('nav-icon-trace');
      trace.setAttribute('aria-hidden', 'true');
      stack.appendChild(trace);
    });
  }
  prepareNavIconTraces();
  const NAV_PAGE_IDS = ['inbox', 'calendar', 'board', 'todos', 'notes', 'trash', 'stats'];
  // 桌面侧栏入口顺序（设置里可拖拽调整）：navOrder 存用户序，未知 id
  // 追加在尾部，缺失 id 按默认序补齐。
  const navOrder = () => {
    const stored = Array.isArray(uiSettings.navOrder) ? uiSettings.navOrder : [];
    const ordered = stored.filter(id => NAV_PAGE_IDS.includes(id) || id === 'lan');
    [...NAV_PAGE_IDS, 'lan'].forEach(id => { if (!ordered.includes(id)) ordered.push(id); });
    return ordered;
  };
  // 移动底栏左右两端固定为收集箱与日历，中间两个槽位才由用户替换。
  const normalizeMobileSlots = () => {
    // 底栏四个位置统一为一份 4 槽结论：前两槽默认收集箱 / 日历，但可被
    // 「遇到重复即对换」挪动；旧的两槽存档迁移为前两槽回落默认。
    const stored = Array.isArray(uiSettings.mobileSlots) ? uiSettings.mobileSlots : [];
    const base = stored.length >= 4 ? stored.slice(0, 4) : ['inbox', 'calendar', ...stored];
    const slots = [];
    base.forEach(id => { if (NAV_PAGE_IDS.includes(id) && !slots.includes(id) && slots.length < 4) slots.push(id); });
    ['inbox', 'calendar', 'trash', 'stats', 'board', 'todos', 'notes'].forEach(id => {
      if (slots.length < 4 && NAV_PAGE_IDS.includes(id) && !slots.includes(id)) slots.push(id);
    });
    return slots;
  };
  // 「局域网雷达」是打开设置页的动作入口而不是视图：可显隐，但不参与
  // 移动底栏槽位，也不进入视图切换逻辑。
  const NAV_ACTION_PAGES = ['lan'];
  const normalizeNavPages = () => {
    const stored = uiSettings.navPages;
    const pages = {};
    [...NAV_PAGE_IDS, ...NAV_ACTION_PAGES].forEach(id => { pages[id] = !(stored && stored[id] === false); });
    return pages;
  };
  // 移动端顶栏右上角的自定义按钮区：三个槽位 + 固定的设置按钮。
  const MOBILE_TITLE_POOL = ['todos', 'notes', 'board', 'trash', 'stats', 'refresh', 'history', 'lan'];
  const MOBILE_TITLE_DEFAULTS = ['trash', 'stats', 'refresh'];
  const normalizeMobileTitleActions = () => {
    const stored = Array.isArray(uiSettings.mobileTitleActions) ? uiSettings.mobileTitleActions : [];
    const slots = [];
    stored.forEach(id => { if (MOBILE_TITLE_POOL.includes(id) && !slots.includes(id) && slots.length < 3) slots.push(id); });
    [...MOBILE_TITLE_DEFAULTS, ...MOBILE_TITLE_POOL].forEach(id => {
      if (slots.length < 3 && MOBILE_TITLE_POOL.includes(id) && !slots.includes(id)) slots.push(id);
    });
    return slots;
  };
  const mobileTitleButtons = () => {
    const bar = byId('mobileTitlebarActions');
    const buttons = new Map();
    if (bar) {
      ['todos', 'notes', 'board', 'trash', 'stats'].forEach(id => buttons.set(id, bar.querySelector(`button[data-view="${id}"]`)));
      buttons.set('refresh', byId('mobileDataRefresh'));
      buttons.set('history', byId('mobileHistoryButton'));
      buttons.set('lan', byId('mobileLanAction'));
    }
    return buttons;
  };
  const navButtons = () => {
    const nav = byId('smartNav');
    const buttons = new Map();
    if (nav) {
      NAV_PAGE_IDS.forEach(id => buttons.set(id, nav.querySelector(`button[data-view="${id}"]`)));
      NAV_ACTION_PAGES.forEach(id => buttons.set(id, nav.querySelector(`button[data-nav-action="${id}"]`)));
    }
    return buttons;
  };
  // —— 工具栏的可视化预览 ——
  // 三块预览（桌面侧栏 / 移动底栏 / 移动顶栏）实时呈现当前设置的样子：
  // 所有候选入口都亮起可点，点击两个入口即互换位置（槽位 ↔ 槽位、
  // 候选 ↔ 槽位），固定入口（收集箱 / 日历 / 新建按钮 / 设置）不可点。
  const NAV_PREVIEW_ICON = {
    inbox: 'i-inbox', calendar: 'i-calendar', board: 'i-board', todos: 'i-check',
    notes: 'i-note', trash: 'i-trash', stats: 'i-chart', lan: 'i-radar',
    refresh: 'i-refresh', history: 'i-clock'
  };
  const NAV_PREVIEW_LABEL = {
    inbox: 'inbox', calendar: 'calendar', board: 'board', todos: 'todos', notes: 'notes',
    trash: 'trash', stats: 'stats', lan: 'lanRadarNav', refresh: 'refreshData', history: 'history'
  };
  const navPreviewChip = (id, extra = '') => `<span class="nav-preview-chip ${extra}" data-preview-id="${id}"><svg><use href="#${NAV_PREVIEW_ICON[id]}"/></svg><em>${escapeHTML(t(NAV_PREVIEW_LABEL[id]))}</em></span>`;
  let navSwapPicked = null;

  function renderNavPreviewSidebar() {
    const host = byId('navPreviewSidebar');
    if (!host) return;
    const pages = normalizeNavPages();
    host.innerHTML = navOrder()
      .map(id => `<span class="nav-preview-row" data-nav-row="${id}"><i class="nav-drag-handle" aria-hidden="true"><svg><use href="#i-grip"/></svg></i>${navPreviewChip(id, pages[id] === false ? 'is-off' : '')}</span>`)
      .join('');
  }
  // 拖拽换序：把手按下捕获指针，跟随 1:1 位移，越过相邻行中线即交换，
  // 松手落位（交互期间 transition 关闭，松手恢复弹性归位）。
  const navDragState = { row: null, host: null, startY: 0, offsetY: 0, active: false };
  byId('navPreviewSidebar')?.addEventListener('pointerdown', event => {
    const handle = event.target.closest('.nav-drag-handle');
    const row = event.target.closest('[data-nav-row]');
    if (!handle || !row || !byId('navPreviewSidebar').contains(row)) return;
    event.preventDefault();
    try { handle.setPointerCapture(event.pointerId); } catch { /* 指针已释放时按普通流处理 */ }
    navDragState.row = row;
    navDragState.host = byId('navPreviewSidebar');
    navDragState.startY = event.clientY;
    navDragState.offsetY = 0;
    navDragState.active = true;
    row.classList.add('is-dragging');
  });
  document.addEventListener('pointermove', event => {
    if (!navDragState.active || !navDragState.row) return;
    // dy 是视觉位移，transform 是布局值：除以界面缩放才是 1:1 跟手。
    const dy = (event.clientY - navDragState.startY) / actaZoom();
    navDragState.row.style.transform = `translateY(${dy}px)`;
    // 以「行中线越过邻行中线」为交换判据（苹果式 1:1 跟随 + 半程吸附）：
    // 找出第一个中线在拖拽行中线以下的行，插到它之前；没有则落到末尾。
    const rect = navDragState.row.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const others = [...navDragState.host.querySelectorAll('[data-nav-row]')].filter(el => el !== navDragState.row);
    let anchor = null;
    for (const other of others) {
      const otherRect = other.getBoundingClientRect();
      if (midY < otherRect.top + otherRect.height / 2) { anchor = other; break; }
    }
    const currentNext = navDragState.row.nextElementSibling;
    const alreadyPlaced = anchor ? currentNext === anchor : !currentNext;
    if (!alreadyPlaced) {
      if (anchor) navDragState.host.insertBefore(navDragState.row, anchor);
      else navDragState.host.appendChild(navDragState.row);
      // 落位后把位移基准重置到指针当前位置，1:1 跟随不跳变。
      navDragState.startY = event.clientY;
      navDragState.row.style.transform = 'translateY(0)';
    }
  });
  const navDragFinish = () => {
    if (!navDragState.active) return;
    navDragState.row?.classList.remove('is-dragging');
    if (navDragState.row) navDragState.row.style.transform = '';
    if (navDragState.host) {
      const order = [...navDragState.host.querySelectorAll('[data-nav-row]')].map(el => el.dataset.navRow);
      if (order.join() !== navOrder().join()) {
        uiSettings.navOrder = order;
        saveUISettings();
        applyNavSettings();
      }
    }
    navDragState.row = null;
    navDragState.host = null;
    navDragState.active = false;
  };
  document.addEventListener('pointerup', navDragFinish);
  document.addEventListener('pointercancel', navDragFinish);

  // 底栏 / 顶栏预览：全部槽格可拖拽换序（横排 1:1 跟手、越过相邻格即
  // 交换，固定格让位不参与）、单击弹出候选菜单换入口——与计划板图层面板
  // 的拖拽换序同一交互语言。data-preview-area 标明所属栏，data-preview-slot
  // 是该格在可变槽数组中的下标。
  function previewCell(id, area, index, extra = '') {
    const label = id ? t(NAV_PREVIEW_LABEL[id] || id) : t('new');
    const attrs = index == null ? '' : ` data-preview-area="${area}" data-preview-slot="${index}"`;
    return `<span class="nav-preview-cell is-slot${extra}"${attrs} role="button" tabindex="0" aria-label="${escapeHTML(label)}"><svg><use href="#${NAV_PREVIEW_ICON[id] || 'i-plus'}"/></svg><em>${escapeHTML(label)}</em></span>`;
  }
  function renderNavPreviewBottom() {
    const bar = byId('navPreviewBottom');
    if (!bar) return;
    const slots = normalizeMobileSlots();
    bar.innerHTML = [
      previewCell(slots[0], 'bottom', 0),
      previewCell(slots[1], 'bottom', 1),
      `<span class="nav-preview-cell is-new"><svg><use href="#i-plus"/></svg><em>${escapeHTML(t('new'))}</em></span>`,
      previewCell(slots[2], 'bottom', 2),
      previewCell(slots[3], 'bottom', 3)
    ].join('');
  };

  function renderNavPreviewTop() {
    const bar = byId('navPreviewTop');
    if (!bar) return;
    const slots = normalizeMobileTitleActions();
    bar.innerHTML = [
      previewCell(slots[0], 'top', 0),
      previewCell(slots[1], 'top', 1),
      previewCell(slots[2], 'top', 2),
      `<span class="nav-preview-cell is-fixed" title="${escapeHTML(t('settings'))}"><svg><use href="#i-settings"/></svg><em>${escapeHTML(t('settings'))}</em></span>`
    ].join('');
  };

  function renderNavPreviews() {
    navSwapPicked = null;
    renderNavPreviewSidebar();
    renderNavPreviewBottom();
    renderNavPreviewTop();
  }

  function saveBottomSlots(slots) {
    uiSettings.mobileSlots = slots;
    saveUISettings();
    applyNavSettings();
  }
  function saveTitleActions(slots) {
    uiSettings.mobileTitleActions = slots;
    saveUISettings();
    applyNavSettings();
  }

  // —— 槽格候选菜单：单击槽格弹出本栏全部候选入口（已在其他槽位的
  // 禁用并标注去向），选中即替换该槽。菜单挂在预览条内（absolute 于被点
  // 槽格下方），点击菜单外 / Esc / 再点槽格即关闭。 ——
  let navSlotMenu = null;
  const closeNavSlotMenu = () => {
    navSlotMenu?.remove();
    navSlotMenu = null;
  };
  const NAV_SLOT_CANDIDATES = {
    bottom: ['todos', 'notes', 'trash', 'stats', 'board'],
    top: ['board', 'todos', 'notes', 'trash', 'stats', 'refresh', 'history', 'lan']
  };
  function openNavSlotMenu(area, index, anchor) {
    closeNavSlotMenu();
    const bar = byId(area === 'bottom' ? 'navPreviewBottom' : 'navPreviewTop');
    if (!bar) return;
    const slots = area === 'bottom' ? normalizeMobileSlots() : normalizeMobileTitleActions();
    const current = slots[index];
    const candidates = NAV_SLOT_CANDIDATES[area].filter(id => id === current || !slots.includes(id));
    navSlotMenu = document.createElement('div');
    navSlotMenu.className = 'nav-slot-menu';
    navSlotMenu.setAttribute('role', 'menu');
    navSlotMenu.innerHTML = candidates.map(id => `
      <button type="button" role="menuitem${id === current ? 'radio' : ''}" data-slot-id="${id}" class="${id === current ? 'is-active' : ''}" aria-checked="${id === current}">
        <svg><use href="#${NAV_PREVIEW_ICON[id]}"/></svg><em>${escapeHTML(t(NAV_PREVIEW_LABEL[id] || id))}</em>${id === current ? '<i>✓</i>' : ''}
      </button>`).join('');
    // 挂 body 用 fixed 定位：设置组的 overflow:hidden 会裁掉 bar 内的弹层。
    // 定位用视觉坐标 / zoom（fixed 的 left/top 是布局值）。
    document.body.appendChild(navSlotMenu);
    const cellRect = anchor.getBoundingClientRect();
    const menuRect = navSlotMenu.getBoundingClientRect();
    const pz = actaZoom();
    const left = Math.max(8 / pz, Math.min(cellRect.left / pz, (innerWidth - menuRect.width / pz) / pz - 8 / pz));
    navSlotMenu.style.left = `${Math.round(left)}px`;
    navSlotMenu.style.top = `${Math.round(cellRect.bottom / pz + 4)}px`;
    navSlotMenu.addEventListener('click', event => {
      const option = event.target.closest('[data-slot-id]');
      if (!option) return;
      const slots2 = area === 'bottom' ? normalizeMobileSlots() : normalizeMobileTitleActions();
      const value = option.dataset.slotId;
      const at = slots2.indexOf(value);
      // 候选菜单已排除其他槽位占用，直接落位。
      slots2[index] = value;
      (area === 'bottom' ? saveBottomSlots : saveTitleActions)(slots2);
      closeNavSlotMenu();
    });
  }
  document.addEventListener('click', event => {
    if (navSlotMenu && !event.target.closest('.nav-slot-menu') && !event.target.closest('[data-preview-area]')) closeNavSlotMenu();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeNavSlotMenu(); });

  // —— 槽格拖拽换序：pointer 捕获、1:1 跟手（横排 → X 轴），拖动位移
  // 越过相邻格中线即交换（数组内相邻可变槽位对换，固定格让位不参与），
  // 松手落位。位移不足 6px 且未换序 → 视为单击，弹出候选菜单。 ——
  let navSlotDrag = null;
  const navSlotDragFinish = () => {
    const drag = navSlotDrag;
    if (!drag) return;
    navSlotDrag = null;
    drag.cell.style.transform = '';
    drag.cell.classList.remove('is-dragging');
    if (!drag.moved && !drag.swapped) {
      openNavSlotMenu(drag.area, drag.index, drag.cell);
    }
  };
  document.addEventListener('pointerdown', event => {
    const cell = event.target.closest('[data-preview-area][data-preview-slot]');
    if (!cell || !cell.isConnected) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    try { cell.setPointerCapture(event.pointerId); } catch { /* 合成指针无捕获 */ }
    navSlotDrag = {
      area: cell.dataset.previewArea, index: Number(cell.dataset.previewSlot),
      cell, startX: event.clientX, moved: false, swapped: false
    };
  });
  document.addEventListener('pointermove', event => {
    const drag = navSlotDrag;
    if (!drag) return;
    // 视觉位移换算布局（除以界面缩放）。
    const dx = (event.clientX - drag.startX) / actaZoom();
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.cell.classList.add('is-dragging'); }
    drag.cell.style.transform = `translateX(${dx.toFixed(1)}px)`;
    // 越过相邻格中线即与相邻可变槽位交换（槽位序相邻 = 视觉上被固定格
    // 隔开的下一格）。每次交换后重置位移基准，1:1 不跳变。
    const slots = drag.area === 'bottom' ? normalizeMobileSlots() : normalizeMobileTitleActions();
    const neighbor = dx > 0 ? drag.index + 1 : drag.index - 1;
    if (neighbor < 0 || neighbor >= slots.length) return;
    const bar = byId(drag.area === 'bottom' ? 'navPreviewBottom' : 'navPreviewTop');
    const cells = [...bar.querySelectorAll('[data-preview-slot]')].sort((a, b) => Number(a.dataset.previewSlot) - Number(b.dataset.previewSlot));
    const selfRect = drag.cell.getBoundingClientRect();
    const neighborCell = cells[neighbor];
    const nRect = neighborCell.getBoundingClientRect();
    const crossed = dx > 0 ? selfRect.left + selfRect.width / 2 > nRect.left + nRect.width / 2
      : selfRect.left + selfRect.width / 2 < nRect.left + nRect.width / 2;
    if (!crossed) return;
    const next = [...slots];
    [next[drag.index], next[neighbor]] = [next[neighbor], next[drag.index]];
    drag.swapped = true;
    drag.index = neighbor;
    drag.startX = event.clientX;
    // 落库会整体重渲染预览条（innerHTML 重建）：旧格脱离文档，按新下标
    // 重新找回本尊，后续 pointermove 的位移与判定继续有效。
    drag.cell.style.transform = 'translateX(0)';
    (drag.area === 'bottom' ? saveBottomSlots : saveTitleActions)(next);
    drag.cell = bar.querySelector(`[data-preview-area="${drag.area}"][data-preview-slot="${drag.index}"]`) || drag.cell;
  });
  document.addEventListener('pointerup', navSlotDragFinish);
  document.addEventListener('pointercancel', navSlotDragFinish);

  const navPreviewSidebarHost = byId('navPreviewSidebar');
  navPreviewSidebarHost?.addEventListener('click', event => {
    const chip = event.target.closest('[data-preview-id]');
    if (!chip) return;
    const id = chip.dataset.previewId;
    const pages = normalizeNavPages();
    pages[id] = pages[id] === false;
    uiSettings.navPages = pages;
    saveUISettings();
    // 勾选网格与预览是同一状态的两个视图，双向同步。
    navPageGrid.querySelector(`input[data-nav-page="${id}"]`) && (navPageGrid.querySelector(`input[data-nav-page="${id}"]`).checked = pages[id] !== false);
    applyNavSettings();
  });
  byId('navPreviewBottom')?.addEventListener('click', event => {
    const target = event.target.closest('.nav-preview-cell');
    if (!target || target.classList.contains('is-fixed') || target.classList.contains('is-new')) return;
    previewBarClick('bottom', target, normalizeMobileSlots(), saveBottomSlots);
  });
  byId('navPreviewTop')?.addEventListener('click', event => {
    const target = event.target.closest('.nav-preview-cell');
    if (!target || target.classList.contains('is-fixed')) return;
    previewBarClick('top', target, normalizeMobileTitleActions(), saveTitleActions);
  });

  function applyNavSettings() {
    const buttons = navButtons();
    const pages = normalizeNavPages();
    // 拖拽换序落到真实侧栏：按 navOrder 把入口按钮重排进 smartNav
    // （移动端底栏的槽位与显隐不受影响，只改桌面列示顺序）。
    const smartNav = byId('smartNav');
    if (smartNav) {
      navOrder().forEach(id => {
        const button = smartNav.querySelector(`button[data-view="${id}"], button[data-nav-action="${id}"]`);
        if (button) smartNav.appendChild(button);
      });
    }
    // 桌面侧边栏与移动底栏是两套独立结论：侧栏用 .nav-page-hidden 隐藏
    // （只在桌面断点生效），底栏用 mobile-slot-N 决定四个位置。过去两者共用
    // [hidden]，槽位分配时又把 hidden 置回 false，占着槽位的页面开关因此失效。
    buttons.forEach((button, id) => { if (button) button.classList.toggle('nav-page-hidden', pages[id] === false); });
    // 先清空全部槽位标记再按设置重新分配，避免旧类残留。
    buttons.forEach(button => button && button.classList.remove('mobile-slot-1', 'mobile-slot-2', 'mobile-slot-3', 'mobile-slot-4'));
    // 底栏四个位置（前两槽默认收集箱 / 日历，可被对换挪动）按序占四个列位。
    normalizeMobileSlots().forEach((id, index) => {
      buttons.get(id)?.classList.add(`mobile-slot-${index + 1}`);
    });
    // 移动顶栏：三个槽位由 mobile-title-slot-N 决定，设置按钮固定在末尾。
    const titleButtons = mobileTitleButtons();
    titleButtons.forEach(button => button && button.classList.remove('mobile-title-slot-1', 'mobile-title-slot-2', 'mobile-title-slot-3'));
    normalizeMobileTitleActions().forEach((id, index) => {
      titleButtons.get(id)?.classList.add(`mobile-title-slot-${index + 1}`);
    });
    renderNavPreviews();
  }
  const navPageGrid = byId('navPageGrid');
  const navPageInputs = navPageGrid ? [...navPageGrid.querySelectorAll('input[data-nav-page]')] : [];
  navPageInputs.forEach(input => {
    input.checked = normalizeNavPages()[input.dataset.navPage] !== false;
    input.addEventListener('change', () => {
      const pages = normalizeNavPages();
      pages[input.dataset.navPage] = input.checked;
      uiSettings.navPages = pages;
      saveUISettings();
      applyNavSettings();
    });
  });
  applyNavSettings();

  // —— 计划板设置：渲染余量与关联曲线（存于 acta.board.v2 的 prefs，renderer 直读）。 ——
  const planMargin = byId('planBoardRenderMargin');
  const planLinks = byId('planBoardLinkCurves');
  if (planMargin && planLinks) {
    let boardPrefs = { renderMargin: 'medium', linkCurves: true };
    try {
      const storedBoard = JSON.parse(localStorage.getItem('acta.board.v2')) || {};
      boardPrefs = { renderMargin: 'medium', linkCurves: true, ...(storedBoard.prefs || {}) };
    } catch { /* 无效存储用默认值。 */ }
    planMargin.value = boardPrefs.renderMargin;
    planLinks.checked = boardPrefs.linkCurves !== false;
    const savePlanPrefs = () => {
      let storedBoard = {};
      try { storedBoard = JSON.parse(localStorage.getItem('acta.board.v2')) || {}; } catch { storedBoard = {}; }
      storedBoard.prefs = { renderMargin: planMargin.value, linkCurves: planLinks.checked };
      localStorage.setItem('acta.board.v2', JSON.stringify(storedBoard));
      setStatus(byId('planBoardStatus'), uiText('defaultSaved'), 'success');
    };
    planMargin.addEventListener('change', savePlanPrefs);
    planLinks.addEventListener('change', savePlanPrefs);
  }

  // 侧栏与移动顶栏的「局域网雷达」入口：直接打开独立的 Acta 局域网同步页；
  // 没有原生局域网桥时（浏览器环境）回落到设置页的数据同步面板。
  byId('smartNav')?.addEventListener('click', event => {
    if (!event.target.closest('[data-nav-action="lan"]')) return;
    if (lanPageOpen) lanPageOpen(); else openSettings('cloud');
  });
  // 移动顶栏的雷达入口走同一条路径；历史记录复用桌面 dock 的行为。
  byId('mobileLanAction')?.addEventListener('click', () => {
    if (lanPageOpen) lanPageOpen(); else openSettings('cloud');
  });
  byId('mobileHistoryButton')?.addEventListener('click', () => byId('historyButton').click());

  function applyGeneralSettings() {
    if (!['compact', 'extreme'].includes(uiSettings.todoListDensity)) uiSettings.todoListDensity = 'standard';
    uiSettings.compact = uiSettings.todoListDensity !== 'standard';
    document.body.classList.toggle('acta-compact', uiSettings.compact);
    document.body.classList.toggle('acta-compact-min', uiSettings.todoListDensity === 'extreme');
    document.body.classList.toggle('acta-reduce-motion', Boolean(uiSettings.reduceMotion));
  }

  defaultViewSetting.addEventListener('change', () => {
    uiSettings.defaultView = defaultViewSetting.value;
    saveUISettings();
    setStatus(byId('generalStatus'), uiText('defaultSaved'), 'success');
  });
  todoDensitySetting.addEventListener('change', () => {
    uiSettings.todoListDensity = ['compact', 'extreme'].includes(todoDensitySetting.value) ? todoDensitySetting.value : 'standard';
    uiSettings.compact = uiSettings.todoListDensity !== 'standard';
    applyGeneralSettings(); saveUISettings();
    setStatus(byId('generalStatus'), uiText('compactUpdated'), 'success');
  });
  reduceMotionSetting.addEventListener('change', () => {
    uiSettings.reduceMotion = reduceMotionSetting.checked; applyGeneralSettings(); saveUISettings();
    setStatus(byId('generalStatus'), uiText('motionUpdated'), 'success');
  });

  // —— 预见式返回（Android 13+）：边缘滑动手势出现系统预览动画，
  // 中途可取消；开关经 ActaSync 桥落到 MainActivity 的系统回调注册。
  // 仅安卓客户端显示（桌面 / 浏览器没有对应能力）。 ——
  const predictiveBackRow = byId('predictiveBackRow');
  const predictiveNative = window.Capacitor?.Plugins?.ActaSync;
  if (predictiveBackRow && predictiveNative?.setPredictiveBack && !window.actaDesktop) {
    predictiveBackRow.hidden = false;
    const predictiveBackSetting = byId('predictiveBackSetting');
    predictiveBackSetting.checked = uiSettings.predictiveBack !== false;
    // 缩放幅度滑杆（0–200）：控制预见式手势里页面收缩的最大比例。
    const backGestureScaleRow = byId('backGestureScaleRow');
    const backGestureScaleSetting = byId('backGestureScaleSetting');
    if (backGestureScaleRow && backGestureScaleSetting) {
      backGestureScaleRow.hidden = false;
      const scaleValue = byId('backGestureScaleValue');
      const syncScaleLabel = () => { scaleValue.textContent = `${backGestureScaleSetting.value}%`; };
      backGestureScaleSetting.value = String(Math.min(Math.max(Math.round(Number(uiSettings.backGestureScale)) || 45, 0), 200));
      syncScaleLabel();
      backGestureScaleSetting.addEventListener('input', () => {
        uiSettings.backGestureScale = Number(backGestureScaleSetting.value);
        syncScaleLabel();
        saveUISettings();
      });
    }
    const syncNativePredictiveBack = enabled => {
      try { predictiveNative.setPredictiveBack({ enabled }); } catch { /* 桥不可用时不打断设置页 */ }
    };
    // 启动即同步一次：升级安装后原生侧沿用默认值，这里对齐设置里的状态。
    syncNativePredictiveBack(predictiveBackSetting.checked);
    predictiveBackSetting.addEventListener('change', () => {
      uiSettings.predictiveBack = predictiveBackSetting.checked;
      saveUISettings();
      syncNativePredictiveBack(predictiveBackSetting.checked);
      setStatus(byId('generalStatus'), uiText('settingsStored'), 'success');
    });
  }

  // —— 后台运行（桌面端）：关闭窗口转入系统托盘，局域网发现与自动化继续 ——
  // 仅桌面 Tauri 环境提供；网页与 Android 没有对应能力，保持隐藏。
  const backgroundRunSetting = byId('backgroundRunSetting');
  if (backgroundRunSetting && window.actaDesktop) {
    byId('backgroundRunRow').hidden = false;
    backgroundRunSetting.checked = Boolean(uiSettings.runInBackground);
    // 启动即向原生层同步一次，保证崩溃恢复 / 更新重启后状态一致。
    window.actaDesktop.setRunInBackground?.(Boolean(uiSettings.runInBackground));
    backgroundRunSetting.addEventListener('change', () => {
      uiSettings.runInBackground = backgroundRunSetting.checked;
      saveUISettings();
      window.actaDesktop.setRunInBackground?.(backgroundRunSetting.checked);
      setStatus(byId('generalStatus'), uiText('settingsStored'), 'success');
    });
  }
  // 全屏设置页盖住了系统标题栏：Windows 的最小化 / 最大化改为放在设置头部。
  if (window.actaDesktop?.platform === 'win32') {
    const settingsWindowControls = byId('settingsWindowControls');
    if (settingsWindowControls) settingsWindowControls.hidden = false;
    // 三枚窗口按钮的接线在 tauri-bridge（最小化 / 最大化 / 关闭 = 退出
    // Acta，与主标题栏同义）；这里只负责把按钮区显示出来。
  }
  byId('clearCacheReload').addEventListener('click', async () => {
    if (autoSyncBusy) {
      setStatus(byId('generalStatus'), uiText('cacheSyncBusy'), 'error');
      return;
    }
    if (!window.confirm(uiText('clearCacheConfirm'))) return;
    const button = byId('clearCacheReload');
    button.disabled = true;
    setStatus(byId('generalStatus'), uiText('clearingCache'));
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
    clearTimeout(autoSyncSaveTimer);
    autoSyncSaveTimer = null;
    clearTimeout(saveTimer);
    try {
      saveRendererSettings();
      await flushCurrentDataProfile();
      await workspaceWriteQueue.catch(() => {});
      const nativeCacheClear = window.actaDesktop?.clearAppCache || window.Capacitor?.Plugins?.ActaSync?.clearAppCache;
      const preservedLocalStorage = nativeCacheClear
        ? Array.from({ length:localStorage.length }, (_, index) => localStorage.key(index))
          .filter(Boolean)
          .map(key => [key, localStorage.getItem(key)])
        : [];
      if (window.actaDesktop?.clearAppCache) await window.actaDesktop.clearAppCache();
      if (window.Capacitor?.Plugins?.ActaSync?.clearAppCache) await window.Capacitor.Plugins.ActaSync.clearAppCache();
      if (preservedLocalStorage.length) {
        localStorage.clear();
        preservedLocalStorage.forEach(([key, value]) => localStorage.setItem(key, value));
      }
      if ('caches' in window) {
        const cacheKeys = await caches.keys();
        await Promise.all(cacheKeys.map(key => caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map(registration => registration.unregister()));
      }
      window.location.reload();
    } catch (error) {
      button.disabled = false;
      configureAutomaticSync();
      setStatus(byId('generalStatus'), uiText('clearCacheFailed', error.message), 'error');
    }
  });
  applyGeneralSettings();

  const noteHeadingH1Size = byId('noteHeadingH1Size');
  const noteHeadingH2Size = byId('noteHeadingH2Size');
  const noteHeadingH3Size = byId('noteHeadingH3Size');
  const noteBaseSize = byId('noteBaseSize');
  const noteBaseSizeValue = byId('noteBaseSizeValue');
  const noteHeadingFont = byId('noteHeadingFont');
  const noteHeadingCustomFont = byId('noteHeadingCustomFont');
  const noteHeadingCustomFontRow = byId('noteHeadingCustomFontRow');
  const noteLineHeight = byId('noteLineHeight');
  const noteLineHeightValue = byId('noteLineHeightValue');
  const noteParagraphGap = byId('noteParagraphGap');
  const noteParagraphGapValue = byId('noteParagraphGapValue');
  const noteToolbarPosition = byId('noteToolbarPosition');
  const noteToolbarShowLabels = byId('noteToolbarShowLabels');
  const noteHeadingSizes = {
    noteHeadingH1Size: new Set([26, 28, 30, 32, 36, 40]),
    noteHeadingH2Size: new Set([20, 22, 24, 26, 28, 32]),
    noteHeadingH3Size: new Set([16, 17, 18, 19, 20, 22, 24])
  };
  const noteLineHeightRange = [1, 2];
  // 行距以 0.1 为一档，超出 1.0-2.0 的历史值回退默认。
  const normalizeNoteLineHeight = value => {
    const next = Math.round(Number(value) * 10) / 10;
    return Number.isFinite(next) ? Math.min(noteLineHeightRange[1], Math.max(noteLineHeightRange[0], next)) : defaultUISettings.noteLineHeight;
  };
  // 段落块间距以 em 计（相对正文字号），0.1 一档，0 表示紧贴。
  const normalizeNoteParagraphGap = value => {
    const next = Math.round(Number(value) * 10) / 10;
    return Number.isFinite(next) ? Math.min(2, Math.max(0, next)) : defaultUISettings.noteParagraphGap;
  };
  // 「标题样式」旧值迁移为字体：衬线样式与 modern/accent 的无衬线各归其位，装饰条不再保留。
  if (uiSettings.noteHeadingStyle) {
    uiSettings.noteHeadingFont = { classic: 'serif', modern: 'app', accent: 'app' }[uiSettings.noteHeadingStyle] || defaultUISettings.noteHeadingFont;
    delete uiSettings.noteHeadingStyle;
  }
  const noteHeadingFontStack = () => {
    const safeCustomFont = (uiSettings.noteHeadingCustomFont || 'Georgia').replace(/[;{}<>]/g, '').trim() || 'Georgia';
    uiSettings.noteHeadingCustomFont = safeCustomFont;
    return {
      app: 'var(--acta-app-font)',
      serif: 'Georgia, "Noto Serif CJK SC", "Songti SC", serif',
      rounded: '"Arial Rounded MT Bold", "PingFang SC", "Microsoft YaHei", sans-serif',
      mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
      custom: `${safeCustomFont}, "Segoe UI", "Microsoft YaHei", sans-serif`
    }[uiSettings.noteHeadingFont] || 'Georgia, "Noto Serif CJK SC", "Songti SC", serif';
  };

  function applyNoteEditorSettings() {
    const root = document.documentElement;
    Object.entries(noteHeadingSizes).forEach(([key, allowed]) => {
      const fallback = defaultUISettings[key];
      const value = Number(uiSettings[key]);
      uiSettings[key] = allowed.has(value) ? value : fallback;
    });
    const baseSize = Number(uiSettings.noteBaseSize);
    uiSettings.noteBaseSize = baseSize >= 13 && baseSize <= 22 ? baseSize : defaultUISettings.noteBaseSize;
    uiSettings.noteLineHeight = normalizeNoteLineHeight(uiSettings.noteLineHeight);
    uiSettings.noteParagraphGap = normalizeNoteParagraphGap(uiSettings.noteParagraphGap);
    if (!['app', 'serif', 'rounded', 'mono', 'custom'].includes(uiSettings.noteHeadingFont)) uiSettings.noteHeadingFont = defaultUISettings.noteHeadingFont;
    if (!['top', 'bottom'].includes(uiSettings.noteToolbarPosition)) uiSettings.noteToolbarPosition = defaultUISettings.noteToolbarPosition;
    uiSettings.noteToolbarShowLabels = Boolean(uiSettings.noteToolbarShowLabels);
    root.style.setProperty('--note-body-size', `${uiSettings.noteBaseSize}px`);
    root.style.setProperty('--note-heading-h1-size', `${uiSettings.noteHeadingH1Size}px`);
    root.style.setProperty('--note-heading-h2-size', `${uiSettings.noteHeadingH2Size}px`);
    root.style.setProperty('--note-heading-h3-size', `${uiSettings.noteHeadingH3Size}px`);
    root.style.setProperty('--note-line-height', String(uiSettings.noteLineHeight));
    root.style.setProperty('--note-paragraph-gap', String(uiSettings.noteParagraphGap));
    root.style.setProperty('--note-heading-font', noteHeadingFontStack());
    root.dataset.noteToolbarPosition = uiSettings.noteToolbarPosition;
    root.dataset.noteToolbarLabels = uiSettings.noteToolbarShowLabels ? 'show' : 'hide';
    noteBaseSize.value = String(uiSettings.noteBaseSize);
    noteBaseSizeValue.textContent = `${uiSettings.noteBaseSize} px`;
    noteHeadingH1Size.value = String(uiSettings.noteHeadingH1Size);
    noteHeadingH2Size.value = String(uiSettings.noteHeadingH2Size);
    noteHeadingH3Size.value = String(uiSettings.noteHeadingH3Size);
    noteHeadingFont.value = uiSettings.noteHeadingFont;
    noteHeadingCustomFont.value = uiSettings.noteHeadingCustomFont;
    noteHeadingCustomFontRow.classList.toggle('show', uiSettings.noteHeadingFont === 'custom');
    noteLineHeight.value = String(uiSettings.noteLineHeight);
    noteLineHeightValue.textContent = String(uiSettings.noteLineHeight);
    noteParagraphGap.value = String(uiSettings.noteParagraphGap);
    noteParagraphGapValue.textContent = `${uiSettings.noteParagraphGap.toFixed(1)} em`;
    noteToolbarPosition.value = uiSettings.noteToolbarPosition;
    noteToolbarShowLabels.checked = uiSettings.noteToolbarShowLabels;
  }

  const nearestAllowedSize = (value, allowed) => [...allowed].reduce((best, item) => Math.abs(item - value) < Math.abs(best - value) ? item : best);

  // 基准字号按比例联动三个标题：拖动滑块时正文与标题整体缩放，
  // 各标题取字号档位中最接近换算结果的值。
  noteBaseSize.addEventListener('input', () => {
    const next = Number(noteBaseSize.value);
    const previous = Number(uiSettings.noteBaseSize) || defaultUISettings.noteBaseSize;
    if (next && previous && next !== previous) {
      const ratio = next / previous;
      uiSettings.noteHeadingH1Size = nearestAllowedSize(uiSettings.noteHeadingH1Size * ratio, noteHeadingSizes.noteHeadingH1Size);
      uiSettings.noteHeadingH2Size = nearestAllowedSize(uiSettings.noteHeadingH2Size * ratio, noteHeadingSizes.noteHeadingH2Size);
      uiSettings.noteHeadingH3Size = nearestAllowedSize(uiSettings.noteHeadingH3Size * ratio, noteHeadingSizes.noteHeadingH3Size);
    }
    uiSettings.noteBaseSize = next;
    applyNoteEditorSettings();
  });
  noteBaseSize.addEventListener('change', () => { saveUISettings(); });

  [
    [noteHeadingH1Size, 'noteHeadingH1Size'],
    [noteHeadingH2Size, 'noteHeadingH2Size'],
    [noteHeadingH3Size, 'noteHeadingH3Size']
  ].forEach(([field, key]) => field.addEventListener('change', () => {
    uiSettings[key] = Number(field.value);
    applyNoteEditorSettings();
    saveUISettings();
  }));
  noteHeadingFont.addEventListener('change', () => {
    uiSettings.noteHeadingFont = noteHeadingFont.value;
    applyNoteEditorSettings();
    saveUISettings();
    if (uiSettings.noteHeadingFont === 'custom') noteHeadingCustomFont.focus();
  });
  noteHeadingCustomFont.addEventListener('input', () => {
    uiSettings.noteHeadingCustomFont = noteHeadingCustomFont.value;
    applyNoteEditorSettings();
    saveUISettings();
  });
  noteLineHeight.addEventListener('input', () => {
    uiSettings.noteLineHeight = normalizeNoteLineHeight(noteLineHeight.value);
    applyNoteEditorSettings();
  });
  noteLineHeight.addEventListener('change', () => {
    uiSettings.noteLineHeight = normalizeNoteLineHeight(noteLineHeight.value);
    applyNoteEditorSettings();
    saveUISettings();
  });
  noteParagraphGap.addEventListener('input', () => {
    uiSettings.noteParagraphGap = normalizeNoteParagraphGap(noteParagraphGap.value);
    applyNoteEditorSettings();
  });
  noteParagraphGap.addEventListener('change', () => {
    uiSettings.noteParagraphGap = normalizeNoteParagraphGap(noteParagraphGap.value);
    applyNoteEditorSettings();
    saveUISettings();
  });
  noteToolbarPosition.addEventListener('change', () => {
    uiSettings.noteToolbarPosition = noteToolbarPosition.value;
    applyNoteEditorSettings();
    saveUISettings();
    renderEditor();
  });
  noteToolbarShowLabels.addEventListener('change', () => {
    uiSettings.noteToolbarShowLabels = noteToolbarShowLabels.checked;
    applyNoteEditorSettings();
    saveUISettings();
  });
  applyNoteEditorSettings();

  const customPaper = byId('customPaperColor');
  const customSidebar = byId('customSidebarColor');
  const customAccent = byId('customAccentColor');
  const customTodo = byId('customTodoColor');
  const customTodoSoft = byId('customTodoSoftColor');
  const customNote = byId('customNoteColor');
  const customNoteSoft = byId('customNoteSoftColor');
  const customCalendar = byId('customCalendarColor');
  const customCalendarSoft = byId('customCalendarSoftColor');
  const darkThemes = new Set(['mono-dark', 'neon-ocean', 'aurora-night', 'mws-dark']);
  const glowThemes = new Set(['neon-ocean', 'aurora-night']);
  const safeThemeColor = (value, fallback) => /^#[\da-f]{6}$/i.test(String(value || '')) ? String(value) : fallback;

  // —— 自定义主题的浅色 / 深色双变体 ——
  // customVariants 按模式各存一套九个色值；customMode 决定当前编辑与应用
  // 的是哪一套。旧设置没有 variants 时：浅色承接既有的自定义色值，深色
  // 取内置深色默认（用户可在其上继续调整）。
  const CUSTOM_VARIANT_DEFAULTS = {
    light: { customPaper:'#fbfaf6', customSidebar:'#ebe7dc', customAccent:'#526b55', customTodo:'#4f86a8', customTodoSoft:'#dceef8', customNote:'#987329', customNoteSoft:'#fff0bd', customCalendar:'#4f7656', customCalendarSoft:'#dcebdd' },
    dark: { customPaper:'#1b1b19', customSidebar:'#23231f', customAccent:'#8fae8b', customTodo:'#5f8bb0', customTodoSoft:'#243642', customNote:'#a89a5f', customNoteSoft:'#37311f', customCalendar:'#5f8f6a', customCalendarSoft:'#22352a' }
  };
  const CUSTOM_VARIANT_KEYS = Object.keys(CUSTOM_VARIANT_DEFAULTS.light);
  const snapshotCustomVariant = () => {
    const variant = {};
    CUSTOM_VARIANT_KEYS.forEach(key => { variant[key] = uiSettings[key]; });
    return variant;
  };
  const applyCustomVariant = mode => {
    const variant = { ...(CUSTOM_VARIANT_DEFAULTS[mode] || {}), ...(uiSettings.customVariants?.[mode] || {}) };
    CUSTOM_VARIANT_KEYS.forEach(key => {
      uiSettings[key] = safeThemeColor(variant[key], CUSTOM_VARIANT_DEFAULTS[mode][key]);
      const input = customThemeFields.find(([el, fieldKey]) => fieldKey === key)?.[0];
      if (input) input.value = uiSettings[key];
    });
  };
  const storeCustomVariant = () => {
    uiSettings.customVariants = { ...(uiSettings.customVariants || {}), [uiSettings.customMode]: snapshotCustomVariant() };
  };
  const customThemeFields = [
    [customPaper, 'customPaper', defaultUISettings.customPaper],
    [customSidebar, 'customSidebar', defaultUISettings.customSidebar],
    [customAccent, 'customAccent', defaultUISettings.customAccent],
    [customTodo, 'customTodo', defaultUISettings.customTodo],
    [customTodoSoft, 'customTodoSoft', defaultUISettings.customTodoSoft],
    [customNote, 'customNote', defaultUISettings.customNote],
    [customNoteSoft, 'customNoteSoft', defaultUISettings.customNoteSoft],
    [customCalendar, 'customCalendar', defaultUISettings.customCalendar],
    [customCalendarSoft, 'customCalendarSoft', defaultUISettings.customCalendarSoft]
  ];
  customThemeFields.forEach(([input, key, fallback]) => {
    uiSettings[key] = safeThemeColor(uiSettings[key], fallback);
    input.value = uiSettings[key];
  });

  if (!uiSettings.customVariants || typeof uiSettings.customVariants !== 'object') {
    // 迁移：浅色变体承接既有的自定义色值，深色变体取内置深色默认。
    uiSettings.customVariants = { light: snapshotCustomVariant(), dark: { ...CUSTOM_VARIANT_DEFAULTS.dark } };
  }
  if (!uiSettings.customVariants.light) uiSettings.customVariants.light = snapshotCustomVariant();
  if (!uiSettings.customVariants.dark) uiSettings.customVariants.dark = { ...CUSTOM_VARIANT_DEFAULTS.dark };
  if (!['light', 'dark'].includes(uiSettings.customMode)) uiSettings.customMode = 'light';
  applyCustomVariant(uiSettings.customMode);

  const isDarkSystemBarColor = color => {
    const match = String(color || '').trim().match(/^#([\da-f]{6})$/i);
    if (!match) return darkThemes.has(uiSettings.theme);
    const channels = [0, 2, 4].map(offset => parseInt(match[1].slice(offset, offset + 2), 16) / 255).map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722 < .42;
  };

  const currentSystemBarColor = () => getComputedStyle(document.documentElement).getPropertyValue('--sidebar').trim() || '#e6e6e6';

  // 安卓系统栏颜色跟随标题栏的实际底色：MWS 浅色等主题会整体重绘标题栏
  // （品牌绿），状态栏若仍取 --sidebar 就会出现配色错位、或看起来「没切换」。
  const systemBarColorForChrome = () => {
    const bar = document.querySelector('.titlebar');
    const background = bar ? getComputedStyle(bar).backgroundColor : '';
    const match = background.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/);
    if (!match) return currentSystemBarColor();
    if (match[4] !== undefined && Number(match[4]) < 0.5) return currentSystemBarColor();
    const hex = [match[1], match[2], match[3]].map(part => Number(part).toString(16).padStart(2, '0')).join('');
    return `#${hex}`;
  };

  function syncNativeSystemBar(color = currentSystemBarColor()) {
    const lightIcons = isDarkSystemBarColor(color);
    // 安卓端状态栏 / 导航栏已透明（页面延伸到栏下，edge-to-edge），
    // ActaSync 只保留窗口兜底底色与图标明暗的同步。
    const nativeSystemBars = window.Capacitor?.Plugins?.ActaSync;
    if (nativeSystemBars?.setSystemBars) nativeSystemBars.setSystemBars({ color }).catch(() => {});
    // 内置 SystemBars 插件接管图标明暗：这里同步后，旋转等配置变化时
    // 插件会重放同样的样式，不会退回系统明暗。
    const systemBars = window.Capacitor?.Plugins?.SystemBars;
    if (systemBars?.setStyle) systemBars.setStyle({ style: lightIcons ? 'DARK' : 'LIGHT' }).catch(() => {});
  }

  function applyTheme() {
    const root = document.documentElement;
    // 跟随系统：以系统 prefers-color-scheme 解析为黑白浅色或黑白深色
    // （与预览的双半一致）；系统明暗变化时由下方监听即时重新应用。
    const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
    const resolvedTheme = uiSettings.theme === 'follow-system'
      ? (systemDark ? 'mono-dark' : 'mono-light')
      : uiSettings.theme;
    const customDark = resolvedTheme === 'custom' && uiSettings.customMode === 'dark';
    const isDark = darkThemes.has(resolvedTheme) || customDark;
    root.dataset.actaTheme = isDark ? 'mono-dark' : resolvedTheme;
    root.dataset.actaPalette = resolvedTheme;
    if (glowThemes.has(uiSettings.theme)) root.dataset.actaGlow = 'true';
    else delete root.dataset.actaGlow;
    const isCustom = resolvedTheme === 'custom';
    ['--paper', '--panel', '--sidebar', '--sage', '--sage-2', '--todo-accent', '--todo-soft', '--todo-wash', '--note-accent', '--note-soft', '--note-wash', '--calendar-theme-accent', '--calendar-theme-soft'].forEach(property => root.style.removeProperty(property));
    if (isCustom) {
      root.style.setProperty('--paper', uiSettings.customPaper);
      root.style.setProperty('--panel', uiSettings.customPaper);
      root.style.setProperty('--sidebar', uiSettings.customSidebar);
      root.style.setProperty('--sage', uiSettings.customAccent);
      root.style.setProperty('--sage-2', `${uiSettings.customAccent}22`);
      root.style.setProperty('--todo-accent', uiSettings.customTodo);
      root.style.setProperty('--todo-soft', uiSettings.customTodoSoft);
      root.style.setProperty('--todo-wash', `color-mix(in srgb, ${uiSettings.customTodoSoft} 42%, ${uiSettings.customPaper})`);
      root.style.setProperty('--note-accent', uiSettings.customNote);
      root.style.setProperty('--note-soft', uiSettings.customNoteSoft);
      root.style.setProperty('--note-wash', `color-mix(in srgb, ${uiSettings.customNoteSoft} 42%, ${uiSettings.customPaper})`);
      root.style.setProperty('--calendar-theme-accent', uiSettings.customCalendar);
      root.style.setProperty('--calendar-theme-soft', uiSettings.customCalendarSoft);
    }
    byId('customColorSettings').classList.toggle('show', isCustom);
    document.querySelectorAll('input[name="actaTheme"]').forEach(option => option.checked = option.value === uiSettings.theme);
    syncCustomModeToggle();
    // 主题预览：迷你界面 mockup 的配色由各主题的调色板直出；自定义主题
    // 的预览颜色跟随当前变体（浅色 / 深色）的输入值实时更新。
    const customMini = byId('themeMiniCustom');
    if (customMini) {
      const variant = isDark ? (uiSettings.customVariants?.dark || {}) : {};
      const pick = (field, fallback) => (isDark ? variant[field] : uiSettings[field]) || fallback;
      customMini.style.setProperty('--tm-paper', pick('customPaper', '#fbfaf6'));
      customMini.style.setProperty('--tm-sidebar', pick('customSidebar', '#ebe7dc'));
      customMini.style.setProperty('--tm-sage', pick('customAccent', '#526b55'));
      customMini.style.setProperty('--tm-white', isDark ? '#2c1f21' : '#ffffff');
      customMini.style.setProperty('--tm-ink', isDark ? '#f4eaea' : '#3b3526');
    }
    document.querySelector('meta[name="color-scheme"]').content = isDark ? 'dark' : 'light';
    const statusColor = systemBarColorForChrome();
    document.querySelector('meta[name="theme-color"]').content = statusColor;
    syncNativeSystemBar(statusColor);
    applyNavIconPrefs();
    // Persist the splash background color (the body's sidebar tone, which the
    // splash layer uses) so the desktop client can paint the native window
    // background with it before the webview loads on the next launch.
    window.__TAURI__?.core?.invoke('save_theme_color', { color: getComputedStyle(root).getPropertyValue('--sidebar').trim() || '#ebe7dc' }).catch(() => {});
  }

  document.querySelectorAll('input[name="actaTheme"]').forEach(option => option.addEventListener('change', () => {
    if (!option.checked) return;
    uiSettings.theme = option.value; applyTheme(); saveUISettings();
  }));

  // 跟随系统主题：系统明暗切换时即时重新解析并应用。
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (uiSettings.theme === 'follow-system') applyTheme();
  });
  customThemeFields.forEach(([input, key]) => input.addEventListener('input', () => {
    uiSettings.theme = 'custom';
    uiSettings[key] = input.value;
    storeCustomVariant();
    applyTheme(); saveUISettings();
  }));

  // —— 自定义主题浅色 / 深色切换：当前色值存回当前变体，载入另一套 ——
  function syncCustomModeToggle() {
    byId('customModeToggle')?.querySelectorAll('[data-custom-mode]').forEach(button => button.classList.toggle('active', button.dataset.customMode === uiSettings.customMode));
  }
  byId('customModeToggle')?.addEventListener('click', event => {
    const button = event.target.closest('[data-custom-mode]');
    if (!button) return;
    const mode = button.dataset.customMode;
    if (!['light', 'dark'].includes(mode) || mode === uiSettings.customMode) return;
    storeCustomVariant();
    uiSettings.customMode = mode;
    applyCustomVariant(mode);
    applyTheme(); saveUISettings();
    syncCustomModeToggle();
  });
  applyTheme();

  const splashAnimationSetting = byId('splashAnimationSetting');
  const splashPresetSetting = byId('splashPresetSetting');
  const splashSpeedSetting = byId('splashSpeedSetting');
  const splashSpeedValue = byId('splashSpeedValue');
  const splashPresetChoices = new Set(['acta-lines', 'calm-fade', 'focus-zoom', 'ink-write', 'curtain-up', 'breathe']);
  const clampSplashSpeed = value => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.min(2, Math.max(0.5, parsed)) : 1;
  };
  if (!splashPresetChoices.has(uiSettings.splashAnimationPreset)) uiSettings.splashAnimationPreset = 'acta-lines';
  uiSettings.splashAnimationSpeed = clampSplashSpeed(uiSettings.splashAnimationSpeed);
  // 存储值 = 时长倍率（直接喂给 --splash-speed）；滑杆对外展示的是"速度倍率"= 1/时长，
  // 数值越大播放越快，修复此前标注与实际效果相反的问题。
  const formatSplashSpeed = value => `${value.toFixed(1)}×`;
  const splashDurationToSpeed = duration => Math.round((1 / clampSplashSpeed(duration)) * 10) / 10;
  const splashSpeedToDuration = speed => Math.round((1 / clampSplashSpeed(speed)) * 100) / 100;
  // Mirrors the boot-time priming in theme-boot.js: the <html> attribute and
  // --splash-speed drive the splash CSS, and the replay preview in the
  // settings panel picks them up from there.
  const applySplashSettings = () => {
    const root = document.documentElement;
    if (uiSettings.splashAnimationEnabled) delete root.dataset.actaSplashOff;
    else root.dataset.actaSplashOff = 'true';
    root.style.setProperty('--splash-speed', String(uiSettings.splashAnimationSpeed));
    if (uiSettings.splashAnimationPreset === 'acta-lines') delete root.dataset.actaSplashPreset;
    else root.dataset.actaSplashPreset = uiSettings.splashAnimationPreset;
  };
  // —— 新建按钮大小（移动端个性化）：56–88px，写入 --acta-new-size；
  // 底缘锁定在 styles.css 换算（放大的部分向上生长，底边与入口按钮平齐）。
  const newButtonSizeSetting = byId('newButtonSizeSetting');
  const applyNewButtonSize = () => {
    const size = Math.min(Math.max(Math.round(Number(uiSettings.newButtonSize)) || 76, 60), 96);
    document.documentElement.style.setProperty('--acta-new-size', `${size}px`);
    if (newButtonSizeSetting) {
      newButtonSizeSetting.value = String(size);
      byId('newButtonSizeValue').textContent = `${size} px`;
    }
  };
  if (newButtonSizeSetting) {
    // 圆形新建按钮只在 ≤800px 的移动布局里存在：设置行按同一断点显隐，
    // 拖窄桌面窗口时同步出现（与左栏折叠无关）。
    const newButtonSizeRow = byId('newButtonSizeRow');
    const syncNewButtonSizeRow = () => { newButtonSizeRow.hidden = !matchMedia('(max-width: 800px)').matches; };
    syncNewButtonSizeRow();
    matchMedia('(max-width: 800px)').addEventListener?.('change', syncNewButtonSizeRow);
    newButtonSizeSetting.addEventListener('input', () => {
      uiSettings.newButtonSize = Number(newButtonSizeSetting.value);
      applyNewButtonSize();
    });
    newButtonSizeSetting.addEventListener('change', () => { saveUISettings(); });
  }
  applyNewButtonSize();
  splashAnimationSetting.checked = uiSettings.splashAnimationEnabled !== false;
  splashPresetSetting.value = uiSettings.splashAnimationPreset;
  splashSpeedSetting.value = String(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
  splashSpeedValue.textContent = formatSplashSpeed(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
  splashAnimationSetting.addEventListener('change', () => {
    uiSettings.splashAnimationEnabled = splashAnimationSetting.checked;
    applySplashSettings();
    saveUISettings();
  });
  splashPresetSetting.addEventListener('change', () => {
    if (!splashPresetChoices.has(splashPresetSetting.value)) return;
    uiSettings.splashAnimationPreset = splashPresetSetting.value;
    applySplashSettings();
    saveUISettings();
  });
  splashSpeedSetting.addEventListener('input', () => {
    splashSpeedValue.textContent = formatSplashSpeed(Number(splashSpeedSetting.value) || 1);
  });
  splashSpeedSetting.addEventListener('change', () => {
    uiSettings.splashAnimationSpeed = splashSpeedToDuration(Number(splashSpeedSetting.value));
    splashSpeedSetting.value = String(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
    splashSpeedValue.textContent = formatSplashSpeed(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
    applySplashSettings();
    saveUISettings();
  });
  // 输入框选中动画：开 = 边框与光环平滑淡入；关 = 恢复瞬跳。持久化在
  // <html data-input-focus-animation>，CSS 据此启停过渡与展开动画。
  const focusAnimationSetting = byId('focusAnimationSetting');
  const applyFocusAnimation = () => {
    if (uiSettings.inputFocusAnimation !== false) delete document.documentElement.dataset.inputFocusAnimation;
    else document.documentElement.dataset.inputFocusAnimation = 'off';
  };
  focusAnimationSetting.checked = uiSettings.inputFocusAnimation !== false;
  focusAnimationSetting.addEventListener('change', () => {
    uiSettings.inputFocusAnimation = focusAnimationSetting.checked;
    applyFocusAnimation();
    saveUISettings();
  });
  applyFocusAnimation();
  // 子待办完成时间：开启时已完成子任务在勾选框旁显示完成日期（悬停看
  // 精确时刻），关闭后隐藏；显示偏好持久化在 <html data-subtask-dates>。
  const subtaskDatesSetting = byId('subtaskDatesSetting');
  const applySubtaskDates = () => {
    if (uiSettings.subtaskCompletedDates !== false) delete document.documentElement.dataset.subtaskDates;
    else document.documentElement.dataset.subtaskDates = 'off';
  };
  subtaskDatesSetting.checked = uiSettings.subtaskCompletedDates !== false;
  subtaskDatesSetting.addEventListener('change', () => {
    uiSettings.subtaskCompletedDates = subtaskDatesSetting.checked;
    applySubtaskDates();
    saveUISettings();
    renderEditor();
  });
  applySubtaskDates();
  // 「显示已完成待办」与筛选面板的开关共用同一设置（renderer 的
  // settings.showCompletedTodos），两处 UI 双向同步。
  const showCompletedSetting = byId('showCompletedSetting');
  if (showCompletedSetting) {
    showCompletedSetting.checked = Boolean(settings.showCompletedTodos);
    showCompletedSetting.addEventListener('change', () => {
      settings.showCompletedTodos = showCompletedSetting.checked;
      persist();
      refreshFilteredList();
      const filterBox = document.getElementById('panelShowCompleted');
      if (filterBox) filterBox.checked = settings.showCompletedTodos;
      document.getElementById('panelCompletedToggle')?.classList.toggle('is-active', settings.showCompletedTodos);
    });
  }
  // 已完成待办自动置底：开关与延迟写进 <html data-completed-todo-sink*>，
  // renderer 的渲染循环据此决定置底等待与落位动效；改延迟立即生效。
  const completedSinkSetting = byId('completedTodoSinkSetting');
  const completedSinkDelay = byId('completedTodoSinkDelaySetting');
  const completedSinkDelayValue = byId('completedTodoSinkDelayValue');
  const completedSinkDelayRange = { min: 0.5, max: 5 };
  const clampSinkDelay = value => {
    const seconds = Number(value);
    if (!Number.isFinite(seconds)) return 1;
    return Math.min(completedSinkDelayRange.max, Math.max(completedSinkDelayRange.min, Math.round(seconds * 10) / 10));
  };
  const applyCompletedSink = () => {
    const seconds = clampSinkDelay(uiSettings.completedTodoSinkDelay);
    uiSettings.completedTodoSinkDelay = seconds;
    if (uiSettings.completedTodoSink !== false) delete document.documentElement.dataset.completedTodoSink;
    else document.documentElement.dataset.completedTodoSink = 'off';
    document.documentElement.dataset.completedTodoSinkDelay = String(Math.round(seconds * 1000));
    if (completedSinkSetting) completedSinkSetting.checked = uiSettings.completedTodoSink !== false;
    if (completedSinkDelay) completedSinkDelay.value = String(seconds);
    if (completedSinkDelayValue) completedSinkDelayValue.textContent = `${seconds.toFixed(1)}${uiSettings.language === 'zh' || uiSettings.language === 'zh-Hant' ? ' 秒' : 's'}`;
  };
  if (completedSinkSetting) {
    completedSinkSetting.addEventListener('change', () => {
      uiSettings.completedTodoSink = completedSinkSetting.checked;
      applyCompletedSink();
      saveUISettings();
    });
  }
  if (completedSinkDelay) {
    completedSinkDelay.min = String(completedSinkDelayRange.min);
    completedSinkDelay.max = String(completedSinkDelayRange.max);
    completedSinkDelay.step = '0.1';
    completedSinkDelay.addEventListener('input', () => {
      uiSettings.completedTodoSinkDelay = clampSinkDelay(completedSinkDelay.value);
      applyCompletedSink();
      saveUISettings();
    });
  }
  applyCompletedSink();
  byId('previewSplashAnimation').addEventListener('click', () => {
    const button = byId('previewSplashAnimation');
    button.classList.add('is-busy');
    window.actaSplash?.replay();
    setTimeout(() => button.classList.remove('is-busy'), 1200);
  });
  applySplashSettings();

  const appIconPresets = Object.freeze({
    default: './icons/icon-512-square.png',
    positive: './icons/app-icon-positive-page.png',
    outline: './icons/app-icon-outlined-page.png',
    original: './icons/app-icon-original-simple.png'
  });
  const appIconChoices = new Set([...Object.keys(appIconPresets), 'custom']);
  if (!appIconChoices.has(uiSettings.appIconPreset)) uiSettings.appIconPreset = 'default';
  // 界面文案按 新语言 → 英文 → 中文原文 兜底：新语言先覆盖高频界面，
  // 未及翻译的深层文案回落到英文，而不是漏出中文。简体中文是源语言，
  // 词典里没有 zh 键——必须原样返回，否则会落到英文分支把中文翻成英文。
  const appearanceText = source => uiSettings.language === 'zh'
    ? source
    : interfaceTranslations[uiSettings.language]?.[source] || interfaceTranslations.en?.[source] || source;
  // 3.5.0 起应用图标更换仅保留在移动端（Android activity-alias）。桌面端与
  // 网页端不再提供入口：设置区块按 data-mobile-app-icon-only 显隐，桌面遗留
  // 的持久化运行时图标由 Tauri 启动逻辑清除并回归打包默认图标。
  const iconSourceFor = preset => appIconPresets[preset in appIconPresets ? preset : 'default'];

  async function applyAppIcon() {
    const mobileIcon = window.Capacitor?.Plugins?.ActaSync?.setAppIcon;
    document.querySelectorAll('[data-mobile-app-icon-only]').forEach(control => { control.hidden = !mobileIcon; });
    if (!mobileIcon) {
      // 桌面端 / 网页端：把遗留的预设选择归位即可，不再触碰运行时图标。
      if (uiSettings.appIconPreset !== 'default' || uiSettings.customAppIcon) {
        uiSettings.appIconPreset = 'default';
        uiSettings.customAppIcon = '';
        saveUISettings();
      }
      return true;
    }
    if (uiSettings.appIconPreset === 'custom') {
      uiSettings.appIconPreset = 'default';
      uiSettings.customAppIcon = '';
      saveUISettings();
    }
    document.querySelectorAll('[data-app-icon-preview]').forEach(preview => {
      preview.src = iconSourceFor(preview.dataset.appIconPreview);
    });
    document.querySelectorAll('input[name="actaAppIcon"]').forEach(option => option.checked = option.value === uiSettings.appIconPreset);
    try {
      await mobileIcon({ preset: uiSettings.appIconPreset });
      return true;
    } catch (error) {
      console.error('Failed to apply the Capacitor app icon.', error);
      setStatus(appIconStatus, appearanceText('应用图标应用失败。'), 'error');
      return false;
    }
  }

  const appIconStatus = byId('appIconStatus');
  document.querySelectorAll('input[name="actaAppIcon"]').forEach(option => option.addEventListener('change', async () => {
    if (!option.checked) return;
    uiSettings.appIconPreset = option.value;
    saveUISettings();
    await applyAppIcon();
  }));
  byId('resetAppIcon').addEventListener('click', async () => {
    uiSettings.appIconPreset = 'default';
    uiSettings.customAppIcon = '';
    saveUISettings();
    const applied = await applyAppIcon();
    setStatus(appIconStatus, appearanceText(applied ? '默认图标已恢复。' : '应用图标应用失败。'), applied ? 'success' : 'error');
  });
  void applyAppIcon();

  // 移动端底栏图标：图标+文字（默认）或仅图标。仅图标时 CSS 隐藏文字、
  // 放大并居中图标；未选中的图标统一 50% 不透明度。桌面端不生效。
  const mobileNavStyleSetting = byId('mobileNavStyleSetting');
  if (!['labeled', 'icon'].includes(uiSettings.mobileNavStyle)) uiSettings.mobileNavStyle = 'labeled';
  const applyMobileNavStyle = () => {
    if (uiSettings.mobileNavStyle === 'icon') document.documentElement.dataset.mobileNav = 'icon';
    else delete document.documentElement.dataset.mobileNav;
  };
  mobileNavStyleSetting.value = uiSettings.mobileNavStyle;
  mobileNavStyleSetting.addEventListener('change', () => {
    uiSettings.mobileNavStyle = mobileNavStyleSetting.value === 'icon' ? 'icon' : 'labeled';
    applyMobileNavStyle();
    saveUISettings();
  });
  applyMobileNavStyle();

  // —— 移动端设置页侧边栏：图标+文字（默认，竖排：图标上文字下）或仅图标
  //（文字隐藏、图标放大、侧栏收窄）。root 的 data-settings-nav 驱动 CSS；
  // 侧栏列宽随模式自适应，避免竖排文字或仅图标在窄列里显示不全。
  const settingsNavStyleSetting = byId('settingsNavStyleSetting');
  if (!['labeled', 'icon'].includes(uiSettings.settingsNavStyle)) uiSettings.settingsNavStyle = 'labeled';
  const applySettingsNavStyle = () => {
    if (uiSettings.settingsNavStyle === 'icon') document.documentElement.dataset.settingsNav = 'icon';
    else delete document.documentElement.dataset.settingsNav;
    if (settingsNavStyleSetting) settingsNavStyleSetting.value = uiSettings.settingsNavStyle;
  };
  if (settingsNavStyleSetting) {
    settingsNavStyleSetting.addEventListener('change', () => {
      uiSettings.settingsNavStyle = settingsNavStyleSetting.value === 'icon' ? 'icon' : 'labeled';
      applySettingsNavStyle();
      saveUISettings();
    });
  }
  applySettingsNavStyle();

  const appFontSetting = byId('appFontSetting');
  const customFontFamily = byId('customFontFamily');
  const customFontRow = byId('customFontRow');
  const appFontSizeSetting = byId('appFontSizeSetting');
  const appFontSizeValue = byId('appFontSizeValue');
  const fontSizeRange = Object.freeze({ min:12, max:18, default:14 });
  appFontSetting.value = uiSettings.appFont;
  customFontFamily.value = uiSettings.customFont || 'Inter';
  appFontSizeSetting.min = String(fontSizeRange.min);
  appFontSizeSetting.max = String(fontSizeRange.max);
  appFontSizeSetting.value = String(uiSettings.appFontSize);

  function applyFontSettings() {
    const safeCustomFont = (uiSettings.customFont || 'Inter').replace(/[;{}<>]/g, '').trim() || 'Inter';
    const requestedFontSize = Number(uiSettings.appFontSize);
    uiSettings.customFont = safeCustomFont;
    uiSettings.appFontSize = Number.isFinite(requestedFontSize) && requestedFontSize > 0
      ? Math.min(fontSizeRange.max, Math.max(fontSizeRange.min, Math.round(requestedFontSize)))
      : fontSizeRange.default;
    document.documentElement.dataset.actaFont = uiSettings.appFont;
    document.documentElement.style.setProperty('--acta-custom-font', safeCustomFont);
    const editorFont = {
      system:'"Segoe UI Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif',
      serif:'Georgia, "Noto Serif CJK SC", "Songti SC", serif',
      rounded:'"Arial Rounded MT Bold", "PingFang SC", "Microsoft YaHei", sans-serif',
      mono:'"SFMono-Regular", Consolas, "Liberation Mono", monospace',
      custom:`${safeCustomFont}, "Segoe UI", "Microsoft YaHei", sans-serif`
    }[uiSettings.appFont] || '"Segoe UI Variable", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
    document.documentElement.style.setProperty('--acta-app-font', editorFont);
    // base 是「界面字体大小」的原始系数；--acta-font-scale 本身不再由 JS
    // 直接写数值，而是由 styles.css 按 base × ui-scale（「界面整体缩放」）
    // 合成，两个滑杆的放大效果自然叠加。设置页与小字弹窗在自己作用域里把
    // --acta-font-scale 覆盖为 base × ui-scale × 放大系数（只放大文字、
    // 不动布局尺寸，不会像 zoom 那样把按视口封顶的弹窗撑出屏幕）。
    document.documentElement.style.setProperty('--acta-font-scale-base', String(uiSettings.appFontSize / fontSizeRange.default));
    appFontSizeSetting.value = String(uiSettings.appFontSize);
    appFontSizeValue.textContent = `${uiSettings.appFontSize} px`;
    appFontSizeSetting.setAttribute('aria-valuetext', `${uiSettings.appFontSize} px`);
    customFontRow.classList.toggle('show', uiSettings.appFont === 'custom');
  }

  // —— 界面整体缩放（个性化）：85%–125%，真正的全局缩放——
  // zoom 挂在 .app-shell 与各顶层弹层上（不挂根元素，媒体查询按真实
  // 视口判定，缩放不改变断点行为）。这里负责四件配套变量：
  // · --acta-ui-scale：zoom 值本身；
  // · --acta-ui-scale-inverse = 1 / zoom：计划板 #boardWorld 反缩放用
  //   （画布有自己的相机体系，内容不随界面缩放，画布内指针换算保持 1:1）；
  // · --acta-vh / --acta-vw = 初始包含块尺寸 / zoom：zoom 容器内 vh/vw
  //   的解析不随 zoom 调整（100vh 元素视觉溢出，双引擎实测一致），全项目
  //   的视口尺寸一律走这对变量；resize 时随窗口刷新。
  // 「界面字体大小」--acta-font-scale 只跟 base，不再乘 ui-scale（zoom
  // 已缩放文字，乘第二遍会双重放大）。存储值为整数百分比（100 = 默认）。
  // 控件是加减步进按钮（±5%，边界禁用，长按连发），步进档位让缩放结果
  // 可预期，也免去拖动滑杆时的连续整页重排。
  const uiScaleValue = byId('uiScaleValue');
  const uiScaleDown = byId('uiScaleDown');
  const uiScaleUp = byId('uiScaleUp');
  const uiScaleRange = Object.freeze({ min: 85, max: 125, default: 100, step: 5 });
  const normalizeUiScale = () => {
    const requested = Math.round(Number(uiSettings.uiScale));
    if (!Number.isFinite(requested) || requested <= 0) return uiScaleRange.default;
    const snapped = Math.round(requested / uiScaleRange.step) * uiScaleRange.step;
    return Math.min(uiScaleRange.max, Math.max(uiScaleRange.min, snapped));
  };
  // 手势换算约定：指针位移是视觉 px（clientX/Y 所在坐标系），写入布局值
  // （transform / 宽高 / 定位）要除以 zoom——视觉差 × zoom 才是布局差。
  // zoom = 1 时全部为恒等，不影响默认状态。
  const actaZoom = () => (Number(uiSettings.uiScale) || 100) / 100;
  window.actaZoom = actaZoom;
  function applyUiScale() {
    uiSettings.uiScale = normalizeUiScale();
    const scale = uiSettings.uiScale / 100;
    const root = document.documentElement.style;
    root.setProperty('--acta-ui-scale', String(scale));
    root.setProperty('--acta-ui-scale-inverse', (1 / scale).toFixed(4));
    // 视口尺寸基准用 clientWidth/Height（初始包含块，不受 pinch 缩放影响）
    // 而非 innerWidth/Height（视觉视口）：缩放设置不应跟随捏合手势漂移。
    root.setProperty('--acta-vh', `${(document.documentElement.clientHeight / scale).toFixed(2)}px`);
    root.setProperty('--acta-vw', `${(document.documentElement.clientWidth / scale).toFixed(2)}px`);
    if (uiScaleValue) {
      uiScaleValue.textContent = `${uiSettings.uiScale}%`;
      uiScaleValue.setAttribute('aria-valuetext', `${uiSettings.uiScale}%`);
      if (uiScaleDown) uiScaleDown.disabled = uiSettings.uiScale <= uiScaleRange.min;
      if (uiScaleUp) uiScaleUp.disabled = uiSettings.uiScale >= uiScaleRange.max;
    }
  }
  window.addEventListener('resize', () => {
    const scale = (Number(uiSettings.uiScale) || 100) / 100;
    const root = document.documentElement.style;
    root.setProperty('--acta-vh', `${(document.documentElement.clientHeight / scale).toFixed(2)}px`);
    root.setProperty('--acta-vw', `${(document.documentElement.clientWidth / scale).toFixed(2)}px`);
  });

  // —— 页面转场（个性化）：移动端切换视图时的入场预设 ——
  // 淡入（默认）/ 滑动切换 / 无。写入 <html> 的 data-acta-transition，
  // renderer 的 activateView 消费（方向与动画都在 CSS，按属性分支）；
  // 「淡入」不写属性（CSS 的默认档），与 theme-boot 的预置一致。
  const pageTransitionSetting = byId('pageTransitionSetting');
  const pageTransitionPresets = ['fade', 'slide', 'none'];
  const applyPageTransition = () => {
    if (!pageTransitionPresets.includes(uiSettings.pageTransition)) uiSettings.pageTransition = 'fade';
    if (uiSettings.pageTransition === 'fade') delete document.documentElement.dataset.actaTransition;
    else document.documentElement.dataset.actaTransition = uiSettings.pageTransition;
    if (pageTransitionSetting) pageTransitionSetting.value = uiSettings.pageTransition;
  };
  if (pageTransitionSetting) {
    pageTransitionSetting.addEventListener('change', () => {
      uiSettings.pageTransition = pageTransitionSetting.value;
      applyPageTransition();
      saveUISettings();
    });
  }
  applyPageTransition();
  if (uiScaleValue && uiScaleDown && uiScaleUp) {
    // 边界态：到 85% / 125% 时对应按钮禁用（视觉与语义同步）。
    const syncStepperState = () => {
      const value = normalizeUiScale();
      uiScaleValue.textContent = `${value}%`;
      uiScaleDown.disabled = value <= uiScaleRange.min;
      uiScaleUp.disabled = value >= uiScaleRange.max;
    };
    // 长按连发：按下立即步进一步，按住 420ms 后每 110ms 重复——
    // 连续跨多档时不用连点；松手 / 移出 / 系统打断即停。
    let repeatTimer = 0, repeatInterval = 0;
    const stopRepeat = () => {
      clearTimeout(repeatTimer);
      clearInterval(repeatInterval);
      repeatTimer = 0;
      repeatInterval = 0;
    };
    const stepUiScale = direction => {
      const current = normalizeUiScale();
      const next = Math.min(uiScaleRange.max, Math.max(uiScaleRange.min, current + direction * uiScaleRange.step));
      if (next === current) return;
      uiSettings.uiScale = next;
      applyUiScale();
      syncStepperState();
      saveUISettings();
    };
    const bindStepper = (button, direction) => {
      // 单击（含键盘 Enter/Space）走 click 步进一步；pointerdown 长按
      // 420ms 起连发，连发期间置起的 repeating 标志让随后那次 click
      // （长按松手派发）直接跳过，避免多走一步。pointerup / 移出 /
      // 系统打断即停，repeating 在宏任务里复位，不影响下一次单击。
      let repeating = false;
      button.addEventListener('click', () => { if (!repeating) stepUiScale(direction); });
      button.addEventListener('pointerdown', event => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        repeating = false;
        stopRepeat();
        repeatTimer = setTimeout(() => {
          repeating = true;
          stepUiScale(direction);
          repeatInterval = setInterval(() => stepUiScale(direction), 110);
        }, 420);
      });
      const finish = () => {
        stopRepeat();
        setTimeout(() => { repeating = false; }, 0);
      };
      button.addEventListener('pointerup', finish);
      button.addEventListener('pointerleave', finish);
      button.addEventListener('pointercancel', finish);
    };
    bindStepper(uiScaleDown, -1);
    bindStepper(uiScaleUp, 1);
  }
  applyUiScale();

  // —— 导航图标明度与选中效果（侧栏 / 移动底栏共用同一组按钮） ——
  // 明度落在 --nav-icon-dim（0.3–1）控制默认状态的图标淡深；效果以
  // data-nav-effect 切换：trace 描线勾勒（默认）、accent 强调色亮起、
  // pop 缩放弹跳。applyTheme 每次都会重放，主题切换不丢设置。
  function applyNavIconPrefs() {
    const dim = Math.min(Math.max(Number(uiSettings.navIconDim), 30), 100) / 100;
    document.documentElement.style.setProperty('--nav-icon-dim', String(Number.isFinite(dim) ? dim : 1));
    document.documentElement.dataset.navEffect = ['trace', 'accent', 'pop'].includes(uiSettings.navIconEffect) ? uiSettings.navIconEffect : 'trace';
  }
  const navIconDimSetting = byId('navIconDimSetting');
  const navIconDimValue = byId('navIconDimValue');
  if (navIconDimSetting && navIconDimValue) {
    navIconDimSetting.value = String(Math.min(Math.max(Math.round(Number(uiSettings.navIconDim)) || 100, 30), 100));
    const syncNavIconDim = () => { navIconDimValue.textContent = `${navIconDimSetting.value}%`; };
    syncNavIconDim();
    navIconDimSetting.addEventListener('input', () => {
      uiSettings.navIconDim = Number(navIconDimSetting.value);
      syncNavIconDim();
      applyNavIconPrefs();
      saveUISettings();
    });
  }
  const navIconEffectSetting = byId('navIconEffectSetting');
  if (navIconEffectSetting) {
    navIconEffectSetting.value = ['trace', 'accent', 'pop'].includes(uiSettings.navIconEffect) ? uiSettings.navIconEffect : 'trace';
    navIconEffectSetting.addEventListener('change', () => {
      uiSettings.navIconEffect = navIconEffectSetting.value;
      applyNavIconPrefs();
      saveUISettings();
      setStatus(byId('generalStatus'), uiText('settingsStored'), 'success');
    });
  }
  applyNavIconPrefs();

  appFontSetting.addEventListener('change', () => {
    uiSettings.appFont = appFontSetting.value; applyFontSettings(); saveUISettings();
    if (uiSettings.appFont === 'custom') customFontFamily.focus();
  });
  customFontFamily.addEventListener('input', () => {
    uiSettings.customFont = customFontFamily.value; applyFontSettings(); saveUISettings();
  });

  // —— 系统字体选择器：queryLocalFonts 读取本机字体，按脚本支持
  // （中文 / 日文 / 韩文 / 西里尔）分组，另有「全部字体」兜底分组；
  // 环境不支持（macOS WKWebView 等）时保持手动输入。安卓 WebView 的
  // local-fonts 权限由 ActaWebChromeClient 自动授予（用户点击触发）。 ——
  let systemFontFamilies = null;   // 缓存：全量 family 名（字母序）
  let systemFontGroups = null;     // 缓存：按语言分组的 { key: [family] }

  // 语言分组：家族名的文字（韩文 / 假名 / 汉字 / 西里尔）优先，其次常见
  // CJK 家族的拉丁名关键词（Noto Sans SC、Source Han、YaHei 等）。不用
  // canvas 量字形——macOS 的逐字系统回退会让宽度比对误判。
  const FONT_NAME_SCRIPTS = [
    ['ko', /[\uac00-\ud7af\u1100-\u11ff]/],
    ['ja', /[\u3040-\u30ff\u31f0-\u31ff]/],
    ['zh', /[\u4e00-\u9fff\u3400-\u4dbf]/],
    ['ru', /[\u0400-\u04ff]/]
  ];
  const FONT_NAME_HINTS = [
    ['ko', /malgun|gulim|gungsuh|batang|nanum|noto[ -]sans[ -]?(kr|korean)|noto[ -]serif[ -]?(kr|korean)/i],
    ['ja', /meiryo|yu[ -](gothic|mincho)|ms[ -](gothic|mincho)|msgothic|hiragino(?! sans gb)|noto[ -]sans[ -]?(jp|japanese)|noto[ -]serif[ -]?(jp|japanese)|sazanami|ipa[amp]|kozuka/i],
    ['zh', /yahei|sim(sun|hei|fang)|kaiti|fangsong|pingfang|hiragino sans (gb|cn)|source han( sans| serif)?( cn| sc| tc| hc)?|noto[ -](sans|serif)[ -]?(sc|tc|hc|cjk)|sarasa|wenquanyi|wqy|dengxian|lantinghei|st(song|hei|kai|fang)|microsoft[ -]jhenghei|pmingliu/i]
  ];
  const groupFontLanguage = family => {
    for (const [key, pattern] of FONT_NAME_SCRIPTS) if (pattern.test(family)) return key;
    for (const [key, pattern] of FONT_NAME_HINTS) if (pattern.test(family)) return key;
    return '';
  };
  const groupSystemFonts = families => {
    const groups = { zh: [], ja: [], ko: [], ru: [] };
    families.forEach(family => {
      const key = groupFontLanguage(family);
      if (key) groups[key].push(family);
    });
    return groups;
  };

  const loadSystemFonts = async () => {
    if (systemFontFamilies) return { families: systemFontFamilies, groups: systemFontGroups };
    if (!window.queryLocalFonts) throw Object.assign(new Error('unsupported'), { code: 'unsupported' });
    const fonts = await window.queryLocalFonts();
    const families = [...new Set(fonts.map(font => font.family))].filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
    systemFontGroups = groupSystemFonts(families);
    systemFontFamilies = families;
    return { families: systemFontFamilies, groups: systemFontGroups };
  };

  const fontPickerState = { input: null, dialog: null, filter: '' };
  const fontGroupOrder = [['zh', '中文字体'], ['ja', '日文字体'], ['ko', '韩文字体'], ['ru', '西里尔字体'], ['all', '全部字体']];

  const renderFontPickerList = () => {
    const list = fontPickerState.dialog?.querySelector('.font-picker-list');
    if (!list || !systemFontFamilies) return;
    const filter = fontPickerState.filter.trim().toLocaleLowerCase();
    const current = (fontPickerState.input?.value || '').split(',')[0].trim().replace(/^'|'$/g, '');
    const row = family => `<button type="button" class="font-picker-row${family === current ? ' is-current' : ''}" data-font-family="${escapeHTML(family)}" style="font-family:'${escapeHTML(family.replace(/'/g, ''))}',inherit"><b>${escapeHTML(family)}</b><small style="font-family:inherit">${escapeHTML(fontPickerState.sampleText)}</small></button>`;
    const match = family => !filter || family.toLocaleLowerCase().includes(filter);
    let html = '';
    fontGroupOrder.forEach(([key, label]) => {
      const members = key === 'all'
        ? systemFontFamilies.filter(match)
        : (systemFontGroups[key] || []).filter(match);
      if (!members.length) return;
      html += `<div class="font-picker-group"><h4>${escapeHTML(appearanceText(label))}${key === 'all' ? '' : ` · ${members.length}`}</h4>${members.map(row).join('')}</div>`;
    });
    list.innerHTML = html || `<div class="font-picker-empty">${escapeHTML(appearanceText('未找到匹配的字体'))}</div>`;
  };

  const closeFontPicker = () => {
    const dialog = fontPickerState.dialog;
    if (!dialog) return;
    fontPickerState.dialog = null;
    dialog.classList.add('is-closing');
    setTimeout(() => dialog.remove(), 200);
  };

  const openFontPicker = async targetInput => {
    closeFontPicker();
    const dialog = document.createElement('dialog');
    dialog.className = 'relation-dialog font-picker-dialog';
    dialog.innerHTML = `
      <header class="relation-dialog-head"><span><svg><use href="#i-text"/></svg></span><div><h3>${escapeHTML(appearanceText('选择字体'))}</h3><small>${escapeHTML(appearanceText('读取自本机已安装的系统字体'))}</small></div><button class="relation-dialog-close" data-font-picker-close type="button" aria-label="${escapeHTML(t('close'))}"><svg><use href="#i-close"/></svg></button></header>
      <div class="relation-dialog-body font-picker-body">
        <div class="font-picker-search"><svg><use href="#i-search"/></svg><input type="text" placeholder="${escapeHTML(appearanceText('搜索字体…'))}" autocomplete="off"/></div>
        <p class="settings-status font-picker-status" role="status">${escapeHTML(appearanceText('读取系统字体…'))}</p>
        <div class="font-picker-list"></div>
      </div>`;
    document.body.appendChild(dialog);
    fontPickerState.dialog = dialog;
    fontPickerState.input = targetInput;
    fontPickerState.filter = '';
    dialog.showModal();
    dialog.addEventListener('cancel', event => { event.preventDefault(); closeFontPicker(); });
    dialog.querySelector('[data-font-picker-close]').addEventListener('click', closeFontPicker);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) { event.preventDefault(); closeFontPicker(); return; }
      const row = event.target.closest('[data-font-family]');
      if (!row) return;
      targetInput.value = row.dataset.fontFamily;
      targetInput.dispatchEvent(new Event('input', { bubbles: true }));
      targetInput.dispatchEvent(new Event('change', { bubbles: true }));
      closeFontPicker();
    });
    const search = dialog.querySelector('.font-picker-search input');
    search.addEventListener('input', () => { fontPickerState.filter = search.value; renderFontPickerList(); });
    const status = dialog.querySelector('.font-picker-status');
    fontPickerState.sampleText = 'Acta';
    try {
      const { families } = await loadSystemFonts();
      if (fontPickerState.dialog !== dialog) return;
      // queryLocalFonts 在未授权时可能解析为空数组而非拒绝：按权限未授予提示。
      if (!families.length) {
        status.textContent = appearanceText('未获得字体读取权限。');
        status.classList.add('error');
        return;
      }
      status.hidden = true;
      renderFontPickerList();
      search.focus();
    } catch (error) {
      const denied = error?.name === 'NotAllowedError';
      status.textContent = appearanceText(denied ? '未获得字体读取权限。' : '当前环境不支持读取系统字体，可手动输入。');
      status.classList.add('error');
    }
  };
  byId('browseAppFonts')?.addEventListener('click', event => { event.preventDefault(); openFontPicker(byId('customFontFamily')); });
  byId('browseHeadingFonts')?.addEventListener('click', event => { event.preventDefault(); openFontPicker(byId('noteHeadingCustomFont')); });
  appFontSizeSetting.addEventListener('input', () => {
    uiSettings.appFontSize = Number(appFontSizeSetting.value); applyFontSettings(); saveUISettings();
  });
  applyFontSettings();

  const webDavCredentialStorageKey = 'webdav.credentials.v1';
  const autoSyncSetting = byId('autoSyncSetting');
  const autoSyncInterval = byId('autoSyncInterval');
  // 本地文件夹（OneDrive）同步模式已移除；旧设置里的模式键一并清除，同步统一走 WebDAV。
  delete uiSettings.cloudSyncMode;
  const webDavServer = byId('webDavServer');
  const webDavUsername = byId('webDavUsername');
  const webDavPassword = byId('webDavPassword');
  webDavServer.value = uiSettings.webDavServer || '';
  webDavUsername.value = uiSettings.webDavUsername || '';
  autoSyncSetting.checked = Boolean(uiSettings.autoSync);
  autoSyncInterval.value = String(uiSettings.autoSyncInterval || 5);

  function activateSelectedCloudAdapter() {
    oneDriveAdapter = webDavAdapter;
    return oneDriveAdapter;
  }

  function updateOneDriveUI(message = '') {
    const connected = Boolean(activateSelectedCloudAdapter());
    byId('webDavConnectionPath').textContent = webDavAdapter
      ? webDavAdapter.label
      : appearanceText('尚未连接 WebDAV');
    byId('downloadOneDrive').disabled = !connected;
    byId('uploadOneDrive').disabled = !connected;
    byId('disconnectOneDrive').disabled = !connected;
    autoSyncSetting.disabled = !connected;
    autoSyncInterval.disabled = !connected || !uiSettings.autoSync;
    byId('autoSyncIntervalRow').style.opacity = connected && uiSettings.autoSync ? '1' : '.55';
    if (message) setStatus(byId('oneDriveStatus'), message, connected ? 'success' : '');
    else if (!connected) setStatus(byId('oneDriveStatus'), syncText('choose'));
  }

  function configureAutomaticSync(report = false) {
    clearInterval(autoSyncTimer);
    autoSyncTimer = null;
    autoSyncSetting.checked = Boolean(uiSettings.autoSync);
    autoSyncInterval.value = String(uiSettings.autoSyncInterval || 5);
    updateOneDriveUI();
    if (uiSettings.autoSync && oneDriveAdapter) {
      autoSyncTimer = setInterval(() => runAutomaticSync(), Math.max(1, Number(uiSettings.autoSyncInterval) || 5) * 60000);
      if (report) {
        setStatus(byId('oneDriveStatus'), syncText('waiting'), 'success');
        showSyncNotice(syncText('waiting'));
      }
    } else if (report) {
      setStatus(byId('oneDriveStatus'), oneDriveAdapter ? syncText('disabled') : syncText('choose'));
      showSyncNotice(oneDriveAdapter ? syncText('disabled') : syncText('choose'));
    }
  }

  function scheduleAutomaticSync() {
    clearTimeout(autoSyncSaveTimer);
    if (!uiSettings.autoSync || !oneDriveAdapter) return;
    autoSyncSaveTimer = setTimeout(() => runAutomaticSync(), 1800);
  }

  // —— 网盘同步的判断依据 ——
  // 每个网盘位置记住上次对齐时两边各是什么内容（短指纹）与网盘版本，存在
  // 本机，重启后仍在。每次同步先看清谁改过，再决定方向：
  //   只有本机改过 → 上传；只有网盘改过 → 先备份本机再载入；
  //   两边都改过，或从没对齐过且内容不同 → 停下来让用户选。
  // 网盘位置跟随它绑定的那份档案，切到别的档案时自动同步暂停，不会互相覆盖。
  const cloudStateStorageKey = 'acta.sync.state.v1';
  const cloudStateKey = adapter => hashText(`${adapter.config.server}\n${adapter.config.username}`);
  const readCloudStates = () => {
    try { const value = JSON.parse(localStorage.getItem(cloudStateStorageKey) || '{}'); return isRecord(value) ? value : {}; }
    catch { return {}; }
  };
  // 写不进去也不影响内容安全：下次没有依据，会改为询问用户。
  const writeCloudState = (key, value) => {
    const states = readCloudStates();
    states[key] = value;
    try { localStorage.setItem(cloudStateStorageKey, JSON.stringify(states)); }
    catch { delete states[key]; try { localStorage.removeItem(cloudStateStorageKey); } catch { /* 忽略 */ } }
  };
  const snapshotPrint = snapshot => hashText(stableText([snapshot.items, snapshot.folders, snapshot.boards || []]));
  // 正文在网盘上是 Markdown，往返一次写法会有细微变化：本机内容先按同样的
  // 方式往返，再与网盘比，格式差异不会被误当成修改。
  const localPrint = snapshot => {
    const documents = JSON.parse(JSON.stringify(createDataFolderDocuments(snapshot)));
    return snapshotPrint(libraryFromDataFolderDocuments({
      ...documents,
      boards:{ boards:documents.boardFiles.map(entry => entry.document.board) },
      notes:documents.notes.map(entry => ({ config:entry.config, markdown:entry.markdown })),
      todos:documents.todos.map(entry => entry.document)
    }));
  };
  const isBlankSnapshot = snapshot => !snapshot.items.length && !(snapshot.boards || []).length;
  let cloudConflictOpen = false;
  let cloudConflictPaused = false;
  let cloudSyncAgain = false;

  // 返回本次结果；mode：auto 自动、refresh 刷新、upload 手动上传、download 手动下载。
  async function reconcileCloud(mode) {
    const adapter = oneDriveAdapter;
    const profile = activeDataProfile();
    if (!adapter || !profile || !workspaceAdapter) throw new Error(profileText('unavailable'));
    const key = cloudStateKey(adapter);
    const state = readCloudStates()[key];
    const base = state?.profileId === profile.id ? state : null;
    const revision = libraryRevision;
    const stillCurrent = () => adapter === oneDriveAdapter && activeDataProfile()?.id === profile.id && libraryRevision === revision;
    const mine = localPrint(library);
    // 本机有文件读不出来时，「少了几条」不是用户删的：不能直接当成修改传
    // 上去，否则网盘上完好的那几条会被清掉。每种损坏情况只需用户选一次。
    const health = workspaceAdapter.health?.();
    const damage = health ? hashText([...health.damaged].sort().join('|')) : '';
    const damageSettled = damage === (base?.damage || '');

    const upload = async () => {
      const snapshot = JSON.parse(JSON.stringify(library));
      const print = localPrint(snapshot);
      // 先记下「正在上传的是什么」：中途断开后，下次能认出网盘上那份是自己传的。
      writeCloudState(key, { ...(base || {}), profileId:profile.id, pending:print });
      await adapter.save(snapshot);
      writeCloudState(key, { profileId:profile.id, version:await adapter.version(), local:print, remote:print, damage });
      return 'uploaded';
    };

    const version = await adapter.version();
    if (!version) {
      if (mode === 'download') throw new Error(safetyText('cloudEmpty'));
      if (mode === 'refresh' && !uiSettings.autoSync) return 'cloud-empty';
      return upload();
    }
    const keepLocal = () => mode === 'refresh' && !uiSettings.autoSync ? 'local-ahead' : upload();
    if (mode !== 'download' && base && damageSettled && !isBlankSnapshot(library) && version !== 'present' && version === base.version) return mine === base.local ? 'current' : keepLocal();

    let remote;
    try { remote = await adapter.load(); }
    catch (error) {
      // 网盘上的内容不完整：不载入，也不自动覆盖；只有用户主动上传并确认时才替换。
      if (mode === 'upload' && window.confirm(safetyText('cloudBrokenConfirm', error.message))) return upload();
      throw error;
    }
    if (!stillCurrent()) return 'again';
    const theirs = snapshotPrint(remote);
    if (theirs === mine) {
      writeCloudState(key, { profileId:profile.id, version, local:mine, remote:theirs, damage });
      return 'current';
    }

    const takeRemote = async () => {
      await keepCopyBeforeOverwrite(library, profile.name, profile.id);
      if (!stillCurrent()) return 'again';
      replaceLibrary(remote, { keepView:true });
      workspaceDirty = true;
      try { await queueWorkspaceSave(); }
      catch (error) { reportWorkspaceSaveFailure(error); throw error; }
      writeCloudState(key, { profileId:profile.id, version, local:localPrint(library), remote:theirs, damage });
      renderDataProfiles();
      return 'downloaded';
    };
    if (mode === 'download') return takeRemote();

    const remoteUntouched = base && (theirs === base.remote || theirs === base.pending);
    const localUntouched = base && mine === base.local;
    // 一边突然整个空了，多半不是有意的：交给用户决定，不自动传播。
    const emptied = isBlankSnapshot(library) && !isBlankSnapshot(remote);
    if (damageSettled) {
      if ((remoteUntouched && !emptied) || (!base && isBlankSnapshot(remote))) return keepLocal();
      if (mode !== 'upload' && !isBlankSnapshot(remote) && (localUntouched || (emptied && !base))) return takeRemote();
    }

    const choice = await askCloudConflict(profile, remote);
    if (!choice) return 'paused';
    if (!stillCurrent() || (version !== 'present' && await adapter.version() !== version)) return 'again';
    if (choice === 'cloud') return takeRemote();
    if (choice === 'both') await saveSnapshotAsProfile(remote, `${profile.name} ${safetyText('cloudCopySuffix')}`);
    else await keepCopyBeforeOverwrite(remote, `${profile.name} ${safetyText('cloudCopySuffix')}`, `cloud:${profile.id}`);
    return upload();
  }

  function askCloudConflict(profile, remote) {
    cloudConflictOpen = true;
    return new Promise(resolve => {
      const side = (title, snapshot, kind) => {
        const items = snapshot.items.filter(item => !isTrashed(item));
        const latest = snapshot.items.reduce((value, item) => (item.updatedAt || '') > value ? item.updatedAt : value, '');
        return `<div class="backup-restore-side is-${kind}">
          <b>${escapeHTML(title)}</b>
          <strong>${escapeHTML(profileText('backupStats', items.filter(item => item.type === 'note').length, items.filter(item => item.type === 'todo').length, (snapshot.boards || []).length))}</strong>
          <small>${escapeHTML(latest ? safetyText('lastEdited', formatBackupTime(latest)) : safetyText('noContent'))}</small>
        </div>`;
      };
      const option = (value, icon, title, hint) => `<button type="button" class="cloud-conflict-option" data-cloud-choice="${value}"><svg><use href="#i-${icon}"/></svg><span><b>${escapeHTML(title)}</b><small>${escapeHTML(hint)}</small></span></button>`;
      const dialog = document.createElement('dialog');
      dialog.className = 'relation-dialog cloud-conflict-dialog';
      dialog.innerHTML = `
        <header class="relation-dialog-head"><span><svg><use href="#i-cloud"/></svg></span><div><h3>${escapeHTML(safetyText('conflictTitle'))}</h3><small>${escapeHTML(safetyText('conflictHint', profile.name))}</small></div><button class="relation-dialog-close" type="button" aria-label="${escapeHTML(t('close'))}"><svg><use href="#i-close"/></svg></button></header>
        <div class="relation-dialog-body">
          <div class="backup-restore-compare cloud-conflict-compare">${side(safetyText('sideLocal'), library, 'current')}${side(safetyText('sideCloud'), remote, 'backup')}</div>
          <div class="cloud-conflict-options">
            ${option('both', 'layers', safetyText('keepBoth'), safetyText('keepBothHint'))}
            ${option('local', 'upload', safetyText('useLocal'), safetyText('useLocalHint'))}
            ${option('cloud', 'download', safetyText('useCloud'), safetyText('useCloudHint'))}
          </div>
        </div>
        <footer class="settings-actions"><button type="button" class="settings-button secondary" data-cloud-later>${escapeHTML(safetyText('later'))}</button></footer>`;
      let settled = false;
      const finish = value => {
        if (settled) return;
        settled = true;
        cloudConflictOpen = false;
        cloudConflictPaused = !value;
        if (dialog.open) dialog.close();
        dialog.remove();
        if (value) clearAppAlert('cloud');
        else setAppAlert('cloud', {
          tone:'warning', title:safetyText('conflictTitle'), detail:safetyText('conflictPaused'),
          actions:[{ label:safetyText('chooseNow'), primary:true, run:() => { cloudConflictPaused = false; return syncWithCloud('upload'); } }]
        });
        resolve(value);
      };
      dialog.addEventListener('close', () => finish(''));
      dialog.addEventListener('cancel', event => { event.preventDefault(); finish(''); });
      dialog.querySelector('.relation-dialog-close').addEventListener('click', () => finish(''));
      dialog.querySelector('[data-cloud-later]').addEventListener('click', () => finish(''));
      dialog.querySelectorAll('[data-cloud-choice]').forEach(button => button.addEventListener('click', () => finish(button.dataset.cloudChoice)));
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }

  // 同步的唯一入口：同一时间只跑一次，期间的新编辑在结束后补跑。
  async function syncWithCloud(mode) {
    if (!oneDriveAdapter) return 'failed';
    if (autoSyncBusy) {
      cloudSyncAgain = true;
      if (!cloudConflictOpen && mode !== 'auto') showSyncNotice(syncText('working'), 'working');
      return 'busy';
    }
    if (mode === 'auto' && (!uiSettings.autoSync || cloudConflictPaused)) return 'paused';
    if (mode === 'auto') {
      const bound = readCloudStates()[cloudStateKey(oneDriveAdapter)]?.profileId;
      if (bound && bound !== activeDataProfile()?.id && dataProfileById(bound)) {
        setStatus(byId('oneDriveStatus'), safetyText('cloudOtherProfile', dataProfileById(bound).name));
        return 'other-profile';
      }
    }
    autoSyncBusy = true;
    cloudSyncAgain = false;
    const report = (message, state = 'success') => {
      setStatus(byId('oneDriveStatus'), message, state);
      showSyncNotice(message, state === 'error' ? 'error' : '');
    };
    showSyncNotice(syncText('working'), 'working', true);
    setStatus(byId('oneDriveStatus'), syncText('working'));
    let result = 'failed';
    try {
      result = await reconcileCloud(mode);
      if (result === 'again') { cloudSyncAgain = true; if (mode !== 'auto') result = await reconcileCloud(mode); }
      if (['uploaded', 'downloaded', 'current'].includes(result)) { cloudConflictPaused = false; clearAppAlert('cloud'); }
      if (result === 'uploaded') report(syncText(mode === 'upload' ? 'manualUpload' : 'uploaded'));
      else if (result === 'downloaded') report(syncText(mode === 'download' ? 'manualDownload' : 'downloaded'));
      else if (result === 'local-ahead') report(safetyText('localAhead'));
      else if (result === 'cloud-empty') report(safetyText('cloudEmpty'), '');
      else if (result === 'paused') report(safetyText('conflictPaused'), 'error');
      else if (result === 'again') report(syncText('waiting'), '');
      else report(syncText('current'));
    } catch (error) {
      result = 'failed';
      const direction = mode === 'upload' ? 'uploadFail' : mode === 'download' ? 'downloadFail' : '';
      report(`${direction ? syncText(direction) : safetyText('syncFail')}${error.message || error}`, 'error');
    } finally {
      autoSyncBusy = false;
      if (cloudSyncAgain) { cloudSyncAgain = false; scheduleAutomaticSync(); }
    }
    return result;
  }
  const runAutomaticSync = () => syncWithCloud('auto');

  autoSyncSetting.addEventListener('change', async () => {
    uiSettings.autoSync = autoSyncSetting.checked;
    saveUISettings();
    if (uiSettings.autoSync) {
      activateSelectedCloudAdapter();
      cloudConflictPaused = false;
      configureAutomaticSync(true);
      setTimeout(() => runAutomaticSync(), 450);
    } else configureAutomaticSync(true);
  });
  autoSyncInterval.addEventListener('change', () => {
    uiSettings.autoSyncInterval = Number(autoSyncInterval.value);
    saveUISettings();
    configureAutomaticSync(true);
  });

  byId('connectWebDav').addEventListener('click', async () => {
    const server = webDavServer.value.trim();
    const username = webDavUsername.value.trim();
    const password = webDavPassword.value;
    if (!server || !username || !password) {
      setStatus(byId('oneDriveStatus'), syncText('webDavMissing'), 'error');
      return;
    }
    const previousAdapter = webDavAdapter;
    const previousCredentials = webDavCredentials;
    let connectionError = '';
    byId('connectWebDav').disabled = true;
    setStatus(byId('oneDriveStatus'), syncText('working'));
    showSyncNotice(syncText('working'), 'working', true);
    try {
      const adapter = createWebDavAdapter({ server, username, password });
      await adapter.probe();
      webDavCredentials = { server:adapter.config.server, username, password };
      webDavAdapter = adapter;
      uiSettings.webDavServer = adapter.config.server;
      uiSettings.webDavUsername = username;
      webDavServer.value = adapter.config.server;
      await storeDirectoryHandle(webDavCredentialStorageKey, webDavCredentials);
      oneDriveAdapter = adapter;
      saveUISettings();
      cloudConflictPaused = false;
      updateOneDriveUI(syncText('webDavConnected'));
      showSyncNotice(syncText('webDavConnected'));
      configureAutomaticSync();
      if (uiSettings.autoSync) setTimeout(runAutomaticSync, 450);
    } catch (error) {
      webDavAdapter = previousAdapter;
      webDavCredentials = previousCredentials;
      oneDriveAdapter = previousAdapter;
      const message = `${syncText('connectFail')}${error.message}`;
      connectionError = message;
      setStatus(byId('oneDriveStatus'), message, 'error');
      showSyncNotice(message, 'error');
    } finally {
      byId('connectWebDav').disabled = false;
      updateOneDriveUI();
      if (connectionError) setStatus(byId('oneDriveStatus'), connectionError, 'error');
    }
  });

  byId('disconnectOneDrive').addEventListener('click', async () => {
    clearInterval(autoSyncTimer);
    clearTimeout(autoSyncSaveTimer);
    uiSettings.autoSync = false;
    webDavAdapter = null;
    webDavCredentials = null;
    webDavPassword.value = '';
    await removeDirectoryHandle(webDavCredentialStorageKey).catch(() => {});
    oneDriveAdapter = null;
    cloudConflictPaused = false;
    clearAppAlert('cloud');
    saveUISettings();
    configureAutomaticSync();
    updateOneDriveUI(syncText('disconnected'));
    showSyncNotice(syncText('disconnected'));
  });

  byId('uploadOneDrive').addEventListener('click', () => { void syncWithCloud('upload'); });
  byId('downloadOneDrive').addEventListener('click', () => {
    if (oneDriveAdapter && confirm(syncText('confirm'))) void syncWithCloud('download');
  });
  updateOneDriveUI();
  configureAutomaticSync();

  // ===== Acta 局域网同步（桌面与 Android 客户端，协议 v2）=====
  // 与同一网络中的其他 Acta 客户端互传完整数据文件夹。协议 v2：
  // 每台设备暴露全部行记数据档案的元数据；推送走两段式确认（先发写入
  // 计划、对方确认后再传数据）；开启「信任此局域网」的设备自动确认。
  // 桌面端桥接由 tauri-bridge.js 提供，Android 桥接由 renderer.js 基于原生
  // ActaLanPlugin 提供，事件与载荷结构两端一致。
  const lanMessages = {
    zh: {
      stateOff:'未开启', stateOn:'可被发现', stateNoDiscovery:'已开启',
      peersHint:'搜索同一 Wi-Fi 或网络中的 Acta 设备。', scanning:'正在搜索附近的 Acta 设备…',
      noPeers:'没有找到其他 Acta 设备。请确认对方已打开 Acta，并在「Acta 局域网同步」中开启「允许被其他设备发现」。',
      foundPeers:'找到 {0} 台设备，可以直接开始同步。', scanFail:'搜索失败：',
      serviceStartFail:'局域网同步服务启动失败：', serviceOn:'这台设备现在可以被同一局域网中的其他 Acta 发现。',
      serviceOff:'已停止局域网同步，其他设备不再看到这台设备。',
      trustOn:'已开启「信任此局域网」：其他设备现在可以不经确认读取或写入本机行记数据。',
      trustOff:'已关闭「信任此局域网」：其他设备的读取与写入需要逐次确认。',
      pullAction:'导入到本机', pushAction:'发送到对方',
      radarTitle:'设备雷达', radarSubtitle:'同一网络中的 Acta 设备会以气泡出现在本机周围',
      radarHint:'点击设备气泡，提取或发送行记数据', radarSelfName:'本机', 'lanNetwork':'本机网络', 'lanNetworkUnknown':'未连接局域网', 'lanNetworkWifi':'Wi-Fi', 'lanNetworkEthernet':'以太网', 'lanNetworkLan':'本地网络', 'lanPortLabel':'端口 {0}',
      pullTitle:'导入到本机', pushTitle:'发送到对方', incomingTitle:'收到同步请求',
      pullSubtitle:'从 {0} 获取行记数据到本机（需要对方开启「信任此局域网」）',
      pushSubtitle:'把选定的行记数据发送给 {0}；对方开启「信任此局域网」时自动接收，否则需对方确认',
      incomingSubtitle:'{0} 想要把行记数据发送到这台设备',
      thisDevice:'本机', unknownDevice:'未知设备', platformMacos:'macOS', platformWindows:'Windows', platformOther:'此设备',
      profilesCount:'{0} 份行记数据',
      statsLine:'笔记 {0} 待办 {1} 归类 {2}', statsLineShort:'笔记 {0} 待办 {1}', bytesInfo:'约 {0}',
      filesHeading:'将写入以下文件',
      fileManifest:'acta-manifest.json — 数据清单', fileClassifications:'classifications.json — {0} 个归类',
      fileClassificationsPlain:'classifications.json — 归类文件',
      fileNotes:'notes/ — {0} 个笔记文件', fileTodos:'todos/ — {0} 个待办文件',
      modeHeading:'写入方式',
      modeReplaceTitle:'替换现有档案', modeReplaceHint:'用这份数据覆盖选定的行记数据档案，覆盖前自动备份',
      modeCopyTitle:'复制为新档案', modeCopyHint:'保留现有数据，把这份数据保存为一份新的行记数据档案',
      copyNewProfile:'新档案',
      sendProfileLabel:'发送的行记数据', sendProfileHint:'选择要传给对方的本机档案',
      sendReplaceTitle:'替换对方的档案', sendReplaceHint:'覆盖对方选定的行记数据；对方会先自动备份',
      sendCopyTitle:'复制给对方', sendCopyHint:'在对方设备上保存为一份新的行记数据档案',
      targetProfileLabel:'对方的档案', targetProfileHint:'选择要被替换的对方行记数据',
      peerProfileLabel:'获取的对方数据', peerProfileHint:'选择要获取的对方行记档案',
      localTargetLabel:'替换的目标档案', localTargetHint:'选择本机要被覆盖的行记数据',
      peerUntrusted:'对方未开启「信任此局域网」，无法直接获取其行记数据。请对方在数据同步设置中开启后重新搜索。',
      noticeDetail:'查看详情', noticeReject:'拒绝',
      noticeBody:'{0} 想要把「{1}」{2}。',
      modeReplaceTarget:'替换这台设备上的「{0}」', noticeCopyTarget:'复制为这台设备上的新档案',
      copyNote:'选择「复制为新档案」不会覆盖任何现有数据，也不会创建备份。',
      copyNotePush:'复制给对方不会覆盖对方任何现有数据。',
      backupNotePush:'对方会先自动备份被替换的档案，再执行覆盖。',
      backupNoteIncoming:'确认后会先备份这台设备上的「{0}」，再执行覆盖。',
      backupNote:'覆盖前会先备份「{0}」的当前内容到软件数据文件夹的 backups/lan-sync/。',
      backupDoneAt:'备份位置：{0}',
      confirmOverwrite:'备份并覆盖', confirmSend:'发送数据', confirmCopy:'复制为新档案', confirmReceive:'接收数据', confirm:'确认', cancel:'取消',
      stepPrepare:'准备本机数据', stepRequest:'发送请求并等待对方确认', stepTransfer:'传输数据',
      stepBackup:'备份本机数据', stepFetch:'从对方获取数据', stepWrite:'写入本机档案',
      stepReceive:'接收数据', stepSaveProfile:'保存为新档案',
      progressLine:'已接收 {0}', progressLineTotal:'已接收 {0} / {1}',
      snapshotReady:'已选择「{0}」，可以开始同步。', snapshotFail:'准备数据失败：',
      copyDone:'已将收到的数据保存为新档案「{0}」。', replaceDone:'已把数据写入「{0}」。',
      trustedAutoNotice:'正在自动接收来自 {0} 的数据（已开启信任此局域网）…',
      fetchedNotice:'本机「{0}」档案已被其他设备获取。',
      busyRefused:'正在处理其他同步，已自动拒绝来自 {0} 的请求。',
      peerRefresh:'正在重新搜索 {0}…',
      peerGone:'无法连接 {0}。请确认对方已打开 Acta 并开启「允许被其他设备发现」，且系统防火墙允许 Acta 通信，然后重新搜索设备后再试。',
      rejectToast:'有一台设备尝试连接本机同步，但身份验证未通过；对方的设备列表可能已过期，请在两台设备上重新搜索后再试。',
      targetMissing:'要被替换的档案不存在，可能已被删除。',
      backupFail:'备份失败：', applyFail:'写入数据失败：',
      pullDone:'已从 {0} 导入完整数据文件夹。', pullFail:'导入失败：',
      pushDone:'{0} 已确认接收，数据同步完成。', pushRefused:'{0} 拒绝了这次同步。',
      pushFail:'发送失败：', waitingPeer:'等待对方确认并写入…',
      incomingDone:'已应用来自 {0} 的数据。', incomingFail:'处理同步请求失败：',
      portInvalid:'服务端口需为 1024-65535 之间的数字，或留空自动分配。',
      autoCurrentProfile:'当前档案', autoNewName:'新自动化', autoNoSteps:'尚无步骤',
      autoStepBackup:'自动备份本机数据', autoStepConflict:'冲突检查', autoStepPush:'发送数据到设备', autoStepPull:'从设备导入数据',
      autoBackupSummary:'备份「{0}」的当前内容到本机备份目录',
      autoConflictSummary:'覆盖目标在上次同步后如有改动，取消并报告',
      autoPushReplaceSummary:'把「{0}」发送到设备，覆盖对方的同名档案', autoPushCopySummary:'把「{0}」发送到设备，另存为对方的新档案',
      autoPullReplaceSummary:'从设备取回同名档案，覆盖本机当前档案', autoPullCopySummary:'从设备取回同名档案，另存为本机新档案',
      autoPushReplaceShort:'覆盖同名档案', autoPushCopyShort:'另存为新档案', autoPullReplaceShort:'覆盖当前档案', autoPullCopyShort:'另存为新档案',
      autoTriggerDevice:'发现设备时', autoTriggerDevicePattern:'发现名称含「{0}」的设备时', autoTriggerInterval:'每 {0} 分钟', autoTriggerManual:'手动运行',
      autoTriggerLabel:'触发器', autoTriggerHint:'满足条件时自动按步骤执行',
      autoTriggerPatternLabel:'设备名包含', autoTriggerPatternHint:'留空匹配任意设备',
      autoTriggerIntervalLabel:'检查间隔', autoTriggerIntervalHint:'仅在 Acta 运行且局域网同步开启时检查',
      autoAddStep:'添加步骤', autoAddStepPlaceholder:'选择要添加的步骤…',
      autoSave:'保存', autoCancel:'取消', autoRun:'运行', autoEdit:'编辑', autoDelete:'删除', autoMoveUp:'上移', autoMoveDown:'下移',
      autoNameLabel:'名称', autoEnabledLabel:'启用该自动化', autoSummaryJoin:' ',
      autoEmpty:'还没有自动化条目。点击「新建自动化」，把备份、冲突检查与收发数据组合成自动流程。',
      autoLastRun:'上次运行 {0}', autoNeverRun:'从未运行',
      autoConfirmDelete:'删除自动化「{0}」？',
      autoRunDone:'自动化「{0}」执行完成。', autoRunFail:'自动化「{0}」执行失败：',
      autoConflictFound:'检测到冲突：「{0}」在上次自动化同步后又有改动，已取消并保留原数据。可先运行自动备份，或手动核对后再试。',
      autoNoPeer:'附近没有匹配的设备，自动化「{0}」本次未执行。', autoPeerGone:'设备不可达：{0}',
      autoBusy:'手动同步正在进行，自动化「{0}」已跳过本次触发。',
      autoBackupDone:'已备份「{0}」', autoPushTargetMissing:'对方设备上没有同名档案「{0}」，可改用「另存为新档案」。', autoPullNothing:'对方设备上没有可导入的行记数据。',
      radarCountFound:'已发现 {0} 台设备', radarCountEmpty:'未发现设备', radarSearching:'查找中…', radarIdle:'自动刷新',
      peerAddress:'地址', peerPort:'端口', peerSystem:'操作系统', peerBrand:'设备品牌', autoRunCount:'已运行 {0} 次'
    },
    en: {
      stateOff:'Off', stateOn:'Discoverable', stateNoDiscovery:'On',
      peersHint:'Scan the same Wi-Fi or network for Acta devices.', scanning:'Scanning for nearby Acta devices…',
      noPeers:'No other Acta devices found. Make sure Acta is open on the other device and “Be discoverable” is on in Acta LAN sync.',
      foundPeers:'Found {0} device(s), ready to sync.', scanFail:'Scan failed: ',
      serviceStartFail:'LAN sync service failed to start: ', serviceOn:'This device is now discoverable by other Acta clients on this network.',
      serviceOff:'LAN sync stopped; other devices no longer see this device.',
      trustOn:'“Trust this network” is on: other devices can now read or write this device’s Acta data without confirmation.',
      trustOff:'“Trust this network” is off: reads and writes from other devices require confirmation each time.',
      pullAction:'Import here', pushAction:'Send over',
      radarTitle:'Device radar', radarSubtitle:'Acta devices on the same network appear as bubbles around this device',
      radarHint:'Tap a device bubble to import or send Acta data', radarSelfName:'This device', 'lanNetwork':'This network', 'lanNetworkUnknown':'Not on a LAN', 'lanNetworkWifi':'Wi-Fi', 'lanNetworkEthernet':'Ethernet', 'lanNetworkLan':'Local network', 'lanPortLabel':'Port {0}',
      pullTitle:'Import to this device', pushTitle:'Send to the other device', incomingTitle:'Sync request received',
      pullSubtitle:'Fetch Acta data from {0} (requires “Trust this network” on the other device)',
      pushSubtitle:'Send the selected Acta data to {0}; trusted networks receive automatically, otherwise the other side confirms',
      incomingSubtitle:'{0} wants to send Acta data to this device',
      thisDevice:'This device', unknownDevice:'Unknown device', platformMacos:'macOS', platformWindows:'Windows', platformOther:'This device',
      profilesCount:'{0} data profile(s)',
      statsLine:'{0} notes {1} tasks {2} classifications', statsLineShort:'{0} notes {1} tasks', bytesInfo:'~{0}',
      filesHeading:'Files that will be written',
      fileManifest:'acta-manifest.json — data manifest', fileClassifications:'classifications.json — {0} classifications',
      fileClassificationsPlain:'classifications.json — classifications',
      fileNotes:'notes/ — {0} note files', fileTodos:'todos/ — {0} task files',
      modeHeading:'How to write',
      modeReplaceTitle:'Replace a profile', modeReplaceHint:'Overwrite the selected Acta data profile with this data; a backup is created first',
      modeCopyTitle:'Copy as a new profile', modeCopyHint:'Keep existing data; save this data as a new Acta data profile',
      copyNewProfile:'New profile',
      sendProfileLabel:'Acta data to send', sendProfileHint:'Choose the local profile to send',
      sendReplaceTitle:'Replace the other profile', sendReplaceHint:'Overwrite the profile selected on the other device; it is backed up first',
      sendCopyTitle:'Copy to the other device', sendCopyHint:'Save as a new Acta data profile on the other device',
      targetProfileLabel:'Their profile', targetProfileHint:'Choose which profile on the other device will be replaced',
      peerProfileLabel:'Data to fetch', peerProfileHint:'Choose which profile to fetch from the other device',
      localTargetLabel:'Profile to replace', localTargetHint:'Choose which local profile will be overwritten',
      peerUntrusted:'The other device has not turned on “Trust this network”, so its data cannot be fetched directly. Ask it to enable the option in Data sync, then scan again.',
      noticeDetail:'View details', noticeReject:'Decline',
      noticeBody:'{0} wants to {2} with “{1}”.',
      modeReplaceTarget:'replace “{0}” on this device', noticeCopyTarget:'create a new profile on this device',
      copyNote:'Choosing “Copy as a new profile” overwrites nothing and creates no backup.',
      copyNotePush:'Copying to the other device overwrites none of its existing data.',
      backupNotePush:'The other device backs up the replaced profile automatically before overwriting.',
      backupNoteIncoming:'After you confirm, “{0}” on this device is backed up first, then overwritten.',
      backupNote:'“{0}” is backed up into backups/lan-sync/ inside the software data folder before anything is overwritten.',
      backupDoneAt:'Backup location: {0}',
      confirmOverwrite:'Back up and overwrite', confirmSend:'Send data', confirmCopy:'Copy as a new profile', confirmReceive:'Receive data', confirm:'Confirm', cancel:'Cancel',
      stepPrepare:'Prepare local data', stepRequest:'Send request and wait for confirmation', stepTransfer:'Transfer data',
      stepBackup:'Back up local data', stepFetch:'Fetch from the other device', stepWrite:'Write into the local profile',
      stepReceive:'Receive data', stepSaveProfile:'Save as a new profile',
      progressLine:'Received {0}', progressLineTotal:'Received {0} / {1}',
      snapshotReady:'“{0}” is selected and ready to sync.', snapshotFail:'Failed to prepare data: ',
      copyDone:'Saved the incoming data as the new profile “{0}”.', replaceDone:'Wrote the data into “{0}”.',
      trustedAutoNotice:'Automatically receiving data from {0} (Trust this network is on)…',
      fetchedNotice:'The profile “{0}” on this device was fetched by another device.',
      busyRefused:'Another sync is in progress; the request from {0} was declined automatically.',
      peerRefresh:'Searching for {0} again…',
      peerGone:'Cannot reach {0}. Make sure Acta is open there with “Be discoverable” on and the system firewall allows Acta, then scan for devices again.',
      rejectToast:'A device tried to sync with this one but failed verification; its device list may be out of date. Scan for devices on both sides and try again.',
      targetMissing:'The profile to replace no longer exists; it may have been deleted.',
      backupFail:'Backup failed: ', applyFail:'Failed to write data: ',
      pullDone:'Imported the complete data folder from {0}.', pullFail:'Import failed: ',
      pushDone:'{0} accepted the data; sync is complete.', pushRefused:'{0} declined this sync.',
      pushFail:'Send failed: ', waitingPeer:'Waiting for the other device to confirm and write…',
      incomingDone:'Applied the data from {0}.', incomingFail:'Failed to handle the sync request: ',
      portInvalid:'The service port must be a number between 1024 and 65535, or left empty for automatic assignment.',
      autoCurrentProfile:'Current profile', autoNewName:'New automation', autoNoSteps:'No steps yet',
      autoStepBackup:'Back up local data', autoStepConflict:'Conflict check', autoStepPush:'Send data to device', autoStepPull:'Import from device',
      autoBackupSummary:'Back up the current contents of “{0}” into the local backup folder',
      autoConflictSummary:'Cancel and report if the overwrite target changed since the last sync',
      autoPushReplaceSummary:'Send “{0}” to the device, replacing its same-name profile', autoPushCopySummary:'Send “{0}” to the device, saved as a new profile there',
      autoPullReplaceSummary:'Fetch the same-name profile and replace the local current profile', autoPullCopySummary:'Fetch the same-name profile and save it as a new local profile',
      autoPushReplaceShort:'Replace same-name profile', autoPushCopyShort:'Save as new profile', autoPullReplaceShort:'Replace current profile', autoPullCopyShort:'Save as new profile',
      autoTriggerDevice:'When a device is found', autoTriggerDevicePattern:'When a device named like “{0}” is found', autoTriggerInterval:'Every {0} minutes', autoTriggerManual:'Run manually',
      autoTriggerLabel:'Trigger', autoTriggerHint:'Steps run automatically when the condition is met',
      autoTriggerPatternLabel:'Device name contains', autoTriggerPatternHint:'Leave empty to match any device',
      autoTriggerIntervalLabel:'Check interval', autoTriggerIntervalHint:'Checked only while Acta is running with LAN sync on',
      autoAddStep:'Add step', autoAddStepPlaceholder:'Pick a step to add…',
      autoSave:'Save', autoCancel:'Cancel', autoRun:'Run', autoEdit:'Edit', autoDelete:'Delete', autoMoveUp:'Move up', autoMoveDown:'Move down',
      autoNameLabel:'Name', autoEnabledLabel:'Enable this automation', autoSummaryJoin:' ',
      autoEmpty:'No automations yet. Click “New automation” to combine backups, conflict checks, and data transfers into an automatic flow.',
      autoLastRun:'Last run {0}', autoNeverRun:'Never run',
      autoConfirmDelete:'Delete automation “{0}”?',
      autoRunDone:'Automation “{0}” finished.', autoRunFail:'Automation “{0}” failed: ',
      autoConflictFound:'Conflict detected: “{0}” changed since the last automated sync; cancelled and nothing was overwritten. Run an automatic backup first, or review manually and retry.',
      autoNoPeer:'No matching device nearby; automation “{0}” did not run this time.', autoPeerGone:'Device unreachable: {0}',
      autoBusy:'A manual sync is in progress; automation “{0}” skipped this trigger.',
      autoBackupDone:'Backed up “{0}”', autoPushTargetMissing:'The device has no same-name profile “{0}”; use “Save as new profile” instead.', autoPullNothing:'The device has no profile to import.',
      radarCountFound:'{0} devices found', radarCountEmpty:'No devices found', radarSearching:'Searching…', radarIdle:'Auto refresh',
      peerAddress:'Address', peerPort:'Port', peerSystem:'OS', peerBrand:'Brand', autoRunCount:'Ran {0} times'
    },
    'zh-Hant': {
      stateOff:'未開啟', stateOn:'可被發現', stateNoDiscovery:'已開啟',
      peersHint:'搜尋同一 Wi-Fi 或網路中的 Acta 裝置。', scanning:'正在搜尋附近的 Acta 裝置…',
      noPeers:'沒有找到其他 Acta 裝置。請確認對方已開啟 Acta，並在「Acta 區域網路同步」中開啟「允許被其他裝置發現」。',
      foundPeers:'找到 {0} 台裝置，可以直接開始同步。', scanFail:'搜尋失敗：',
      serviceStartFail:'區域網路同步服務啟動失敗：', serviceOn:'這台裝置現在可以被同一區域網路中的其他 Acta 發現。',
      serviceOff:'已停止區域網路同步，其他裝置不再看到這台裝置。',
      trustOn:'已開啟「信任此區域網路」：其他裝置現在不經確認即可讀取或寫入本機行記資料。',
      trustOff:'已關閉「信任此區域網路」：其他裝置的讀取與寫入需要逐次確認。',
      pullAction:'匯入到本機', pushAction:'傳送到對方',
      radarTitle:'裝置雷達', radarSubtitle:'同一網路中的 Acta 裝置會以氣泡出現在本機周圍',
      radarHint:'點擊裝置氣泡，提取或傳送行記資料', radarSelfName:'本機', 'lanNetwork':'本機網路', 'lanNetworkUnknown':'未連接區域網路', 'lanNetworkWifi':'Wi-Fi', 'lanNetworkEthernet':'乙太網路', 'lanNetworkLan':'本地網路', 'lanPortLabel':'連接埠 {0}',
      pullTitle:'匯入到本機', pushTitle:'傳送到對方', incomingTitle:'收到同步請求',
      pullSubtitle:'從 {0} 取得行記資料到本機（需要對方開啟「信任此區域網路」）',
      pushSubtitle:'把選定的行記資料傳送給 {0}；對方開啟「信任此區域網路」時自動接收，否則需對方確認',
      incomingSubtitle:'{0} 想要把行記資料傳送到這台裝置',
      thisDevice:'本機', unknownDevice:'未知裝置', platformMacos:'macOS', platformWindows:'Windows', platformOther:'此裝置',
      profilesCount:'{0} 份行記資料',
      statsLine:'筆記 {0} 待辦 {1} 歸類 {2}', statsLineShort:'筆記 {0} 待辦 {1}', bytesInfo:'約 {0}',
      filesHeading:'將寫入以下檔案',
      fileManifest:'acta-manifest.json — 資料清單', fileClassifications:'classifications.json — {0} 個歸類',
      fileClassificationsPlain:'classifications.json — 歸類檔案',
      fileNotes:'notes/ — {0} 個筆記檔案', fileTodos:'todos/ — {0} 個待辦檔案',
      modeHeading:'寫入方式',
      modeReplaceTitle:'取代現有檔案', modeReplaceHint:'用這份資料覆寫選定的行記資料檔案，覆寫前自動備份',
      modeCopyTitle:'複製為新檔案', modeCopyHint:'保留現有資料，把這份資料保存為一份新的行記資料檔案',
      copyNewProfile:'新檔案',
      sendProfileLabel:'傳送的行記資料', sendProfileHint:'選擇要傳給對方的本機檔案',
      sendReplaceTitle:'取代對方的檔案', sendReplaceHint:'覆寫對方選定的行記資料；對方會先自動備份',
      sendCopyTitle:'複製給對方', sendCopyHint:'在對方裝置上保存為一份新的行記資料檔案',
      targetProfileLabel:'對方的檔案', targetProfileHint:'選擇要被取代的對方行記資料',
      peerProfileLabel:'取得的對方資料', peerProfileHint:'選擇要取得的對方行記檔案',
      localTargetLabel:'取代的目標檔案', localTargetHint:'選擇本機要被覆寫的行記資料',
      peerUntrusted:'對方未開啟「信任此區域網路」，無法直接取得其行記資料。請對方在資料同步設定中開啟後重新搜尋。',
      noticeDetail:'查看詳情', noticeReject:'拒絕',
      noticeBody:'{0} 想要{2}，資料為「{1}」。',
      modeReplaceTarget:'取代這台裝置上的「{0}」', noticeCopyTarget:'在這台裝置上建立新檔案',
      copyNote:'選擇「複製為新檔案」不會覆寫任何現有資料，也不會建立備份。',
      copyNotePush:'複製給對方不會覆寫對方任何現有資料。',
      backupNotePush:'對方會先自動備份被取代的檔案，再執行覆寫。',
      backupNoteIncoming:'確認後會先備份這台裝置上的「{0}」，再執行覆寫。',
      backupNote:'覆寫前會先備份「{0}」的目前內容到軟體資料資料夾的 backups/lan-sync/。',
      backupDoneAt:'備份位置：{0}',
      confirmOverwrite:'備份並覆寫', confirmSend:'傳送資料', confirmCopy:'複製為新檔案', confirmReceive:'接收資料', confirm:'確認', cancel:'取消',
      stepPrepare:'準備本機資料', stepRequest:'傳送請求並等待對方確認', stepTransfer:'傳輸資料',
      stepBackup:'備份本機資料', stepFetch:'從對方取得資料', stepWrite:'寫入本機檔案',
      stepReceive:'接收資料', stepSaveProfile:'保存為新檔案',
      progressLine:'已接收 {0}', progressLineTotal:'已接收 {0} / {1}',
      snapshotReady:'已選擇「{0}」，可以開始同步。', snapshotFail:'準備資料失敗：',
      copyDone:'已將收到的資料保存為新檔案「{0}」。', replaceDone:'已把資料寫入「{0}」。',
      trustedAutoNotice:'正在自動接收來自 {0} 的資料（已開啟信任此區域網路）…',
      fetchedNotice:'本機「{0}」檔案已被其他裝置取得。',
      busyRefused:'正在處理其他同步，已自動拒絕來自 {0} 的請求。',
      peerRefresh:'正在重新搜尋 {0}…',
      peerGone:'無法連接 {0}。請確認對方已開啟 Acta 並開啟「允許被其他裝置發現」，且系統防火牆允許 Acta 通訊，然後重新搜尋裝置後再試。',
      rejectToast:'有一台裝置嘗試連接本機同步，但身份驗證未通過；對方的裝置清單可能已過期，請在兩台裝置上重新搜尋後再試。',
      targetMissing:'要被取代的檔案不存在，可能已被刪除。',
      backupFail:'備份失敗：', applyFail:'寫入資料失敗：',
      pullDone:'已從 {0} 匯入完整資料資料夾。', pullFail:'匯入失敗：',
      pushDone:'{0} 已確認接收，資料同步完成。', pushRefused:'{0} 拒絕了這次同步。',
      pushFail:'傳送失敗：', waitingPeer:'等待對方確認並寫入…',
      incomingDone:'已套用來自 {0} 的資料。', incomingFail:'處理同步請求失敗：',
      portInvalid:'服務連接埠需為 1024-65535 之間的數字，或留空自動分配。',
      autoCurrentProfile:'目前檔案', autoNewName:'新自動化', autoNoSteps:'尚無步驟',
      autoStepBackup:'自動備份本機資料', autoStepConflict:'衝突檢查', autoStepPush:'傳送資料到裝置', autoStepPull:'從裝置匯入資料',
      autoBackupSummary:'備份「{0}」的目前內容到本機備份目錄',
      autoConflictSummary:'覆寫目標在上次同步後如有變更，取消並報告',
      autoPushReplaceSummary:'把「{0}」傳送到裝置，覆寫對方的同名檔案', autoPushCopySummary:'把「{0}」傳送到裝置，另存為對方的新檔案',
      autoPullReplaceSummary:'從裝置取回同名檔案，覆寫本機目前檔案', autoPullCopySummary:'從裝置取回同名檔案，另存為本機新檔案',
      autoPushReplaceShort:'覆寫同名檔案', autoPushCopyShort:'另存為新檔案', autoPullReplaceShort:'覆寫目前檔案', autoPullCopyShort:'另存為新檔案',
      autoTriggerDevice:'發現裝置時', autoTriggerDevicePattern:'發現名稱含「{0}」的裝置時', autoTriggerInterval:'每 {0} 分鐘', autoTriggerManual:'手動執行',
      autoTriggerLabel:'觸發器', autoTriggerHint:'滿足條件時自動按步驟執行',
      autoTriggerPatternLabel:'裝置名稱包含', autoTriggerPatternHint:'留空符合任意裝置',
      autoTriggerIntervalLabel:'檢查間隔', autoTriggerIntervalHint:'僅在 Acta 執行且區域網路同步開啟時檢查',
      autoAddStep:'新增步驟', autoAddStepPlaceholder:'選擇要新增的步驟…',
      autoSave:'儲存', autoCancel:'取消', autoRun:'執行', autoEdit:'編輯', autoDelete:'刪除', autoMoveUp:'上移', autoMoveDown:'下移',
      autoNameLabel:'名稱', autoEnabledLabel:'啟用此自動化', autoSummaryJoin:' ',
      autoEmpty:'還沒有自動化條目。點擊「新增自動化」，把備份、衝突檢查與收發資料組合成自動流程。',
      autoLastRun:'上次執行 {0}', autoNeverRun:'從未執行',
      autoConfirmDelete:'刪除自動化「{0}」？',
      autoRunDone:'自動化「{0}」執行完成。', autoRunFail:'自動化「{0}」執行失敗：',
      autoConflictFound:'偵測到衝突：「{0}」在上次自動化同步後又有變更，已取消並保留原資料。可先執行自動備份，或手動核對後再試。',
      autoNoPeer:'附近沒有符合的裝置，自動化「{0}」本次未執行。', autoPeerGone:'裝置無法連接：{0}',
      autoBusy:'手動同步正在進行，自動化「{0}」已跳過本次觸發。',
      autoBackupDone:'已備份「{0}」', autoPushTargetMissing:'對方裝置上沒有同名檔案「{0}」，可改用「另存為新檔案」。', autoPullNothing:'對方裝置上沒有可匯入的行記資料。',
      radarCountFound:'已發現 {0} 台裝置', radarCountEmpty:'未發現裝置', radarSearching:'搜尋中…', radarIdle:'自動重新整理',
      peerAddress:'位址', peerPort:'連接埠', peerSystem:'作業系統', peerBrand:'裝置品牌', autoRunCount:'已執行 {0} 次'
    }
  };
  const lanText = (key, ...values) => values.reduce((message, value, index) => message.replace(`{${index}}`, value), (lanMessages[uiSettings.language] || lanMessages.zh)[key] || '');
  // —— 网页版局域网桥 ——浏览器无法 UDP 广播、也无法监听端口：实现的是
  // 协议的客户端侧——对端地址（IP:端口）手动指定或网段扫描发现，获取
  // （bundle 拉取）与发送（plan 两段式推送）走对端的 HTTP 服务端。
  // 网页自身无法被发现 / 接收推送（无服务端），相关服务端操作为空实现。
  // 混合内容：HTTPS 页面访问局域网 HTTP 目标在 Chrome 需在站点设置允许
  // 「不安全内容」，失败时状态行会提示。
  window.actaWebLan = (() => {
    const LAN_PROTOCOL = 2;
    const SCAN_CONCURRENCY = 8;
    const webMeta = () => ({
      app: 'acta', protocol: LAN_PROTOCOL, running: false, discoverable: false,
      port: 0, session: '', device: String(uiSettings.lanDeviceName || '').trim() || 'Acta',
      icon: String(uiSettings.lanDeviceIcon || '').trim(), platform: 'web', trusted: false,
      profiles: [], networkType: '', networkSsid: '', localAddresses: []
    });
    const peerUrl = (ip, port, path, session) => `http://${ip}:${port}/acta-lan/v${LAN_PROTOCOL}/${path}?session=${session}`;
    const sessionOf = session => ({ session });
    const scanConfig = { prefix: '', port: 0 };
    const httpError = status => status === 403
      ? '对方拒绝了这次同步；若对方近期重启过 Acta 或重新开过「允许被发现」，请重新搜索设备后再试。'
      : status === 404 ? '对方不是有效的 Acta 设备。'
      : `对方返回了 ${status}。`;
    const peerFetch = async (ip, port, path, session, options = {}) => {
      const extraQuery = options.extraQuery ? `&${options.extraQuery}` : '';
      const response = await fetch(`${peerUrl(ip, port, path, session)}${extraQuery}`, {
        method: options.method || 'GET',
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
        body: options.body,
        signal: AbortSignal.timeout(options.timeout || 6000)
      }).catch(error => {
        if (location.protocol === 'https:') throw new Error('浏览器拦截了局域网请求：请在站点设置中允许「不安全内容」后重试。');
        throw new Error(`无法连接该设备：${error.message || error}`);
      });
      const body = await response.text();
      let payload = null;
      try { payload = JSON.parse(body); } catch { /* 非 JSON 响应按状态处理 */ }
      if (!response.ok) throw new Error(payload?.error ? httpError(response.status) : httpError(response.status));
      return payload;
    };
    const scanPrefix = async (prefix, port, timeoutMs) => {
      const peers = [];
      const found = new Set();
      const deadline = Date.now() + Math.max(1000, timeoutMs || 6000);
      const probe = async lastOctet => {
        if (Date.now() > deadline) return;
        try {
          window.__scanProgress = { done: (window.__scanProgress?.done || 0) + 1, last: `${prefix}.${lastOctet}`, at: Date.now() };
          const response = await fetch(`http://${prefix}.${lastOctet}:${port}/acta-lan/v2/info?session=`, { signal: AbortSignal.timeout(1200) });
          if (!response.ok) return;
          const info = await response.json();
          if (info?.app !== 'acta') return;
          const key = `${prefix}.${lastOctet}`;
          if (found.has(key)) return;
          found.add(key);
          peers.push({
            name: info.name || 'Acta', icon: info.icon || '', platform: info.platform || '',
            ip: key, port: Number(port), session: info.session || '', trusted: Boolean(info.trusted),
            profiles: Array.isArray(info.profiles) ? info.profiles : []
          });
        } catch (error) {
          window.__scanProgress = { done: (window.__scanProgress?.done || 0) + 1, last: `${prefix}.${lastOctet}`, err: String(error?.message || error).slice(0, 60), at: Date.now() };
        }
      };
      for (let batch = 1; batch <= 254 && Date.now() < deadline; batch += SCAN_CONCURRENCY) {
        const tasks = [];
        for (let offset = 0; offset < SCAN_CONCURRENCY && batch + offset <= 254; offset += 1) tasks.push(probe(batch + offset));
        await Promise.all(tasks);
      }
      return peers;
    };
    const lanSync = {
      startService: async () => webMeta(),
      updateMeta: async () => webMeta(),
      stopService: async () => webMeta(),
      serviceStatus: async () => webMeta(),
      discover: async (timeoutMs = 6000) => {
        if (!scanConfig.prefix || !scanConfig.port) return [];
        // /24 全网段扫描需要远超桌面 UDP 发现的时长：忽略传入的短超时。
        return scanPrefix(scanConfig.prefix, scanConfig.port, Math.max(timeoutMs, 40000));
      },
      fetchInfo: async (ip, port, session) => {
        const info = await peerFetch(ip, port, 'info', session);
        if (info?.app !== 'acta') throw new Error('对方不是有效的 Acta 设备。');
        return info;
      },
      pushPlan: async (ip, port, session, plan) => {
        const payload = await peerFetch(ip, port, 'plan', session, { method: 'PUT', body: JSON.stringify(plan), timeout: 120000 });
        const token = payload?.token;
        if (!token) throw new Error('对方接受了请求但未返回有效凭据。');
        return token;
      },
      pushData: async (ip, port, session, token, bundle) => {
        const payload = await peerFetch(ip, port, 'data', session, { method: 'PUT', body: JSON.stringify(bundle), timeout: 180000, extraQuery: `plan=${token}` });
        if (payload?.status !== 'applied') throw new Error('对方写入数据失败。');
        return true;
      },
      fetchProfileBundle: async (ip, port, session, profileId) => {
        const payload = await peerFetch(ip, port, 'bundle', session, { timeout: 180000, extraQuery: `profile=${encodeURIComponent(profileId)}` });
        return payload;
      },
      // 服务端操作：网页无法监听端口，永远不会被触发——空实现保接口完整。
      decideIncoming: async () => {},
      provideBundle: async () => {},
      readBundleChunk: async () => ({ chunk: '', done: true }),
      acceptIncoming: async () => { throw new Error('网页版无法接收局域网数据。'); },
      confirmIncoming: async () => {},
      rejectIncoming: async () => {},
      backupLocal: async () => ({ path: '' })
    };
    return { lanSync, scanConfig };
  })();
  const lanBridge = window.actaDesktop?.lanSync || window.actaMobileLan?.lanSync || window.actaWebLan?.lanSync || null;
  // 事件监听入口：桌面在 actaDesktop，Android 在 renderer.js 注入的 actaMobileLan。
  const lanEvents = window.actaDesktop?.onLanIncoming ? window.actaDesktop : (window.actaMobileLan || {});
  const lanDialog = byId('lanSyncDialog');
  const lanPage = byId('lanSyncPage');
  const lanNoticeDialog = byId('lanNoticeDialog');
  let lanServiceRunning = false;
  let lanDiscoverable = false;
  let lanScanning = false;
  let lanPeers = [];
  let lanBusy = false;
  let lanIncomingActive = false;
  let lanDataBusy = false;
  // 已确认写入计划、正在等待数据阶段到达；超时自动复位，避免发送方异常
  // 中断后接收端永远拒绝后续请求。
  let lanDataExpected = false;
  let lanDataExpectTimer = null;
  let lanTrustLan = false;
  let lanConfirmPlan = null;
  let lanConfirmResolve = null;
  // 接收方式（拉取/接收）：replace = 覆盖选定档案（默认），copy = 另存为新档案。
  let lanConfirmMode = 'replace';
  // 推送方式：replace = 覆盖对方选定档案（默认），copy = 在对方设备新建档案。
  let lanSendMode = 'replace';
  // 传输进行中时锁定对话框，防止中途关闭造成半写入状态。
  let lanTransferActive = false;
  // 发送档案的快照缓存：发送对话框里选定档案后只构建一次。
  let lanSendSnapshot = null;
  // 第二阶段数据到达时的写入上下文（含步骤显示）。
  let lanActiveReceiver = null;
  let lanRejectedToastAt = 0;
  let lanSteps = null;
  let lanNoticeResolve = null;

  const lanPlatformLabel = platform => platform === 'macos' ? lanText('platformMacos') : platform === 'windows' ? lanText('platformWindows') : platform || lanText('platformOther');
  const lanRawBytes = bytes => {
    const value = Number(bytes) || 0;
    if (value >= 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MB`;
    if (value >= 1024) return `${Math.round(value / 1024)} KB`;
    return `${value} B`;
  };
  const lanFormatBytes = bytes => lanText('bytesInfo', lanRawBytes(bytes));
  const lanProfileLabel = () => activeDataProfile()?.name || uiText('actaData');
  const lanLocalStats = () => ({
    profile: lanProfileLabel(),
    notes: library.items.filter(item => item.type === 'note' && !isTrashed(item)).length,
    todos: library.items.filter(item => item.type === 'todo' && !isTrashed(item)).length,
    classifications: (library.folders || []).length,
    bytes: 0
  });
  // 本机全部档案的元数据（不含数据本体）：供发现列表与本机服务展示。
  // LAN 展示用的档案统计：profile.noteCount/todoCount 只在创建 / 激活 /
  // 保存时刷新——非活动档案长期陈旧，直接拿来展示就是错的。
  // 本地档案即本机 localStorage，实时读取重算成本可忽略；活动档案用内存
  // library；文件夹档案无法低成本读取，退回缓存计数（活动档案在每次保存
  // 时已经校准）。
  const lanProfileStats = profile => {
    if (!profile) return { notes: 0, todos: 0 };
    if (profile.id === activeDataProfile()?.id) {
      return {
        notes: library.items.filter(item => item.type === 'note' && !isTrashed(item)).length,
        todos: library.items.filter(item => item.type === 'todo' && !isTrashed(item)).length
      };
    }
    if (profile.storage === 'local') {
      try {
        const raw = localStorage.getItem(profileLibraryStorageKey(profile.id));
        const snapshot = raw ? JSON.parse(raw) : null;
        const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
        return {
          notes: items.filter(item => item.type === 'note' && !isTrashed(item)).length,
          todos: items.filter(item => item.type === 'todo' && !isTrashed(item)).length
        };
      } catch { /* 快照读不出来时退回缓存计数 */ }
    }
    return { notes: Number(profile.noteCount) || 0, todos: Number(profile.todoCount) || 0 };
  };
  const lanProfilesMeta = () => dataProfiles.map(profile => ({ id: profile.id, name: profile.name, ...lanProfileStats(profile) }));
  const lanPeerTotals = peer => {
    const profiles = Array.isArray(peer?.profiles) ? peer.profiles : [];
    if (!profiles.length) return { notes: Number(peer?.notes) || 0, todos: Number(peer?.todos) || 0 };
    return profiles.reduce((total, entry) => ({ notes: total.notes + (Number(entry.notes) || 0), todos: total.todos + (Number(entry.todos) || 0) }), { notes: 0, todos: 0 });
  };
  const lanStatsLine = info => {
    const hasClassifications = info.classifications != null;
    const base = hasClassifications ? lanText('statsLine', info.notes || 0, info.todos || 0, info.classifications || 0) : lanText('statsLineShort', info.notes || 0, info.todos || 0);
    return `${base}${info.bytes ? ` ${lanFormatBytes(info.bytes)}` : ''}`;
  };
  const setLanStatus = (message, state = '') => setStatus(byId('lanSyncStatus'), message, state);

  function updateLanStateUI() {
    const state = byId('lanSyncState');
    if (lanServiceRunning) {
      state.dataset.state = lanDiscoverable ? 'on' : 'partial';
      state.textContent = lanDiscoverable ? lanText('stateOn') : lanText('stateNoDiscovery');
    } else {
      state.dataset.state = 'off';
      state.textContent = lanText('stateOff');
    }
    // 设备雷达：本机气泡的扩散环跟随服务状态。
    byId('lanRadarStage')?.classList.toggle('lan-service-on', lanServiceRunning && lanDiscoverable);
    // 局域网雷达入口（侧边栏动作按钮）：可被发现时播放循环光效。
    document.body.classList.toggle('lan-radar-live', lanServiceRunning && lanDiscoverable);
  }

  // 本机气泡显示自定义名称与图标：自定义值始终优先——设置后占位符图标与
  // 原（主机）名称一并隐藏，只显示自定义内容；仅当本机未自定义时才回退
  // 服务状态（与对外广播一致）和「本机」占位。
  async function lanRenderSelfIdentity() {
    const nameEl = byId('lanRadarSelfName');
    const iconEl = byId('lanRadarSelfIcon');
    const glyph = byId('lanRadarSelfGlyph');
    if (!nameEl || !iconEl || !glyph) return;
    const identity = lanIdentity();
    let name = identity.name;
    let icon = identity.icon;
    let status = null;
    try {
      status = await lanBridge?.serviceStatus?.() || null;
      // 服务未运行时原生层只知道主机名：仅在本机未自定义时采用。
      if (status?.running) {
        if (!name && status.device) name = status.device;
        if (!icon && typeof status.icon === 'string' && status.icon) icon = status.icon;
      }
    } catch { /* 服务未启动，使用本地设置 */ }
    nameEl.textContent = name || lanText('radarSelfName');
    iconEl.textContent = icon;
    // svg 元素（SVGElement）没有 hidden 属性：必须操作 attribute，否则
    // 占位符图标会一直显示并与自定义 emoji 叠在一起。
    iconEl.toggleAttribute('hidden', !icon);
    glyph.toggleAttribute('hidden', Boolean(icon));
    lanRenderNetworkInfo(status);
  }

  // 本机网络信息行：连接的局域网名称（Wi-Fi SSID，桌面无此信息则省略）、
  // 网络类型、本机地址与服务端口。数据来自 serviceStatus 的附加字段
  // （安卓原生采集；端口在服务运行时才有意义）。
  function lanRenderNetworkInfo(status) {
    const infoEl = byId('lanNetworkInfo');
    if (!infoEl) return;
    const type = status?.networkType || '';
    const ssid = String(status?.networkSsid || '').trim();
    const addresses = Array.isArray(status?.localAddresses) ? status.localAddresses.filter(address => typeof address === 'string' && address).slice(0, 3) : [];
    const port = Number(status?.port) || 0;
    const typeLabel = type === 'wifi' ? lanText('lanNetworkWifi') : type === 'ethernet' ? lanText('lanNetworkEthernet') : type === 'lan' ? lanText('lanNetworkLan') : '';
    const parts = [];
    if (ssid) parts.push(`«${ssid}»`);
    if (typeLabel) parts.push(typeLabel);
    infoEl.textContent = parts.length || addresses.length
      ? [parts.join(' '), addresses.join(' / '), port ? lanText('lanPortLabel', port) : ''].filter(Boolean).join('  —  ')
      : lanText('lanNetworkUnknown');
  }

  // 构建指定档案的完整数据包与统计：当前档案直接来自内存；其他档案从它
  // 的存储位置读取一次后缓存——非活动档案不会在后台变化。
  async function lanBuildSendBundle(profile) {
    const target = profile || activeDataProfile();
    if (!target) throw new Error(profileText('unavailable'));
    let snapshot;
    if (target.id === activeDataProfile()?.id) {
      lanSendSnapshot = null;
      snapshot = clearLegacyTags(JSON.parse(JSON.stringify(library)));
    } else {
      if (!lanSendSnapshot) {
        const loaded = await loadDataProfileSnapshot(target, true);
        lanSendSnapshot = clearLegacyTags(JSON.parse(JSON.stringify(loaded)));
      }
      snapshot = lanSendSnapshot;
    }
    const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
    return {
      bundle: createPortableDataFolderBundle(snapshot),
      info: {
        profile: target.name,
        notes: items.filter(item => item.type === 'note' && !isTrashed(item)).length,
        todos: items.filter(item => item.type === 'todo' && !isTrashed(item)).length,
        classifications: (snapshot?.folders || []).length
      }
    };
  }

  // 本机身份（名称 / 图标 / 端口）：桌面端与 Android 端共用同一组参数；
  // 名称与图标可运行中热更新，端口变更由设置处显式重启服务生效。
  const lanIdentity = () => ({
    name: String(uiSettings.lanDeviceName || '').trim().slice(0, 40),
    icon: String(uiSettings.lanDeviceIcon || '').trim().slice(0, 8),
    port: Math.min(Math.max(Number(uiSettings.lanPort) || 0, 0), 65535)
  });
  // 档案列表、信任标记或本机身份变化时刷新运行中服务的元数据（轻量，
  // 不含数据本体）；端口的重新绑定由设置变更处显式重启服务完成。
  // 返回元数据刷新的 Promise：调用方等待它完成后再重读本机身份，避免
  // serviceStatus 读到旧值把自定义名覆盖回主机名。
  function lanSyncUpdateMeta() {
    if (!lanBridge || !lanServiceRunning) return Promise.resolve();
    return lanBridge.updateMeta(lanProfilesMeta(), lanTrustLan, lanIdentity()).catch(() => {});
  }

  async function lanStartService() {
    if (!lanBridge) return;
    try {
      const status = await lanBridge.startService(lanProfilesMeta(), lanTrustLan, lanIdentity());
      lanServiceRunning = Boolean(status.running);
      lanDiscoverable = Boolean(status.discoverable);
      if (status?.session) lanOwnSession = status.session;
      void lanRenderSelfIdentity();
    } catch (error) {
      lanServiceRunning = false;
      lanDiscoverable = false;
      setLanStatus(`${lanText('serviceStartFail')}${error.message}`, 'error');
    }
    updateLanStateUI();
  }

  async function lanStopService() {
    if (!lanBridge) return;
    try { await lanBridge.stopService(); } catch { /* 服务可能已经停止 */ }
    lanServiceRunning = false;
    lanDiscoverable = false;
    lanSendSnapshot = null;
    updateLanStateUI();
  }

  // 瞬时失败重试：设备休眠、ARP 未就绪等导致的首次连接失败重试一次即可
  // 恢复；仅用于无副作用的读取类请求。
  const lanRetry = async (work, times = 2) => {
    let lastError;
    for (let attempt = 0; attempt < times; attempt += 1) {
      if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 600));
      try {
        return await work();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  };

  // 传输前的对端预检：先用已知地址与令牌验证（首次连接可能因设备休眠或
  // ARP 未就绪而短暂失败，自动重试一次）；若对方重启过服务导致地址与会话
  // 令牌失效，则自动重新搜索一次并按设备名与平台匹配刷新坐标，避免把旧
  // 地址发出去后双方都毫无反馈。
  async function lanResolvePeer(peer) {
    const verify = async candidate => {
      try {
        const info = await lanBridge.fetchInfo(candidate.ip, candidate.port, candidate.session);
        return { ...candidate, trusted: Boolean(info.trusted), profiles: Array.isArray(info.profiles) ? info.profiles : candidate.profiles };
      } catch { return null; }
    };
    let resolved = await verify(peer);
    if (!resolved) {
      await new Promise(resolve => setTimeout(resolve, 600));
      resolved = await verify(peer);
    }
    if (resolved) {
      const index = lanPeers.indexOf(peer);
      if (index >= 0) lanPeers[index] = resolved;
      renderLanPeers();
      return resolved;
    }
    setLanStatus(lanText('peerRefresh', peer.name || lanText('unknownDevice')), 'info');
    try {
      const peers = await lanBridge.discover(1800);
      const candidates = Array.isArray(peers) ? peers : [];
      // 名称 + 系统匹配的全部候选逐个验证：多网卡设备的另一个地址可能才通。
      const fresh = candidates.filter(candidate => (candidate.name === peer.name && candidate.platform === peer.platform) || candidate.ip === peer.ip);
      for (const candidate of fresh) {
        resolved = await verify(candidate);
        if (resolved) {
          const index = lanPeers.indexOf(peer);
          if (index >= 0) lanPeers[index] = resolved;
          renderLanPeers();
          return resolved;
        }
      }
    } catch { /* 重新搜索失败，按不可达处理 */ }
    return null;
  }

  // —— 设备雷达 ——
  // 本机居中，开启「允许被发现」后播放圆形扩散环；扫描到的设备以圆形
  // 气泡从中心非线性滑出渐入（cubic-bezier(.16,1,.3,1)，级联延迟），
  // 点击气泡在旁边弹出发送/提取操作。气泡按 session 差量更新：新设备
  // 播放入场，消失的设备先淡出再移除，已知设备只平移到新落点。
  const lanRadarSeen = new Set();
  let lanRadarMenuPeer = null;

  const closeLanPeerMenu = () => {
    byId('lanRadarStage')?.querySelector('.lan-peer-menu')?.remove();
    lanRadarMenuPeer = null;
  };

  const lanBrandLabel = platform => ({ macos: 'Apple', windows: 'Microsoft', android: 'Android', ios: 'Apple' })[platform] || '—';
  function openLanPeerMenu(peer, wrapper) {
    closeLanPeerMenu();
    const stage = byId('lanRadarStage');
    if (!stage) return;
    const menu = document.createElement('div');
    menu.className = 'lan-peer-menu lan-open';
    const name = peer.name || lanText('unknownDevice');
    menu.innerHTML = `<b>${escapeHTML(name)}</b>
      <div class="lan-peer-meta">
        <span>${escapeHTML(lanText('peerAddress'))}</span><code>${escapeHTML(peer.ip || '—')}</code>
        <span>${escapeHTML(lanText('peerPort'))}</span><code>${peer.port || '—'}</code>
        <span>${escapeHTML(lanText('peerSystem'))}</span><code>${escapeHTML(lanPlatformLabel(peer.platform))}</code>
        <span>${escapeHTML(lanText('peerBrand'))}</span><code>${escapeHTML(lanBrandLabel(peer.platform))}</code>
      </div>
      <button type="button" data-lan-action="pull"><svg><use href="#i-download"/></svg><span>${escapeHTML(lanText('pullAction'))}</span></button>
      <button type="button" data-lan-action="push"><svg><use href="#i-upload"/></svg><span>${escapeHTML(lanText('pushAction'))}</span></button>`;
    const x = parseFloat(wrapper.style.left) || 0;
    const y = parseFloat(wrapper.style.top) || 0;
    const menuWidth = 208;
    let left = x + 40;
    if (left + menuWidth > stage.clientWidth - 8) left = x - 40 - menuWidth;
    menu.style.left = `${Math.max(8, left)}px`;
    menu.style.top = `${Math.max(8, Math.min(y - 24, stage.clientHeight - 130))}px`;
    menu.addEventListener('click', event => {
      const button = event.target.closest('[data-lan-action]');
      if (!button) return;
      const action = button.dataset.lanAction;
      closeLanPeerMenu();
      if (action === 'pull') void pullFromPeer(peer);
      else void pushToPeer(peer);
    });
    stage.appendChild(menu);
    lanRadarMenuPeer = peer;
  }

  const lanRadarRemoveTimers = new Map();
  function renderLanRadar() {
    const stage = byId('lanRadarStage');
    if (!stage) return;
    const centerX = (stage.clientWidth || 360) / 2;
    const centerY = (stage.clientHeight || 340) / 2;
    // 半径必须把「气泡 + 名称」整体推到本机气泡之外：太小（小舞台 + 贴边
    // 余量）时设备会与本机气泡和名称相互压叠，这是重叠反馈的主要来源。
    const radius = Math.max(96, Math.min(stage.clientWidth || 360, stage.clientHeight || 340) / 2 - 62);
    const existing = new Map([...stage.querySelectorAll('.lan-radar-peer')].map(node => [node.dataset.session, node]));
    const present = new Set(lanPeers.map(peer => peer.session));
    existing.forEach((node, session) => {
      if (present.has(session)) return;
      lanRadarSeen.delete(session);
      if (lanRadarMenuPeer?.session === session) closeLanPeerMenu();
      const timer = lanRadarRemoveTimers.get(session);
      if (timer) clearTimeout(timer);
      node.classList.add('is-leaving');
      lanRadarRemoveTimers.set(session, setTimeout(() => {
        node.remove();
        lanRadarRemoveTimers.delete(session);
      }, 240));
    });
    let freshCount = 0;
    lanPeers.forEach((peer, index) => {
      const angle = -Math.PI / 2 + (index / Math.max(lanPeers.length, 1)) * Math.PI * 2;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      const name = peer.name || lanText('unknownDevice');
      let node = existing.get(peer.session);
      const fresh = !node || !lanRadarSeen.has(peer.session);
      if (!node) {
        node = document.createElement('div');
        node.className = 'lan-radar-peer';
        node.dataset.session = peer.session;
        node.innerHTML = `<button type="button" class="lan-peer-bubble" title="${escapeHTML(name)}" aria-label="${escapeHTML(name)}">${peer.icon ? `<b class="lan-peer-emoji">${escapeHTML(peer.icon)}</b>` : '<svg><use href="#i-database"/></svg>'}</button><span class="lan-peer-name">${escapeHTML(name)}</span>`;
      }
      // 已知设备更新时同步图标（对端可能中途自定义了 emoji）。
      const iconMarkup = peer.icon ? `<b class="lan-peer-emoji">${escapeHTML(peer.icon)}</b>` : '<svg><use href="#i-database"/></svg>';
      if (node.dataset.icon !== (peer.icon || '')) {
        node.dataset.icon = peer.icon || '';
        const bubble = node.querySelector('.lan-peer-bubble');
        if (bubble) bubble.innerHTML = iconMarkup;
      }
      if (fresh) {
        // 设备在离场动画期间重新出现：取消移除计时器，原地恢复。
        const removeTimer = lanRadarRemoveTimers.get(peer.session);
        if (removeTimer) {
          clearTimeout(removeTimer);
          lanRadarRemoveTimers.delete(peer.session);
        }
        // 从本机（中心）滑向落点：CSS 变量提供起点偏移，入场带级联延迟。
        node.style.setProperty('--from-x', `${centerX - x}px`);
        node.style.setProperty('--from-y', `${centerY - y}px`);
        node.style.setProperty('--delay', `${Math.min(freshCount * 45, 180)}ms`);
        // 重新触发动效：已存在的节点先复位动画状态。
        node.classList.remove('is-leaving');
        node.style.animation = 'none';
        void node.offsetWidth;
        node.style.animation = '';
        freshCount += 1;
        lanRadarSeen.add(peer.session);
        if (!node.isConnected) stage.appendChild(node);
      }
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
    });
  }

  function renderLanPeers() {
    renderLanRadar();
  }

  // 本机 session：过滤「自己被当成设备列出」的应答（自身广播回环时原生层
  // 偶尔拦不住），这也是雷达上出现多个自己的直接来源。
  let lanOwnSession = '';
  async function lanRefreshOwnSession() {
    try {
      const status = await lanBridge?.serviceStatus?.();
      if (status?.session) lanOwnSession = status.session;
    } catch { /* 服务未启动 */ }
  }
  // 同一设备会从多个网卡各应答一次（session 相同、ip 不同）：按 session
  // 合并，只留最先到达的一份，雷达不再列出重复设备。
  const lanNormalizePeers = peers => {
    const merged = new Map();
    peers.forEach(peer => {
      if (!peer?.session || (lanOwnSession && peer.session === lanOwnSession)) return;
      if (!merged.has(peer.session)) merged.set(peer.session, peer);
    });
    return [...merged.values()];
  };
  // 雷达状态行：已发现数量与查找状态并列。
  const lanRenderRadarStatus = scanning => {
    const count = byId('lanRadarCount');
    const phase = byId('lanRadarPhase');
    if (count) count.textContent = lanPeers.length ? lanText('radarCountFound', lanPeers.length) : lanText('radarCountEmpty');
    if (phase) phase.textContent = scanning ? lanText('radarSearching') : lanText('radarIdle');
  };

  async function scanLanPeers() {
    if (!lanBridge || lanScanning) return;
    lanScanning = true;
    updateLanStateUI();
    if (!lanOwnSession) void lanRefreshOwnSession();
    lanRenderRadarStatus(true);
    setLanStatus(lanText('scanning'), 'info');
    try {
      const peers = await lanBridge.discover(1800);
      lanPeers = lanNormalizePeers(Array.isArray(peers) ? peers : []);
      renderLanRadar();
      // 扫描结果落地：驱动「发现设备 / 定时」类自动化条目。
      lanAutomationEvaluator?.();
      setLanStatus(lanPeers.length ? lanText('foundPeers', lanPeers.length) : lanText('noPeers'), lanPeers.length ? 'success' : '');
    } catch (error) {
      setLanStatus(`${lanText('scanFail')}${error.message}`, 'error');
    } finally {
      lanScanning = false;
      lanRenderRadarStatus(false);
      updateLanStateUI();
    }
  }

  function lanSideCardHTML(stats, fallbackName) {
    const title = stats.profile || fallbackName || lanText('unknownDevice');
    const subtitle = stats.platform ? lanPlatformLabel(stats.platform) : '';
    return `<b>${escapeHTML(title)}</b>${subtitle ? `<small>${escapeHTML(subtitle)}</small>` : ''}<span>${escapeHTML(lanStatsLine(stats))}</span>`;
  }

  function lanFileListHTML(stats) {
    const classifications = stats.classifications == null
      ? lanText('fileClassificationsPlain')
      : lanText('fileClassifications', stats.classifications || 0);
    return [lanText('fileManifest'), classifications, lanText('fileNotes', stats.notes || 0), lanText('fileTodos', stats.todos || 0)]
      .map(item => `<li>${escapeHTML(item)}</li>`).join('');
  }

  function lanFillSelect(select, entries, selectedId) {
    select.innerHTML = entries.map(entry => `<option value="${escapeHTML(entry.id)}">${escapeHTML(entry.name)} ${escapeHTML(lanText('statsLineShort', entry.notes || 0, entry.todos || 0))}</option>`).join('');
    if (selectedId && entries.some(entry => entry.id === selectedId)) select.value = selectedId;
  }

  // 依据当前控件状态重算对话框的展示（流向卡片、文件清单、备份说明）。
  function lanRefreshDialog(plan) {
    if (!plan || plan.direction === 'incoming') return;
    if (plan.direction === 'push') {
      const sendProfile = dataProfileById(byId('lanSyncSendProfile').value) || activeDataProfile();
      const sendStats = sendProfile ? lanProfileStats(sendProfile) : { notes: 0, todos: 0 };
      const replace = lanSendMode === 'replace';
      byId('lanSyncTargetProfileRow').hidden = !replace;
      const targetEntry = (plan.peer.profiles || []).find(entry => entry.id === byId('lanSyncTargetProfile').value);
      const sourceStats = { profile: sendProfile?.name || lanProfileLabel(), notes: sendStats.notes || 0, todos: sendStats.todos || 0 };
      const targetStats = replace
        ? { profile: targetEntry?.name || lanText('unknownDevice'), notes: targetEntry?.notes, todos: targetEntry?.todos }
        : { profile: lanText('copyNewProfile'), notes: sourceStats.notes, todos: sourceStats.todos };
      byId('lanSyncSourceSide').innerHTML = lanSideCardHTML(sourceStats, lanText('thisDevice'));
      byId('lanSyncTargetSide').innerHTML = lanSideCardHTML(targetStats, plan.peer.name);
      byId('lanSyncFileList').innerHTML = lanFileListHTML({ notes: sourceStats.notes, todos: sourceStats.todos });
      byId('lanSyncBackupNote').textContent = replace ? lanText('backupNotePush') : lanText('copyNotePush');
      return;
    }
    if (plan.direction === 'pull') {
      const peerEntry = (plan.peerProfiles || []).find(entry => entry.id === byId('lanSyncPeerProfile').value);
      const replace = lanConfirmMode === 'replace';
      byId('lanSyncLocalTargetRow').hidden = !replace;
      const localTarget = dataProfileById(byId('lanSyncLocalTarget').value) || activeDataProfile();
      const localStats = localTarget ? lanProfileStats(localTarget) : { notes: 0, todos: 0 };
      const sourceStats = peerEntry
        ? { profile: peerEntry.name, notes: peerEntry.notes || 0, todos: peerEntry.todos || 0 }
        : { profile: plan.peer.name, notes: 0, todos: 0 };
      const targetStats = replace
        ? { profile: localTarget?.name || lanText('thisDevice'), notes: localStats.notes || 0, todos: localStats.todos || 0 }
        : { profile: lanText('copyNewProfile'), notes: sourceStats.notes, todos: sourceStats.todos };
      byId('lanSyncSourceSide').innerHTML = lanSideCardHTML(sourceStats, plan.peer.name);
      byId('lanSyncTargetSide').innerHTML = lanSideCardHTML(targetStats, lanText('thisDevice'));
      byId('lanSyncFileList').innerHTML = lanFileListHTML({ notes: sourceStats.notes, todos: sourceStats.todos });
      byId('lanSyncBackupNote').textContent = replace
        ? lanText('backupNote', targetStats.profile)
        : lanText('copyNote');
      byId('confirmLanSyncLabel').textContent = lanText('confirm');
      byId('confirmLanSync').className = `settings-button${replace ? ' danger' : ''}`;
    }
  }

  function syncLanModeButtons() {
    byId('lanSyncSendModeGroup').querySelectorAll('[data-lan-send-mode]').forEach(choice => {
      choice.setAttribute('aria-pressed', String(choice.dataset.lanSendMode === lanSendMode));
    });
    byId('lanSyncModeGroup').querySelectorAll('[data-lan-mode]').forEach(choice => {
      choice.setAttribute('aria-pressed', String(choice.dataset.lanMode === lanConfirmMode));
    });
  }

  function fillLanDialog(plan) {
    const peerName = plan.peer?.name || plan.from?.name || lanText('unknownDevice');
    const titles = {
      pull: [lanText('pullTitle'), lanText('pullSubtitle', peerName)],
      push: [lanText('pushTitle'), lanText('pushSubtitle', peerName)],
      incoming: [lanText('incomingTitle'), lanText('incomingSubtitle', peerName)]
    };
    const [title, subtitle] = titles[plan.direction];
    byId('lanSyncTitle').textContent = title;
    byId('lanSyncSubtitle').textContent = subtitle;
    // 对话框内所有静态标签按当前语言填充（对话框不走设置页文本翻译）。
    byId('lanSyncSendProfileLabel').textContent = lanText('sendProfileLabel');
    byId('lanSyncSendProfileHint').textContent = lanText('sendProfileHint');
    byId('lanSyncSendModeHeading').textContent = lanText('modeHeading');
    byId('lanSendModeReplaceTitle').textContent = lanText('sendReplaceTitle');
    byId('lanSendModeReplaceHint').textContent = lanText('sendReplaceHint');
    byId('lanSendModeCopyTitle').textContent = lanText('sendCopyTitle');
    byId('lanSendModeCopyHint').textContent = lanText('sendCopyHint');
    byId('lanSyncTargetProfileLabel').textContent = lanText('targetProfileLabel');
    byId('lanSyncTargetProfileHint').textContent = lanText('targetProfileHint');
    byId('lanSyncPeerProfileLabel').textContent = lanText('peerProfileLabel');
    byId('lanSyncPeerProfileHint').textContent = lanText('peerProfileHint');
    byId('lanSyncModeHeading').textContent = lanText('modeHeading');
    byId('lanModeReplaceTitle').textContent = lanText('modeReplaceTitle');
    byId('lanModeReplaceHint').textContent = lanText('modeReplaceHint');
    byId('lanModeCopyTitle').textContent = lanText('modeCopyTitle');
    byId('lanModeCopyHint').textContent = lanText('modeCopyHint');
    byId('lanSyncLocalTargetLabel').textContent = lanText('localTargetLabel');
    byId('lanSyncLocalTargetHint').textContent = lanText('localTargetHint');
    byId('lanSyncFilesHeading').textContent = lanText('filesHeading');
    byId('cancelLanSync').textContent = lanText('cancel');

    const isPush = plan.direction === 'push';
    const isPull = plan.direction === 'pull';
    byId('lanSyncPushFields').hidden = !isPush;
    byId('lanSyncPullFields').hidden = !isPull;
    byId('lanSyncModeGroup').hidden = !isPull;
    byId('lanSyncModeLine').hidden = plan.direction !== 'incoming';
    const error = byId('lanSyncError');
    error.hidden = true;
    error.textContent = '';

    if (isPush) {
      // 发送档案默认跟随当前档案；传输里可临时改选，确认后记录在 plan 上。
      lanFillSelect(byId('lanSyncSendProfile'), lanProfilesMeta(), activeDataProfile()?.id);
      lanFillSelect(byId('lanSyncTargetProfile'), plan.peer.profiles || [], plan.peer.profiles?.[0]?.id || '');
      lanSendMode = 'replace';
      lanConfirmMode = 'replace';
      syncLanModeButtons();
    } else if (isPull) {
      lanFillSelect(byId('lanSyncPeerProfile'), plan.peerProfiles || [], plan.peerProfiles?.[0]?.id || '');
      lanFillSelect(byId('lanSyncLocalTarget'), lanProfilesMeta(), activeDataProfile()?.id);
      lanConfirmMode = 'replace';
      syncLanModeButtons();
      byId('lanSyncPeerProfile').disabled = !plan.peer.trusted;
      byId('confirmLanSync').disabled = !plan.peer.trusted;
      if (!plan.peer.trusted) {
        byId('lanSyncBackupNote').textContent = lanText('peerUntrusted');
        byId('lanSyncFileList').innerHTML = '';
        const totals = lanPeerTotals(plan.peer);
        byId('lanSyncSourceSide').innerHTML = lanSideCardHTML({ profile: plan.peer.name, notes: totals.notes, todos: totals.todos }, peerName);
        byId('lanSyncTargetSide').innerHTML = lanSideCardHTML({ profile: lanText('thisDevice') }, lanText('thisDevice'));
        return;
      }
    } else {
      // 接收方向：对方已决定写入方式，这里只展示详情。
      const payload = plan.payload || {};
      const replace = payload.mode === 'replace';
      byId('lanSyncModeLine').textContent = `${lanText('modeHeading')}：${replace ? lanText('modeReplaceTarget', payload.targetProfileName || lanText('unknownDevice')) : lanText('noticeCopyTarget')}`;
      const sourceStats = { profile: payload.profile || lanText('unknownDevice'), notes: payload.notes || 0, todos: payload.todos || 0, classifications: payload.classifications || 0, platform: payload.from?.platform || '' };
      const targetProfile = replace ? dataProfileById(payload.targetProfileId) : null;
      const targetStats = replace
        ? { profile: payload.targetProfileName || lanText('unknownDevice'), notes: targetProfile ? lanProfileStats(targetProfile).notes : null, todos: targetProfile ? lanProfileStats(targetProfile).todos : null, platform: lanText('thisDevice') }
        : { profile: lanText('copyNewProfile'), notes: payload.notes || 0, todos: payload.todos || 0 };
      byId('lanSyncSourceSide').innerHTML = lanSideCardHTML(sourceStats, peerName);
      byId('lanSyncTargetSide').innerHTML = lanSideCardHTML(targetStats, lanText('thisDevice'));
      byId('lanSyncFileList').innerHTML = lanFileListHTML({ notes: payload.notes || 0, todos: payload.todos || 0, classifications: payload.classifications || 0 });
      byId('lanSyncBackupNote').textContent = replace ? lanText('backupNoteIncoming', payload.targetProfileName || lanText('unknownDevice')) : lanText('copyNote');
      byId('confirmLanSyncLabel').textContent = lanText('confirmReceive');
      byId('confirmLanSync').className = `settings-button${replace ? ' danger' : ''}`;
      return;
    }
    lanRefreshDialog(plan);
    if (isPush) {
      byId('confirmLanSyncLabel').textContent = lanText('confirmSend');
      byId('confirmLanSync').className = 'settings-button danger';
    }
  }

  function openLanConfirm(plan) {
    return new Promise(resolve => {
      lanConfirmPlan = plan;
      lanConfirmResolve = resolve;
      fillLanDialog(plan);
      openAnimatedDialog(lanDialog);
    });
  }

  function settleLanConfirm(result) {
    if (!lanConfirmResolve) return;
    const resolve = lanConfirmResolve;
    const plan = lanConfirmPlan;
    lanConfirmResolve = null;
    lanConfirmPlan = null;
    if (result) {
      // 记录当前选择并保持对话框打开：传输步骤会显示在这里。
      if (plan) {
        if (plan.direction === 'push') {
          plan.sendProfileId = byId('lanSyncSendProfile').value;
          plan.sendMode = lanSendMode;
          if (lanSendMode === 'replace') {
            plan.targetProfileId = byId('lanSyncTargetProfile').value;
            plan.targetProfileName = (plan.peer.profiles || []).find(entry => entry.id === plan.targetProfileId)?.name || '';
          }
        } else if (plan.direction === 'pull') {
          plan.peerProfileId = byId('lanSyncPeerProfile').value;
          plan.peerProfileName = (plan.peerProfiles || []).find(entry => entry.id === plan.peerProfileId)?.name || '';
          plan.mode = lanConfirmMode;
          if (lanConfirmMode === 'replace') plan.targetProfileId = byId('lanSyncLocalTarget').value;
        }
      }
      setLanTransferLocked(true);
      resolve(true);
    } else {
      closeAnimatedDialog(lanDialog);
      resolve(false);
    }
  }

  function setLanTransferLocked(locked) {
    lanTransferActive = locked;
    ['cancelLanSync', 'confirmLanSync', 'closeLanSync'].forEach(id => { byId(id).disabled = locked; });
    ['lanSyncSendProfile', 'lanSyncTargetProfile', 'lanSyncPeerProfile', 'lanSyncLocalTarget'].forEach(id => { const select = byId(id); if (select) select.disabled = locked; });
    byId('lanSyncSendModeGroup').querySelectorAll('[data-lan-send-mode]').forEach(choice => { choice.disabled = locked; });
    byId('lanSyncModeGroup').querySelectorAll('[data-lan-mode]').forEach(choice => { choice.disabled = locked; });
  }

  function lanCloseTransferDialog() {
    lanEndSteps();
    setLanTransferLocked(false);
    closeAnimatedDialog(lanDialog);
  }

  async function lanFinishTransfer() {
    // 让用户看得到「全部完成」的状态再收起对话框。
    await new Promise(resolve => setTimeout(resolve, 650));
    lanCloseTransferDialog();
  }

  // 传输步骤：按传入的键渲染列表，active/done/fail 推进状态，
  // note() 更新当前进行中步骤的说明（供进度事件调用）。
  function lanBeginSteps(keys) {
    const list = byId('lanSyncSteps');
    list.hidden = false;
    list.innerHTML = keys.map(key => `<li data-state="pending"><span class="lan-step-dot" aria-hidden="true"></span><span class="lan-step-copy"><b>${escapeHTML(lanText(key))}</b><small></small></span></li>`).join('');
    const items = [...list.children];
    let current = 0;
    const setItem = (index, state, note = '') => {
      const item = items[index];
      if (!item) return;
      item.dataset.state = state;
      item.querySelector('small').textContent = note;
    };
    const paint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 30)));
    lanSteps = {
      async active(index, note = '') {
        current = Math.max(current, index);
        for (let before = 0; before < index; before += 1) if (items[before]?.dataset.state === 'pending') setItem(before, 'done');
        setItem(index, 'active', note);
        // 先让界面绘制当前步骤，再进入下一批重量级工作。
        await paint();
      },
      note(text) { const item = items[current]; if (item) item.querySelector('small').textContent = text; },
      done(index, note = '') { setItem(index, 'done', note); },
      fail(note = '') { setItem(current, 'error', note); }
    };
    return lanSteps;
  }

  function lanEndSteps() {
    const list = byId('lanSyncSteps');
    list.hidden = true;
    list.innerHTML = '';
    lanSteps = null;
  }

  const lanProgressNote = payload => {
    const received = lanRawBytes(payload.received || 0);
    return payload.total ? lanText('progressLineTotal', received, lanRawBytes(payload.total)) : lanText('progressLine', received);
  };

  // Android 桥接的大档案分块读取：按块拼接后一次性解析。
  async function lanReadChunkedBundle(accepted) {
    let text = '';
    let offset = 0;
    for (;;) {
      const part = await lanBridge.readBundleChunk(accepted.requestId, offset);
      text += part.chunk;
      offset += part.chunk.length;
      if (part.done || !part.chunk) return JSON.parse(text);
    }
  }

  function applyLanLibrary(nextLibrary) {
    replaceLibrary(nextLibrary);
    if (!workspaceAdapter) return Promise.resolve();
    workspaceDirty = true;
    return queueWorkspaceSave(nextLibrary).catch(error => { reportWorkspaceSaveFailure(error); throw error; });
  }

  // 把收到的数据保存为一个全新的本地行记数据档案；switchOpen 时切换过去。
  async function lanCopyBundleAsProfile(bundle, baseName, switchOpen = true) {
    const snapshot = parsePortableDataFolderBundle(bundle);
    const profile = await saveSnapshotAsProfile(snapshot, baseName || profileText('newName'));
    if (switchOpen) await activateDataProfile(profile.id, { notify: false });
    lanProfilesChangedHook?.();
    return profile;
  }

  // 把数据写入指定档案：先备份该档案当前内容，再覆盖；若目标是当前档案
  // 则直接刷新工作区，否则写入对应存储位置。返回备份结果。
  async function lanWriteIntoProfile(target, bundle, steps, backupIndex, writeIndex) {
    const isActive = target.id === activeDataProfile()?.id;
    if (steps && backupIndex >= 0) await steps.active(backupIndex);
    const currentSnapshot = isActive ? library : await loadDataProfileSnapshot(target, false);
    const backup = await lanBridge.backupLocal(createPortableDataFolderBundle(currentSnapshot), target.name);
    if (steps && backupIndex >= 0) steps.done(backupIndex, lanText('backupDoneAt', backup.path));
    if (steps && writeIndex >= 0) await steps.active(writeIndex);
    const nextLibrary = parsePortableDataFolderBundle(bundle);
    if (isActive) {
      await applyLanLibrary(nextLibrary);
    } else {
      const adapter = await adapterForDataProfile(target, false);
      await adapter.save(nextLibrary);
      profileStats(target, nextLibrary);
      saveDataProfileRegistry();
      lanProfilesChangedHook?.();
    }
    if (steps && writeIndex >= 0) steps.done(writeIndex);
    return backup;
  }

  // 接收完成后自动刷新一遍：档案卡片与统计、工作区标识、对外元数据。
  function lanRefreshAfterReceive() {
    try { renderDataProfiles(); } catch { /* 忽略刷新失败 */ }
    try { updateWorkspaceUI(); } catch { /* 忽略刷新失败 */ }
    lanSyncUpdateMeta();
  }

  async function pullFromPeer(peer) {
    if (!lanBridge || lanBusy) return;
    lanBusy = true;
    try {
      const resolved = await lanResolvePeer(peer);
      if (!resolved) {
        setLanStatus(lanText('peerGone', peer.name || lanText('unknownDevice')), 'error');
        showSyncNotice(lanText('peerGone', peer.name || lanText('unknownDevice')), 'error');
        return;
      }
      if (!resolved.trusted) {
        setLanStatus(lanText('peerUntrusted'), 'error');
        showSyncNotice(lanText('peerUntrusted'), 'error');
        return;
      }
      const plan = { direction: 'pull', peer: resolved, peerProfiles: resolved.profiles || [] };
      if (!(await openLanConfirm(plan))) return;
      const steps = lanBeginSteps(plan.mode === 'copy' ? ['stepFetch', 'stepSaveProfile'] : ['stepFetch', 'stepBackup', 'stepWrite']);
      try {
        await steps.active(0);
        // 获取对方档案：首次连接可能因设备休眠短暂失败，自动重试一次。
        const bundle = await lanRetry(() => lanBridge.fetchProfileBundle(resolved.ip, resolved.port, resolved.session, plan.peerProfileId));
        steps.done(0);
        if (plan.mode === 'copy') {
          await steps.active(1);
          const profile = await lanCopyBundleAsProfile(bundle, plan.peerProfileName);
          steps.done(1, profile.name);
          setLanStatus(lanText('copyDone', profile.name), 'success');
          showSyncNotice(lanText('copyDone', profile.name));
        } else {
          const target = dataProfileById(plan.targetProfileId);
          if (!target) throw new Error(lanText('targetMissing'));
          const backup = await lanWriteIntoProfile(target, bundle, steps, 1, 2);
          setLanStatus(`${lanText('replaceDone', target.name)} ${lanText('backupDoneAt', backup.path)}`, 'success');
          showSyncNotice(lanText('replaceDone', target.name));
        }
        lanRefreshAfterReceive();
        await lanFinishTransfer();
      } catch (error) {
        lanSteps?.fail(error.message);
        setLanStatus(`${lanText('pullFail')}${error.message}`, 'error');
        await lanFinishTransfer();
      }
    } catch (error) {
      setLanStatus(`${lanText('pullFail')}${error.message}`, 'error');
    } finally {
      lanBusy = false;
    }
  }

  async function pushToPeer(peer) {
    if (!lanBridge || lanBusy) return;
    lanBusy = true;
    try {
      const resolved = await lanResolvePeer(peer);
      if (!resolved) {
        setLanStatus(lanText('peerGone', peer.name || lanText('unknownDevice')), 'error');
        showSyncNotice(lanText('peerGone', peer.name || lanText('unknownDevice')), 'error');
        return;
      }
      const plan = { direction: 'push', peer: resolved };
      if (!(await openLanConfirm(plan))) return;
      const steps = lanBeginSteps(['stepPrepare', 'stepRequest', 'stepTransfer']);
      try {
        await steps.active(0);
        const sendProfile = dataProfileById(plan.sendProfileId) || activeDataProfile();
        const { bundle, info } = await lanBuildSendBundle(sendProfile);
        steps.done(0);
        await steps.active(1);
        const status = await lanBridge.serviceStatus().catch(() => null);
        // 第一阶段：发送写入计划；对方开启「信任此局域网」时立即接受，
        // 否则等对方在界面上两步确认后才返回令牌。
        const token = await lanBridge.pushPlan(resolved.ip, resolved.port, resolved.session, {
          device: status?.device || 'Acta',
          icon: status?.icon || '',
          platform: status?.platform || '',
          profile: info.profile,
          mode: plan.sendMode,
          targetProfileId: plan.targetProfileId || '',
          targetProfileName: plan.targetProfileName || '',
          notes: info.notes,
          todos: info.todos,
          classifications: info.classifications
        });
        steps.done(1);
        await steps.active(2, lanText('waitingPeer'));
        // 第二阶段：传输数据档案，等对方备份并写入完成后返回。
        const applied = await lanBridge.pushData(resolved.ip, resolved.port, resolved.session, token, bundle);
        if (applied) {
          steps.done(2);
          setLanStatus(lanText('pushDone', resolved.name || lanText('unknownDevice')), 'success');
          showSyncNotice(lanText('pushDone', resolved.name || lanText('unknownDevice')));
        } else {
          steps.fail(lanText('applyFail'));
          setLanStatus(lanText('pushRefused', resolved.name || lanText('unknownDevice')), 'error');
          showSyncNotice(lanText('pushRefused', resolved.name || lanText('unknownDevice')), 'error');
        }
      } catch (error) {
        lanSteps?.fail(error.message);
        setLanStatus(`${lanText('pushFail')}${error.message}`, 'error');
        showSyncNotice(`${lanText('pushFail')}${error.message}`, 'error');
      }
      await lanFinishTransfer();
    } finally {
      lanBusy = false;
    }
  }

  // ===== 通知对话框：收到推送请求时先弹轻量通知，点击后再看详情 =====
  function openLanNotice(payload) {
    return new Promise(resolve => {
      lanNoticeResolve = resolve;
      const name = payload.from?.name || lanText('unknownDevice');
      byId('lanNoticeTitle').textContent = lanText('incomingTitle');
      byId('lanNoticeFrom').textContent = name;
      const action = payload.mode === 'copy' ? lanText('noticeCopyTarget') : lanText('modeReplaceTarget', payload.targetProfileName || lanText('unknownDevice'));
      byId('lanNoticeText').textContent = lanText('noticeBody', name, payload.profile || lanText('unknownDevice'), action);
      byId('lanNoticeReject').textContent = lanText('noticeReject');
      byId('lanNoticeDetailLabel').textContent = lanText('noticeDetail');
      openAnimatedDialog(lanNoticeDialog);
    });
  }

  function settleLanNotice(result) {
    if (!lanNoticeResolve) return;
    const resolve = lanNoticeResolve;
    lanNoticeResolve = null;
    closeAnimatedDialog(lanNoticeDialog);
    resolve(result);
  }

    byId('lanSyncGroup').hidden = !lanBridge;
    if (lanBridge) {
      const lanDiscoverableSetting = byId('lanDiscoverableSetting');
      const lanTrustSetting = byId('lanTrustSetting');
      lanDiscoverableSetting.checked = Boolean(uiSettings.lanDiscoverable);
      lanTrustLan = Boolean(uiSettings.lanTrustLan);
      lanTrustSetting.checked = lanTrustLan;
      byId('lanPeersHint').textContent = lanText('peersHint');
      // 本机身份设置：名称与图标可在服务运行中热更新（元数据刷新），
      // 端口改变需要重新绑定，运行中时显式重启服务。
      const lanDeviceNameInput = byId('lanDeviceName');
      const lanDeviceIconInput = byId('lanDeviceIcon');
      const lanPortInput = byId('lanPortSetting');
      lanDeviceNameInput.value = String(uiSettings.lanDeviceName || '');
      lanDeviceIconInput.value = String(uiSettings.lanDeviceIcon || '');
      lanPortInput.value = Number(uiSettings.lanPort) > 0 ? String(Number(uiSettings.lanPort)) : '';
      const lanIdentityChanged = async restart => {
        saveUISettings();
        if (restart && lanServiceRunning) {
          await lanStopService();
          await lanStartService();
          if (lanServiceRunning) setLanStatus(lanText('serviceOn'), 'success');
          return;
        }
        await lanSyncUpdateMeta();
        void lanRenderSelfIdentity();
      };
      lanDeviceNameInput.addEventListener('change', () => {
        uiSettings.lanDeviceName = lanDeviceNameInput.value;
        void lanIdentityChanged(false);
      });
      lanDeviceIconInput.addEventListener('change', () => {
        uiSettings.lanDeviceIcon = lanDeviceIconInput.value;
        void lanIdentityChanged(false);
      });
      lanPortInput.addEventListener('change', () => {
        const port = Math.floor(Number(lanPortInput.value) || 0);
        if (port !== 0 && (port < 1024 || port > 65535)) {
          setLanStatus(lanText('portInvalid'), 'error');
          lanPortInput.value = Number(uiSettings.lanPort) > 0 ? String(Number(uiSettings.lanPort)) : '';
          return;
        }
        uiSettings.lanPort = port;
        lanPortInput.value = port > 0 ? String(port) : '';
        void lanIdentityChanged(true);
      });
      updateLanStateUI();
    setLanStatus(lanText('serviceOff'), '');
    if (lanDiscoverableSetting.checked) {
      void lanStartService().then(() => { if (lanServiceRunning) setLanStatus(lanText('serviceOn'), 'success'); });
    }
    lanDiscoverableSetting.addEventListener('change', async () => {
      uiSettings.lanDiscoverable = lanDiscoverableSetting.checked;
      saveUISettings();
      if (lanDiscoverableSetting.checked) {
        await lanStartService();
        if (lanServiceRunning) setLanStatus(lanText('serviceOn'), 'success');
      } else {
        await lanStopService();
        setLanStatus(lanText('serviceOff'), '');
      }
    });
    lanTrustSetting.addEventListener('change', () => {
      lanTrustLan = lanTrustSetting.checked;
      uiSettings.lanTrustLan = lanTrustLan;
      saveUISettings();
      lanSyncUpdateMeta();
      setLanStatus(lanText(lanTrustLan ? 'trustOn' : 'trustOff'), lanTrustLan ? 'success' : '');
    });
    // —— 设备雷达（独立局域网同步页）：页面可见时持续扫描 ——
    let lanRadarVisible = false;
    let lanRadarScanTimer = null;
    const radarPanelActive = () => Boolean(lanPage?.open);
    const syncRadarScanning = () => {
      const wanted = lanRadarVisible && radarPanelActive();
      if (wanted && !lanRadarScanTimer) {
        void scanLanPeers();
        lanRadarScanTimer = setInterval(() => { void scanLanPeers(); }, 3200);
      } else if (!wanted && lanRadarScanTimer) {
        clearInterval(lanRadarScanTimer);
        lanRadarScanTimer = null;
      }
    };
    // 局域网同步页显隐钩子（页面打开 / 关闭时调用）。
    lanRadarVisibilityHook = visible => {
      lanRadarVisible = visible;
      if (visible) {
        updateLanStateUI();
        void lanRenderSelfIdentity();
      } else {
        closeLanPeerMenu();
      }
      syncRadarScanning();
    };
    // 独立页面：设置页的入口按钮、侧栏与移动端快捷按钮都从这里打开。
    function openLanSyncPage() {
      openAnimatedDialog(lanPage);
      lanRadarVisibilityHook?.(true);
    }
    function closeLanSyncPage() {
      lanRadarVisibilityHook?.(false);
      closeAnimatedDialog(lanPage);
    }
    // 网页桥：隐藏服务端专属的发现 / 端口 / 信任行，展示网页扫描入口。
    const webLanBridge = lanBridge === window.actaWebLan?.lanSync;
    lanPage.querySelectorAll('[data-server-lan-only]').forEach(el => { el.hidden = webLanBridge; });
    lanPage.querySelectorAll('[data-web-lan-only]').forEach(el => { el.hidden = !webLanBridge; });
    if (webLanBridge) {
      const storedScan = uiSettings.webLanScan || {};
      const prefixInput = byId('webLanScanPrefix');
      const portInput = byId('webLanScanPort');
      if (storedScan.prefix) prefixInput.value = storedScan.prefix;
      if (storedScan.port) portInput.value = String(storedScan.port);
      byId('webLanScanButton')?.addEventListener('click', async () => {
        const prefix = prefixInput.value.trim().replace(/\.$/, '');
        const port = Number(portInput.value);
        if (!/^\d{1,3}(\.\d{1,3}){2}$/.test(prefix) || !(port >= 1024 && port <= 65535)) {
          setLanStatus('请输入有效的网段前缀（如 192.168.1）与端口（1024–65535）。', 'error');
          return;
        }
        uiSettings.webLanScan = { prefix, port };
        saveUISettings();
        window.actaWebLan.scanConfig.prefix = prefix;
        window.actaWebLan.scanConfig.port = port;
        await scanLanPeers();
      });
    }
    lanPageOpen = openLanSyncPage;
    byId('openLanSyncPage')?.addEventListener('click', () => openLanSyncPage());
    byId('closeLanSyncPage')?.addEventListener('click', () => closeLanSyncPage());
    lanPage.addEventListener('cancel', event => {
      event.preventDefault();
      closeLanSyncPage();
    });
    // 兜底：通过背景双击等路径直接关闭时也停止雷达扫描与气泡菜单。
    lanPage.addEventListener('close', () => lanRadarVisibilityHook?.(false));
    // 气泡点击弹出操作菜单；点击空白处收起。
    byId('lanRadarStage').addEventListener('click', event => {
      const bubble = event.target.closest('.lan-peer-bubble');
      if (!bubble) {
        closeLanPeerMenu();
        return;
      }
      const wrapper = bubble.closest('.lan-radar-peer');
      const peer = lanPeers.find(entry => entry.session === wrapper?.dataset.session);
      if (!peer) return;
      if (lanRadarMenuPeer?.session === peer.session) {
        closeLanPeerMenu();
        return;
      }
      openLanPeerMenu(peer, wrapper);
    });

    // —— 同步自动化：模块化条目（触发器 + 步骤序列）——
    // 步骤即命令：自动备份 / 冲突检查 / 发送到设备 / 从设备导入，自由增删
    // 排序。执行复用手动传输的同一套桥接与写入路径；自动化运行时手动传输
    // 被锁定（lanBusy），手动传输进行中时自动化让位，双方不会互相穿插。
    const LAN_STEP_ICONS = { backup: 'i-copy', conflict: 'i-undo', push: 'i-upload', pull: 'i-download' };
    const lanAutomationListNode = byId('lanAutomationList');
    const lanAutomations = () => (Array.isArray(uiSettings.lanAutomations) ? uiSettings.lanAutomations : []);
    const lanAutomationRecords = () => (uiSettings.lanAutomationRuns && typeof uiSettings.lanAutomationRuns === 'object' ? uiSettings.lanAutomationRuns : {});
    let lanAutomationEditingId = '';
    let lanAutomationDraft = null;
    let lanAutomationRunning = false;
    let lanAutomationSeen = new Set();
    const lanAutomationCooldown = new Map();
    const LAN_AUTOMATION_COOLDOWN_MS = 10 * 60 * 1000;
    const lanPeerKey = peer => `${peer?.name || ''}|${peer?.ip || ''}`;

    const lanSaveAutomations = () => {
      uiSettings.lanAutomations = lanAutomations();
      saveUISettings();
    };
    const lanRecordRun = (entry, patch = {}) => {
      const runs = lanAutomationRecords();
      const previous = runs[entry.id] || {};
      // count 只由「运行结束」的记录递增；步骤内部的记录沿用已有计数。
      const bump = Number(patch.count) || 0;
      runs[entry.id] = { ...previous, ...patch, at: new Date().toISOString(), count: (Number(previous.count) || 0) + bump };
      uiSettings.lanAutomationRuns = runs;
      saveUISettings();
    };
    const lanStepSummary = step => {
      if (step.type === 'backup') return lanText('autoBackupSummary', dataProfileById(step.profileId)?.name || lanText('autoCurrentProfile'));
      if (step.type === 'conflict') return lanText('autoConflictSummary');
      const source = dataProfileById(step.profileId)?.name || lanText('autoCurrentProfile');
      if (step.type === 'push') return step.mode === 'copy' ? lanText('autoPushCopySummary', source) : lanText('autoPushReplaceSummary', source);
      return step.mode === 'copy' ? lanText('autoPullCopySummary') : lanText('autoPullReplaceSummary');
    };
    const lanTriggerSummary = entry => {
      const trigger = entry.trigger || {};
      if (trigger.type === 'interval') return lanText('autoTriggerInterval', trigger.minutes || 15);
      if (trigger.type === 'manual') return lanText('autoTriggerManual');
      return trigger.pattern ? lanText('autoTriggerDevicePattern', trigger.pattern) : lanText('autoTriggerDevice');
    };
    const lanTriggerMatches = (entry, peer) => {
      const pattern = String(entry.trigger?.pattern || '').trim();
      return !pattern || (peer.name || '').includes(pattern);
    };
    const lanAutomationScanDue = () => lanServiceRunning && lanAutomations().some(entry => entry.enabled && entry.trigger?.type !== 'manual');

    // —— 执行 ——
    async function lanRunAutomation(entry, peer) {
      if (!lanBridge || !entry?.steps?.length) return;
      if (lanBusy || lanTransferActive || lanAutomationRunning || lanIncomingActive || lanDataBusy) {
        const message = lanText('autoBusy', entry.name);
        setLanStatus(message, 'error');
        showSyncNotice(message, 'error');
        return;
      }
      lanAutomationRunning = true;
      lanBusy = true;
      const notice = message => showSyncNotice(`${entry.name} ${message}`);
      try {
        const resolved = peer ? await lanResolvePeer(peer) : null;
        if (!resolved) throw { message: lanText('autoPeerGone', peer?.name || lanText('unknownDevice')) };
        for (let index = 0; index < entry.steps.length; index += 1) {
          const step = entry.steps[index];
          if (step.type === 'backup') {
            const profile = dataProfileById(step.profileId) || activeDataProfile();
            if (!profile) continue;
            const snapshot = profile.id === activeDataProfile()?.id ? library : await loadDataProfileSnapshot(profile, false);
            const backup = await lanBridge.backupLocal(createPortableDataFolderBundle(snapshot), profile.name);
            notice(lanText('autoBackupDone', profile.name) + (backup?.path ? ` ${backup.path}` : ''));
          } else if (step.type === 'conflict') {
            // 冲突检查作用于其后第一个收发步骤的覆盖目标：目标规模与上次
            // 自动化成功写入的记录不一致，说明对方（或本机）又有改动，
            // 覆盖可能丢数据——取消整个条目并报告，宁可不同步。
            const next = entry.steps.slice(index + 1).find(candidate => candidate.type === 'push' || candidate.type === 'pull');
            if (!next || next.mode === 'copy') continue;
            const record = lanAutomationRecords()[entry.id];
            if (!record?.sent || record.peerKey !== lanPeerKey(resolved)) continue;
            let target;
            if (next.type === 'push') {
              const sourceName = dataProfileById(next.profileId)?.name || activeDataProfile()?.name;
              target = (resolved.profiles || []).find(candidate => candidate.name === sourceName);
            } else {
              const local = dataProfileById(next.targetProfileId) || activeDataProfile();
              target = local ? { name: local.name, notes: profileStats(local).notes, todos: profileStats(local).todos } : null;
            }
            if (target && (Number(target.notes) !== Number(record.sent.notes) || Number(target.todos) !== Number(record.sent.todos))) {
              throw { conflict: true, message: lanText('autoConflictFound', target.name || lanText('unknownDevice')) };
            }
          } else if (step.type === 'push') {
            const sendProfile = dataProfileById(step.profileId) || activeDataProfile();
            if (!sendProfile) throw { message: lanText('targetMissing') };
            const mode = step.mode === 'copy' ? 'copy' : 'replace';
            const { bundle, info } = await lanBuildSendBundle(sendProfile);
            const sameName = (resolved.profiles || []).find(candidate => candidate.name === sendProfile.name);
            if (mode === 'replace' && !sameName) throw { message: lanText('autoPushTargetMissing', sendProfile.name) };
            const status = await lanBridge.serviceStatus().catch(() => null);
            const token = await lanBridge.pushPlan(resolved.ip, resolved.port, resolved.session, {
              device: status?.device || 'Acta',
              icon: status?.icon || '',
              platform: status?.platform || '',
              profile: info.profile,
              mode,
              targetProfileId: mode === 'replace' ? sameName.id : '',
              targetProfileName: mode === 'replace' ? sameName.name : '',
              notes: info.notes,
              todos: info.todos,
              classifications: info.classifications
            });
            const applied = await lanBridge.pushData(resolved.ip, resolved.port, resolved.session, token, bundle);
            if (!applied) throw { message: lanText('pushRefused', resolved.name || lanText('unknownDevice')) };
            notice(lanText('pushDone', resolved.name || lanText('unknownDevice')));
            lanRecordRun(entry, { result: 'ok', peerKey: lanPeerKey(resolved), peerName: resolved.name || '', sent: { notes: info.notes, todos: info.todos }, message: lanText('pushDone', resolved.name || '') });
          } else if (step.type === 'pull') {
            if (!resolved.trusted) throw { message: lanText('peerUntrusted') };
            const mode = step.mode === 'copy' ? 'copy' : 'replace';
            const localName = activeDataProfile()?.name || '';
            const peerProfile = (resolved.profiles || []).find(candidate => candidate.name === localName) || (resolved.profiles || [])[0];
            if (!peerProfile) throw { message: lanText('autoPullNothing') };
            const bundle = await lanRetry(() => lanBridge.fetchProfileBundle(resolved.ip, resolved.port, resolved.session, peerProfile.id));
            if (mode === 'copy') {
              const profile = await lanCopyBundleAsProfile(bundle, peerProfile.name, false);
              notice(lanText('copyDone', profile.name));
            } else {
              const target = activeDataProfile();
              if (!target) throw { message: lanText('targetMissing') };
              const backup = await lanWriteIntoProfile(target, bundle, null, -1, -1);
              notice(`${lanText('replaceDone', target.name)} ${lanText('backupDoneAt', backup.path)}`);
            }
            lanRecordRun(entry, { result: 'ok', peerKey: lanPeerKey(resolved), peerName: resolved.name || '', sent: { notes: peerProfile.notes || 0, todos: peerProfile.todos || 0 }, message: lanText('pullDone', resolved.name || '') });
          }
        }
        setLanStatus(lanText('autoRunDone', entry.name), 'success');
        showSyncNotice(lanText('autoRunDone', entry.name), 'success');
      } catch (error) {
        const detail = error?.conflict ? error.message : `${lanText('autoRunFail', entry.name)}${error?.message || error}`;
        setLanStatus(detail, 'error');
        showSyncNotice(detail, 'error');
        lanRecordRun(entry, { result: error?.conflict ? 'conflict' : 'fail', message: error?.message ? String(error.message) : String(error) });
      } finally {
        lanAutomationRunning = false;
        lanBusy = false;
        // 运行次数在这里统一 +1：无论成功、失败还是冲突，跑过一次就算一次。
        lanRecordRun(entry, { count: 1 });
        lanRenderAutomations();
      }
    }

    // —— 触发器评估：扫描结果落地后调用 ——
    // 设备在扫描间抖动（掉线又上线）时按条目+设备做 10 分钟冷却，
    // 避免同一条目对同一设备反复执行。
    function lanEvaluateAutomations() {
      if (!lanServiceRunning || lanAutomationRunning || lanBusy) return;
      const now = Date.now();
      const presentKeys = new Set(lanPeers.map(lanPeerKey));
      lanAutomations().forEach(entry => {
        if (!entry.enabled) return;
        const trigger = entry.trigger || {};
        if (trigger.type === 'interval') {
          const minutes = Math.max(Number(trigger.minutes) || 15, 1);
          const last = Date.parse(entry.lastRunAt || '') || 0;
          if (now - last < minutes * 60000) return;
          const peer = lanPeers.find(candidate => lanTriggerMatches(entry, candidate));
          if (peer) void lanRunAutomation(entry, peer);
          return;
        }
        if (trigger.type === 'manual') return;
        // device-found：本轮新出现的设备。
        lanPeers.forEach(peer => {
          const key = lanPeerKey(peer);
          if (presentKeys.has(key) && lanAutomationSeen.has(key)) return;
          if (lanAutomationSeen.has(key)) return;
          if (!lanTriggerMatches(entry, peer)) return;
          const cooldownKey = `${entry.id}::${key}`;
          if (now - (lanAutomationCooldown.get(cooldownKey) || 0) < LAN_AUTOMATION_COOLDOWN_MS) return;
          lanAutomationCooldown.set(cooldownKey, now);
          void lanRunAutomation(entry, peer);
        });
      });
      lanAutomationSeen = presentKeys;
    }

    // —— 卡片与编辑器 ——
    const lanAutomationMetaButton = (label, icon) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'settings-button secondary';
      button.innerHTML = `<svg><use href="#${icon}"/></svg><span>${escapeHTML(label)}</span>`;
      return button;
    };
    const lanBuildAutomationCard = entry => {
      const card = document.createElement('div');
      card.className = 'lan-automation-card';
      card.dataset.automationId = entry.id;
      const head = document.createElement('div');
      head.className = 'settings-row';
      const copy = document.createElement('span');
      const stepsSummary = entry.steps.map(lanStepSummary).join(lanText('autoSummaryJoin')) || lanText('autoNoSteps');
      copy.innerHTML = `<b>${escapeHTML(entry.name || lanText('autoNewName'))}</b><small>${escapeHTML(lanTriggerSummary(entry))}${escapeHTML(lanText('autoSummaryJoin'))}${escapeHTML(stepsSummary)}</small>`;
      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = entry.enabled !== false;
      toggle.setAttribute('aria-label', lanText('autoEnabledLabel'));
      toggle.addEventListener('change', () => {
        entry.enabled = toggle.checked;
        lanSaveAutomations();
      });
      head.append(copy, toggle);
      const last = document.createElement('p');
      last.className = 'lan-automation-last';
      // 运行记录是唯一事实来源（次数 / 时间 / 结果都在 record 上）。
      const record = lanAutomationRecords()[entry.id] || {};
      const resultText = record.message ? ` ${record.message}` : '';
      last.textContent = record.count
        ? `${lanText('autoRunCount', record.count)} ${lanText('autoLastRun', record.at ? formatDateTimeSeconds(record.at) : '—')}${resultText}`
        : lanText('autoNeverRun');
      const actions = document.createElement('div');
      actions.className = 'lan-automation-actions';
      const runButton = lanAutomationMetaButton(lanText('autoRun'), 'i-lightning');
      runButton.addEventListener('click', () => {
        const peer = lanPeers.find(candidate => lanTriggerMatches(entry, candidate));
        if (!peer) {
          const message = lanText('autoNoPeer', entry.name);
          setLanStatus(message, 'error');
          showSyncNotice(message, 'error');
          return;
        }
        void lanRunAutomation(entry, peer);
      });
      const editButton = lanAutomationMetaButton(lanText('autoEdit'), 'i-edit');
      editButton.addEventListener('click', () => {
        lanAutomationEditingId = entry.id;
        lanAutomationDraft = JSON.parse(JSON.stringify(entry));
        lanRenderAutomations();
      });
      const deleteButton = lanAutomationMetaButton(lanText('autoDelete'), 'i-trash');
      deleteButton.addEventListener('click', () => {
        if (!window.confirm(lanText('autoConfirmDelete', entry.name || lanText('autoNewName')))) return;
        const list = lanAutomations();
        list.splice(list.findIndex(candidate => candidate.id === entry.id), 1);
        lanSaveAutomations();
        lanRenderAutomations();
      });
      actions.append(runButton, editButton, deleteButton);
      card.append(head, last, actions);
      return card;
    };

    const lanBuildAutomationEditor = draft => {
      const card = document.createElement('div');
      card.className = 'lan-automation-card';
      const nameRow = document.createElement('label');
      nameRow.className = 'settings-row';
      nameRow.innerHTML = `<span><b>${escapeHTML(lanText('autoNameLabel'))}</b></span>`;
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.maxLength = 40;
      nameInput.value = draft.name || '';
      nameInput.addEventListener('change', () => { draft.name = nameInput.value; });
      nameRow.appendChild(nameInput);
      const triggerRow = document.createElement('label');
      triggerRow.className = 'settings-row';
      triggerRow.innerHTML = `<span><b>${escapeHTML(lanText('autoTriggerLabel'))}</b><small>${escapeHTML(lanText('autoTriggerHint'))}</small></span>`;
      const triggerSelect = document.createElement('select');
      [['device-found', 'autoTriggerDevice'], ['interval', 'autoTriggerIntervalLabel'], ['manual', 'autoTriggerManual']].forEach(([value, key]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = lanText(key);
        triggerSelect.appendChild(option);
      });
      triggerSelect.value = draft.trigger?.type || 'device-found';
      triggerRow.appendChild(triggerSelect);
      const patternRow = document.createElement('label');
      patternRow.className = 'settings-row';
      patternRow.innerHTML = `<span><b>${escapeHTML(lanText('autoTriggerPatternLabel'))}</b><small>${escapeHTML(lanText('autoTriggerPatternHint'))}</small></span>`;
      const patternInput = document.createElement('input');
      patternInput.type = 'text';
      patternInput.maxLength = 40;
      patternInput.value = draft.trigger?.pattern || '';
      patternInput.addEventListener('change', () => { draft.trigger.pattern = patternInput.value; });
      patternRow.appendChild(patternInput);
      const intervalRow = document.createElement('label');
      intervalRow.className = 'settings-row';
      intervalRow.innerHTML = `<span><b>${escapeHTML(lanText('autoTriggerIntervalLabel'))}</b><small>${escapeHTML(lanText('autoTriggerIntervalHint'))}</small></span>`;
      const intervalSelect = document.createElement('select');
      [5, 15, 30, 60].forEach(minutes => {
        const option = document.createElement('option');
        option.value = String(minutes);
        option.textContent = lanText('autoTriggerInterval', minutes);
        intervalSelect.appendChild(option);
      });
      intervalSelect.value = String(draft.trigger?.minutes || 15);
      intervalSelect.addEventListener('change', () => { draft.trigger.minutes = Number(intervalSelect.value); });
      intervalRow.appendChild(intervalSelect);
      const syncTriggerRows = () => {
        patternRow.hidden = triggerSelect.value !== 'device-found';
        intervalRow.hidden = triggerSelect.value !== 'interval';
      };
      triggerSelect.addEventListener('change', () => {
        draft.trigger.type = triggerSelect.value;
        syncTriggerRows();
      });
      const stepsBox = document.createElement('div');
      stepsBox.className = 'lan-automation-steps';
      const renderSteps = () => {
        stepsBox.innerHTML = '';
        draft.steps.forEach((step, index) => {
          const row = document.createElement('div');
          row.className = 'lan-automation-step';
          const tag = document.createElement('span');
          tag.className = 'lan-automation-step-tag';
          tag.textContent = String(index + 1);
          const body = document.createElement('span');
          body.className = 'lan-automation-step-body';
          const title = document.createElement('b');
          title.textContent = lanText(step.type === 'backup' ? 'autoStepBackup' : step.type === 'conflict' ? 'autoStepConflict' : step.type === 'push' ? 'autoStepPush' : 'autoStepPull');
          body.appendChild(title);
          const profileOptions = [{ id: '', name: lanText('autoCurrentProfile') }, ...lanProfilesMeta()];
          if (step.type === 'backup' || step.type === 'push') {
            const summary = document.createElement('small');
            summary.textContent = lanStepSummary(step);
            body.appendChild(summary);
            const profileSelect = document.createElement('select');
            profileOptions.forEach(optionMeta => {
              const option = document.createElement('option');
              option.value = optionMeta.id;
              option.textContent = optionMeta.name;
              profileSelect.appendChild(option);
            });
            profileSelect.value = step.profileId || '';
            profileSelect.addEventListener('change', () => { step.profileId = profileSelect.value; summary.textContent = lanStepSummary(step); });
            body.appendChild(profileSelect);
          }
          if (step.type === 'push' || step.type === 'pull') {
            const modeSelect = document.createElement('select');
            [['replace', step.type === 'push' ? 'autoPushReplaceShort' : 'autoPullReplaceShort'], ['copy', step.type === 'push' ? 'autoPushCopyShort' : 'autoPullCopyShort']].forEach(([value, key]) => {
              const option = document.createElement('option');
              option.value = value;
              option.textContent = lanText(key);
              modeSelect.appendChild(option);
            });
            modeSelect.value = step.mode === 'copy' ? 'copy' : 'replace';
            modeSelect.addEventListener('change', () => {
              step.mode = modeSelect.value;
              body.querySelector('small')?.remove?.();
              const summary = document.createElement('small');
              summary.textContent = lanStepSummary(step);
              body.insertBefore(summary, modeSelect);
            });
            body.appendChild(modeSelect);
          }
          if (step.type === 'conflict') {
            const summary = document.createElement('small');
            summary.textContent = lanStepSummary(step);
            body.appendChild(summary);
          }
          const tools = document.createElement('span');
          tools.className = 'lan-automation-step-tools';
          const upButton = document.createElement('button');
          upButton.type = 'button';
          upButton.title = lanText('autoMoveUp');
          upButton.disabled = index === 0;
          upButton.innerHTML = '<svg style="transform:rotate(-90deg)"><use href="#i-chevron"/></svg>';
          upButton.addEventListener('click', () => {
            draft.steps.splice(index - 1, 0, draft.steps.splice(index, 1)[0]);
            renderSteps();
          });
          const downButton = document.createElement('button');
          downButton.type = 'button';
          downButton.title = lanText('autoMoveDown');
          downButton.disabled = index === draft.steps.length - 1;
          downButton.innerHTML = '<svg style="transform:rotate(90deg)"><use href="#i-chevron"/></svg>';
          downButton.addEventListener('click', () => {
            draft.steps.splice(index + 1, 0, draft.steps.splice(index, 1)[0]);
            renderSteps();
          });
          const removeButton = document.createElement('button');
          removeButton.type = 'button';
          removeButton.title = lanText('autoDelete');
          removeButton.innerHTML = '<svg><use href="#i-close"/></svg>';
          removeButton.addEventListener('click', () => {
            draft.steps.splice(index, 1);
            renderSteps();
          });
          tools.append(upButton, downButton, removeButton);
          row.append(tag, body, tools);
          stepsBox.appendChild(row);
        });
      };
      renderSteps();
      const addRow = document.createElement('label');
      addRow.className = 'settings-row';
      addRow.innerHTML = `<span><b>${escapeHTML(lanText('autoAddStep'))}</b></span>`;
      const addSelect = document.createElement('select');
      [['', 'autoAddStepPlaceholder'], ['backup', 'autoStepBackup'], ['conflict', 'autoStepConflict'], ['push', 'autoStepPush'], ['pull', 'autoStepPull']].forEach(([value, key]) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = lanText(key);
        addSelect.appendChild(option);
      });
      addSelect.addEventListener('change', () => {
        if (!addSelect.value) return;
        if (addSelect.value === 'backup') draft.steps.push({ type: 'backup', profileId: '' });
        else if (addSelect.value === 'conflict') draft.steps.push({ type: 'conflict' });
        else if (addSelect.value === 'push') draft.steps.push({ type: 'push', profileId: '', mode: 'replace' });
        else draft.steps.push({ type: 'pull', mode: 'replace' });
        addSelect.value = '';
        renderSteps();
      });
      addRow.appendChild(addSelect);
      const actions = document.createElement('div');
      actions.className = 'lan-automation-actions';
      const saveButton = lanAutomationMetaButton(lanText('autoSave'), 'i-check');
      saveButton.classList.remove('secondary');
      saveButton.addEventListener('click', () => {
        const list = lanAutomations();
        const index = list.findIndex(candidate => candidate.id === draft.id);
        if (index >= 0) list[index] = JSON.parse(JSON.stringify(draft));
        lanAutomationEditingId = '';
        lanAutomationDraft = null;
        lanSaveAutomations();
        lanRenderAutomations();
      });
      const cancelButton = lanAutomationMetaButton(lanText('autoCancel'), 'i-close');
      cancelButton.addEventListener('click', () => {
        lanAutomationEditingId = '';
        lanAutomationDraft = null;
        lanRenderAutomations();
      });
      actions.append(saveButton, cancelButton);
      card.append(nameRow, triggerRow, patternRow, intervalRow, stepsBox, addRow, actions);
      syncTriggerRows();
      return card;
    };

    function lanRenderAutomations() {
      if (!lanAutomationListNode) return;
      const entries = lanAutomations();
      if (!entries.length && !lanAutomationEditingId) {
        lanAutomationListNode.innerHTML = `<p class="lan-automation-empty">${escapeHTML(lanText('autoEmpty'))}</p>`;
        return;
      }
      lanAutomationListNode.innerHTML = '';
      entries.forEach(entry => {
        lanAutomationListNode.appendChild(entry.id === lanAutomationEditingId && lanAutomationDraft
          ? lanBuildAutomationEditor(lanAutomationDraft)
          : lanBuildAutomationCard(entry));
      });
    }
    byId('lanAutomationAdd')?.addEventListener('click', () => {
      const entry = {
        id: uid(),
        name: lanText('autoNewName'),
        enabled: true,
        trigger: { type: 'device-found', pattern: '', minutes: 15 },
        steps: [{ type: 'backup', profileId: '' }, { type: 'push', profileId: '', mode: 'replace' }],
        lastRunAt: '',
        lastResult: null
      };
      lanAutomations().push(entry);
      lanSaveAutomations();
      lanAutomationEditingId = entry.id;
      lanAutomationDraft = JSON.parse(JSON.stringify(entry));
      lanRenderAutomations();
      lanAutomationListNode?.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    lanAutomationRenderHook = () => lanRenderAutomations();
    lanAutomationEvaluator = () => lanEvaluateAutomations();
    // 后台扫描循环：雷达可见时跟手（3.2s 一轮）；不可见时只为自动化保活
    //（约 16s 一轮），服务未开启时不做任何扫描。
    let lanScanTick = 0;
    setInterval(() => {
      if (!lanServiceRunning) return;
      lanScanTick += 1;
      if (lanRadarVisible && radarPanelActive()) {
        void scanLanPeers();
        return;
      }
      if (lanAutomationScanDue() && lanScanTick % 5 === 0) void scanLanPeers();
    }, 3200);
    lanRenderAutomations();
    // 对话框控件：选择与模式变化即时重算展示。
    const lanDialogRefresh = () => lanRefreshDialog(lanConfirmPlan);
    byId('lanSyncSendProfile').addEventListener('change', lanDialogRefresh);
    byId('lanSyncTargetProfile').addEventListener('change', lanDialogRefresh);
    byId('lanSyncPeerProfile').addEventListener('change', lanDialogRefresh);
    byId('lanSyncLocalTarget').addEventListener('change', lanDialogRefresh);
    byId('lanSyncSendModeGroup').addEventListener('click', event => {
      const choice = event.target.closest('[data-lan-send-mode]');
      if (!choice || lanTransferActive || choice.dataset.lanSendMode === lanSendMode) return;
      lanSendMode = choice.dataset.lanSendMode;
      syncLanModeButtons();
      lanDialogRefresh();
    });
    byId('lanSyncModeGroup').addEventListener('click', event => {
      const choice = event.target.closest('[data-lan-mode]');
      if (!choice || lanTransferActive || choice.dataset.lanMode === lanConfirmMode) return;
      lanConfirmMode = choice.dataset.lanMode;
      syncLanModeButtons();
      lanDialogRefresh();
    });
    byId('confirmLanSync').addEventListener('click', () => { if (!lanTransferActive) settleLanConfirm(true); });
    byId('cancelLanSync').addEventListener('click', () => { if (!lanTransferActive) settleLanConfirm(false); });
    byId('closeLanSync').addEventListener('click', () => { if (!lanTransferActive) settleLanConfirm(false); });
    // 传输进行中不允许关闭对话框：半途关闭会让接收流程停在半写入状态。
    lanDialog.addEventListener('cancel', event => { event.preventDefault(); if (!lanTransferActive) settleLanConfirm(false); });
    // 弹出窗口不因点击空白处而关闭（设计约定）：传输确认必须由用户明确选择。

    // 通知对话框：查看详情 → 打开完整确认窗口；拒绝或关闭 → 拒绝请求。
    byId('lanNoticeDetail').addEventListener('click', () => settleLanNotice('detail'));
    byId('lanNoticeReject').addEventListener('click', () => settleLanNotice('reject'));
    lanNoticeDialog.addEventListener('cancel', event => { event.preventDefault(); settleLanNotice('reject'); });
    // 弹出窗口不因点击空白处而关闭（设计约定）。

    // 传输进度：原生层在分块收发数据时发出进度事件，这里更新当前步骤说明。
    lanEvents.onLanProgress?.(event => {
      const payload = event.payload || {};
      if (lanSteps) lanSteps.note(lanProgressNote(payload));
    });

    // 会话验证失败（常见于对方的设备列表已过期）：全局提示，10 秒节流。
    lanEvents.onLanRejected?.(() => {
      const now = Date.now();
      if (now - lanRejectedToastAt < 10000) return;
      lanRejectedToastAt = now;
      showSyncNotice(lanText('rejectToast'), 'error');
      setLanStatus(lanText('rejectToast'), 'error');
    });

    // 对方读取本机档案（信任网络）：按需加载并打包最新内容。
    lanEvents.onLanFetch?.(async event => {
      const payload = event.payload || {};
      try {
        const profile = dataProfileById(payload.profileId);
        if (!profile) throw new Error('profile missing');
        const snapshot = await loadDataProfileSnapshot(profile, false);
        const bundle = createPortableDataFolderBundle(snapshot);
        await lanBridge.provideBundle(payload.requestId, { ok: true, bundle });
        showSyncNotice(lanText('fetchedNotice', profile.name), 'info');
      } catch (error) {
        await lanBridge.provideBundle(payload.requestId, { ok: false, error: error.message }).catch(() => {});
      }
    });

    // 第一阶段：收到推送写入计划。信任网络由原生层直接接受（auto=true），
    // 不需要界面；否则先弹通知，用户点击查看详情并确认后才接受。
    lanEvents.onLanIncoming?.(async event => {
      const payload = event.payload || {};
      if (payload.auto) return;
      if (lanBusy || lanIncomingActive || lanDataBusy || lanDataExpected) {
        await lanBridge.decideIncoming(false).catch(() => {});
        const name = payload.from?.name || lanText('unknownDevice');
        setLanStatus(lanText('busyRefused', name), 'error');
        showSyncNotice(lanText('busyRefused', name), 'error');
        return;
      }
      lanIncomingActive = true;
      try {
        const choice = await openLanNotice(payload);
        if (choice !== 'detail') {
          await lanBridge.decideIncoming(false).catch(() => {});
          return;
        }
        const plan = { direction: 'incoming', from: payload.from || {}, payload, remote: { profile: payload.profile, platform: payload.from?.platform, notes: payload.notes, todos: payload.todos, classifications: payload.classifications } };
        const confirmed = await openLanConfirm(plan);
        if (!confirmed) {
          await lanBridge.decideIncoming(false).catch(() => {});
          return;
        }
        if (payload.mode === 'replace' && !dataProfileById(payload.targetProfileId)) {
          throw new Error(lanText('targetMissing'));
        }
        // 已确认：立即向发送端应答第一阶段，发送端才会继续传输数据；
        // 对话框保持打开并显示步骤，等数据阶段推进。
        await lanBridge.decideIncoming(true);
        lanDataExpected = true;
        clearTimeout(lanDataExpectTimer);
        lanDataExpectTimer = setTimeout(() => { lanDataExpected = false; }, 300000);
        lanActiveReceiver = {
          plan: payload,
          steps: lanBeginSteps(payload.mode === 'copy' ? ['stepReceive', 'stepSaveProfile'] : ['stepReceive', 'stepBackup', 'stepWrite'])
        };
        setLanStatus(lanText('waitingPeer'), 'info');
      } catch (error) {
        await lanBridge.decideIncoming(false).catch(() => {});
        setLanStatus(`${lanText('incomingFail')}${error.message}`, 'error');
        showSyncNotice(`${lanText('incomingFail')}${error.message}`, 'error');
      }
      lanIncomingActive = false;
    });

    // 第二阶段：数据到位。信任网络无对话框，直接自动应用；非信任网络由
    // 已确认的对话框推进步骤。备份与写入全部完成后才通知对方成功。
    lanEvents.onLanData?.(async event => {
      const payload = event.payload || {};
      if (lanDataBusy) {
        await lanBridge.rejectIncoming().catch(() => {});
        return;
      }
      lanDataBusy = true;
      const steps = lanActiveReceiver?.steps || null;
      try {
        if (!steps) showSyncNotice(lanText('trustedAutoNotice', payload.from?.name || lanText('unknownDevice')), 'working', true);
        if (steps) await steps.active(0);
        const accepted = await lanBridge.acceptIncoming();
        const bundle = accepted && accepted.mode === 'chunked' ? await lanReadChunkedBundle(accepted) : accepted;
        if (steps) steps.done(0);
        let message;
        if (payload.mode === 'copy') {
          if (steps) await steps.active(1);
          const profile = await lanCopyBundleAsProfile(bundle, payload.profile, false);
          if (steps) steps.done(1, profile.name);
          message = lanText('copyDone', profile.name);
        } else {
          const target = dataProfileById(payload.targetProfileId);
          if (!target) throw new Error(lanText('targetMissing'));
          const backup = await lanWriteIntoProfile(target, bundle, steps, 1, 2);
          message = `${lanText('replaceDone', target.name)} ${lanText('backupDoneAt', backup.path)}`;
        }
        await lanBridge.confirmIncoming();
        lanRefreshAfterReceive();
        if (steps) await lanFinishTransfer();
        setLanStatus(message, 'success');
        showSyncNotice(message);
      } catch (error) {
        await lanBridge.rejectIncoming().catch(() => {});
        if (steps) {
          lanSteps?.fail(error.message);
          await lanFinishTransfer();
        }
        setLanStatus(`${lanText('applyFail')}${error.message}`, 'error');
        showSyncNotice(`${lanText('applyFail')}${error.message}`, 'error');
      } finally {
        lanDataBusy = false;
        lanDataExpected = false;
        clearTimeout(lanDataExpectTimer);
        lanActiveReceiver = null;
        lanIncomingActive = false;
      }
    });
  }
  // ===== Acta 局域网同步结束 =====

  // 关联窗口里的已关联行是编辑器摘要的镜像（克隆）：行随编辑器重建整批
  // 换新，逐个绑定会在下一次重建后重复，因此窗口内统一委派一次点击。
  function onRelationWindowClick(event) {
    const row = event.target.closest?.('.linked-row');
    if (!row) return;
    const item = getItem();
    const linked = item && library.items.find(entry => entry.id === row.dataset.linkedId);
    if (!linked) return;
    if (event.target.closest('.remove-item-link')) {
      unlinkItems(item, linked);
      renderEditor();
      renderList();
      showToast(t('unlinked'));
      return;
    }
    if (event.target.closest('.open-linked-item')) {
      // 打开另一条内容前先关窗：窗口跟着编辑器，切到别的条目还留着会让人
      // 以为是新条目的关联。
      const current = document.body.querySelector(':scope > .relation-dialog');
      if (current?.open) closeAnimatedDialog(current);
      openItem(linked.id);
    }
  }

  function enhanceRelationEditor() {
    const pane = byId('editorPane');
    const article = pane?.querySelector('[data-editor-id]');
    if (!article) {
      // 编辑器回到空态（条目被删 / 移入回收站）：窗口不属于任何条目，
      // 关掉而不是留着一份过期内容。
      const stale = document.body.querySelector(':scope > .relation-dialog');
      if (stale?.open) closeAnimatedDialog(stale);
      return;
    }
    if (article.dataset.relationUi === 'ready') return;
    const section = article.querySelector('.linked-section');
    const actions = article.querySelector('.editor-actions');
    const picker = section?.querySelector('.link-picker');
    if (!section || !actions || !picker) return;
    article.dataset.relationUi = 'ready';

    const relationCopy = { title: uiText('linkTitle'), close: uiText('close'), hint: uiText('linkHint') };
    const linkedRows = section.querySelectorAll('.linked-row');

    // 编辑器内保留「已关联项目」摘要：有关联时列出条目（可打开、可移除），
    // 没有关联时整块让位——「选择项目」这一步在窗口里完成，摘要内不再放
    // 一行选择器。
    section.classList.add('relation-summary');
    section.hidden = linkedRows.length === 0;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'relation-trigger';
    trigger.title = relationCopy.title;
    trigger.setAttribute('aria-label', trigger.title);
    trigger.innerHTML = '<svg><use href="#i-link"/></svg>';
    actions.insertBefore(trigger, actions.querySelector('#deleteItem'));

    // 窗口挂 body（renderEditor 重建 editorPane 内容时不会把它移除）：
    // 在窗口里移除一条关联后，编辑器重建触发增强，内容原位更新而窗口
    // 保持打开——关联的新建、查看与移除都在窗口内一次完成。
    let dialog = document.body.querySelector(':scope > .relation-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'relation-dialog';
      dialog.innerHTML = `<header class="relation-dialog-head"><span><svg><use href="#i-link"/></svg></span><h3>${relationCopy.title}</h3><button class="relation-dialog-close" type="button" aria-label="${relationCopy.close}"><svg><use href="#i-close"/></svg></button></header><div class="relation-dialog-body"><p class="relation-dialog-hint">${relationCopy.hint}</p></div>`;
      document.body.appendChild(dialog);
      dialog.querySelector('.relation-dialog-close').addEventListener('click', () => closeAnimatedDialog(dialog));
      // 弹出窗口不因点击空白处而关闭（设计约定），关闭只通过关闭按钮或 Esc。
      dialog.addEventListener('cancel', event => { event.preventDefault(); closeAnimatedDialog(dialog); });
      dialog.querySelector('.relation-dialog-body').addEventListener('click', onRelationWindowClick);
    }
    const body = dialog.querySelector('.relation-dialog-body');
    // 内容随编辑器重建原位更新：选择器移入窗口，已关联列表以镜像呈现
    // （编辑器里那份留在原处继续显示，两处同一份渲染、同一套操作）。
    const mirror = section.cloneNode(true);
    mirror.classList.remove('relation-summary');
    mirror.hidden = false;
    mirror.querySelector('.link-picker')?.remove();
    mirror.querySelector('.linked-list')?.classList.add('relation-window-list');
    const hint = body.querySelector('.relation-dialog-hint');
    body.replaceChildren(hint, picker, mirror);

    trigger.addEventListener('click', () => { if (!dialog.open) openAnimatedDialog(dialog); });
  }

  const editorObserver = new MutationObserver(enhanceRelationEditor);
  editorObserver.observe(byId('editorPane'), { childList: true, subtree: true });
  enhanceRelationEditor();

  // —— 编辑器内查找（待办与笔记通用）——
  // 查找栏以悬浮层形式锚定在编辑器滚动容器顶部；匹配用 CSS Highlight API
  // 高亮（不改写 DOM，不干扰正在编辑的内容），唯一例外是 Markdown 源码
  // textarea——无法注入高亮，改用选中区间定位。导航支持 Enter/Shift+Enter
  // 与上下按钮；Esc 关闭并清空高亮。
  const findHighlightsSupported = typeof window.Highlight === 'function' && window.CSS && CSS.highlights;
  const findState = { bar: null, input: null, count: null, matches: [], current: -1, ranges: [], targets: [], kind: 'rich', sourceInput: null, query: '' };

  const clearFindHighlights = () => {
    if (!findHighlightsSupported) return;
    CSS.highlights.delete('acta-find');
    CSS.highlights.delete('acta-find-current');
  };

  const findTargets = () => {
    const source = byId('noteMarkdownSource');
    if (source && !source.hidden) return { kind: 'source', input: source };
    const roots = [];
    const noteBody = byId('noteBody');
    if (noteBody && !noteBody.hidden) roots.push(noteBody);
    const todoNotes = byId('todoNotes');
    if (todoNotes) roots.push(todoNotes);
    document.querySelectorAll('.task-row:not([hidden]) .task-text').forEach(node => roots.push(node));
    return { kind: 'rich', roots };
  };

  // 在单个可编辑根内收集不跨元素的匹配区间（大小写不敏感）。
  const collectFindRanges = (root, query) => {
    const ranges = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: node => node.parentElement?.closest('[contenteditable="false"]')
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const loweredQuery = query.toLowerCase();
    let node;
    while ((node = walker.nextNode())) {
      const text = node.nodeValue || '';
      if (!text) continue;
      const loweredText = text.toLowerCase();
      let index = loweredText.indexOf(loweredQuery);
      while (index !== -1) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + query.length);
        ranges.push(range);
        index = loweredText.indexOf(loweredQuery, index + 1);
      }
    }
    return ranges;
  };

  const scrollFindRangeIntoView = range => {
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    const pane = byId('editorPane');
    if (!pane) return;
    const paneRect = pane.getBoundingClientRect();
    if (rect.top < paneRect.top || rect.bottom > paneRect.bottom) {
      range.startContainer.parentElement?.scrollIntoView({
        block: 'center',
        behavior: reduceWindowMotion() ? 'auto' : 'smooth'
      });
    }
  };

  const updateFindCount = () => {
    if (!findState.count) return;
    findState.count.textContent = findState.matches.length
      ? `${findState.current + 1}/${findState.matches.length}`
      : t('findNoMatches');
  };

  const revealFindMatch = index => {
    if (!findState.matches.length) return;
    findState.current = ((index % findState.matches.length) + findState.matches.length) % findState.matches.length;
    const target = findState.targets?.[findState.current];
    if (findState.kind === 'source' && findState.sourceInput && target !== undefined) {
      findState.sourceInput.focus({ preventScroll: true });
      findState.sourceInput.setSelectionRange(target, target + findState.query.length);
    } else if (findHighlightsSupported && findState.ranges[findState.current]) {
      const current = new Highlight(findState.ranges[findState.current]);
      CSS.highlights.set('acta-find-current', current);
      scrollFindRangeIntoView(findState.ranges[findState.current]);
    }
    updateFindCount();
  };

  const runFind = () => {
    clearFindHighlights();
    findState.matches = [];
    findState.ranges = [];
    findState.targets = [];
    findState.current = -1;
    findState.kind = 'rich';
    const query = findState.input?.value || '';
    findState.query = query;
    if (!query) { updateFindCount(); return; }
    const targets = findTargets();
    findState.kind = targets.kind;
    if (targets.kind === 'source') {
      findState.sourceInput = targets.input;
      const value = targets.input.value.toLowerCase();
      const loweredQuery = query.toLowerCase();
      let index = value.indexOf(loweredQuery);
      while (index !== -1) {
        findState.targets.push(index);
        findState.matches.push(index);
        index = value.indexOf(loweredQuery, index + 1);
      }
    } else {
      targets.roots.forEach(root => {
        collectFindRanges(root, query).forEach(range => {
          findState.ranges.push(range);
          findState.matches.push(range);
        });
      });
      if (findHighlightsSupported && findState.ranges.length) {
        CSS.highlights.set('acta-find', new Highlight(...findState.ranges));
      }
    }
    if (findState.matches.length) revealFindMatch(0);
    else updateFindCount();
  };

  let findRunTimer = 0;
  const scheduleRunFind = () => {
    clearTimeout(findRunTimer);
    findRunTimer = setTimeout(runFind, 160);
  };

  const closeFindBar = restoreFocus => {
    clearTimeout(findRunTimer);
    clearFindHighlights();
    const bar = findState.bar;
    findState.bar = null;
    findState.input = null;
    findState.count = null;
    findState.sourceInput = null;
    findState.matches = [];
    findState.ranges = [];
    findState.targets = [];
    if (bar) {
      bar.classList.add('is-closing');
      setTimeout(() => bar.remove(), reduceWindowMotion() ? 0 : 160);
    }
    if (restoreFocus) byId('editorPane')?.querySelector('.editor-title, #noteBody, #todoNotes')?.focus({ preventScroll: true });
  };

  const openFindBar = () => {
    if (!getItem()) return;
    if (findState.bar?.isConnected) { findState.input?.select(); return; }
    closeFindBar(false);
    const pane = byId('editorPane');
    if (!pane) return;
    const bar = document.createElement('div');
    bar.className = 'editor-find';
    bar.setAttribute('role', 'search');
    bar.innerHTML = `
      <svg aria-hidden="true"><use href="#i-search"/></svg>
      <input type="text" placeholder="${escapeHTML(t('findPlaceholder'))}" aria-label="${escapeHTML(t('findInItem'))}"/>
      <span class="editor-find-count"></span>
      <button type="button" data-find-prev title="${escapeHTML(t('findPrev'))}" aria-label="${escapeHTML(t('findPrev'))}"><svg><use href="#i-chevron"/></svg></button>
      <button type="button" data-find-next title="${escapeHTML(t('findNext'))}" aria-label="${escapeHTML(t('findNext'))}"><svg><use href="#i-chevron"/></svg></button>
      <button type="button" data-find-close title="${escapeHTML(t('findClose'))}" aria-label="${escapeHTML(t('findClose'))}"><svg><use href="#i-close"/></svg></button>`;
    findState.bar = bar;
    findState.input = bar.querySelector('input');
    findState.count = bar.querySelector('.editor-find-count');
    bar.querySelector('[data-find-prev]').addEventListener('click', () => revealFindMatch(findState.current - 1));
    bar.querySelector('[data-find-next]').addEventListener('click', () => revealFindMatch(findState.current + 1));
    bar.querySelector('[data-find-close]').addEventListener('click', () => closeFindBar(true));
    findState.input.addEventListener('input', scheduleRunFind);
    findState.input.addEventListener('keydown', event => {
      if (isImeComposing(event)) return;
      if (event.key === 'Enter') { event.preventDefault(); revealFindMatch(findState.current + (event.shiftKey ? -1 : 1)); }
      else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeFindBar(true); }
    });
    pane.prepend(bar);
    requestAnimationFrame(() => bar.classList.add('is-open'));
    findState.input.focus();
    // 打开时带入编辑器中当前选中的文字，贴近系统查找的习惯。
    const selection = getSelection();
    const selected = selection && !selection.isCollapsed ? String(selection) : '';
    if (selected && selected.length <= 80) findState.input.value = selected;
    runFind();
  };

  // 编辑器重渲染会移除查找栏；同步清理残留高亮与状态。
  const findCleanupObserver = new MutationObserver(() => {
    if (findState.bar && !findState.bar.isConnected) closeFindBar(false);
  });
  findCleanupObserver.observe(byId('editorPane'), { childList: true });
  // 查找打开时，编辑内容变化后实时重算匹配。
  document.addEventListener('input', event => {
    if (!findState.bar?.isConnected) return;
    if (!(event.target instanceof Element) || !event.target.closest('#editorPane')) return;
    if (event.target === findState.input) return;
    scheduleRunFind();
  }, true);

  document.addEventListener('keydown', event => {
    if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && String(event.key).toLowerCase() === 'f') {
      // 速记弹窗、设置面板与导出对话框中的 Cmd+F 保持系统行为。
      if (document.querySelector('dialog[open], .settings-backdrop.open')) return;
      if (!getItem()) return;
      event.preventDefault();
      openFindBar();
      return;
    }
    if (event.key === 'Escape' && findState.bar?.isConnected
      && event.target instanceof Element
      && !event.target.closest('.editor-find')
      && event.target.closest('#editorPane')) {
      // 焦点在编辑器内按 Esc 也收起查找栏。
      event.preventDefault();
      closeFindBar(true);
    }
  });

  function enhanceFindEditor() {
    const article = byId('editorPane')?.querySelector('[data-editor-id]');
    if (!article || article.dataset.findUi === 'ready') return;
    const actions = article.querySelector('.editor-actions');
    if (!actions) return;
    article.dataset.findUi = 'ready';
    const button = document.createElement('button');
    button.type = 'button';
    button.id = 'editorFindButton';
    button.title = `${t('findInItemHint')}`;
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg><use href="#i-search"/></svg>';
    button.addEventListener('click', openFindBar);
    actions.insertBefore(button, actions.querySelector('#deleteItem'));
  }
  const findButtonObserver = new MutationObserver(enhanceFindEditor);
  findButtonObserver.observe(byId('editorPane'), { childList: true, subtree: true });
  enhanceFindEditor();

  let listRevealTimer = null;
  document.addEventListener('click', event => {
    const sidebarNavigation = event.target.closest('.sidebar [data-view]');
    if (sidebarNavigation && event.isTrusted) {
      clearTimeout(listRevealTimer);
      document.body.classList.remove('acta-steady');
      listRevealTimer = setTimeout(() => document.body.classList.add('acta-steady'), 720);
    } else {
      document.body.classList.add('acta-steady');
    }
  }, true);
  document.addEventListener('input', event => {
    if (event.target.closest('#searchInput')) document.body.classList.add('acta-steady');
  }, true);

  function showTodoBurst(target, undo) {
    const rect = target.getBoundingClientRect();
    const burst = document.createElement('span');
    burst.className = `todo-burst${undo ? ' undo' : ''}`;
    burst.style.left = `${rect.left + rect.width / 2}px`;
    burst.style.top = `${rect.top + rect.height / 2}px`;
    burst.innerHTML = `${undo ? '<svg class="undo-icon"><use href="#i-undo"/></svg>' : '<svg><use href="#i-check"/></svg>'}<i></i><i></i><i></i><i></i><i></i><i></i>`;
    document.body.appendChild(burst);
    setTimeout(() => burst.remove(), 780);
  }

  let taskRefreshTimer = null;
  document.addEventListener('click', event => {
    const target = event.target.closest('.task-check, #completeItem, .calendar-todo-check, .calendar-subtask-check');
    if (!target) return;
    const row = target.closest('.task-row');
    const calendarItem = target.dataset.calendarToggle ? library.items.find(item => item.id === target.dataset.calendarToggle) : null;
    const calendarSubtaskItem = target.dataset.calendarSubtaskToggle ? library.items.find(item => item.id === target.dataset.calendarSubtaskToggle) : null;
    const calendarSubtask = calendarSubtaskItem?.tasks?.find(task => task.id === target.dataset.calendarSubtaskId);
    const undo = row ? row.classList.contains('done') : calendarSubtask ? Boolean(calendarSubtask.done) : calendarItem ? isTodoComplete(calendarItem) : isTodoComplete(getItem());
    showTodoBurst(target, undo);
    document.body.classList.add('acta-steady');
    document.body.classList.add('suppress-task-refresh');
    clearTimeout(taskRefreshTimer);
    taskRefreshTimer = setTimeout(() => document.body.classList.remove('suppress-task-refresh'), 800);
  }, true);

  async function restoreFolderConnections() {
    await dataProfilesReady.catch(() => {});
    // 清理本地文件夹同步模式遗留的授权数据与文件夹句柄。
    await removeDirectoryHandle('onedrive.graph.auth.v1').catch(() => {});
    await removeDirectoryHandle('onedrive').catch(() => {});
    uiSettings.oneDriveFolder = '';
    uiSettings.oneDriveLabel = '';
    try {
      const storedCredentials = await readDirectoryHandle(webDavCredentialStorageKey);
      if (storedCredentials?.server && storedCredentials?.username && storedCredentials?.password) {
        webDavCredentials = storedCredentials;
        webDavServer.value = storedCredentials.server;
        webDavUsername.value = storedCredentials.username;
        webDavPassword.value = storedCredentials.password;
        webDavAdapter = createWebDavAdapter(storedCredentials);
      }
    } catch (error) {
      webDavAdapter = null;
      setStatus(byId('oneDriveStatus'), error.message, 'error');
    }
    activateSelectedCloudAdapter();
    if (oneDriveAdapter) {
      updateOneDriveUI(syncText('webDavStored'));
      configureAutomaticSync();
      if (uiSettings.autoSync) setTimeout(runAutomaticSync, 450);
    } else updateOneDriveUI();
  }
  restoreFolderConnections();

  const nativeApp = window.Capacitor?.Plugins?.App;
  if (nativeApp?.addListener) {
    nativeApp.addListener('resume', () => syncNativeSystemBar());
    // —— 安卓：键盘弹起时底栏保持原位 ——
    // adjustResize 会压缩视口，把 fixed 底栏顶到键盘上沿（跟着弹起）。
    // 这里记录键盘收起态的视口高度，键盘弹起期间把底栏平移回原位
    // （被键盘覆盖，静止不跳），输入结束视口恢复时自动归零。
    let baseViewportHeight = window.innerHeight;
    const sidebarForKeyboard = document.querySelector('.sidebar');
    const syncSidebarKeyboardOffset = () => {
      const height = window.innerHeight;
      if (height > baseViewportHeight) baseViewportHeight = height;
      const keyboard = Math.max(0, baseViewportHeight - height);
      if (sidebarForKeyboard) {
        if (keyboard > 0) sidebarForKeyboard.style.setProperty('transform', `translateY(${(keyboard / actaZoom()).toFixed(1)}px)`); // 视觉 → 布局
        else sidebarForKeyboard.style.removeProperty('transform');
      }
    };
    addEventListener('resize', syncSidebarKeyboardOffset, { passive: true });
    // 返回层级（window.__actaHandleBackButton 的主体）：物理返回键
    // （App 插件 backButton 事件）与预见式系统回调（MainActivity 桥接，
    // 见常规设置的「预见式返回」开关）共用这一套层级逻辑。
    // 返回值区分「应用内消费」与「最小化退出」：前者在表面不可见时完成
    // 切换后还要淡入落位，后者由系统接管窗口动画、不再落位。
    const runBackHierarchy = async () => {
      if (document.body.classList.contains('note-focus-mode')) {
        byId('exitFocusNoteEditor')?.click();
        return 'handled';
      }
      const relationDialog = document.querySelector('.relation-dialog[open]');
      if (relationDialog) {
        closeAnimatedDialog(relationDialog);
        return 'handled';
      }
      if (settingsModal.classList.contains('open')) { closeSettings(); return 'handled'; }
      // 只在放射菜单真的开着时才消费返回：这个分支若按「函数是否存在」
      // 判断会无条件 return，后面的编辑器 / 收集箱层级永远不可达——
      // 打开待办或笔记后返回操作就会失灵。
      const mobileCreateLayer = byId('mobileCreateLayer');
      if (mobileCreateLayer && !mobileCreateLayer.hidden) { window.__actaCloseMobileCreate(); return 'handled'; }
      if (byId('createMenu').classList.contains('open')) { byId('createMenu').classList.remove('open'); return 'handled'; }
      if (byId('editorPane').classList.contains('mobile-open')) {
        mobileEditorOpen = false;
        if (skipNextCloseAnimation) {
          // 预见式返回：手势的收拢淡出已是退出动画，面板自身的滑出过渡
          // 不再重播——直接归位，下一次打开的过渡照常。
          // 「先落一帧」是必须的：样式表里 .editor-pane 自带 .42s 过渡，
          // 若不在移除 mobile-open 之前把「无过渡」刷进计算样式，那次类别
          // 变化会被样式表的过渡接管——面板当着用户的面滑出 420px 再淡回
          // .6，正是「收起动画」。rAF 回调在下一帧的样式计算之前执行，
          // 单靠它压不住，必须先强制一次样式落定。
          skipNextCloseAnimation = false;
          const pane = byId('editorPane');
          pane.style.transition = 'none';
          pane.classList.remove('mobile-open');
          void pane.offsetWidth;
          requestAnimationFrame(() => pane.style.removeProperty('transition'));
          return 'handled';
        }
        byId('editorPane').classList.remove('mobile-open');
        return 'handled';
      }
      // 移动端日历：年/月/周/日 的切换可被侧滑逐级回退（有历史才消费，
      // 没有则继续走收集箱 / 最小化层级）。
      if (currentView === 'calendar' && window.__actaCalendarModeBack?.()) return 'handled';
      if (currentView !== 'inbox') {
        document.querySelector('[data-view="inbox"]')?.click();
        return 'handled';
      }
      if (nativeApp.minimizeApp) await nativeApp.minimizeApp();
      return 'minimized';
    };
    // 返回动作的唯一入口：一次返回 = 一次「收拢淡出 → 层级动作 → 落位」。
    // 同一时刻只允许一个在跑（busy 闸），重复触发（原生在同一帧调了
    // commit 又调 handleBackButton、或 Capacitor 的 backButton 事件与
    // 应用的动画回调同时到达）一律忽略，不会再出现两段动画互相打架。
    let backActionBusy = false;
    window.__actaHandleBackButton = async () => {
      if (backActionBusy) return;
      // 关掉「预见式返回」时保持原行为：各层级自己播默认关闭动画。
      if (uiSettings.predictiveBack === false) { await runBackHierarchy(); return; }
      // 没有前置手势（API 33 的提交回调、物理返回键、Capacitor 的
      // backButton 事件）时从满尺寸起手，补上同一段进出场——包括根层级：
      // 那里返回最终是最小化，也要先收拢淡出，而不是让窗口直接滑走。
      const target = backGestureTarget();
      const page = target || document.querySelector('.app-shell');
      if (!page) { await runBackHierarchy(); return; }
      const surface = backGestureSurfaceOf(page);
      const isPage = backGestureIsPageSurface(page);
      const layerToClose = target != null;
      if (layerToClose) skipNextCloseAnimation = true;
      setBackGestureBackdrop(page === settingsModal);
      await runBackAction({
        surface,
        isPage,
        fromScale: 1,
        fromOffsetX: 0,
        fromRadius: 0,
        survives: backSurfaceSurvives(layerToClose),
        layerToClose
      });
    };
    nativeApp.addListener('backButton', () => window.__actaHandleBackButton());
    // 最小化前留下的收拢态：回到前台时复位（WebView 的 visibilitychange
    // 与原生 resume 双保险，任一先到即可）。
    let backPendingRestore = null;
    const restoreBackSurface = () => {
      if (!backPendingRestore) return;
      clearBackGestureStyles(backPendingRestore);
      backPendingRestore = null;
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) restoreBackSurface(); });
    try { nativeApp.addListener('resume', restoreBackSurface); } catch { /* 旧桥没有 resume */ }

    // —— 预见式返回的手势进度（Android 14+，MainActivity 桥接）——
    // 手势进度实时作用在「下一次返回会关闭的那一层」上，目标选择与
    // runBackHierarchy 的层级完全一致。视觉语言：页面级表面（工作区、
    // 全屏编辑器、设置页、安卓全屏弹窗）随进度缩小 + 收大圆角 + 沿
    // 侧滑边缘偏移——iOS「应用卡片收角让位」的同款语言；小浮层自带
    // 圆角，只跟随缩放。设置页的变换落在实心的 .settings-window 上
    // （backdrop 只是全屏容器）。变换用 !important 内联样式——弹层的
    // 打开动画（fill both）最终帧会盖过普通内联样式。
    let backGestureEl = null;
    let backGestureEdge = 1;
    let backGesturePageSurface = false;
    let backGestureLastScale = 1;
    let backGestureLastOffsetX = 0;
    let backGestureLastRadius = 0;
    let backGestureTransitionTimer = 0;
    const backGestureTarget = () => {
      if (document.body.classList.contains('note-focus-mode')) return byId('editorPane');
      const dialog = document.querySelector('.relation-dialog[open]');
      if (dialog) return dialog;
      if (settingsModal.classList.contains('open')) return settingsModal;
      const createLayer = byId('mobileCreateLayer');
      if (createLayer && !createLayer.hidden) return createLayer;
      const createMenu = byId('createMenu');
      if (createMenu.classList.contains('open')) return createMenu;
      if (byId('editorPane').classList.contains('mobile-open')) return byId('editorPane');
      return null;
    };
    // 视觉表面：手势变换要落在用户看到的实心表面上，而不是包裹容器。
    const backGestureSurfaceOf = page => (page === settingsModal ? page.querySelector('.settings-window') || page : page);
    // 页面级表面：铺满视口的层——手势中随进度收大圆角，模拟系统级
    // 「应用卡片收角让位」；其余是小浮层，保持自带圆角。
    const backGestureIsPageSurface = page => {
      if (!page) return true;
      const rect = page.getBoundingClientRect();
      return rect.width >= window.innerWidth - 8 && rect.height >= window.innerHeight - 8;
    };
    // 设置页的不透明遮罩在侧滑期间临时透明：设置窗口收缩让位时，底下
    // 露出的是工作区（与 iOS 应用卡片让位同一观感），而不是一片空白。
    let backGestureBackdropEl = null;
    const setBackGestureBackdrop = on => {
      if (on) {
        if (!backGestureBackdropEl && settingsModal.classList.contains('open')) {
          backGestureBackdropEl = settingsModal;
          settingsModal.classList.add('is-gesturing');
        }
      } else if (backGestureBackdropEl) {
        backGestureBackdropEl.classList.remove('is-gesturing');
        backGestureBackdropEl = null;
      }
    };
    const clearBackGestureStyles = el => {
      el.style.removeProperty('transform');
      el.style.removeProperty('border-radius');
      el.style.removeProperty('overflow');
      el.style.removeProperty('opacity');
      el.style.removeProperty('transition');
      setBackGestureBackdrop(false);
    };
    // 幅度分层（两段式，100% 与 200% 拉开明显差异）：
    //   页面级表面 0–100% → 最大收缩 14%；100–200% 继续到 30%。
    //   小浮层     0–100% → 最大收缩 6%； 100–200% 继续到 13%。
    // 默认 45 落在 6.3% / 2.7%，比旧版更强一档；滑杆 200% 时页面明显
    // 「退到后面」，与 100% 一眼可辨。
    const BACK_PAGE_SPAN = .14;
    const BACK_PAGE_SPAN_MAX = .30;
    const BACK_LAYER_SPAN = .06;
    const BACK_LAYER_SPAN_MAX = .13;
    const backGestureScaleFor = (v, isPage) => {
      const raw = Number(uiSettings.backGestureScale);
      const setting = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 200) : 45;
      const low = isPage ? BACK_PAGE_SPAN : BACK_LAYER_SPAN;
      const high = isPage ? BACK_PAGE_SPAN_MAX : BACK_LAYER_SPAN_MAX;
      const span = setting <= 100
        ? low * (setting / 100)
        : low + (high - low) * ((setting - 100) / 100);
      return 1 - span * v;
    };
    // 圆角过渡：手势中从 0 平滑涨到 32px（手机屏的大圆角贴合），提交时
    // 借 transition 收满到 42px 再随表面淡出；取消时圆角随回弹归零。
    const BACK_GESTURE_RADIUS = 32;
    const BACK_COMMIT_RADIUS = 42;
    const backGestureRadiusFor = v => BACK_GESTURE_RADIUS * v;

    // —— 收拢淡出 / 落位：手势提交与非手势返回共用的进出场 ——
    // 系统预见式返回的进出场是一对：退出的表面沿手势方向缩小淡出，目标
    // 表面再淡入落位。此前只有「有浮层要关」才播退出动画，视图切换
    // （归类 / 全部待办 / 日历 → 收集箱）走的是先弹回满尺寸、再被瞬时
    // 替换；API 33 的提交回调更是没有任何手势末态可延续，层级动作直接
    // 播默认关闭动画。所有路径现在都走 runBackAction。
    let backExitTimer = 0;
    let backSettleTimer = 0;
    let backSettleToken = 0;
    const backExitEndScale = (fromScale, isPage) =>
      Math.max(Math.min(fromScale, backGestureScaleFor(1, isPage)) - .05, .55);
    // 从 fromScale（手势末态 / 非手势时的 1）收拢到更小、同时淡出。
    // 起始态显式落一次并强制回流，否则浏览器会把「起始 + 末态」合并成
    // 一次样式计算，过渡不会触发。
    // fadeTo：内容就地替换时淡到全透明（换页不能被看见）；最小化时留一点
    // 亮度——窗口随后被系统收走，全透明的窗口在最近任务里是一块空白。
    const playBackExit = (surface, isPage, fromScale, fromOffsetX, fromRadius, fadeTo) => {
      clearTimeout(backExitTimer);
      clearTimeout(backSettleTimer);
      backSettleToken += 1;   // 作废还没落位的上一次收尾
      const endScale = backExitEndScale(fromScale, isPage);
      surface.style.transition = 'none';
      surface.style.setProperty('transform', `translateX(${(fromOffsetX / actaZoom()).toFixed(1)}px) scale(${Math.min(fromScale, 1).toFixed(4)})`, 'important'); // 视觉 → 布局
      if (isPage) {
        surface.style.setProperty('border-radius', `${Math.max(fromRadius, 0).toFixed(1)}px`, 'important');
        surface.style.setProperty('overflow', 'hidden', 'important');
      }
      surface.style.setProperty('opacity', '1', 'important');
      void surface.offsetWidth;
      surface.style.transition = 'transform .24s cubic-bezier(.5,0,.8,.4), border-radius .24s cubic-bezier(.5,0,.8,.4), opacity .2s cubic-bezier(.3,0,.7,.3)';
      surface.style.setProperty('transform', `translateX(${(fromOffsetX * 1.3 / actaZoom()).toFixed(1)}px) scale(${endScale.toFixed(4)})`, 'important'); // 视觉 → 布局
      surface.style.setProperty('opacity', String(fadeTo), 'important');
      if (isPage) surface.style.setProperty('border-radius', `${BACK_COMMIT_RADIUS}px`, 'important');
    };
    // 动作完成后的落位：表面从当前（不可见的）末态回到原位并淡入。
    // 延后两帧再落位：沉浸编辑退出时面板要从 fixed 全屏改回常规布局，同一
    // 帧内改 opacity 会被这次重新排版吞掉过渡，看起来就是「啪」地出现。
    const settleBackSurface = surface => {
      clearTimeout(backSettleTimer);
      const token = ++backSettleToken;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (token !== backSettleToken) return;
        // 显式复位到起点再落过渡，保证起点这一帧已经被渲染过。
        surface.style.transition = 'none';
        surface.style.setProperty('opacity', '0', 'important');
        void surface.offsetWidth;
        surface.style.transition = 'transform .22s cubic-bezier(.2,.8,.3,1), border-radius .22s cubic-bezier(.2,.8,.3,1), opacity .2s ease-out';
        surface.style.removeProperty('transform');
        surface.style.removeProperty('border-radius');
        surface.style.removeProperty('overflow');
        surface.style.setProperty('opacity', '1', 'important');
        backSettleTimer = setTimeout(() => clearBackGestureStyles(surface), 240);
      }));
    };
    // 动作完成后表面是否还在页面上：沉浸编辑退出后仍是常规编辑器、视图
    // 切换落在 app-shell 上——这两类要做淡入落位；设置 / 弹窗 / 放射菜单
    // / 移动端编辑器在动作后自身就消失了，落位没有意义。
    const backSurfaceSurvives = layerToClose =>
      !layerToClose || document.body.classList.contains('note-focus-mode');
    // 一次完整的返回：收拢淡出 → （表面不可见时）执行层级动作 → 落位。
    // 只走这一条路，commit 与 handleBackButton 都调它，busy 闸保证不重叠。
    const runBackAction = async ({ surface, isPage, fromScale, fromOffsetX, fromRadius, survives, layerToClose }) => {
      if (backActionBusy) return;
      backActionBusy = true;
      try {
        // 根层级（收集箱且无浮层）的下一步是最小化：窗口随后由系统收走，
        // 淡到全透明会在最近任务里留下一块空白，所以只压到 15%。
        const willMinimize = !layerToClose && currentView === 'inbox';
        playBackExit(surface, isPage, fromScale, fromOffsetX, fromRadius, willMinimize ? .15 : 0);
        await new Promise(resolve => { backExitTimer = setTimeout(resolve, 250); });
        // 浮层自身要在动作里消失，先把内联样式摘掉（动作同帧执行，无闪帧）。
        if (!survives) clearBackGestureStyles(surface);
        let outcome = 'handled';
        // 层级动作抛错也要把表面复位，否则页面会永远停在透明态。
        try { outcome = await runBackHierarchy(); } catch { outcome = 'handled'; }
        if (outcome === 'minimized') {
          // 窗口正在被系统收走：保持收拢态作为离开前的最后一帧（同时是
          // 最近任务里的快照），回到前台时再复位——这里若立刻复位，正在
          // 滑走的窗口会「弹」回满尺寸，正是要消灭的观感。
          backPendingRestore = surface;
          return;
        }
        if (survives) settleBackSurface(surface);
        else clearBackGestureStyles(surface);
      } finally {
        backActionBusy = false;
      }
    };

    window.__actaBackGesture = (phase, value, edge) => {
      if (phase === 'start' || phase === 'progress') {
        if (document.body.classList.contains('acta-reduce-motion')) return;
        if (phase === 'start') backGestureEdge = Number(value) === 0 ? -1 : 1;
        const target = backGestureTarget();
        // 根层级同样允许跟手预览：正常情况下这个回调已在根层级被原生注销
        // （返回交给系统），这里覆盖的是桥接通知尚未落地的那一小段——此时
        // 宁可有预览、松手后由 runBackAction 收拢再最小化，也不要让步势
        // 完全没有反馈、或者缩小态被弹回原尺寸。
        const page = target || document.querySelector('.app-shell');
        if (!page) return;
        const surface = backGestureSurfaceOf(page);
        if (backGestureEl && backGestureEl !== surface) clearBackGestureStyles(backGestureEl);
        backGestureEl = surface;
        backGesturePageSurface = backGestureIsPageSurface(page);
        setBackGestureBackdrop(page === settingsModal);
        if (phase === 'start') {
          clearTimeout(backGestureTransitionTimer);
          // 上一次返回的落位收尾定时器也要取消：它到点会清掉内联样式，
          // 正好落在这次手势中途就会把跟手的变换抹掉。
          clearTimeout(backSettleTimer);
          surface.style.transition = 'none';
        }
        const gestureProgress = phase === 'progress' ? value : 0;
        const v = Math.min(Math.max(Number(gestureProgress) || 0, 0), 1);
        const scale = backGestureScaleFor(v, backGesturePageSurface);
        // 哪边侧滑就往哪偏移：随进度线性增加，最多 18px。
        const offsetX = backGestureEdge * 18 * v;
        backGestureLastScale = scale;
        backGestureLastOffsetX = offsetX;
        backGestureLastRadius = backGestureRadiusFor(v);
        surface.style.setProperty('transform', `translateX(${(offsetX / actaZoom()).toFixed(1)}px) scale(${scale.toFixed(4)})`, 'important'); // 视觉 → 布局
        if (backGesturePageSurface) {
          surface.style.setProperty('border-radius', `${backGestureLastRadius.toFixed(1)}px`, 'important');
          surface.style.setProperty('overflow', 'hidden', 'important');
        }
        return;
      }
      if (!backGestureEl) return;
      const el = backGestureEl;
      const pageSurface = backGesturePageSurface;
      const hasLayerToClose = backGestureTarget() != null;
      backGestureEl = null;
      if (phase === 'cancel') {
        // 先落过渡再清变换：过渡声明在层叠里高于动画填充与普通内联，
        // 移除 !important 变换后由它接管，平滑回到原位（含圆角回弹）。
        el.style.transition = 'transform .2s cubic-bezier(.2,.8,.3,1), border-radius .2s cubic-bezier(.2,.8,.3,1), opacity .2s ease';
        el.style.removeProperty('transform');
        el.style.removeProperty('border-radius');
        el.style.removeProperty('overflow');
        el.style.removeProperty('opacity');
        setBackGestureBackdrop(false);
        clearTimeout(backGestureTransitionTimer);
        backGestureTransitionTimer = setTimeout(() => { el.style.removeProperty('transition'); }, 240);
        return;
      }
      // commit：沿手势末态继续收拢退出——缩放与偏移延续、页面级表面
      // 圆角收满、整体淡出；表面不可见时才执行层级动作，随后落位。
      // 提交不再等原生的 handleBackButton 来「补一刀」：这里直接把动作做完
      // （busy 闸会忽略紧随其后的那次调用）。此前的写法要靠队列，队列没
      // 到时只把样式复位——缩小态弹回满尺寸，正是「回弹放大」。
      const survives = backSurfaceSurvives(hasLayerToClose);
      if (hasLayerToClose) skipNextCloseAnimation = true;
      void runBackAction({
        surface: el,
        isPage: pageSurface,
        fromScale: backGestureLastScale,
        fromOffsetX: backGestureLastOffsetX,
        fromRadius: backGestureLastRadius,
        survives,
        layerToClose: hasLayerToClose
      });
    };

    // —— 根层级同步：收集箱且无任何浮层 / 编辑器时，返回交给系统 ——
    // targetSdk 36 起系统对根层级返回执行自己的收起动画与两段式退出
    // 提示；应用回调若仍拦截根层级并执行最小化，会与系统行为叠加出
    // 混乱的「返回两次退出」提示。这里在层级状态变化时通知原生注销
    // / 恢复应用侧回调（MainActivity.applyPredictiveBack 的 atRoot 参数），
    // 根层级由系统全权处理，应用内层级照常走预见式手势。
    const backHierarchyAtRoot = () =>
      !document.body.classList.contains('note-focus-mode')
      && !document.querySelector('.relation-dialog[open]')
      && !settingsModal.classList.contains('open')
      && byId('mobileCreateLayer')?.hidden !== false
      && !byId('createMenu').classList.contains('open')
      && !byId('editorPane').classList.contains('mobile-open')
      && currentView === 'inbox';
    let backRootState = null;
    let backRootSyncTimer = 0;
    const syncBackRootState = () => {
      if (!predictiveNative?.setPredictiveBack || window.actaDesktop) return;
      clearTimeout(backRootSyncTimer);
      backRootSyncTimer = setTimeout(() => {
        const atRoot = backHierarchyAtRoot();
        if (backRootState === atRoot) return;
        backRootState = atRoot;
        try { predictiveNative.setPredictiveBack({ enabled: uiSettings.predictiveBack !== false, atRoot }); } catch { /* 桥不可用时不打断页面 */ }
      }, 120);
    };
    // 层级状态的 DOM 锚点：弹层开关（class / hidden）、沉浸编辑（body
    // class）与视图切换（标题文本）。去抖 120ms 合并同帧的多次变更，
    // 状态无变化时不触发原生调用。
    const backRootObserver = new MutationObserver(syncBackRootState);
    [document.body, settingsModal, byId('editorPane'), byId('mobileCreateLayer'), byId('createMenu')]
      .filter(Boolean)
      .forEach(el => backRootObserver.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'] }));
    // dialog 的开关用独立的子树观察：动态创建的弹窗不在上面的静态列表里，
    // 而 open 属性只有 dialog 会变，子树监听开销可忽略。
    backRootObserver.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    const backRootTitle = byId('viewTitle');
    if (backRootTitle) backRootObserver.observe(backRootTitle, { childList: true, characterData: true, subtree: true });
    syncBackRootState();
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && location.hostname !== 'tauri.localhost') {
    addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}), { once:true });
  }

  /* ===================== 平台快捷键标注 ===================== */
  const shortcutIsApple = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || '');
  const shortcutNew = document.querySelector('.shortcut-new');
  const shortcutSearch = document.querySelector('.shortcut-search');
  if (shortcutNew) shortcutNew.textContent = shortcutIsApple ? '⌘ N' : 'Ctrl+N';
  if (shortcutSearch) shortcutSearch.textContent = shortcutIsApple ? '⌘ K' : 'Ctrl+K';
  // 新建功能列表：逐项显示对应功能的快捷键（键位定义在 renderer 的
  // 全局快捷键块；⌘/Ctrl+N 弹出列表本身，Shift 档直接创建对应类型）。
  const menuShortcutSuffixes = { quick: 'S', note: 'N', todo: 'T', checkin: 'H', import: 'I' };
  Object.entries(menuShortcutSuffixes).forEach(([action, suffix]) => {
    const item = document.querySelector(`#createMenu ${action === 'import' ? '#importDataButton' : `[data-create="${action}"]`}`);
    const kbd = item?.querySelector('.menu-shortcut');
    if (kbd) kbd.textContent = `${shortcutIsApple ? '⌘⇧' : 'Ctrl+Shift+'}${suffix}`;
  });

  /* ===================== 自定义右键菜单（桌面端） ===================== */
  // 桌面端整体屏蔽原生右键菜单；可编辑区域提供剪切/复制/粘贴/全选，
  // 普通区域选中文字时提供复制。移动端与浏览器保留系统自带的文本操作栏。
  const contextMenu = byId('contextMenu');
  const contextMessages = {
    zh: { cut:'剪切', copy:'复制', paste:'粘贴', selectAll:'全选', pasteBlocked:'无法访问剪贴板，请使用 Ctrl+V 粘贴' },
    en: { cut:'Cut', copy:'Copy', paste:'Paste', selectAll:'Select all', pasteBlocked:'Clipboard is unavailable - use Ctrl+V to paste' },
    'zh-Hant': { cut:'剪下', copy:'複製', paste:'貼上', selectAll:'全選', pasteBlocked:'無法存取剪貼簿，請使用 Ctrl+V 貼上' }
  };
  const contextText = key => (contextMessages[uiSettings.language] || contextMessages.zh)[key] || key;
  let contextMenuItems = [];

  const editableContextMenuTarget = target => (
    target.closest('input:not([type]), input[type="text"], input[type="search"], input[type="url"], input[type="password"], input[type="number"], input[type="tel"], input[type="email"], textarea, [contenteditable="true"], [contenteditable=""]')
  );

  async function contextClipboardWrite(text) {
    if (!text) return;
    // 系统剪贴板优先（Tauri 插件，Windows WebView2 下 navigator.clipboard
    // 的读写权限会被默认拒绝），逐级降级到 Web API 与 execCommand。
    const pluginClipboard = window.__TAURI__?.clipboard;
    if (pluginClipboard?.writeText) {
      try { await pluginClipboard.writeText(text); return; } catch { /* 降级 */ }
    }
    try { await navigator.clipboard.writeText(text); return; } catch { /* 降级 */ }
    try { document.execCommand('copy'); } catch { }
  }

  async function contextPaste(target) {
    if (!target) return;
    target.focus?.();
    let text = '';
    const pluginClipboard = window.__TAURI__?.clipboard;
    if (pluginClipboard?.readText) {
      try { text = await pluginClipboard.readText(); } catch { text = ''; }
    }
    if (!text) {
      try { text = await navigator.clipboard.readText(); } catch { text = ''; }
    }
    if (!text) {
      let pasted = false;
      try { pasted = document.execCommand('paste'); } catch { pasted = false; }
      if (!pasted) showToast(contextText('pasteBlocked'));
      return;
    }
    if (!text) return;
    if (target.isContentEditable) {
      document.execCommand('insertText', false, text);
      return;
    }
    const length = target.value?.length ?? 0;
    const start = target.selectionStart ?? length;
    const end = target.selectionEnd ?? start;
    target.setRangeText(text, Math.min(start, length), Math.min(end, length), 'end');
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function closeContextMenu() {
    if (!contextMenu?.classList.contains('open')) return;
    contextMenu.classList.remove('open');
    contextMenu.setAttribute('aria-hidden', 'true');
  }

  function openContextMenu(x, y, items) {
    if (!contextMenu || !items.length) return;
    contextMenuItems = items;
    contextMenu.innerHTML = items.map((item, index) => `
      <button type="button" role="menuitem" data-context-index="${index}"${item.disabled ? ' disabled' : ''}>
        <span>${escapeHTML(item.label)}</span>${item.shortcut ? `<kbd>${escapeHTML(item.shortcut)}</kbd>` : ''}
      </button>`).join('');
    contextMenu.classList.add('open');
    contextMenu.setAttribute('aria-hidden', 'false');
    contextMenu.style.left = '0px';
    contextMenu.style.top = '0px';
    // 传入的 x/y 与 rect 都是视觉坐标，fixed 的 left/top 是布局值：统一
    // 除以界面缩放落到布局域再夹取（菜单尺寸 rect.width 亦同）。
    const z = actaZoom();
    const rect = contextMenu.getBoundingClientRect();
    contextMenu.style.left = `${Math.max(8, Math.min(x / z, window.innerWidth / z - rect.width / z - 8))}px`;
    contextMenu.style.top = `${Math.max(8, Math.min(y / z, window.innerHeight / z - rect.height / z - 8))}px`;
  }

  contextMenu?.addEventListener('click', async event => {
    const button = event.target.closest('[data-context-index]');
    if (!button || button.disabled) return;
    const item = contextMenuItems[Number(button.dataset.contextIndex)];
    closeContextMenu();
    await item?.run?.();
  });

  if (window.actaDesktop && contextMenu) {
    document.addEventListener('contextmenu', event => {
      event.preventDefault();
      closeContextMenu();
      const editable = editableContextMenuTarget(event.target);
      // textarea/input 的选区不反映在 window.getSelection() 里（此前标题
      // 右键的复制/剪切因此永远置灰），这里按元素类型分别取选区文本，
      // 并记录位置供「剪切」在菜单点击后显式删除（不依赖 document 选区）。
      let selected = '';
      let selectionRange = null;
      const selection = window.getSelection();
      if (editable && !editable.isContentEditable) {
        const start = editable.selectionStart ?? 0;
        const end = editable.selectionEnd ?? 0;
        if (end > start) {
          selected = editable.value.slice(start, end);
          selectionRange = { start, end };
        }
      } else if (selection && !selection.isCollapsed) {
        selected = String(selection);
        selectionRange = selection.rangeCount ? selection.getRangeAt(0) : null;
      }
      const modifier = shortcutIsApple ? '⌘' : 'Ctrl';
      // 计划板画布：右键即画布操作菜单（桌面端）。右键落在未选中的组件上
      // 先选中它（与主流画布工具一致），菜单动作作用于当前选中集合；右键
      // 空白处保留框选与剪贴板动作。全部菜单项都不可用时不出菜单。
      if (currentView === 'board' && event.target.closest?.('#boardViewport')) {
        const node = event.target.closest('[data-widget-id]');
        if (node && !boardSelection.has(node.dataset.widgetId)) boardSetSelection([node.dataset.widgetId]);
        const boardItems = [
          { label: t('boardLayerCopy'), shortcut: `${modifier}C`, disabled: !boardSelection.size, run: () => boardLayerCopySelection(false) },
          { label: t('boardLayerCut'), shortcut: `${modifier}X`, disabled: !boardSelection.size, run: () => boardLayerCopySelection(true) },
          { label: t('boardLayerPaste'), shortcut: `${modifier}V`, disabled: !boardClipboard.widgets?.length, run: () => boardLayerPaste() },
          { label: t('boardGroup'), shortcut: `${modifier}G`, disabled: boardSelection.size < 2, run: () => boardGroupSelection() },
          { label: t('boardUngroup'), shortcut: `${shortcutIsApple ? '⇧' + modifier : modifier + '+Shift+'}G`, disabled: !boardLayoutCache?.board?.widgets.some(widget => boardSelection.has(widget.id) && widget.groupId), run: () => boardUngroupSelection() }
        ];
        if (boardItems.some(item => !item.disabled)) openContextMenu(event.clientX, event.clientY, boardItems);
        return;
      }
      const removeSelectedText = () => {
        if (editable && !editable.isContentEditable && selectionRange) {
          editable.focus();
          editable.setRangeText('', selectionRange.start, selectionRange.end, 'end');
          editable.dispatchEvent(new Event('input', { bubbles: true }));
          editable.dispatchEvent(new Event('change', { bubbles: true }));
          return;
        }
        document.execCommand('delete');
      };
      const items = [];
      if (editable) {
        items.push(
          { label: contextText('cut'), shortcut: `${modifier}X`, disabled: !selected, run: () => contextClipboardWrite(selected).then(removeSelectedText) },
          { label: contextText('copy'), shortcut: `${modifier}C`, disabled: !selected, run: () => contextClipboardWrite(selected) },
          { label: contextText('paste'), shortcut: `${modifier}V`, run: () => contextPaste(editable) },
          { label: contextText('selectAll'), shortcut: `${modifier}A`, run: () => { editable?.focus?.(); document.execCommand('selectAll'); } }
        );
      } else if (selected) {
        items.push({ label: contextText('copy'), shortcut: `${modifier}C`, run: () => contextClipboardWrite(selected) });
      }
      openContextMenu(event.clientX, event.clientY, items);
    });
    document.addEventListener('click', closeContextMenu, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape') closeContextMenu(); });
    window.addEventListener('blur', closeContextMenu);
    window.addEventListener('scroll', closeContextMenu, true);
    window.addEventListener('resize', closeContextMenu);
  }

  /* ===================== 软件数据位置 + OOBE 首次设置 ===================== */
  function syncSettingsControls() {
    applyInterfaceLanguage(uiSettings.language, false);
    applyGeneralSettings();
    applyNoteEditorSettings();
    applyTheme();
    applySplashSettings();
    applyPageTransition();
    applyMobileNavStyle();
    applySettingsNavStyle();
    applyFontSettings();
    applyUiScale();
    void applyAppIcon();
    defaultViewSetting.value = uiSettings.defaultView;
    todoDensitySetting.value = ['compact', 'extreme'].includes(uiSettings.todoListDensity) ? uiSettings.todoListDensity : 'standard';
    reduceMotionSetting.checked = Boolean(uiSettings.reduceMotion);
    backdropCloseSetting.value = ['none', 'single', 'double'].includes(uiSettings.backdropClose) ? uiSettings.backdropClose : 'double';
    applyNavSettings();
    navPageInputs.forEach(input => { input.checked = normalizeNavPages()[input.dataset.navPage] !== false; });
    splashAnimationSetting.checked = uiSettings.splashAnimationEnabled !== false;
    splashPresetSetting.value = uiSettings.splashAnimationPreset;
    splashSpeedSetting.value = String(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
    splashSpeedValue.textContent = formatSplashSpeed(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
  }

  function updateAppDataSettingsRow() {
    const group = byId('appDataSettingsGroup');
    const pathEl = byId('appDataPath');
    if (!group || !pathEl) return;
    const bridge = appDataBridge();
    group.hidden = !bridge;
    if (!bridge) return;
    pathEl.textContent = appDataState.path || appearanceText('尚未设置');
  }

  async function mirrorAppDataSettings() {
    const bridge = appDataBridge();
    if (!bridge) return;
    try {
      const fileSettings = await bridge.loadAppDataSettings();
      if (fileSettings && typeof fileSettings === 'object' && !Array.isArray(fileSettings)) {
        Object.assign(uiSettings, fileSettings);
        localStorage.setItem(uiStorageKey, JSON.stringify(uiSettings));
        syncSettingsControls();
      }
    } catch { /* 文件缺失或损坏时按 localStorage 继续 */ }
    appDataState.ready = true;
    updateAppDataSettingsRow();
  }

  const oobeOverlay = byId('oobeOverlay');
  const oobeStepEls = oobeOverlay ? [...oobeOverlay.querySelectorAll('.oobe-step')] : [];
  const oobeDotEls = oobeOverlay ? [...byId('oobeSteps').querySelectorAll('li')] : [];
  const oobeStepCount = oobeStepEls.length;
  let oobeIndex = 0;
  let oobePrepared = false;
  let oobeDismissible = false; // 从设置二次进入时可点击空白遮罩退出

  function syncOobeControls() {
    document.querySelectorAll('input[name="oobeTheme"]').forEach(option => { option.checked = option.value === uiSettings.theme; });
    byId('oobeAppFont').value = uiSettings.appFont;
    byId('oobeFontSize').value = String(uiSettings.appFontSize);
    byId('oobeFontSizeValue').textContent = `${uiSettings.appFontSize} px`;
    byId('oobeSplashEnabled').checked = uiSettings.splashAnimationEnabled !== false;
    byId('oobeSplashPreset').value = uiSettings.splashAnimationPreset;
    byId('oobeSplashSpeed').value = String(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
    byId('oobeSplashSpeedValue').textContent = formatSplashSpeed(splashDurationToSpeed(uiSettings.splashAnimationSpeed));
  }

  function showOobeStep(index, backward = false) {
    oobeIndex = Math.max(0, Math.min(oobeStepCount - 1, index));
    oobeStepEls.forEach((step, i) => {
      step.classList.toggle('active', i === oobeIndex);
      step.classList.toggle('oobe-step-back', backward && i === oobeIndex);
    });
    oobeDotEls.forEach((dot, i) => {
      dot.classList.toggle('active', i === oobeIndex);
      dot.classList.toggle('done', i < oobeIndex);
    });
    byId('oobeStepLabel').textContent = `${oobeIndex + 1} / ${oobeStepCount}`;
    byId('oobeBack').hidden = oobeIndex === 0;
    // 「下一步」按钮常亮：不再在第一步禁用（灰态看不出可点），未选择
    // 数据文件夹时点击给出引导提示（见 oobeNext 的监听器）。
    byId('oobeNextLabel').textContent = oobeIndex === oobeStepCount - 1 ? appearanceText('开始使用') : appearanceText('下一步');
  }

  function openOobe(state = {}, options = {}) {
    if (!oobeOverlay || !oobeStepCount) return;
    // 从设置里二次进入时允许点击空白遮罩退出（首次启动不允许，防止跳过初始化）。
    oobeDismissible = Boolean(options.fromSettings);
    const hasBridge = Boolean(appDataBridge());
    // 无桌面数据桥（浏览器 / 移动端）：软件设置只存本机，第一步直接就绪，
    // 不再等待「选择数据文件夹」（那一步在无文件系统能力的环境没有意义）。
    oobePrepared = !hasBridge || Boolean(appDataState.ready && appDataState.path);
    byId('oobePathValue').textContent = hasBridge
      ? (appDataState.ready && appDataState.path ? appDataState.path : appearanceText('尚未选择'))
      : appearanceText('本机存储');
    byId('oobePathHint').textContent = state.defaultPath
      ? `${appearanceText('默认位置：')}${state.defaultPath}`
      : appearanceText('便携版默认使用软件目录下的 data 文件夹；也可以自选位置。');
    syncOobeControls();
    showOobeStep(0);
    oobeOverlay.classList.add('open');
    oobeOverlay.setAttribute('aria-hidden', 'false');
  }

  function closeOobe() {
    if (!oobeOverlay) return;
    oobeOverlay.classList.remove('open');
    oobeOverlay.setAttribute('aria-hidden', 'true');
    uiSettings.oobeDone = true;
    saveUISettings();
  }

  async function prepareOobePath(path) {
    const bridge = appDataBridge();
    const errorEl = byId('oobePathError');
    if (!bridge || !path) return false;
    try {
      const result = await bridge.prepareAppData(path);
      appDataState.path = result?.path || path;
      appDataState.ready = true;
      oobePrepared = true;
      if (result?.settings && typeof result.settings === 'object' && !Array.isArray(result.settings)) {
        Object.assign(uiSettings, result.settings);
        localStorage.setItem(uiStorageKey, JSON.stringify(uiSettings));
        syncSettingsControls();
        syncOobeControls();
      }
      await bridge.saveAppDataSettings(JSON.stringify(uiSettings, null, 2)).catch(() => {});
      byId('oobePathValue').textContent = appDataState.path;
      byId('oobePathHint').textContent = appearanceText('已就绪，软件设置将保存在这里。');
      errorEl.hidden = true;
      showOobeStep(oobeIndex);
      updateAppDataSettingsRow();
      return true;
    } catch (error) {
      errorEl.textContent = `${appearanceText('无法使用该文件夹：')}${error?.message || error}`;
      errorEl.hidden = false;
      return false;
    }
  }

  async function initSoftwareData() {
    const bridge = appDataBridge();
    if (!bridge || typeof bridge.resolveAppData !== 'function') {
      // 浏览器 / 移动端没有桌面数据桥：软件设置保存在本机，按本机标记判定首次启动。
      // 「老用户」看进程启动时存储里是否已有设置（hadStoredSettings）——不能看
      // 当下，因为启动序列自己已经写入过一次设置键。
      if (!uiSettings.oobeDone && hadStoredSettings) {
        uiSettings.oobeDone = true;
        saveUISettings();
      }
      if (!uiSettings.oobeDone) openOobe({});
      return;
    }
    updateAppDataSettingsRow();
    let state = null;
    try { state = await bridge.resolveAppData(); } catch { return; }
    if (state?.status === 'ready' && state.path) {
      appDataState.path = state.path;
      appDataState.ready = true;
      await mirrorAppDataSettings();
      updateAppDataSettingsRow();
      return;
    }
    openOobe(state || {});
  }

  if (oobeOverlay && oobeStepCount) {
    byId('oobeChooseFolder').addEventListener('click', async () => {
      const bridge = appDataBridge();
      if (!bridge) return;
      const path = await bridge.chooseAppDataFolder().catch(() => null);
      if (path) await prepareOobePath(path);
    });
    byId('oobeUseDefault').addEventListener('click', async () => {
      const bridge = appDataBridge();
      if (!bridge) return;
      let defaultPath = '';
      try { defaultPath = (await bridge.resolveAppData())?.defaultPath || ''; } catch { /* 忽略 */ }
      if (defaultPath) await prepareOobePath(defaultPath);
      else {
        const errorEl = byId('oobePathError');
        errorEl.textContent = appearanceText('无法确定默认位置，请点击「选择文件夹」手动指定。');
        errorEl.hidden = false;
      }
    });
    byId('oobeBack').addEventListener('click', () => showOobeStep(oobeIndex - 1, true));
    byId('oobeNext').addEventListener('click', () => {
      if (oobeIndex === 0 && !oobePrepared) {
        // 按钮常亮可点：未选择数据文件夹时给引导提示，而不是静默禁用。
        const errorEl = byId('oobePathError');
        errorEl.textContent = appearanceText('请先选择软件数据文件夹，或点击「使用默认位置」。');
        errorEl.hidden = false;
        return;
      }
      if (oobeIndex === oobeStepCount - 1) {
        saveUISettings();
        closeOobe();
        return;
      }
      showOobeStep(oobeIndex + 1);
    });
    document.querySelectorAll('input[name="oobeTheme"]').forEach(option => option.addEventListener('change', () => {
      if (!option.checked) return;
      uiSettings.theme = option.value;
      applyTheme();
      saveUISettings();
      syncOobeControls();
    }));
    byId('oobeAppFont').addEventListener('change', () => {
      uiSettings.appFont = byId('oobeAppFont').value;
      applyFontSettings();
      saveUISettings();
      appFontSetting.value = uiSettings.appFont;
    });
    byId('oobeFontSize').addEventListener('input', () => {
      uiSettings.appFontSize = Number(byId('oobeFontSize').value);
      byId('oobeFontSizeValue').textContent = `${uiSettings.appFontSize} px`;
      applyFontSettings();
      saveUISettings();
    });
    byId('oobeSplashEnabled').addEventListener('change', () => {
      uiSettings.splashAnimationEnabled = byId('oobeSplashEnabled').checked;
      applySplashSettings();
      saveUISettings();
      splashAnimationSetting.checked = uiSettings.splashAnimationEnabled !== false;
    });
    byId('oobeSplashPreset').addEventListener('change', () => {
      if (!splashPresetChoices.has(byId('oobeSplashPreset').value)) return;
      uiSettings.splashAnimationPreset = byId('oobeSplashPreset').value;
      applySplashSettings();
      saveUISettings();
      splashPresetSetting.value = uiSettings.splashAnimationPreset;
    });
    byId('oobeSplashSpeed').addEventListener('input', () => {
      byId('oobeSplashSpeedValue').textContent = formatSplashSpeed(Number(byId('oobeSplashSpeed').value) || 1);
    });
    byId('oobeSplashSpeed').addEventListener('change', () => {
      uiSettings.splashAnimationSpeed = splashSpeedToDuration(Number(byId('oobeSplashSpeed').value));
      const speed = splashDurationToSpeed(uiSettings.splashAnimationSpeed);
      byId('oobeSplashSpeed').value = String(speed);
      byId('oobeSplashSpeedValue').textContent = formatSplashSpeed(speed);
      applySplashSettings();
      saveUISettings();
      splashSpeedSetting.value = String(speed);
      splashSpeedValue.textContent = formatSplashSpeed(speed);
    });
    byId('oobeSplashPreview').addEventListener('click', () => {
      const button = byId('oobeSplashPreview');
      button.classList.add('is-busy');
      window.actaSplash?.replay();
      setTimeout(() => button.classList.remove('is-busy'), 1200);
    });
  }

  byId('changeAppDataFolder')?.addEventListener('click', async () => {
    const bridge = appDataBridge();
    if (!bridge) return;
    const path = await bridge.chooseAppDataFolder().catch(() => null);
    if (!path) return;
    const status = byId('appDataStatus');
    try {
      await bridge.prepareAppData(path);
      appDataState.path = path;
      appDataState.ready = true;
      await bridge.saveAppDataSettings(JSON.stringify(uiSettings, null, 2)).catch(() => {});
      updateAppDataSettingsRow();
      setStatus(status, appearanceText('软件数据位置已更新，设置已迁移。'), 'success');
    } catch (error) {
      setStatus(status, `${appearanceText('无法使用该文件夹：')}${error?.message || error}`, 'error');
    }
  });
  byId('openAppDataFolder')?.addEventListener('click', () => {
    const bridge = appDataBridge();
    if (bridge && appDataState.path) bridge.openPath?.(appDataState.path);
  });

  byId('openOobeButton')?.addEventListener('click', () => {
    openOobe({}, { fromSettings: true });
  });

  void initSoftwareData();

  requestAnimationFrame(() => {
    const startView = document.querySelector(`[data-view="${uiSettings.defaultView}"]`);
    if (startView) startView.click();
  });
})();
