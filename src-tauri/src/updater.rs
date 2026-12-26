//! 应用自更新：检查 GitHub Release → 下载对应平台的更新包 → 主应用退出后，
//! 同一个二进制以 `--acta-update-wizard <manifest>` 重新拉起"更新向导"实例，
//! 由向导完成安装并自动打开新版本。
//!
//! Release 资产统一为压缩包 `Acta-<版本>-<平台>-<架构>.zip`，包内单个
//! Acta.exe（Windows）/ Acta.dmg（macOS）/ Acta.apk（Android）；向导按文件
//! 名识别平台包体，安装前先解压（zip crate，无命令行窗口）。
//!
//! 平台差异：
//! - Windows（便携版单 exe）：向导等待主进程退出后，把运行中的 exe 改名为
//!   `*.acta-old`（Windows 允许改名运行中的映像），把解压出的新 exe 按原
//!   文件名（`Acta.exe`）放回原路径并启动；新版本下次启动时清理 `*.acta-old`。
//! - macOS：向导解压出 dmg 并挂载，替换 /Applications（或当前所在位置）里的
//!   `.app`，随后清除 quarantine 标记——优先用无密码的 `xattr -r -d`，仍带
//!   标记时弹终端运行 dmg 内自带的「修复启动损坏.command」（sudo 提权），等
//!   标记消失后再启动新版本。
//!
//! Windows 的换包与 macOS 的装包都在向导进程内完成：向导进程的映像即使被
//! 改名/删除（POSIX 语义）也继续运行，不受影响。

use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::cmp::Ordering;
use std::fs;
use std::io::Write as _;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, WebviewUrl, WebviewWindow};

/// 列出最近的 Release 而不是 /releases/latest：latest 端点永远只返回正式版，
/// 测试通道（beta）拿不到预发布版本。列表端点不含 draft，无需过滤。
const RELEASE_API: &str = "https://api.github.com/repos/MogroWangStudio/Acta/releases?per_page=30";
const USER_AGENT: &str = concat!("Acta-Updater/", env!("CARGO_PKG_VERSION"), " (+https://github.com/MogroWangStudio/Acta)");
pub const WIZARD_FLAG: &str = "--acta-update-wizard";
const UPDATE_DIR_NAME: &str = "acta-update";
const DOWNLOAD_EVENT: &str = "update://download";
const WIZARD_EVENT: &str = "update://wizard";
const REPAIR_SCRIPT_NAME: &str = "修复启动损坏.command";
/// 更换 Windows exe 时对杀软/索引器短暂锁文件的容忍重试。
#[cfg(target_os = "windows")]
const LOCK_RETRY_TIMES: usize = 6;
#[cfg(target_os = "windows")]
const LOCK_RETRY_DELAY: Duration = Duration::from_millis(400);
/// 修复脚本需要用户在终端里输入密码，等待标记消失的窗口放宽一些。
const REPAIR_WAIT: Duration = Duration::from_secs(180);

#[derive(Debug, Clone, Serialize)]
pub struct UpdateInfo {
    pub version: String,
    pub notes: String,
    pub asset_name: String,
    pub size: u64,
    pub url: String,
    /// 是否预发布（测试通道）。前端用它提示"这是 beta 版本"。
    pub prerelease: bool,
}

#[derive(Debug, Deserialize)]
struct ReleasePayload {
    tag_name: String,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    published_at: String,
    #[serde(default)]
    prerelease: bool,
    #[serde(default)]
    body: String,
    #[serde(default)]
    assets: Vec<ReleaseAsset>,
}

/// 版本列表里的一行。升降级方向与「正在使用」由前端比较版本号得出；
/// notes 是正文摘要，完整更新日志在发布页。
#[derive(Debug, Clone, Serialize)]
pub struct ReleaseEntry {
    pub version: String,
    pub html_url: String,
    pub published_at: String,
    pub notes: String,
    pub prerelease: bool,
    pub asset_name: String,
    pub size: u64,
    pub url: String,
}

#[derive(Debug, Clone, Deserialize)]
struct ReleaseAsset {
    name: String,
    size: u64,
    browser_download_url: String,
}

/// 主应用 → 向导的安装任务单。target 在主应用侧就解析好：
/// Windows 为 exe 自身路径，macOS 为应被替换的 .app 包目录。
/// from_version 是当前运行版本的完整版本号（可能带 -beta 后缀），
/// 向导只把它写进更新日志，不再用它拼新 exe 的文件名。
#[derive(Debug, Serialize, Deserialize)]
pub struct UpdateManifest {
    pub version: String,
    pub from_version: String,
    pub payload: PathBuf,
    pub target: PathBuf,
    pub pid: u32,
}

fn update_work_dir() -> PathBuf {
    std::env::temp_dir().join(UPDATE_DIR_NAME)
}

/// 解压更新压缩包，返回包内唯一载荷（Acta.exe / Acta.dmg）的落盘路径。
/// Release 资产固定"一个 zip 装一个文件"；解出零个条目视为资产异常。
fn extract_payload(zip_path: &Path, work_dir: &Path) -> Result<PathBuf, String> {
    let file = fs::File::open(zip_path).map_err(|error| format!("无法打开更新包：{error}"))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|error| format!("更新包损坏：{error}"))?;
    let mut extracted: Option<PathBuf> = None;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).map_err(|error| format!("更新包损坏：{error}"))?;
        if entry.is_dir() {
            continue;
        }
        // 条目名可能带路径前缀，只取文件名部分并过一遍安全检查。
        let raw_name = entry.name().to_string();
        let name = Path::new(&raw_name)
            .file_name()
            .and_then(|value| value.to_str())
            .ok_or("更新包内文件名无效")?
            .to_string();
        let destination = work_dir.join(sanitize_asset_name(&name)?);
        let mut output = fs::File::create(&destination).map_err(|error| error.to_string())?;
        std::io::copy(&mut entry, &mut output).map_err(|error| format!("解压失败：{error}"))?;
        output.flush().map_err(|error| error.to_string())?;
        extracted = Some(destination);
    }
    extracted.ok_or_else(|| "更新包里没有找到可安装的文件".into())
}

