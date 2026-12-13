//! DLSS 5, installed by the launcher itself.
//!
//! No external tool: this module does what DLSS5 One-Click does, in the same
//! order, from the same official sources, straight into the game folder.
//!
//! 1. ReShade add-on build — reshade.me's `ReShade_Setup_<ver>_Addon.exe`
//!    carries the DLLs in an appended zip; `ReShade64.dll` is dropped as
//!    `dxgi.dll`, which is what DX12 games load first.
//! 2. Shader headers — `ReShade.fxh`, `ReShadeUI.fxh`, `DrawText.fxh`.
//! 3. DLSS5-Feeder — `jlrouzies-fr/DLSS5-Feeder` latest release zip:
//!    `dlss5-feed.addon64` + `DLSS5_Feed.fx`.
//! 4. LumeniteFX — pinned commit, `lumenite_*.fx` + `include/*.fxh` + the
//!    blue-noise texture; it computes the motion vectors for DX12 games.
//! 5. `ReShade.ini`, `ReShadePreset.ini` and `dlss5-feed.cfg` — search paths,
//!    `DLSS5_MV_PROVIDER=3`, `Lumenite_Kernel` above `DLSS5_Feed`.
//! 6. The neural consumer: RenoDX DLSS5 (`renodx-dlss5.addon64`) and NVIDIA's
//!    DLSSNR runtime (`nvngx_dlssnr.dll`), from the RHI repository — the same
//!    source DLSS5-Feeder's own installer takes them from. The feeder only
//!    manufactures the DLSS request; without this add-on there is no neural
//!    pass and no "DLSS 5 Neural Rendering" panel in the ReShade overlay
//!    (its log line reads `renodx-dlss5*.addon64 not found next to this
//!    add-on`). A plain `nvngx_dlss.dll` copy from the game's own
//!    `streamline\` folder goes beside it when the game ships one.
//!
//! `data\` and `cache\` are never read or written. A marker listing every file
//! placed here makes the section show "installed" and lets a clean removal take
//! back exactly those files.

use std::{
    fs,
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use anyhow::{Context, Result, bail, ensure};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

/// Where ReShade publishes its builds.
const RESHADE_HOME: &str = "https://reshade.me";
/// Newest version seen when reshade.me cannot be asked.
const RESHADE_LAST_KNOWN: &str = "6.8.0";
/// The common shader headers every ReShade effect includes.
const RESHADE_SHADERS_RAW: &str =
    "https://raw.githubusercontent.com/crosire/reshade-shaders/slim/Shaders/";
const RESHADE_HEADERS: [&str; 3] = ["ReShade.fxh", "ReShadeUI.fxh", "DrawText.fxh"];
/// The add-on that rebuilds DLSS 5 as a ReShade pass.
const FEEDER_REPO: &str = "jlrouzies-fr/DLSS5-Feeder";
/// Pinned before upstream renamed `lumenite_*.fx`, which broke every install.
const LUMENITE_ZIP: &str =
    "https://codeload.github.com/umar-afzaal/LumeniteFX/zip/a6d42fc9851b55fcb134ab8bb1199122fafbda13";

const RESHADE_PROXY: &str = "dxgi.dll";
const FEEDER_ADDON: &str = "dlss5-feed.addon64";
const FEEDER_FX: &str = "DLSS5_Feed.fx";
const FEEDER_CFG: &str = "dlss5-feed.cfg";
/// Where the RenoDX DLSS5 add-on and NVIDIA's DLSSNR runtime are published.
const RHI_REPO: &str = "RankFTW/rhi-repo";
const RENODX_ADDON: &str = "renodx-dlss5.addon64";
const DLSSNR_DLL: &str = "nvngx_dlssnr.dll";
const DLSS_DLL: &str = "nvngx_dlss.dll";
const MARKER: &str = ".larpception-dlss5.json";
const MV_PROVIDER_DEFINE: &str = "DLSS5_MV_PROVIDER=3";
const TECHNIQUE_LUMENITE: &str = "Lumenite_Kernel@lumenite_Kernel.fx";
const TECHNIQUE_FEED: &str = "DLSS5_Feed@DLSS5_Feed.fx";

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dlss5Info {
    /// The executable DLSS 5 would be installed beside.
    pub exe: Option<PathBuf>,
    /// Every file placed by the launcher is still there.
    pub installed: bool,
    /// The DLSS5-Feeder release the install came from.
    pub feeder_version: Option<String>,
    /// The ReShade version the install came from.
    pub reshade_version: Option<String>,
    /// The RenoDX DLSS5 add-on release the install came from.
    pub renodx_version: Option<String>,
    /// Seconds since the epoch, formatted by the interface.
    pub installed_at: Option<u64>,
    /// Files placed, relative to the game folder.
    pub files: Vec<String>,
    /// Files the marker names that are no longer on disk.
    pub missing: Vec<String>,
    /// Why DLSS 5 cannot be installed here, when it cannot.
    pub problem: Option<String>,
}

#[derive(Clone, Deserialize)]
struct GitHubRelease {
    tag_name: String,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Clone, Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Deserialize, Serialize)]
struct Marker {
    feeder: String,
    reshade: String,
    #[serde(default)]
    renodx: Option<String>,
    installed_at: u64,
    files: Vec<String>,
}

fn http_client(timeout: Duration) -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(timeout)
        .user_agent(format!("LarpCeption-Launcher/{}", crate::updater::CURRENT_VERSION))
        .build()
        .context("Building the HTTP client")
}