// ---- 版本比较 ----

/// tag → (major, minor, patch, prerelease 段)。
/// 预发布判定与 CI 发布规则同源：去 v 前缀后含 '-' 即预发布（4.3.0-beta1）。
fn parse_release_tag(tag: &str) -> Option<((u64, u64, u64), Option<String>)> {
    let trimmed = tag.trim().trim_start_matches(['v', 'V']);
    let (core, pre) = match trimmed.split_once('-') {
        Some((core, pre)) => (core, Some(pre.split_once('+').map(|(p, _)| p).unwrap_or(pre).to_string())),
        None => {
            let core = trimmed.split_once('+').map(|(c, _)| c).unwrap_or(trimmed);
            (core, None)
        }
    };
    let mut parts = core.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next()?.parse().ok()?;
    let patch = parts.next().unwrap_or("0").parse().ok()?;
    Some(((major, minor, patch), pre))
}

/// 预发布段内的大小比较：连续数字按数值比（beta10 > beta9），否则按字符串比。
/// semver 规定数字段小于字符串段（1 < alpha）。
fn compare_pre_tokens(a: &str, b: &str) -> Ordering {
    let numeric = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit());
    match (numeric(a), numeric(b)) {
        (true, true) => a.parse::<u64>().unwrap_or(0).cmp(&b.parse::<u64>().unwrap_or(0)),
        (true, false) => Ordering::Less,
        (false, true) => Ordering::Greater,
        (false, false) => a.cmp(b),
    }
}

/// 把预发布段 token 化（"beta.2" → ["beta", "2"]，"beta2" → ["beta", "2"]）。
fn pre_tokens(pre: &str) -> Vec<String> {
    let mut tokens: Vec<String> = Vec::new();
    let mut buffer = String::new();
    let mut last_digit: Option<bool> = None;
    for c in pre.chars() {
        if c == '.' || c == '-' || c == '+' {
            if !buffer.is_empty() { tokens.push(std::mem::take(&mut buffer)); }
            last_digit = None;
            continue;
        }
        let digit = c.is_ascii_digit();
        if last_digit.map_or(false, |d| d != digit) {
            tokens.push(std::mem::take(&mut buffer));
        }
        buffer.push(c);
        last_digit = Some(digit);
    }
    if !buffer.is_empty() { tokens.push(buffer); }
    tokens
}

/// 完整的 Release tag 比较（semver）：数字段逐位比；同版本号时正式版大于
/// 一切预发布；预发布段逐 token 比。用于在 Release 列表里挑出"最新的、
/// 比当前新的"版本——4.3.0-beta1 < 4.3.0-beta2 < 4.3.0 < 4.3.1。
fn compare_release_tags(a: &str, b: &str) -> Ordering {
    let (Some(((a_major, a_minor, a_patch), a_pre)), Some(((b_major, b_minor, b_patch), b_pre))) =
        (parse_release_tag(a), parse_release_tag(b))
    else {
        return Ordering::Equal;
    };
    let core = (a_major, a_minor, a_patch).cmp(&(b_major, b_minor, b_patch));
    if core != Ordering::Equal {
        return core;
    }
    match (a_pre, b_pre) {
        (None, None) => Ordering::Equal,
        (None, Some(_)) => Ordering::Greater,
        (Some(_), None) => Ordering::Less,
        (Some(a), Some(b)) => {
            let (tokens_a, tokens_b) = (pre_tokens(&a), pre_tokens(&b));
            for (ta, tb) in tokens_a.iter().zip(tokens_b.iter()) {
                let order = compare_pre_tokens(ta, tb);
                if order != Ordering::Equal {
                    return order;
                }
            }
            tokens_a.len().cmp(&tokens_b.len())
        }
    }
}

fn release_asset_filter(name: &str) -> bool {
    // Release 资产统一为压缩包：Acta-<版本>-<平台>-<架构>.zip。
    if cfg!(target_os = "macos") {
        name.ends_with("-macos-arm64.zip")
    } else if cfg!(target_os = "windows") {
        name.ends_with("-windows-x64.zip")
    } else {
        false
    }
}

fn pick_asset<'a>(assets: &'a [ReleaseAsset], version: &str) -> Option<&'a ReleaseAsset> {
    // 优先取与 tag 版本同名的资产，退而求其次取该平台的任意一个。
    assets
        .iter()
        .find(|asset| release_asset_filter(&asset.name) && asset.name.contains(version))
        .or_else(|| assets.iter().find(|asset| release_asset_filter(&asset.name)))
}

/// 完整更新说明的长度上限：正常一版几千字，这里只防异常超大的正文。
const NOTES_MAX_CHARS: usize = 20_000;

/// 更新说明：原样保留 Markdown（前端负责排版），只做长度封顶。
fn notes_excerpt(body: &str, max_chars: usize) -> String {
    let text = body.trim();
    if text.chars().count() > max_chars {
        format!("{}…", text.chars().take(max_chars).collect::<String>())
    } else {
        text.to_string()
    }
}

async fn http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(10))
        .build()
        .map_err(|error| error.to_string())
}