/// Every host used below, and nothing else.
fn allowed_host(url: &str) -> bool {
    url.strip_prefix("https://")
        .and_then(|rest| rest.split('/').next())
        .is_some_and(|host| {
            matches!(
                host,
                "github.com"
                    | "objects.githubusercontent.com"
                    | "release-assets.githubusercontent.com"
                    | "codeload.github.com"
                    | "raw.githubusercontent.com"
                    | "reshade.me"
            )
        })
}

fn emit(app: Option<&AppHandle>, stage: &str, message: impl Into<String>, bytes: u64, total: Option<u64>) {
    let Some(app) = app else { return };
    let _ = app.emit(
        "dlss5-progress",
        crate::updater::UpdateProgress {
            stage: stage.to_owned(),
            message: message.into(),
            bytes,
            total,
        },
    );
}

fn now_secs() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

fn read_marker(game: &Path) -> Option<Marker> {
    serde_json::from_str(&fs::read_to_string(game.join(MARKER)).ok()?).ok()
}

/// Downloads `url` into `dest`, reporting progress, and never from a host this
/// launcher does not know.
fn download(
    client: &reqwest::blocking::Client,
    url: &str,
    dest: &Path,
    label: &str,
    app: Option<&AppHandle>,
) -> Result<u64> {
    ensure!(allowed_host(url), "Refusing to download {label} from an unknown host");
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).with_context(|| format!("Creating {}", dir.display()))?;
    }
    emit(app, "dlss5", format!("Downloading {label}…"), 0, None);
    let response = client
        .get(url)
        .header("Accept", "application/octet-stream")
        .send()
        .with_context(|| format!("Downloading {label}"))?;
    let status = response.status();
    ensure!(status.is_success(), "The {label} download returned HTTP {status}");
    let total = response.content_length();
    let mut reader = response;
    let mut file = fs::File::create(dest).with_context(|| format!("Writing {}", dest.display()))?;
    let mut buffer = vec![0u8; 64 * 1024];
    let mut written = 0u64;
    let mut reported = 0u64;
    loop {
        let read = reader.read(&mut buffer).context("Reading a download")?;
        if read == 0 {
            break;
        }
        file.write_all(&buffer[..read])?;
        written += read as u64;
        if written - reported >= 4 * 1024 * 1024 {
            reported = written;
            emit(app, "dlss5", format!("Downloading {label}…"), written, total);
        }
    }
    file.sync_all().ok();
    emit(app, "dlss5", format!("{label} downloaded"), written, total);
    Ok(written)
}

fn download_text(client: &reqwest::blocking::Client, url: &str) -> Result<String> {
    ensure!(allowed_host(url), "Refusing to download from an unknown host");
    let response = client.get(url).send().with_context(|| format!("Asking {url}"))?;
    ensure!(response.status().is_success(), "{url} returned HTTP {}", response.status());
    response.text().with_context(|| format!("Reading the {url} response"))
}

/// `ReShade64` or `ReShade32`, read from the PE header of the game executable.
fn pe_bitness(exe: &Path) -> Result<u8> {
    let mut file = fs::File::open(exe).with_context(|| format!("Opening {}", exe.display()))?;
    let mut head = [0u8; 0x40];
    file.read_exact(&mut head).context("Reading the executable header")?;
    ensure!(&head[0..2] == b"MZ", "{} is not a Windows executable", exe.display());
    let offset = u32::from_le_bytes([head[0x3c], head[0x3d], head[0x3e], head[0x3f]]) as u64;
    file.seek(SeekFrom::Start(offset + 4))?;
    let mut machine = [0u8; 2];
    file.read_exact(&mut machine)?;
    Ok(match u16::from_le_bytes(machine) {
        0x8664 => 64,
        0x014c => 32,
        other => bail!("The game executable has an unknown machine type 0x{other:04x}"),
    })
}

fn is_reshade_dll(path: &Path) -> bool {
    fs::read(path).is_ok_and(|bytes| bytes.windows(7).any(|w| w == b"ReShade"))
}

/// Copies one member of a zip to `dest`, whatever folder it sits in.
fn extract_named(zip_path: &Path, wanted: &str, dest: &Path) -> Result<()> {
    let file = fs::File::open(zip_path).with_context(|| format!("Opening {}", zip_path.display()))?;
    let mut archive = zip::ZipArchive::new(file).context("Reading the downloaded zip")?;
    let names: Vec<String> = archive.file_names().map(str::to_owned).collect();
    let index = names
        .iter()
        .position(|name| {
            let tail = name.replace('\\', "/");
            tail.rsplit('/').next().is_some_and(|last| last.eq_ignore_ascii_case(wanted))
        })
        .with_context(|| format!("The zip holds no {wanted}"))?;
    let mut entry = archive.by_index(index).context("Reading a zip entry")?;
    if let Some(dir) = dest.parent() {
        fs::create_dir_all(dir).with_context(|| format!("Creating {}", dir.display()))?;
    }
    let mut file = fs::File::create(dest).with_context(|| format!("Writing {}", dest.display()))?;
    std::io::copy(&mut entry, &mut file)?;
    file.sync_all().ok();
    Ok(())
}