// ---- 下载测速（检查 gh-proxy 等代理链路是否可用、速度几何） ----

#[derive(Debug, Clone, Serialize)]
pub struct SpeedProbe {
    /// HTTP 2xx 且确实读到了数据。
    pub ok: bool,
    pub status: u16,
    pub bytes: u64,
    pub elapsed_ms: u64,
    /// KB/s（按实际读到的字节与总耗时计，含握手）。
    pub kbps: u64,
}

/// GET 目标地址，读到 1 MB 或 8 秒即停——测速不是下载，样本够算速度就行，
/// 也不给代理与 GitHub 增加整包流量。慢网络（直连 GitHub CDN 常 < 50KB/s）
/// 读不满 1 MB 是常态：这里没有请求级总超时，只有「块间空闲 8 秒」的读帽，
/// 超时/中途断流时只要已读到样本就照样返回测速结果，读不到数据才算失败。
/// releases/download 与 gh-proxy.org 都遵循 302 → CDN，reqwest 默认跟随。
pub async fn probe_download_speed(url: String) -> Result<SpeedProbe, String> {
    const PROBE_BYTES_CAP: u64 = 1024 * 1024;
    const CHUNK_IDLE_CAP: Duration = Duration::from_secs(8);
    let start = Instant::now();
    let response = http_client()
        .await?
        .get(&url)
        .send()
        .await
        .map_err(|error| format!("无法连接：{error}"))?;
    let status = response.status().as_u16();
    let mut stream = response.bytes_stream();
    let mut received: u64 = 0;
    let mut stream_error: Option<String> = None;
    while received < PROBE_BYTES_CAP {
        match tokio::time::timeout(CHUNK_IDLE_CAP, stream.next()).await {
            Err(_idle) => break, // 块间空闲超过 8 秒：拿已有样本收工
            Ok(None) => break,   // 流自然结束
            Ok(Some(Ok(chunk))) => {
                received += chunk.len() as u64;
            }
            Ok(Some(Err(error))) => {
                stream_error = Some(error.to_string());
                break;
            }
        }
    }
    let elapsed = start.elapsed();
    if received == 0 {
        let detail = stream_error.unwrap_or_else(|| "服务器没有返回数据".into());
        return Err(format!("读取中断：{detail}"));
    }
    let seconds = elapsed.as_secs_f64().max(0.001);
    Ok(SpeedProbe {
        // 部分样本（时间帽/断流截断）同样是有效测速：状态 2xx 且读到了数据。
        ok: (200..300).contains(&status),
        status,
        bytes: received,
        elapsed_ms: elapsed.as_millis() as u64,
        kbps: (received as f64 / 1024.0 / seconds).round() as u64,
    })
}

// ---- 主应用侧入口（lib.rs 以 #[tauri::command] 薄包装后注册） ----

/// 更新通道：stable 只收正式版，beta 连预发布一起收。
fn accepts_prerelease(channel: &str) -> bool {
    channel.eq_ignore_ascii_case("beta")
}

/// 在 Release 列表里挑出「通道允许、比当前新、版本号最大」的那一个。
/// 不依赖 GitHub 的返回顺序：列表是按发布时间排的，补发的旧版本或先发布的
/// beta 都可能排在前面——取首个会把 beta9 当成 beta10 之后的最新版。
fn newest_update_candidate<'a>(releases: &'a [ReleasePayload], current_tag: &str, beta: bool) -> Option<&'a ReleasePayload> {
    releases
        .iter()
        .filter(|release| {
            let is_prerelease = release.prerelease || release.tag_name.trim_start_matches(['v', 'V']).contains('-');
            if !beta && is_prerelease {
                return false;
            }
            compare_release_tags(&release.tag_name, current_tag) == Ordering::Greater
        })
        .max_by(|a, b| compare_release_tags(&a.tag_name, &b.tag_name))
}

/// 查询 GitHub Release 列表，按通道筛选出比当前版本新的最新版本。
/// 通道规则与 CI 发布规则同源：tag 含 '-' 即预发布，stable 通道一律跳过。
pub async fn check_for_update(app: AppHandle, channel: Option<String>) -> Result<Option<UpdateInfo>, String> {
    let beta = accepts_prerelease(channel.as_deref().unwrap_or("stable"));
    let version = app.package_info().version.clone();
    let current_tag = version.to_string();
    let response = http_client()
        .await?
        .get(RELEASE_API)
        .header("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(15))
        .send()
        .await
        .map_err(|error| format!("无法连接 GitHub：{error}"))?;
    if !response.status().is_success() {
        return Err(format!("GitHub 返回了 {}", response.status()));
    }
    let releases: Vec<ReleasePayload> = response.json().await.map_err(|error| error.to_string())?;
    let Some(release) = newest_update_candidate(&releases, &current_tag, beta) else {
        return Ok(None);
    };
    let version_tag = release.tag_name.trim_start_matches(['v', 'V']).to_string();
    let asset = match pick_asset(&release.assets, &version_tag) {
        Some(asset) => asset.clone(),
        None => return Err("新版本没有提供当前平台的安装包".into()),
    };
    Ok(Some(UpdateInfo {
        prerelease: release.prerelease || version_tag.contains('-'),
        version: version_tag,
        notes: notes_excerpt(&release.body, NOTES_MAX_CHARS),
        asset_name: asset.name,
        size: asset.size,
        url: asset.browser_download_url,
    }))
}

/// 版本列表：把近期 Release 按版本号从新到旧列出来，供「关于 → 版本列表」
/// 选择任意一个版本安装。只保留当前平台确实有安装包的发布——列表里的每一行
/// 都必须点得动，否则「可降级到 4.2.0」会变成一句空话。
/// channel 只决定要不要预发布；降级方向由前端确认，这里不做「比当前新」过滤。
pub async fn list_releases(channel: Option<String>) -> Result<Vec<ReleaseEntry>, String> {
    let beta = accepts_prerelease(channel.as_deref().unwrap_or("beta"));
    let response = http_client()
        .await?
        .get(RELEASE_API)
        .header("Accept", "application/vnd.github+json")
        .timeout(Duration::from_secs(15))
        .send()
        .await
        .map_err(|error| format!("无法连接 GitHub：{error}"))?;
    if !response.status().is_success() {
        return Err(format!("GitHub 返回了 {}", response.status()));
    }
    let releases: Vec<ReleasePayload> = response.json().await.map_err(|error| error.to_string())?;
    let mut entries: Vec<ReleaseEntry> = releases
        .into_iter()
        .filter_map(|release| {
            let version = release.tag_name.trim_start_matches(['v', 'V']).to_string();
            let prerelease = release.prerelease || version.contains('-');
            if !beta && prerelease {
                return None;
            }
            let asset = pick_asset(&release.assets, &version)?.clone();
            Some(ReleaseEntry {
                version,
                html_url: release.html_url,
                published_at: release.published_at,
                notes: notes_excerpt(&release.body, NOTES_MAX_CHARS),
                prerelease,
                asset_name: asset.name,
                size: asset.size,
                url: asset.browser_download_url,
            })
        })
        .collect();
    entries.sort_by(|a, b| compare_release_tags(&b.version, &a.version));
    entries.dedup_by(|a, b| compare_release_tags(&a.version, &b.version) == Ordering::Equal);
    Ok(entries)
}

/// 流式下载更新包到临时目录，进度经 `update://download` 事件广播。
/// 若本地已有同名且同大小的完整文件（上次"稍后"留下的），直接复用。
pub async fn download_update(
    window: WebviewWindow,
    url: String,
    asset_name: String,
    expected_size: u64,
) -> Result<String, String> {
    let work_dir = update_work_dir();
    fs::create_dir_all(&work_dir).map_err(|error| error.to_string())?;
    let destination = work_dir.join(sanitize_asset_name(&asset_name)?);
    if destination.is_file() && fs::metadata(&destination).map(|meta| meta.len()).unwrap_or(0) == expected_size {
        return Ok(destination.to_string_lossy().into_owned());
    }

    let response = http_client()
        .await?
        .get(&url)
        .timeout(Duration::from_secs(30 * 60))
        .send()
        .await
        .map_err(|error| format!("下载失败：{error}"))?;
    if !response.status().is_success() {
        return Err(format!("下载失败：GitHub 返回 {}", response.status()));
    }
    let total = response.content_length().unwrap_or(expected_size);
    let mut stream = response.bytes_stream();
    let mut file = fs::File::create(&destination).map_err(|error| error.to_string())?;
    let mut received: u64 = 0;
    // 进度节流：总量 1% 或 256KB 起步，避免高频 IPC 拖慢下载。
    let mut next_report: u64 = total.div_ceil(100).max(256 * 1024);
    while let Some(chunk) = stream.next().await {
        let chunk = chunk.map_err(|error| format!("下载中断：{error}"))?;
        file.write_all(&chunk).map_err(|error| error.to_string())?;
        received += chunk.len() as u64;
        if received >= next_report || received == total {
            next_report = received + total.div_ceil(100).max(256 * 1024);
            let _ = window.emit(
                DOWNLOAD_EVENT,
                json!({ "received": received, "total": total, "percent": if total > 0 { received * 100 / total } else { 0 } }),
            );
        }
    }
    file.flush().map_err(|error| error.to_string())?;
    drop(file);
    if total > 0 && received != total {
        let _ = fs::remove_file(&destination);
        return Err("下载不完整，请重试".into());
    }
    Ok(destination.to_string_lossy().into_owned())
}

/// 检查下载文件名，防路径拼接意外（GitHub 资产名总是安全的，双保险）。
fn sanitize_asset_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty()
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains("..")
        || Path::new(trimmed).file_name().and_then(|value| value.to_str()) != Some(trimmed)
    {
        return Err("更新包文件名无效".into());
    }
    Ok(trimmed.to_string())
}

/// 写任务单并以向导模式拉起自身的第二个实例，随即由前端关闭主窗口。
pub async fn prepare_restart(app: AppHandle, payload: String, version: String) -> Result<bool, String> {
    let payload_path = PathBuf::from(&payload);
    if !payload_path.is_file() {
        return Err("更新包不存在，请重新下载".into());
    }
    let self_path = std::env::current_exe().map_err(|error| error.to_string())?;
    let target = resolve_update_target(&self_path)?;
    let manifest = UpdateManifest {
        version,
        from_version: app.package_info().version.to_string(),
        payload: payload_path,
        target,
        pid: std::process::id(),
    };
    let work_dir = update_work_dir();
    fs::create_dir_all(&work_dir).map_err(|error| error.to_string())?;
    let manifest_path = work_dir.join("manifest.json");
    fs::write(&manifest_path, serde_json::to_string(&manifest).map_err(|error| error.to_string())?)
        .map_err(|error| error.to_string())?;
    Command::new(&self_path)
        .arg(WIZARD_FLAG)
        .arg(&manifest_path)
        .spawn()
        .map_err(|error| format!("无法启动更新向导：{error}"))?;
    Ok(true)
}