/// The reshade.me page names the newest add-on installer; the known-good
/// version is used when the page cannot be read.
fn reshade_version(client: &reqwest::blocking::Client) -> String {
    let page = download_text(client, RESHADE_HOME).ok();
    let version = page.as_deref().and_then(|html| {
        let needle = "/downloads/ReShade_Setup_";
        let mut rest = html;
        while let Some(at) = rest.find(needle) {
            rest = &rest[at + needle.len()..];
            let digits: String = rest
                .chars()
                .take_while(|c| c.is_ascii_digit() || *c == '.')
                .collect();
            if rest[digits.len()..].starts_with("_Addon.exe") && !digits.is_empty() {
                return Some(digits);
            }
        }
        None
    });
    version.unwrap_or_else(|| RESHADE_LAST_KNOWN.to_owned())
}

/// A small INI that keeps every line it did not have to touch.
#[derive(Default)]
struct Ini {
    lines: Vec<String>,
}

impl Ini {
    fn load(path: &Path) -> Self {
        let lines = fs::read_to_string(path)
            .map(|text| text.lines().map(str::to_owned).collect())
            .unwrap_or_default();
        Ini { lines }
    }

    fn section_of(line: &str) -> Option<String> {
        let trimmed = line.trim();
        if trimmed.len() >= 2 && trimmed.starts_with('[') && trimmed.ends_with(']') {
            Some(trimmed[1..trimmed.len() - 1].trim().to_ascii_lowercase())
        } else {
            None
        }
    }

    fn find(&self, section: &str, key: &str) -> Option<usize> {
        let want = section.to_ascii_lowercase();
        let mut current = String::new();
        for (index, line) in self.lines.iter().enumerate() {
            if let Some(name) = Self::section_of(line) {
                current = name;
                continue;
            }
            if current != want {
                continue;
            }
            if let Some((name, _)) = line.split_once('=') {
                if name.trim().eq_ignore_ascii_case(key) {
                    return Some(index);
                }
            }
        }
        None
    }

    fn get(&self, section: &str, key: &str) -> Option<String> {
        let index = self.find(section, key)?;
        self.lines[index].split_once('=').map(|(_, value)| value.trim().to_owned())
    }

    fn set(&mut self, section: &str, key: &str, value: &str) {
        if let Some(index) = self.find(section, key) {
            self.lines[index] = format!("{key}={value}");
            return;
        }
        if section.is_empty() {
            self.lines.insert(0, format!("{key}={value}"));
            return;
        }
        let want = section.to_ascii_lowercase();
        let mut current = String::new();
        let mut after: Option<usize> = None;
        let mut header: Option<usize> = None;
        for (index, line) in self.lines.iter().enumerate() {
            if let Some(name) = Self::section_of(line) {
                if name == want {
                    header = Some(index);
                }
                current = name;
                continue;
            }
            if current == want && !line.trim().is_empty() {
                after = Some(index);
            }
        }
        match (after, header) {
            (Some(at), _) => self.lines.insert(at + 1, format!("{key}={value}")),
            (None, Some(at)) => self.lines.insert(at + 1, format!("{key}={value}")),
            (None, None) => {
                if self.lines.last().is_some_and(|line| !line.trim().is_empty()) {
                    self.lines.push(String::new());
                }
                self.lines.push(format!("[{section}]"));
                self.lines.push(format!("{key}={value}"));
            }
        }
    }

    fn save(&self, path: &Path) -> Result<()> {
        let mut text = self.lines.join("\r\n");
        text.push_str("\r\n");
        fs::write(path, text).with_context(|| format!("Writing {}", path.display()))
    }
}

fn split_list(text: &str) -> Vec<String> {
    text.split(',')
        .map(str::trim)
        .filter(|item| !item.is_empty())
        .map(str::to_owned)
        .collect()
}

fn ensure_define(existing: &str, define: &str) -> String {
    let mut items = split_list(existing);
    if !items.iter().any(|item| item == define) {
        items.push(define.to_owned());
    }
    items.join(",")
}

fn ensure_search_paths(existing: &str, required: &str) -> String {
    let mut items: Vec<String> = split_list(existing)
        .into_iter()
        .filter(|item| !item.contains("\\**\\**"))
        .collect();
    if !items.iter().any(|item| item.eq_ignore_ascii_case(required)) {
        items.insert(0, required.to_owned());
    }
    items.join(",")
}

/// The RenoDX DLSS5 card that says NR needs its Streamline hooks: the game's
/// DLSS inputs go through NVIDIA Streamline, which the default NGX-only hook
/// mode (`EnableHooks=2`) cannot read, so every DLSS frame is skipped.
const STREAMLINE_SETTING_CARD: &str = "card=streamline_setting";

/// Follows the add-on's own advice from its last run in `dir` (beside
/// larp.exe): when `ReShade.log` shows the `streamline_setting` card and
/// `ReShade.ini` is on NGX-only hooks, switches `[RenoDX.DLSS5]
/// EnableHooks` to 1 (Streamline hooks). Off (`0`) and an explicit 1 are left
/// alone. Returns what it did, for the launch log.
pub fn apply_streamline_hooks_advice(dir: &Path) -> Option<String> {
    let log = fs::read(dir.join("ReShade.log")).ok()?;
    if !String::from_utf8_lossy(&log).contains(STREAMLINE_SETTING_CARD) {
        return None;
    }
    let path = dir.join("ReShade.ini");
    // A log older than the ini predates the user's last edit (setting 2 back
    // after a crash at boot, as the add-on suggests): do not undo it.
    let modified = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).ok();
    if let (Some(log_time), Some(ini_time)) = (modified(&dir.join("ReShade.log")), modified(&path)) {
        if log_time < ini_time {
            return None;
        }
    }
    let mut ini = Ini::load(&path);
    if ini.get("RenoDX.DLSS5", "EnableHooks")?.trim() != "2" {
        return None;
    }
    ini.set("RenoDX.DLSS5", "EnableHooks", "1");
    ini.save(&path).ok()?;
    Some(
        "DLSS 5: the RenoDX add-on reported that this game's DLSS goes through NVIDIA Streamline: EnableHooks=1 set in ReShade.ini, as it asks (set it back to 2 if the game crashes at boot)."
            .to_owned(),
    )
}