/// 当前运行位置对应的更新目标：
/// - Windows：exe 自身；
/// - macOS：从 /Applications 或 ~/Applications 运行 → 原地替换；从 dmg 等
///   临时位置运行 → 作为全新安装落到 /Applications。
/// 平台差异必须用 #[cfg] 编译期分流：cfg!() 是运行时布尔，两个分支在所有
/// 平台都会被编译，Windows 上会引用不存在的 macOS 专用函数。
fn resolve_update_target(self_path: &Path) -> Result<PathBuf, String> {
    #[cfg(target_os = "windows")]
    {
        return Ok(self_path.to_path_buf());
    }
    #[cfg(target_os = "macos")]
    {
        let bundle =
            running_bundle(self_path).ok_or("无法定位当前应用包，请从「应用程序」文件夹运行更新")?;
        let parent = bundle.parent().map(Path::to_path_buf).unwrap_or_default();
        let home_applications = std::env::var("HOME")
            .map(|home| PathBuf::from(home).join("Applications"))
            .unwrap_or_default();
        if parent == PathBuf::from("/Applications")
            || (!home_applications.as_os_str().is_empty() && parent == home_applications)
        {
            return Ok(bundle);
        }
        return Ok(PathBuf::from("/Applications").join(bundle.file_name().ok_or("应用包名称无效")?));
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    Err("当前平台不支持应用内自动更新".into())
}

#[cfg(target_os = "macos")]
fn running_bundle(self_path: &Path) -> Option<PathBuf> {
    let mut ancestor = self_path.parent()?;
    loop {
        if ancestor.extension().and_then(|value| value.to_str()) == Some("app") {
            return Some(ancestor.to_path_buf());
        }
        ancestor = ancestor.parent()?;
    }
}

// ---- 更新向导 ----

/// 向导当前阶段，格式 "stage|message"；供向导页面加载后补齐错过的早期事件。
static WIZARD_STAGE: Mutex<String> = Mutex::new(String::new());

#[tauri::command]
fn wizard_stage() -> String {
    WIZARD_STAGE.lock().map(|stage| stage.clone()).unwrap_or_default()
}

/// 向导页面要展示的版本信息；任务单读不出来时返回空值，由阶段事件报错。
#[tauri::command]
fn wizard_info(manifest: tauri::State<'_, WizardManifest>) -> serde_json::Value {
    let parsed = fs::read_to_string(&manifest.0)
        .ok()
        .and_then(|raw| serde_json::from_str::<UpdateManifest>(&raw).ok());
    json!({
        "version": parsed.as_ref().map(|value| value.version.clone()).unwrap_or_default(),
        "from": parsed.as_ref().map(|value| value.from_version.clone()).unwrap_or_default(),
        "platform": std::env::consts::OS,
    })
}

/// 安装失败时打开已下载安装包所在的文件夹，供手动安装。
#[tauri::command]
fn wizard_open_folder() -> Result<(), String> {
    let program = if cfg!(target_os = "windows") { "explorer" } else { "/usr/bin/open" };
    Command::new(program)
        .arg(update_work_dir())
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

struct WizardManifest(PathBuf);

fn set_stage(app: &AppHandle, stage: &str, message: &str) {
    if let Ok(mut guarded) = WIZARD_STAGE.lock() {
        *guarded = format!("{stage}|{message}");
    }
    let _ = app.emit(WIZARD_EVENT, json!({ "stage": stage, "message": message }));
}

/// 构建向导模式的应用：独立的小 Builder（配置里的主窗口 create:false，不会
/// 出现）。generate_context! 在 lib.rs 只展开一次，context 由那里传入。
pub fn build_wizard_app(context: tauri::Context<tauri::Wry>, manifest_path: PathBuf) -> tauri::App<tauri::Wry> {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![wizard_stage, wizard_info, wizard_open_folder])
        .manage(WizardManifest(manifest_path.clone()))
        .setup(move |app| {
            // 与主应用共用便携 WebView2 数据目录，避免向导又在系统 AppData
            // 里生成 EBWebView（同运行时版本下多进程共享是受支持的场景）。
            // （mut 仅 Windows 分支使用。）
            #[allow(unused_mut)]
            let mut window_builder = tauri::WebviewWindowBuilder::new(
                app,
                "updater",
                WebviewUrl::App("index.html".into()),
            )
            .title("Acta · 更新")
            .inner_size(460.0, 400.0)
            .resizable(false)
            .maximizable(false)
            .minimizable(false)
            .always_on_top(true)
            .center()
            .initialization_script("window.__ACTA_UPDATER__ = true;");
            #[cfg(target_os = "windows")]
            if let Some(portable) = crate::portable_data_dir() {
                if fs::create_dir_all(&portable).is_ok() {
                    window_builder = window_builder.data_directory(portable.join("webview"));
                }
            }
            window_builder.build()?;
            let handle = app.handle().clone();
            let manifest_for_worker = manifest_path.clone();
            std::thread::spawn(move || install_worker(handle, manifest_for_worker));
            Ok(())
        })
        .build(context)
        .expect("error while building Acta updater")
}

fn install_worker(app: AppHandle, manifest_path: PathBuf) {
    let manifest = fs::read_to_string(&manifest_path)
        .ok()
        .and_then(|raw| serde_json::from_str::<UpdateManifest>(&raw).ok());
    let Some(manifest) = manifest else {
        set_stage(&app, "error", "更新清单读取失败，请手动安装已下载的更新包。");
        return;
    };
    match install(&app, &manifest) {
        Ok(message) => {
            // 任务单、安装包与挂载残留都完成使命，一并清理；失败时保留供手动恢复。
            let _ = fs::remove_dir_all(update_work_dir());
            set_stage(&app, "done", &message);
            // 自动重启保证：新版本进程被检测到后才安静退出；迟迟未出现
            // 则明确告知更新已完成、需手动启动，避免向导消失后应用也不见。
            let new_target = install_target(&manifest);
            let handle = app.clone();
            std::thread::spawn(move || {
                let deadline = Instant::now() + Duration::from_secs(10);
                while Instant::now() < deadline {
                    if launched_running(&new_target) {
                        // 给新版本留出完成启动的时间，再收掉向导窗口。
                        std::thread::sleep(Duration::from_millis(800));
                        handle.exit(0);
                        return;
                    }
                    std::thread::sleep(Duration::from_millis(500));
                }
                // 装好了只是没自己打开：不算失败，窗口留着等用户看完自己关。
                set_stage(&handle, "manual", "");
            });
        }
        Err(error) => set_stage(&app, "error", &error),
    }
}

/// 检测安装目标的新版本进程是否已在运行：自动重启的验收依据。
/// 注意向导自身与目标同名同路径，必须排除自身 pid。
fn launched_running(target: &Path) -> bool {
    let image = target
        .file_name()
        .and_then(|name| name.to_str())
        .map(str::to_string)
        .unwrap_or_default();
    if image.is_empty() {
        return false;
    }
    let own = std::process::id().to_string();
    #[cfg(target_os = "windows")]
    {
        Command::new("tasklist")
            .args(["/FI", &format!("IMAGENAME eq {image}"), "/FO", "CSV", "/NH"])
            .output()
            .map(|output| {
                String::from_utf8_lossy(&output.stdout)
                    .lines()
                    .any(|line| line.contains(&format!("\"{image}\"")) && !line.contains(&format!("\"{own}\"")))
            })
            .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        // 认程序本体的路径：只搜「Acta.app」会把负责启动它的 sh 命令也算进去。
        Command::new("pgrep")
            .args(["-f", &format!("{image}/Contents/MacOS/")])
            .output()
            .map(|output| {
                String::from_utf8_lossy(&output.stdout)
                    .lines()
                    .filter_map(|line| line.trim().parse::<u32>().ok())
                    .any(|pid| pid.to_string() != own)
            })
            .unwrap_or(false)
    }
}

fn install(app: &AppHandle, manifest: &UpdateManifest) -> Result<String, String> {
    set_stage(app, "wait", "等待应用退出…");
    wait_pid_exit(manifest.pid, Duration::from_secs(30));
    #[cfg(target_os = "windows")]
    return install_windows(app, manifest);
    #[cfg(target_os = "macos")]
    return install_macos(app, manifest);
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let _ = app;
        Err("当前平台不支持应用内自动更新".into())
    }
}

fn wait_pid_exit(pid: u32, timeout: Duration) {
    let deadline = Instant::now() + timeout;
    while pid_alive(pid) {
        if Instant::now() >= deadline {
            return;
        }
        std::thread::sleep(Duration::from_millis(300));
    }
}

fn pid_alive(pid: u32) -> bool {
    #[cfg(target_os = "windows")]
    {
        Command::new("tasklist")
            .args(["/FI", &format!("PID eq {pid}"), "/NH"])
            .output()
            .map(|output| String::from_utf8_lossy(&output.stdout).to_lowercase().contains("acta"))
            .unwrap_or(false)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Command::new("ps")
            .args(["-p", &pid.to_string()])
            .output()
            .map(|output| output.status.success())
            .unwrap_or(false)
    }
}

fn run_command(program: &str, args: &[&str]) -> Result<(), String> {
    let output = Command::new(program).args(args).output().map_err(|error| error.to_string())?;
    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if stderr.is_empty() { format!("{program} 退出码 {:?}", output.status.code()) } else { stderr })
    }
}

/// rename → 跨卷时回退 copy+delete。
#[cfg(target_os = "windows")]
fn move_file(from: &Path, to: &Path) -> Result<(), String> {
    match fs::rename(from, to) {
        Ok(()) => Ok(()),
        Err(rename_error) => fs::copy(from, to)
            .map(|_| ())
            .and_then(|_| fs::remove_file(from).map_err(|error| error))
            .map_err(|_| rename_error.to_string()),
    }
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\\''"))
}

/// 向导安装后新版本应落到的路径。Windows 也保持用户硬盘上的原文件名
/// （`Acta.exe`）：带版本号的文件名会让快捷方式、开机自启与用户习惯的
/// 路径在每次更新后失效，版本信息在应用内可见，不需要靠文件名承载。
/// install_worker 的"新进程检测"与 install_windows 的实际落点必须同源。
fn install_target(manifest: &UpdateManifest) -> PathBuf {
    manifest.target.clone()
}

/// Windows：等待退出 → 解压更新包 → 运行中的 exe 改名为 *.acta-old → 新 exe
/// 以原文件名放回原路径 → 启动。
#[cfg(target_os = "windows")]
fn install_windows(app: &AppHandle, manifest: &UpdateManifest) -> Result<String, String> {
    set_stage(app, "install", "正在解压更新包…");
    let work_dir = update_work_dir();
    fs::create_dir_all(&work_dir).map_err(|error| error.to_string())?;
    let payload = extract_payload(&manifest.payload, &work_dir)?;
    set_stage(app, "install", "正在替换应用…");
    let target = &manifest.target;
    let final_target = install_target(manifest);
    let backup = target.with_file_name(format!(
        "{}.acta-old",
        target.file_name().and_then(|name| name.to_str()).unwrap_or("Acta.exe")
    ));
    let _ = fs::remove_file(&backup);
    let mut rename_error = String::from("目标文件被占用");
    for _ in 0..LOCK_RETRY_TIMES {
        match fs::rename(target, &backup) {
            Ok(()) => {
                rename_error = String::new();
                break;
            }
            Err(error) => {
                rename_error = error.to_string();
                std::thread::sleep(LOCK_RETRY_DELAY);
            }
        }
    }
    if !rename_error.is_empty() {
        return Err(format!("无法替换应用文件（可能被占用）：{rename_error}"));
    }
    move_file(&payload, &final_target).map_err(|error| format!("无法放置新版本：{error}"))?;
    set_stage(app, "launch", "正在启动新版本…");
    Command::new(&final_target).spawn().map_err(|error| format!("无法启动新版本：{error}"))?;
    Ok("更新完成".to_string())
}