fn write_reshade_ini(game: &Path) -> Result<()> {
    let path = game.join("ReShade.ini");
    let mut ini = Ini::load(&path);
    let effect = ensure_search_paths(
        &ini.get("GENERAL", "EffectSearchPaths").unwrap_or_default(),
        r".\reshade-shaders\Shaders\**",
    );
    ini.set("GENERAL", "EffectSearchPaths", &effect);
    let texture = ensure_search_paths(
        &ini.get("GENERAL", "TextureSearchPaths").unwrap_or_default(),
        r".\reshade-shaders\Textures\**",
    );
    ini.set("GENERAL", "TextureSearchPaths", &texture);
    if ini.get("GENERAL", "PresetPath").is_none() {
        ini.set("GENERAL", "PresetPath", r".\ReShadePreset.ini");
    }
    let defines = ensure_define(
        &ini.get("GENERAL", "PreprocessorDefinitions").unwrap_or_default(),
        MV_PROVIDER_DEFINE,
    );
    ini.set("GENERAL", "PreprocessorDefinitions", &defines);
    // Load the neural consumer from DllMain: it hooks the game's NGX calls,
    // which are already running by the time a late add-on load would see them.
    let addons = ensure_search_paths(
        &ini.get("ADDON", "LoadFromDllMain").unwrap_or_default(),
        RENODX_ADDON,
    );
    ini.set("ADDON", "LoadFromDllMain", &addons);
    ini.save(&path)
}

fn write_preset(game: &Path) -> Result<()> {
    let path = game.join("ReShadePreset.ini");
    let mut ini = Ini::load(&path);
    let ours = [TECHNIQUE_LUMENITE, TECHNIQUE_FEED];
    for key in ["Techniques", "TechniqueSorting"] {
        if key == "TechniqueSorting" && ini.get("", key).is_none() {
            continue;
        }
        let mut list: Vec<String> = ours.iter().map(|item| (*item).to_owned()).collect();
        list.extend(
            split_list(&ini.get("", key).unwrap_or_default())
                .into_iter()
                .filter(|item| !ours.contains(&item.as_str())),
        );
        ini.set("", key, &list.join(","));
    }
    let defines = ensure_define(
        &ini.get("", "PreprocessorDefinitions").unwrap_or_default(),
        MV_PROVIDER_DEFINE,
    );
    ini.set("", "PreprocessorDefinitions", &defines);
    ini.save(&path)
}

/// `dlss5-feed.cfg` as the Feeder's own save layout writes it, tuned for a DX12
/// game: engine velocity, Lumenite motion vectors, auto profile on first attach.
fn write_feeder_cfg(game: &Path) -> Result<()> {
    let text = "enabled=1\n\
mode=2\n\
hdr=-1\n\
depth_inverted=-1\n\
flags=-1\n\
reset_every=0\n\
warmup_rebuild=180\n\
rebuild=0\n\
log_frames=3\n\
create_delay=60\n\
preset=0\n\
work_resolution=100\n\
work_upscale=1\n\
work_sharpness=0.30\n\
gpu_timeout_ms=2000\n\
buffer_home=1\n\
async_home=0\n\
sync_home=0\n\
mv_scale_x=1.000\n\
mv_scale_y=1.000\n\
stall_log_ms=50\n\
reset_mode=2\n\
log_detail=1\n\
log_detail_every=60\n\
light_stab=0\n\
light_stab_strength=0.350\n\
light_stab_max_delta=0.060\n\
ofa_enabled=0\n\
ofa_grid=2\n\
ofa_perf=10\n\
engine_velocity=1\n\
velocity_cand=-1\n\
velocity_decode=0\n\
velocity_scale=1.000\n\
quality_preset=auto\n\
auto_profile_applied=0\n\
auto_profile=\n";
    let path = game.join(FEEDER_CFG);
    fs::write(&path, text).with_context(|| format!("Writing {}", path.display()))
}

/// The newest RHI release whose tag starts with `prefix` (the endpoint
/// returns newest first), preferring a `-nvidia` signed build when asked:
/// the DLSSNR tags carry both NVIDIA's signed runtime and community patches,
/// and only the signed one creates the neural feature on RTX 50 cards.
fn pick_rhi_release<'a>(
    releases: &'a [GitHubRelease],
    prefix: &str,
    prefer_nvidia: bool,
) -> Option<&'a GitHubRelease> {
    let matches = |release: &GitHubRelease| {
        release.tag_name.to_ascii_lowercase().starts_with(prefix)
    };
    if prefer_nvidia {
        if let Some(release) = releases
            .iter()
            .find(|release| matches(release) && release.tag_name.to_ascii_lowercase().ends_with("-nvidia"))
        {
            return Some(release);
        }
    }
    releases.iter().find(|release| matches(release))
}

fn rhi_release(
    client: &reqwest::blocking::Client,
    base: &Path,
    prefix: &str,
    prefer_nvidia: bool,
    cache_key: &str,
) -> Result<GitHubRelease> {
    let url = format!("https://api.github.com/repos/{RHI_REPO}/releases?per_page=50");
    let body = crate::updater::cached_release(client, &url, Some(base), cache_key)?;
    let releases: Vec<GitHubRelease> =
        serde_json::from_str(&body).context("Parsing the RHI release list")?;
    pick_rhi_release(&releases, prefix, prefer_nvidia).cloned().with_context(|| {
        format!("The RHI repository publishes no release tagged {prefix}*")
    })
}

/// LumeniteFX: `Shaders/lumenite_*.fx`, `Shaders/include/*.fxh` and the
/// blue-noise texture, keeping their own folder names.
fn install_lumenite(zip_path: &Path, game: &Path) -> Result<Vec<String>> {
    let file = fs::File::open(zip_path).with_context(|| format!("Opening {}", zip_path.display()))?;
    let mut archive = zip::ZipArchive::new(file).context("LumeniteFX download is not a valid zip")?;
    let names: Vec<String> = archive.file_names().map(str::to_owned).collect();
    let mut installed = Vec::new();
    let mut found_shader = false;
    for (index, raw) in names.iter().enumerate() {
        let normalized = raw.replace('\\', "/");
        let lower = normalized.to_ascii_lowercase();
        let Some(original) = normalized.rsplit('/').next() else { continue };
        let last = original.to_ascii_lowercase();
        let shaders = game.join("reshade-shaders").join("Shaders");
        let dest = if lower.contains("/shaders/include/") && last.ends_with(".fxh") {
            Some((
                shaders.join("include").join(original),
                format!("reshade-shaders/Shaders/include/{original}"),
            ))
        } else if lower.contains("/shaders/") && last.starts_with("lumenite") && last.ends_with(".fx") {
            found_shader = true;
            Some((shaders.join(original), format!("reshade-shaders/Shaders/{original}")))
        } else if lower.contains("/textures/") && last == "lumenite_bluenoise256.png" {
            Some((
                game.join("reshade-shaders").join("Textures").join(original),
                format!("reshade-shaders/Textures/{original}"),
            ))
        } else {
            None
        };
        let Some((dest, shown)) = dest else { continue };
        if let Some(dir) = dest.parent() {
            fs::create_dir_all(dir).with_context(|| format!("Creating {}", dir.display()))?;
        }
        let mut entry = archive.by_index(index).context("Reading a LumeniteFX entry")?;
        let mut out = fs::File::create(&dest).with_context(|| format!("Writing {}", dest.display()))?;
        std::io::copy(&mut entry, &mut out)?;
        installed.push(shown);
    }
    ensure!(found_shader, "The LumeniteFX archive layout changed: no lumenite_*.fx shader in it");
    Ok(installed)
}

fn read_marker_or_empty(game: &Path) -> Vec<String> {
    read_marker(game).map(|marker| marker.files).unwrap_or_default()
}

/// What DLSS 5 looks like for this executable, without touching the network.
pub fn check(exe: &Path) -> Result<Dlss5Info> {
    let mut info = Dlss5Info { exe: Some(exe.to_path_buf()), ..Dlss5Info::default() };
    if !exe.is_file() {
        info.problem = Some(format!("The game executable is missing: {}", exe.display()));
        return Ok(info);
    }
    let game = exe
        .parent()
        .with_context(|| format!("{} has no folder", exe.display()))?
        .to_path_buf();
    let marker = read_marker(&game);
    let files = marker.as_ref().map(|marker| marker.files.clone()).unwrap_or_default();
    info.feeder_version = marker.as_ref().map(|marker| marker.feeder.clone());
    info.reshade_version = marker.as_ref().map(|marker| marker.reshade.clone());
    info.renodx_version = marker
        .as_ref()
        .and_then(|marker| marker.renodx.clone());
    info.installed_at = marker.as_ref().map(|marker| marker.installed_at);
    info.missing = files
        .iter()
        .filter(|relative| !game.join(relative.as_str()).is_file())
        .cloned()
        .collect();
    info.files = files;
    let essentials = [
        RESHADE_PROXY,
        FEEDER_ADDON,
        FEEDER_CFG,
        RENODX_ADDON,
        DLSSNR_DLL,
        "reshade-shaders/Shaders/DLSS5_Feed.fx",
        "ReShadePreset.ini",
    ];
    info.installed = marker.is_some()
        && info.missing.is_empty()
        && essentials.iter().all(|relative| game.join(relative).is_file());
    Ok(info)
}