/// 新版本启动后清理上一次更新留下的旧 exe（向导进程退出前无法删除自己的
/// 映像）。更新会改名当前 exe 产生 `*.acta-old` 备份；扫描同目录下所有
/// `.acta-old` 结尾的文件（只有 Acta 的更新流程会制造这种文件），不依赖
/// 文件名里的版本号。
#[cfg(target_os = "windows")]
pub fn cleanup_stale_backup() {
    let Ok(self_path) = std::env::current_exe() else { return };
    let Some(dir) = self_path.parent() else { return };
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        let is_backup = path
            .file_name()
            .and_then(|name| name.to_str())
            .map(|name| name.ends_with(".acta-old"))
            .unwrap_or(false);
        if !is_backup || !path.is_file() {
            continue;
        }
        // 向导可能仍在收尾，稍等重试；仍失败就留给下次启动。
        for _ in 0..3 {
            match fs::remove_file(&path) {
                Ok(()) => break,
                Err(error) if error.kind() == std::io::ErrorKind::PermissionDenied => {
                    std::thread::sleep(Duration::from_millis(500));
                }
                Err(_) => break,
            }
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn cleanup_stale_backup() {}

/// macOS：解压更新包 → 挂载 dmg → 替换 .app → 清 quarantine（必要时弹终端跑
/// 修复脚本）→ 启动。
#[cfg(target_os = "macos")]
fn install_macos(app: &AppHandle, manifest: &UpdateManifest) -> Result<String, String> {
    let work_dir = update_work_dir();
    let mount = work_dir.join("mount");
    let _ = fs::remove_dir_all(&mount);
    fs::create_dir_all(&mount).map_err(|error| error.to_string())?;
    set_stage(app, "install", "正在解压更新包…");
    let dmg = extract_payload(&manifest.payload, &work_dir)?;
    set_stage(app, "install", "正在挂载更新包…");
    let mount_arg = mount.to_string_lossy().into_owned();
    let payload_arg = dmg.to_string_lossy().into_owned();
    run_command(
        "hdiutil",
        &["attach", "-nobrowse", "-readonly", "-mountpoint", mount_arg.as_str(), payload_arg.as_str()],
    )
    .map_err(|error| format!("无法挂载更新包：{error}"))?;

    let source_app = find_mounted_app(&mount).ok_or("更新包里没有找到应用")?;
    // 修复脚本必须在卸载前拷出来。
    let repair_script = {
        let candidate = mount.join(REPAIR_SCRIPT_NAME);
        if candidate.is_file() {
            let destination = work_dir.join(REPAIR_SCRIPT_NAME);
            let _ = fs::copy(&candidate, &destination);
            destination.is_file().then_some(destination)
        } else {
            None
        }
    };

    set_stage(app, "install", "正在安装新版本…");
    install_bundle(app, &source_app, &manifest.target)?;

    // 卸载尽力而为；失败不影响已完成的安装。
    let mount_arg = mount.to_string_lossy().into_owned();
    for _ in 0..3 {
        if run_command("hdiutil", &["detach", mount_arg.as_str()]).is_ok() {
            break;
        }
        std::thread::sleep(Duration::from_millis(600));
    }
    if mount.is_dir() {
        let _ = run_command("hdiutil", &["detach", "-force", mount_arg.as_str()]);
    }

    set_stage(app, "repair", "正在清除隔离标记…");
    let mut message = "更新完成".to_string();
    if !clear_quarantine(&manifest.target) {
        // 无密码清理失败（例如文件归 root 所有）→ 弹终端运行 dmg 自带的修复脚本。
        match repair_script {
            Some(script) => {
                let script_arg = script.to_string_lossy().into_owned();
                let _ = run_command("/usr/bin/xattr", &["-d", "com.apple.quarantine", script_arg.as_str()]);
                use std::os::unix::fs::PermissionsExt;
                let _ = fs::set_permissions(&script, fs::Permissions::from_mode(0o755));
                match Command::new("/usr/bin/open").arg(&script).spawn() {
                    Ok(_) => {
                        set_stage(app, "terminal", "请在弹出的终端窗口中输入密码完成修复…");
                        if !wait_quarantine_cleared(&manifest.target, REPAIR_WAIT) {
                            message = "修复脚本未完成，新版本可能无法启动；请稍后手动运行修复脚本。".into();
                        }
                    }
                    Err(error) => {
                        message = format!("无法打开修复脚本（{error}），请手动运行 dmg 里的修复脚本。");
                    }
                }
            }
            None => message = "更新包内没有修复脚本，新版本可能无法启动；请手动清除隔离标记。".into(),
        }
    }

    set_stage(app, "launch", "正在启动新版本…");
    let launch = format!("sleep 1; open {}", shell_quote(&manifest.target.to_string_lossy()));
    Command::new("/bin/sh")
        .arg("-c")
        .arg(&launch)
        .spawn()
        .map_err(|error| format!("无法启动新版本：{error}"))?;
    Ok(message)
}

#[cfg(target_os = "macos")]
fn find_mounted_app(mount: &Path) -> Option<PathBuf> {
    let mut found = None;
    let entries = fs::read_dir(mount).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() && path.extension().and_then(|value| value.to_str()) == Some("app") {
            found = Some(path);
            break;
        }
    }
    found
}

/// 替换 .app：用户身份的 rm+cp 通常足够（拖拽安装的应用归用户所有）；
/// 权限不足时走 osascript 管理员授权（系统原生密码框）。
#[cfg(target_os = "macos")]
fn install_bundle(app: &AppHandle, source_app: &Path, target: &Path) -> Result<(), String> {
    let source = source_app.to_string_lossy().into_owned();
    let destination = target.to_string_lossy().into_owned();
    let remove = run_command("/bin/rm", &["-rf", &destination]);
    let copy = run_command("/bin/cp", &["-R", &source, &destination]);
    match (remove, copy) {
        (Ok(()), Ok(())) if target.is_dir() => Ok(()),
        _ => {
            set_stage(app, "admin", "需要管理员权限完成安装，请在弹窗中确认…");
            let script = format!("rm -rf {destination} && cp -R {source} {destination}");
            let apple_script = format!("do shell script \"{}\" with administrator privileges", script);
            let output = Command::new("osascript")
                .args(["-e", &apple_script])
                .output()
                .map_err(|error| error.to_string())?;
            if output.status.success() && target.is_dir() {
                Ok(())
            } else {
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                Err(if stderr.is_empty() { "安装新版本失败".into() } else { stderr })
            }
        }
    }
}

#[cfg(target_os = "macos")]
fn quarantine_present(target: &Path) -> bool {
    let target_arg = target.to_string_lossy().into_owned();
    Command::new("/usr/bin/xattr")
        .args(["-p", "com.apple.quarantine", target_arg.as_str()])
        .output()
        .map(|output| output.status.success())
        .unwrap_or(false)
}

/// 清除 quarantine。先静默 `xattr -r -d`（拖拽安装的应用归用户所有，无需密码）；
/// 返回是否已彻底清除。
#[cfg(target_os = "macos")]
fn clear_quarantine(target: &Path) -> bool {
    let target_arg = target.to_string_lossy().into_owned();
    let _ = run_command("/usr/bin/xattr", &["-r", "-d", "com.apple.quarantine", target_arg.as_str()]);
    !quarantine_present(target)
}

#[cfg(target_os = "macos")]
fn wait_quarantine_cleared(target: &Path, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    while quarantine_present(target) {
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(1000));
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_tags() {
        assert_eq!(parse_release_tag("v3.2.1"), Some(((3, 2, 1), None)));
        assert_eq!(parse_release_tag("3.10.0"), Some(((3, 10, 0), None)));
        assert_eq!(parse_release_tag("v4.3.0-beta1"), Some(((4, 3, 0), Some("beta1".into()))));
        assert_eq!(parse_release_tag("release-42"), None);
    }

    #[test]
    fn orders_prerelease_tags() {
        use compare_release_tags as cmp;
        // beta 递进与"beta < 正式"的 semver 次序；beta10 按数值大于 beta9。
        assert_eq!(cmp("v4.3.0-beta1", "4.3.0-beta2"), Ordering::Less);
        assert_eq!(cmp("4.3.0-beta9", "4.3.0-beta10"), Ordering::Less);
        assert_eq!(cmp("4.3.0-beta10", "4.3.0-beta9"), Ordering::Greater);
        assert_eq!(cmp("4.3.0-beta1", "4.3.0"), Ordering::Less);
        assert_eq!(cmp("4.3.0", "4.2.9"), Ordering::Greater);
        assert_eq!(cmp("v4.3.0", "4.3.0"), Ordering::Equal);
        // 跨版本号：4.3.0-beta1 依然大于 4.2.9。
        assert_eq!(cmp("4.3.0-beta1", "4.2.9"), Ordering::Greater);
    }

    fn fake_release(tag: &str) -> ReleasePayload {
        ReleasePayload {
            tag_name: tag.to_string(),
            html_url: String::new(),
            published_at: String::new(),
            prerelease: tag.contains('-'),
            body: String::new(),
            assets: Vec::new(),
        }
    }

    #[test]
    fn picks_newest_candidate_by_version_not_list_order() {
        // 列表故意按「发布时间」排：补发的 beta9 排在 beta10 前面。
        let releases = vec![
            fake_release("v4.3.0-beta9"),
            fake_release("v4.3.0-beta10"),
            fake_release("v4.3.0-beta2"),
        ];
        assert_eq!(
            newest_update_candidate(&releases, "4.3.0-beta5", true).map(|release| release.tag_name.as_str()),
            Some("v4.3.0-beta10")
        );
        // 稳定通道跳过预发布：没有候选。
        assert!(newest_update_candidate(&releases, "4.3.0-beta5", false).is_none());
        // 已经是最新（beta10）时不再提示。
        assert!(newest_update_candidate(&releases, "4.3.0-beta10", true).is_none());
    }

    // Windows 更新不再改文件名，替换测试也随之取消。
    #[test]
    fn sanitizes_names() {
        assert!(sanitize_asset_name("Acta-4.3.0-macos-arm64.zip").is_ok());
        assert!(sanitize_asset_name("../evil.zip").is_err());
        assert!(sanitize_asset_name("").is_err());
        assert!(sanitize_asset_name("a/b.zip").is_err());
    }
}