/// Downloads and places everything DLSS 5 needs, in the game folder.
pub fn install(base: &Path, exe: &Path, app: Option<&AppHandle>) -> Result<Dlss5Info> {
    ensure!(exe.is_file(), "The game executable is missing: {}", exe.display());
    let game = exe
        .parent()
        .with_context(|| format!("{} has no folder", exe.display()))?
        .to_path_buf();
    let bitness = pe_bitness(exe)?;
    let client = http_client(Duration::from_secs(600))?;
    let work = tempfile::TempDir::new().context("Creating a temporary folder")?;
    let mut written: Vec<String> = Vec::new();

    // A proxy DLL this launcher did not place is left alone: replacing another
    // injector silently is how a game stops booting with no trace of why.
    let proxy = game.join(RESHADE_PROXY);
    if proxy.is_file() && !is_reshade_dll(&proxy) {
        bail!(
            "{} already exists and is not ReShade (DXVK, Special K, another injector?). Move it away first.",
            proxy.display()
        );
    }

    // 1. ReShade, as dxgi.dll.
    let (reshade, setup_url) = {
        let version = reshade_version(&client);
        (version.clone(), format!("{RESHADE_HOME}/downloads/ReShade_Setup_{version}_Addon.exe"))
    };
    let setup = work.path().join("ReShade_Setup_Addon.exe");
    download(&client, &setup_url, &setup, "ReShade", app)?;
    let dll = if bitness == 64 { "ReShade64.dll" } else { "ReShade32.dll" };
    extract_named(&setup, dll, &proxy)?;
    written.push(RESHADE_PROXY.to_owned());
    emit(app, "dlss5", format!("ReShade {reshade} in place"), 0, None);

    // 2. Shader headers.
    let shaders = game.join("reshade-shaders").join("Shaders");
    for header in RESHADE_HEADERS {
        let dest = shaders.join(header);
        if !dest.is_file() {
            let bytes = download_text(&client, &format!("{RESHADE_SHADERS_RAW}{header}"))?;
            fs::create_dir_all(&shaders)?;
            fs::write(&dest, bytes).with_context(|| format!("Writing {}", dest.display()))?;
            written.push(format!("reshade-shaders/Shaders/{header}"));
        }
    }

    // 3. DLSS5-Feeder: add-on + effect.
    let release_url = format!("https://api.github.com/repos/{FEEDER_REPO}/releases/latest");
    let body = crate::updater::cached_release(&client, &release_url, Some(base), "dlss5-feeder")?;
    let release: GitHubRelease =
        serde_json::from_str(&body).context("Parsing the DLSS5-Feeder release metadata")?;
    let feeder = release.tag_name.trim_start_matches(['v', 'V']).to_owned();
    let asset = release
        .assets
        .iter()
        .find(|asset| {
            let name = asset.name.to_ascii_lowercase();
            name.ends_with(".zip") && !name.contains("sha256") && !name.contains("addon")
        })
        .with_context(|| format!("DLSS5-Feeder {feeder} publishes no zip"))?;
    let feeder_zip = work.path().join("dlss5-feeder.zip");
    download(&client, &asset.browser_download_url, &feeder_zip, "DLSS5-Feeder", app)?;
    extract_named(&feeder_zip, FEEDER_ADDON, &game.join(FEEDER_ADDON))?;
    written.push(FEEDER_ADDON.to_owned());
    extract_named(&feeder_zip, FEEDER_FX, &shaders.join(FEEDER_FX))?;
    written.push(format!("reshade-shaders/Shaders/{FEEDER_FX}"));

    // 4. LumeniteFX: the motion vectors the Feed effect reads on DX12.
    let lumenite_zip = work.path().join("lumenitefx.zip");
    download(&client, LUMENITE_ZIP, &lumenite_zip, "LumeniteFX", app)?;
    written.extend(install_lumenite(&lumenite_zip, &game)?);

    // 5. The three configuration files.
    write_reshade_ini(&game)?;
    write_preset(&game)?;
    write_feeder_cfg(&game)?;
    written.push("ReShade.ini".to_owned());
    written.push("ReShadePreset.ini".to_owned());
    written.push(FEEDER_CFG.to_owned());

    // 6. The neural consumer: RenoDX DLSS5 add-on + NVIDIA's DLSSNR runtime.
    //    The feeder manufactures the DLSS request, but this add-on is what
    //    answers it with the neural pass and the overlay panel; DLSS5-Feeder's
    //    own installer always places the pair together.
    let renodx = rhi_release(&client, base, "renodx-dlss5-", false, "rhi-renodx")?;
    let renodx_version = renodx
        .tag_name
        .trim_start_matches("renodx-dlss5-")
        .to_owned();
    let renodx_asset = renodx
        .assets
        .iter()
        .find(|asset| asset.name.to_ascii_lowercase().ends_with(".zip"))
        .with_context(|| format!("RenoDX DLSS5 {} publishes no zip", renodx.tag_name))?;
    let renodx_zip = work.path().join("renodx-dlss5.zip");
    download(
        &client,
        &renodx_asset.browser_download_url,
        &renodx_zip,
        "RenoDX DLSS5",
        app,
    )?;
    extract_named(&renodx_zip, RENODX_ADDON, &game.join(RENODX_ADDON))?;
    written.push(RENODX_ADDON.to_owned());
    emit(
        app,
        "dlss5",
        format!("RenoDX DLSS5 {renodx_version} in place"),
        0,
        None,
    );

    let dlssnr = rhi_release(&client, base, "dlssnr-", true, "rhi-dlssnr")?;
    let dlssnr_asset = dlssnr
        .assets
        .iter()
        .find(|asset| asset.name.to_ascii_lowercase().ends_with(".zip"))
        .with_context(|| format!("DLSSNR {} publishes no zip", dlssnr.tag_name))?;
    let dlssnr_zip = work.path().join("dlssnr.zip");
    download(
        &client,
        &dlssnr_asset.browser_download_url,
        &dlssnr_zip,
        "DLSS 5 neural runtime (NVIDIA)",
        app,
    )?;
    extract_named(&dlssnr_zip, DLSSNR_DLL, &game.join(DLSSNR_DLL))?;
    written.push(DLSSNR_DLL.to_owned());

    // The consumer also wants a plain nvngx_dlss.dll beside the game. The
    // game's own copy is the matching version, so take it from there first.
    let dlss_beside = game.join(DLSS_DLL);
    if !dlss_beside.is_file() {
        for sub in ["streamline", "dlss"] {
            let src = game.join(sub).join(DLSS_DLL);
            if src.is_file() {
                fs::copy(&src, &dlss_beside).with_context(|| {
                    format!("Copying {} beside the game", src.display())
                })?;
                written.push(DLSS_DLL.to_owned());
                break;
            }
        }
    }

    let marker = Marker {
        feeder: feeder.clone(),
        reshade: reshade.clone(),
        renodx: Some(renodx_version),
        installed_at: now_secs(),
        files: written,
    };
    fs::write(game.join(MARKER), serde_json::to_vec_pretty(&marker)?)
        .with_context(|| format!("Writing {}", game.join(MARKER).display()))?;

    emit(app, "dlss5", "DLSS 5 installed", 0, None);
    check(exe)
}

/// Deletes exactly the files the marker lists, and nothing else.
pub fn uninstall(exe: &Path, app: Option<&AppHandle>) -> Result<String> {
    let game = exe
        .parent()
        .with_context(|| format!("{} has no folder", exe.display()))?
        .to_path_buf();
    let files = read_marker_or_empty(&game);
    ensure!(
        !files.is_empty(),
        "DLSS 5 was not installed by this launcher; there is nothing to remove"
    );
    let mut removed = 0usize;
    for relative in &files {
        let path = game.join(relative);
        if path.is_file() && fs::remove_file(&path).is_ok() {
            removed += 1;
        }
        // Leave no empty `reshade-shaders` behind; ignore folders still in use.
        if let Some(parent) = path.parent() {
            if parent.starts_with(&game) && parent != game {
                let _ = fs::remove_dir(parent);
            }
        }
    }
    let _ = fs::remove_file(game.join(MARKER));
    let _ = fs::remove_dir(game.join("reshade-shaders").join("Shaders"));
    let _ = fs::remove_dir(game.join("reshade-shaders"));
    emit(app, "dlss5", "DLSS 5 removed", 0, None);
    Ok(format!("{removed} file(s) removed"))
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_streamline_card_switches_ngx_only_hooks_to_streamline_hooks() {
        use super::apply_streamline_hooks_advice;
        let dir = tempfile::tempdir().unwrap();
        let ini = dir.path().join("ReShade.ini");
        let log = dir.path().join("ReShade.log");
        std::fs::write(&ini, "[GENERAL]\nPresetPath=.\\ReShadePreset.ini\n\n[RenoDX.DLSS5]\nConfigVersion=10\nEnableHooks=2\nNeuralUplift=0\n").unwrap();
        // No log, or a log without the card: nothing changes.
        assert_eq!(apply_streamline_hooks_advice(dir.path()), None);
        std::fs::write(&log, "INFO | NR-CARD v1 card=active tone=good trigger=change\n").unwrap();
        assert_eq!(apply_streamline_hooks_advice(dir.path()), None);
        // The card: EnableHooks=1, the rest of the file kept.
        std::fs::write(&log, "WARN | [DLSS 5] NR-CARD v1 card=streamline_setting tone=warn trigger=change\n").unwrap();
        assert!(apply_streamline_hooks_advice(dir.path()).is_some());
        let text = std::fs::read_to_string(&ini).unwrap();
        assert!(text.contains("EnableHooks=1") && !text.contains("EnableHooks=2"), "{text}");
        assert!(text.contains("NeuralUplift=0") && text.contains("PresetPath="), "{text}");
        // Already 1, or switched off by the user: left alone.
        assert_eq!(apply_streamline_hooks_advice(dir.path()), None);
        std::fs::write(&ini, "[RenoDX.DLSS5]\nEnableHooks=0\n").unwrap();
        assert_eq!(apply_streamline_hooks_advice(dir.path()), None);
        assert!(std::fs::read_to_string(&ini).unwrap().contains("EnableHooks=0"));
    }

    use super::*;

    #[test]
    fn only_known_hosts_are_downloaded_from() {
        assert!(allowed_host("https://reshade.me/downloads/ReShade_Setup_6.8.0_Addon.exe"));
        assert!(allowed_host("https://codeload.github.com/umar-afzaal/LumeniteFX/zip/abc"));
        assert!(allowed_host("https://raw.githubusercontent.com/crosire/reshade-shaders/slim/Shaders/ReShade.fxh"));
        assert!(allowed_host("https://objects.githubusercontent.com/x"));
        assert!(!allowed_host("http://reshade.me/x"));
        assert!(!allowed_host("https://example.org/x.zip"));
    }

    #[test]
    fn ini_keeps_other_lines_and_replaces_ours() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("ReShade.ini");
        fs::write(&path, "[GENERAL]\r\nEffectSearchPaths=.\\old\\**\r\nPresetPath=.\\Mine.ini\r\n\r\n[INPUT]\r\nKeyHome=36,0,0,0\r\n").unwrap();
        let mut ini = Ini::load(&path);
        let effect = ensure_search_paths(
            &ini.get("GENERAL", "EffectSearchPaths").unwrap_or_default(),
            r".\reshade-shaders\Shaders\**",
        );
        ini.set("GENERAL", "EffectSearchPaths", &effect);
        ini.save(&path).unwrap();
        let text = fs::read_to_string(&path).unwrap();
        assert!(text.contains(r"EffectSearchPaths=.\reshade-shaders\Shaders\**"));
        assert!(text.contains(r"PresetPath=.\Mine.ini"));
        assert!(text.contains("KeyHome=36,0,0,0"));
        assert_eq!(ini.get("GENERAL", "presetpath").as_deref(), Some(r".\Mine.ini"));
    }

    #[test]
    fn a_missing_section_is_created_once() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("ReShade.ini");
        let mut ini = Ini::load(&path);
        ini.set("GENERAL", "EffectSearchPaths", "a");
        ini.set("GENERAL", "PresetPath", "b");
        ini.save(&path).unwrap();
        let text = fs::read_to_string(&path).unwrap();
        assert_eq!(text.matches("[GENERAL]").count(), 1);
        assert!(text.contains("EffectSearchPaths=a"));
        assert!(text.contains("PresetPath=b"));
    }

    #[test]
    fn defines_are_added_once() {
        assert_eq!(ensure_define("", MV_PROVIDER_DEFINE), "DLSS5_MV_PROVIDER=3");
        assert_eq!(ensure_define("FOO=1", MV_PROVIDER_DEFINE), "FOO=1,DLSS5_MV_PROVIDER=3");
        assert_eq!(
            ensure_define("FOO=1,DLSS5_MV_PROVIDER=3", MV_PROVIDER_DEFINE),
            "FOO=1,DLSS5_MV_PROVIDER=3"
        );
    }

    #[test]
    fn the_broken_double_search_path_is_dropped() {
        let fixed = ensure_search_paths(r".\reshade-shaders\Shaders\**\**", r".\reshade-shaders\Shaders\**");
        assert_eq!(fixed, r".\reshade-shaders\Shaders\**");
    }

    #[test]
    fn a_missing_executable_is_reported_without_the_network() {
        let dir = tempfile::tempdir().unwrap();
        let info = check(&dir.path().join("nope.exe")).unwrap();
        assert!(!info.installed);
        assert!(info.problem.unwrap().contains("missing"));
    }

    #[test]
    fn nothing_is_removed_without_a_marker() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("larp.exe");
        fs::write(&exe, b"MZ").unwrap();
        let error = uninstall(&exe, None).unwrap_err().to_string();
        assert!(error.contains("nothing to remove"), "{error}");
    }

    /// A real install against the real sources, in a scratch folder: proves the
    /// zips still carry what is extracted and that removal takes it all back.
    /// Run with `cargo test --bins live_install -- --ignored --nocapture`.
    #[test]
    #[ignore = "downloads about 60 MB from the network"]
    fn a_live_install_places_every_file_and_removal_takes_them_back() {
        let dir = tempfile::tempdir().unwrap();
        let game = dir.path().join("game");
        fs::create_dir_all(&game).unwrap();
        let exe = game.join("larp.exe");
        // Just enough of a PE header for the bitness read.
        let mut header = vec![0u8; 0x100];
        header[0] = b'M';
        header[1] = b'Z';
        header[0x3c..0x40].copy_from_slice(&0x40u32.to_le_bytes());
        header[0x40..0x44].copy_from_slice(b"PE\0\0");
        header[0x44..0x46].copy_from_slice(&0x8664u16.to_le_bytes());
        fs::write(&exe, &header).unwrap();

        let base = dir.path().join("base");
        fs::create_dir_all(&base).unwrap();
        let info = install(&base, &exe, None).unwrap();
        assert!(info.installed, "{info:?}");
        for file in [
            "dxgi.dll",
            "dlss5-feed.addon64",
            "dlss5-feed.cfg",
            "ReShade.ini",
            "ReShadePreset.ini",
            "reshade-shaders/Shaders/DLSS5_Feed.fx",
            "reshade-shaders/Shaders/ReShade.fxh",
            "reshade-shaders/Shaders/include/lumenite_Projections.fxh",
        ] {
            assert!(game.join(file).is_file(), "{file} is missing after install");
        }
        let preset = fs::read_to_string(game.join("ReShadePreset.ini")).unwrap();
        assert!(preset.contains(TECHNIQUE_LUMENITE), "{preset}");
        assert!(preset.contains(MV_PROVIDER_DEFINE), "{preset}");
        let proxy = fs::metadata(game.join("dxgi.dll")).unwrap().len();
        assert!(proxy > 1_000_000, "dxgi.dll is only {proxy} bytes");

        uninstall(&exe, None).unwrap();
        assert!(!game.join("dxgi.dll").exists());
        assert!(!game.join("dlss5-feed.addon64").exists());
        assert!(check(&exe).unwrap().files.is_empty());
    }
    #[test]
    fn the_rhi_picker_takes_the_newest_match_and_prefers_signed_nr() {
        let mk = |tag: &str| GitHubRelease {
            tag_name: tag.to_owned(),
            assets: Vec::new(),
        };
        let releases = vec![
            mk("dlss-enabler-4.10.2"),
            mk("dlssnr-310.9.16"),
            mk("dlssnr-310.9.16-nvidia"),
            mk("renodx-dlss5-10.8.0"),
        ];
        assert_eq!(
            pick_rhi_release(&releases, "renodx-dlss5-", false)
                .unwrap()
                .tag_name,
            "renodx-dlss5-10.8.0"
        );
        assert_eq!(
            pick_rhi_release(&releases, "dlssnr-", true).unwrap().tag_name,
            "dlssnr-310.9.16-nvidia"
        );
        assert_eq!(
            pick_rhi_release(&releases, "dlssnr-", false).unwrap().tag_name,
            "dlssnr-310.9.16"
        );
        assert!(pick_rhi_release(&releases, "nope-", false).is_none());
    }

}
