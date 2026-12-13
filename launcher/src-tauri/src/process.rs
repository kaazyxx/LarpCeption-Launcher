use std::{
    fs::{self, File, OpenOptions},
    io::{BufRead, BufReader, Read, Write},
    path::{Path, PathBuf},
    process::{Child, Command, ExitStatus, Stdio},
    sync::{Arc, Mutex, mpsc},
    thread,
    time::{Duration, Instant},
};

use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};

use crate::{
    config::{self, Config, GAME_EXE},
    settings::{self, DEFAULT, SETTINGS, Values},
};

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Play,
    Shaders,
    Profile,
}

impl Kind {
    fn label(self) -> &'static str {
        match self {
            Self::Play => "Play",
            Self::Shaders => "Prepare Shaders",
            Self::Profile => "NVIDIA Shader Profile",
        }
    }
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Status {
    kind: Kind,
    active: bool,
    message: String,
    done: Option<u64>,
    total: Option<u64>,
    failed: bool,
}

#[derive(Serialize, Clone)]
pub struct Line {
    pub source: &'static str,
    pub text: String,
}

#[derive(Default)]
struct Active {
    kind: Option<Kind>,
    child: Option<Child>,
    cancelled: bool,
}

#[derive(Clone, Default)]
pub struct Runner {
    active: Arc<Mutex<Active>>,
}

pub fn command(path: impl AsRef<std::ffi::OsStr>) -> Command {
    let mut command = Command::new(path);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    command
}

fn ps_single_quote(text: &str) -> String {
    format!("'{}'", text.replace('\'', "''"))
}

/// The shader heap size the launcher applies: 2048 MiB, the size NVIDIA
/// recommends for 12 GB cards and up.
pub(crate) const NVPROFILE_MB: &str = "2048";

#[cfg(windows)]
pub(crate) fn run_nvprofile_elevated(exe: &Path, root: &Path) -> bool {
    let script = format!(
        // LarpCeption applies the profile only with `--mb` (1024 or 2048).
        "$p = Start-Process -FilePath {} -ArgumentList 'nv-profile','--mb','{}' -WorkingDirectory {} -Verb RunAs -Wait -PassThru; exit $p.ExitCode",
        ps_single_quote(&exe.to_string_lossy()),
        NVPROFILE_MB,
        ps_single_quote(&root.to_string_lossy()),
    );
    command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &script])
        .status()
        .is_ok_and(|s| s.success() || s.code() == Some(3))
}

#[cfg(not(windows))]
pub(crate) fn run_nvprofile_elevated(_exe: &Path, _root: &Path) -> bool {
    false
}

/// Whether the driver profile is still at its 512 MiB default (`true`: it
/// should be raised) or could not be read at all.
pub(crate) fn nvprofile_missing(exe: &Path, root: &Path) -> Option<bool> {
    let out = command(exe).current_dir(root).arg("nv-profile").output().ok()?;
    let text = String::from_utf8_lossy(&out.stdout);
    if text.contains("shader heap not set") {
        return Some(true);
    }
    if text.contains("shader heap") {
        return Some(false);
    }
    None
}

/// Warns in the launcher console before Play / Prepare Shaders when foreign
/// files (such as Victory/ReVictory or LarpCity shader packs) are mixed into
/// LarpCeption's `shader-replace/` folder.
fn warn_foreign_shaders(config: &Config, root: &Path, output: &mut Output) {
    let Some(dir) = crate::pcsetup::resolve_shader_replace_dir(config, root) else {
        return;
    };
    let audit = crate::pcsetup::audit_shader_replace(&dir);
    if audit.foreign_files.is_empty() {
        return;
    }
    let marker = if audit.has_victory_marker {
        " (Victory / ReVictory shader pack detected)"
    } else {
        ""
    };
    output.note(&format!(
        "Warning: found {} foreign file(s) in shader-replace{marker} — foreign shader packs can cause missing pipelines or a black 3D world. Open PC Setup -> Remove foreign shaders to clean it.",
        audit.foreign_files.len(),
    ));
}

/// Silently ensures the NVIDIA driver shader-heap profile is registered for
/// `larp.exe` before launching Play; prompts UAC once only when exit code 2
/// indicates the profile needs administrator privileges to be created/updated.
fn ensure_nvprofile(exe: &Path, root: &Path, output: &mut Output) {
    let is_nvidia = crate::hardware::detect()
        .gpu
        .is_some_and(|gpu| gpu.to_ascii_lowercase().contains("nvidia"));
    if !is_nvidia || !exe.is_file() {
        return;
    }
    if nvprofile_missing(exe, root) != Some(true) {
        return;
    }
    output.message("Applying NVIDIA driver shader profile (UAC prompt)…");
    output.note("NVIDIA driver shader heap profile needs one-time administrator approval.");
    if run_nvprofile_elevated(exe, root) {
        output.note("NVIDIA driver shader heap profile applied.");
    } else {
        output.note("Skipped NVIDIA driver shader heap profile (elevation canceled or failed); continuing launch.");
    }
}

pub fn runtime_dir(exe: &Path) -> Result<PathBuf> {
    config::validate_path("larpExe", exe)?;
    Ok(exe
        .parent()
        .context("The LARP executable needs a parent directory")?
        .to_owned())
}

fn resolve_runtime_dir(root: &Path, game_dir: &Path, subdir: &str, marker: &str) -> Option<PathBuf> {
    [root.join(subdir), game_dir.join("bin").join(subdir)]
        .into_iter()
        .find(|dir| dir.join(marker).is_file())
}

fn resolve_mfg_unlocker(
    root: &Path,
    game_dir: &Path,
    launch: &config::LaunchOptions,
    streamline_present: bool,
) -> Result<Option<PathBuf>> {
    if !launch.use_mfg_unlocker || !streamline_present {
        return Ok(None);
    }
    if !launch.mfg_unlocker.as_os_str().is_empty() {
        config::validate_path("mfgUnlocker", &launch.mfg_unlocker)?;
        return Ok(Some(launch.mfg_unlocker.clone()));
    }
    Ok(find_mfg_unlocker_dll(root, game_dir))
}

/// An external MFG-Unlocker in a `mfg` folder beside larp.exe or in the
/// game's `bin`, under either of the names the engine accepts.
pub(crate) fn find_mfg_unlocker_dll(root: &Path, game_dir: &Path) -> Option<PathBuf> {
    [root.join("mfg"), game_dir.join("bin").join("mfg")]
        .into_iter()
        .flat_map(|dir| [dir.join("MFGUnlocker.dll"), dir.join("winmm.dll")])
        .find(|file| file.is_file())
}

/// Whether Streamline (`sl.interposer.dll`) is installed for this engine.
pub(crate) fn streamline_installed(root: &Path, game_dir: &Path) -> bool {
    resolve_runtime_dir(root, game_dir, "streamline", "sl.interposer.dll").is_some()
}

/// The mod menu to start once the game is up. A path that no longer exists is
/// reported in the log and skipped: a stale trainer path must never stop the
/// game from launching.
fn resolve_mod_menu(launch: &config::LaunchOptions, output: &mut Output) -> Option<PathBuf> {
    if !launch.mod_menu || launch.mod_menu_exe.as_os_str().is_empty() {
        return None;
    }
    match config::validate_path("modMenuExe", &launch.mod_menu_exe) {
        Ok(()) => Some(launch.mod_menu_exe.clone()),
        Err(error) => {
            output.note(format!("Mod menu not started: {error}"));
            None
        }
    }
}

/// The MFG Unlocker's overlay settings, beside the working directory.
const MFG_UI_INI: &str = "RTX40MFG-UI.ini";

/// `text` (an `RTX40MFG-UI.ini`) with `[Overlay] FirstLaunchMenuShown=1`, so
/// the unlocker does not open its menu over the game on the first start, or
/// `None` when it already says so. Users still open it with its hotkey.
fn mfg_menu_marked_seen(text: &str) -> Option<String> {
    let mut lines: Vec<String> = text.lines().map(str::to_owned).collect();
    let mut section = String::new();
    let mut overlay_end = None;
    for (i, line) in lines.iter_mut().enumerate() {
        let trimmed = line.trim();
        if trimmed.starts_with('[') {
            section = trimmed.to_ascii_lowercase();
            continue;
        }
        if section == "[overlay]" {
            overlay_end = Some(i + 1);
            if let Some((key, value)) = trimmed.split_once('=') {
                if key.trim().eq_ignore_ascii_case("FirstLaunchMenuShown") {
                    if value.trim() == "1" {
                        return None;
                    }
                    *line = "FirstLaunchMenuShown=1".to_owned();
                    return Some(lines.join("\r\n") + "\r\n");
                }
            }
        }
    }
    match overlay_end.or_else(|| lines.iter().position(|l| l.trim().eq_ignore_ascii_case("[overlay]")).map(|i| i + 1)) {
        Some(at) => lines.insert(at, "FirstLaunchMenuShown=1".to_owned()),
        None => {
            if lines.last().is_some_and(|l| !l.trim().is_empty()) {
                lines.push(String::new());
            }
            lines.push("[Overlay]".to_owned());
            lines.push("FirstLaunchMenuShown=1".to_owned());
        }
    }
    Some(lines.join("\r\n") + "\r\n")
}

fn overlay_theme_env(theme: &config::Theme) -> String {
    let mut parts = Vec::with_capacity(1 + theme.colors.len());
    parts.push(theme.preset.clone());
    for (key, value) in &theme.colors {
        parts.push(format!("{key}={value}"));
    }
    parts.join(";")
}

/// The `LARP_*` variables `prepare_command` sets (or leaves unset on purpose) from the
/// launcher's settings. The settings page's own launch keys (`SETTINGS` entries with an `env`,
/// such as `LARP_RESOLUTION`) are managed too, through [`is_managed_larp_env`].
const MANAGED_LARP_ENV_KEYS: &[&str] = &[
    "LARP_LOG",
    "LARP_GAME_DIR",
    "LARP_CACHE_DIR",
    "LARP_SHADER_REPLACE",
    "LARP_DATA_DIR",
    "LARP_DLSS_PATH",
    "LARP_FSR_PATH",
    "LARP_XESS_PATH",
    "LARP_STREAMLINE_DIR",
    "LARP_CONTROLS_INI",
    "LARP_SDL_PATH",
    "LARP_OVERLAY_THEME",
    "LARP_XESS_FG",
    "LARP_MFG_UNLOCKER",
    "LARP_MFG_UNLOCKER_DLL",
    "LARP_FG_BACKEND",
    "LARP_DLSS_PRESET",
    "LARP_DLSS_INT8",
    "LARP_DLSS_INT8_DIR",
    "LARP_OWNED",
    "LARP_RT",
    "LARP_SUBRENDER_WORKERS",
    "LARP_LAZY_PIPELINES",
    "LARP_PERF_OVERLAY",
    "LARP_HIDE_PIPELINE_BANNER",
    "LARP_GAME_LANGUAGE",
    "LARP_ULTRAWIDE",
    "LARP_NO_TEARING",
    "LARP_VSYNC",
    "LARP_ASYNC_COMPUTE",
    "LARP_WEATHER_FIX",
    "LARP_CONTROLS",
    "LARP_PROMPTS",
    "LARP_DS_TRIGGERS",
    "LARP_DS_HAPTICS",
    "LARP_DS_TRIGGER_RUMBLE",
    "LARP_DS_LIGHTBAR",
    "LARP_MIP_BIAS",
    "LARP_KEPT_MIPS_MB",
    "LARP_DSTORAGE_CACHE_GB",
];

/// Whether the MFG Unlocker has a generator to unlock: DLSS frame generation
/// (or Skodar, DLSS through Streamline), named or left at Auto.
///
/// The unlocker makes the engine take Streamline's swap chain, and while that
/// swap chain presents the engine's own generators (MVFG, FSR, DittoSR) never
/// run. With one of those chosen, the unlocker only switched frame generation
/// off: an RTX 30 on MVFG showed "DLSS-G through Streamline: off" all session.
pub fn mfg_unlocker_applies(settings: &crate::settings::Values) -> bool {
    let generator = settings.get("frame_generator").map(|v| v.trim().to_ascii_lowercase()).unwrap_or_default();
    matches!(generator.as_str(), "" | "default" | "dlss" | "1" | "skodar" | "5")
}

/// Whether a launch wants VI-Ultrawide: Ultrawide on, the resolution left to
/// follow the screen (Native or Auto), and a screen that is not 16:9 (21:9,
/// 32:9, 16:10, 4:3...), which the engine's own two ultrawide sizes do not
/// cover. A 16:9 screen keeps the engine's path whatever the switch says.
pub fn vi_ultrawide_wanted(launch: &config::LaunchOptions, display: Option<(u32, u32)>) -> bool {
    let follows_screen = launch.resolution == "native" || launch.resolution == DEFAULT;
    let Some((w, h)) = display.filter(|(w, h)| *w > 0 && *h > 0) else { return false };
    let (w, h) = (w.max(h) as f64, w.min(h) as f64);
    launch.ultrawide && follows_screen && (w / h - 16.0 / 9.0).abs() > 0.05
}

/// Puts VI-Ultrawide in larp.exe's `mods\` for a launch that wants it and
/// takes it out otherwise (the engine loads every DLL there). Only the copy
/// the launcher placed is removed. Returns whether it is in for this launch.
fn sync_vi_ultrawide(root: &Path, wanted: bool) -> bool {
    let staged = root.join(crate::runtimes::ULTRAWIDE_FOLDER).join(crate::runtimes::ULTRAWIDE_DLL);
    let live = root.join("mods").join(crate::runtimes::ULTRAWIDE_DLL);
    if wanted && staged.is_file() {
        let same = fs::read(&staged).ok().zip(fs::read(&live).ok()).is_some_and(|(a, b)| a == b);
        if same {
            return true;
        }
        let placed = fs::create_dir_all(root.join("mods")).and_then(|()| fs::copy(&staged, &live));
        return placed.is_ok();
    }
    if live.is_file() {
        let _ = fs::remove_file(&live);
    }
    false
}

/// What LarpCeption v2's own `Play-SeriesX-DLSS.bat` / `Play-SeriesS-DLSS.bat`
/// set for stability, which the launcher used to leave out: the crash fixes
/// ("kept, reported to stop the crashes": no dynamic LPT pop, no alias-pool
/// sharing), the commit / VRAM pressure set (RAM trim, residency priority, no
/// heap read-ahead, no resident drawn-pipeline set) and the VRAM pressure
/// governor, which sheds cold textures when the card's memory runs tight and
/// is off unless asked for.
const OFFICIAL_STABILITY_ENV: &[(&str, &str)] = &[
    ("LARP_LPT_DYNAMIC_POP", "0"),
    ("LARP_ALIAS_SHARE", "0"),
    ("LARP_RAM_TRIM", "1"),
    ("LARP_RESIDENCY_PRIORITY", "1"),
    ("LARP_HEAP_AHEAD", "0"),
    ("LARP_KEEP_DRAWN_PIPELINES", "0"),
    ("LARP_VRAM_GOVERNOR", "1"),
];

/// The card budget (MB) both official launch scripts pass when the user sets none.
const OFFICIAL_CARD_BUDGET_MB: u64 = 8900;

/// Below the title's own stream pool on Series S (3977 MB) its stream-pool
/// deadlock check fires: the `+0x2279daa` crash the v2 release removed
/// `--stream-budget 3600` for. A smaller saved value is not passed on there.
const MIN_STREAM_BUDGET_SERIES_S_MB: u64 = 3977;
/// On Series X the title's pool is 6236 MB, sized for the console, and the
/// engine lowers its categories in proportion; LarpCeption's own setup guide
/// goes to 3000 MB for 12 GB cards. Nothing under 2000 MB is passed.
const MIN_STREAM_BUDGET_SERIES_X_MB: u64 = 2000;

/// The streaming budget a launch uses when the user set none: the engine
/// lowers it by itself only on cards under 10 GB, so a 12 to 15 GB card on
/// Series X streams the console's whole 6236 MB pool, which put an RTX 5070
/// at 10.2 GB of a 10.5 GB budget until the game crashed. 5000 MB is the
/// value Kelvaroq documents for that band (it measures Series X at 9.3 to
/// 9.6 GB, 10 GB at the peak), between the title's 6236 and the 3000 MB
/// LarpCeption's guide gives. Other cards and Series S keep the engine's own.
pub fn auto_stream_budget_mb(console: &str, vram_bytes: Option<u64>) -> Option<u64> {
    let gb = vram_bytes? as f64 / (1u64 << 30) as f64;
    (console == "series-x" && (11.0..15.5).contains(&gb)).then_some(5000)
}

/// The streaming budget passed at launch: the user's, if the title can take
/// it on that console, else [`auto_stream_budget_mb`].
pub fn launch_stream_budget_mb(console: &str, saved: Option<u64>, vram_bytes: Option<u64>) -> Option<u64> {
    let floor = if console == "series-s" { MIN_STREAM_BUDGET_SERIES_S_MB } else { MIN_STREAM_BUDGET_SERIES_X_MB };
    match saved {
        Some(mb) if mb >= floor => Some(mb),
        Some(_) => None,
        None => auto_stream_budget_mb(console, vram_bytes),
    }
}

/// Why frame generation, asked for in `settings`, can never start, or `None`.
///
/// The engine takes the generator's inputs (depth, motion vectors) at the
/// dispatch of its own upscaler (DLSS, FSR, DittoSR or XeSS). With the
/// upscaler `off` the title keeps its own and nothing gives them, so the game
/// shows "DLSS-G through Streamline: off (on at the next frame with the
/// upscaler's inputs)" for the whole session.
pub fn frame_generation_blocked(settings: &crate::settings::Values) -> Option<&'static str> {
    let get = |key: &str| settings.get(key).map(|v| v.trim().to_ascii_lowercase()).unwrap_or_default();
    let fg = get("frame_generation");
    if fg.is_empty() || fg == "off" || fg == "default" || fg == "0" {
        return None;
    }
    matches!(get("upscaler").as_str(), "off" | "0").then_some(
        "Frame generation is on but the upscaler is off: it never starts with the game's own upscaling. Set Upscaler to DLSS (or Auto) in Graphics.",
    )
}

/// What the last game run measured, from the engine's own lines in
/// `launcher.log` (the Play page's memory gauge shows it).
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LastRun {
    /// The most video memory the card had in use during the run, in MB.
    pub used_mb: u64,
    /// Windows' video memory budget for the game at that moment, in MB.
    pub budget_mb: u64,
    /// The run ended on an unhandled exception.
    pub crashed: bool,
    /// The median frame rate of the title itself (before frame generation),
    /// once loading is over; `None` for a run too short to say.
    pub base_fps: Option<f64>,
}

/// The engine's once-a-second frame rate lines ("27.0 fps, 37.1 ms/frame").
/// They count the title's own presents, so frame generation is not in them.
fn fps_of(line: &str) -> Option<f64> {
    let at = line.find(" fps, ")?;
    if !line[at..].contains(" ms/frame") {
        return None;
    }
    let head = &line[..at];
    let start = head.rfind(|c: char| !(c.is_ascii_digit() || c == '.'))? + 1;
    head[start..].parse().ok()
}

/// The median of the run's frame rate lines, leaving out the first quarter
/// (start screen, loading, shader work) and anything under 5 fps (a loading
/// screen or a pause). At least 30 lines are needed: about two minutes of play.
fn base_fps_of(samples: &[f64]) -> Option<f64> {
    let mut kept: Vec<f64> = samples[samples.len() / 4..].iter().copied().filter(|v| *v >= 5.0).collect();
    if kept.len() < 30 {
        return None;
    }
    kept.sort_by(|a, b| a.total_cmp(b));
    Some((kept[kept.len() / 2] * 10.0).round() / 10.0)
}

/// The last Play run in `log` (the text of `launcher.log`): its peak of
/// "the card's own in use N MB of a budget of M MB" and whether it crashed.
/// `None` when no Play run with a memory line is there.
pub fn last_run_in(log: &str) -> Option<LastRun> {
    let start = log.rfind("Play • ")?;
    let run = &log[start..];
    const USED: &str = "the card's own in use ";
    const BUDGET: &str = " MB of a budget of ";
    let mut peak: Option<(u64, u64)> = None;
    let mut fps = Vec::new();
    for line in run.lines() {
        if let Some(v) = fps_of(line) {
            fps.push(v);
            continue;
        }
        let Some(at) = line.find(USED) else { continue };
        let rest = &line[at + USED.len()..];
        let Some(mid) = rest.find(BUDGET) else { continue };
        let used: u64 = match rest[..mid].trim().parse() {
            Ok(v) => v,
            Err(_) => continue,
        };
        let budget_text = &rest[mid + BUDGET.len()..];
        let digits: String = budget_text.chars().take_while(char::is_ascii_digit).collect();
        let Ok(budget) = digits.parse::<u64>() else { continue };
        if peak.is_none_or(|(u, _)| used > u) {
            peak = Some((used, budget));
        }
    }
    let (used_mb, budget_mb) = peak?;
    Some(LastRun { used_mb, budget_mb, crashed: run.contains("unhandled exception"), base_fps: base_fps_of(&fps) })
}

/// [`last_run_in`] on `<base>\logs\launcher.log`, reading only its last 16 MB.
pub fn last_run(base: &Path) -> Option<LastRun> {
    use std::io::{Read, Seek, SeekFrom};
    let mut file = fs::File::open(base.join("logs").join("launcher.log")).ok()?;
    let len = file.metadata().ok()?.len();
    const TAIL: u64 = 16 * 1024 * 1024;
    if len > TAIL {
        file.seek(SeekFrom::Start(len - TAIL)).ok()?;
    }
    let mut bytes = Vec::new();
    file.read_to_end(&mut bytes).ok()?;
    last_run_in(&String::from_utf8_lossy(&bytes))
}

/// Launch variables that only some LarpCeption builds read. The launcher checks
/// the installed `larp.exe` for each name (see [`engine_env_support`]) so the
/// settings page can grey out an option the engine would silently ignore.
pub const OPTIONAL_ENGINE_ENV: &[&str] = &[
    "LARP_ASYNC_COMPUTE",
    "LARP_DLSS_INT8",
    "LARP_GAME_LANGUAGE",
    "LARP_HIDE_PIPELINE_BANNER",
    "LARP_LAZY_PIPELINES",
    "LARP_MIP_BIAS",
    "LARP_OWNED",
    "LARP_PERF_OVERLAY",
    "LARP_WEATHER_FIX",
    "LARP_KEPT_MIPS_MB",
    "LARP_DSTORAGE_CACHE_GB",
    "LARP_DLSS_PRESET",
    "LARP_DS_TRIGGERS",
    "LARP_DS_HAPTICS",
    "LARP_DS_TRIGGER_RUMBLE",
    "LARP_DS_LIGHTBAR",
    "LARP_MFG_UNLOCKER",
    "LARP_SUBRENDER_WORKERS",
    "LARP_VSYNC",
    "LARP_NO_TEARING",
];

/// Which of [`OPTIONAL_ENGINE_ENV`] the engine at `larp_exe` reads: the names
/// are stored as plain text in the executable, so a name that is not in it is
/// one this build never looks up. `None` when the file cannot be read (no
/// engine installed yet), so nothing is greyed out on a guess.
pub fn engine_env_support(larp_exe: &Path) -> Option<Vec<String>> {
    let bytes = fs::read(larp_exe).ok()?;
    Some(
        OPTIONAL_ENGINE_ENV
            .iter()
            .filter(|name| contains_env_name(&bytes, name))
            .map(|name| (*name).to_owned())
            .collect(),
    )
}

/// Whether `name` occurs in `haystack` as a variable name: not as the start of
/// a longer one (`LARP_RT` inside `LARP_RT_FAST_TRACE`). Names in the engine's
/// string table are packed end to end, so only the character after is checked.
fn contains_env_name(haystack: &[u8], name: &str) -> bool {
    let needle = name.as_bytes();
    haystack.windows(needle.len()).enumerate().any(|(at, window)| {
        window == needle
            && !haystack
                .get(at + needle.len())
                .is_some_and(|&next| next == b'_' || next.is_ascii_digit())
    })
}

/// A `LARP_*` variable (its name in upper case) the launcher owns: cleared before each launch
/// so a value from an earlier run or the launcher's own environment cannot leak into this one.
/// Any other `LARP_*` variable is a user's diagnostic or tuning override and passes through.
fn is_managed_larp_env(upper_name: &str) -> bool {
    MANAGED_LARP_ENV_KEYS.contains(&upper_name)
        || SETTINGS
            .iter()
            .filter_map(|def| def.env)
            .any(|key| key.eq_ignore_ascii_case(upper_name))
}

/// The input variables a launch sets: which devices answer, which glyphs the
/// prompts use, and what the DualSense triggers do.
///
/// Everything left at `auto` is omitted rather than written out, so the engine
/// keeps deciding for itself — `LARP_DS_TRIGGERS=1` for instance would force
/// the PS5 rumble curve on Xbox pads, which is not what "auto" means.
fn controller_env(launch: &config::LaunchOptions) -> Vec<(&'static str, String)> {
    let mut env = Vec::new();
    if matches!(launch.controls.as_str(), "mnk" | "pad") {
        env.push(("LARP_CONTROLS", launch.controls.clone()));
    }
    if matches!(launch.prompts.as_str(), "playstation" | "xbox" | "keys") {
        env.push(("LARP_PROMPTS", launch.prompts.clone()));
    }
    // The engine loads `SDL3.dll` from the folder `LARP_SDL_PATH` names, and
    // from nowhere else once it is set. Pointing it at an empty folder is the
    // documented way to keep SDL out of the way, which hands the pads back to
    // XInput plus the engine's own HID reader: that reader is the only path
    // that reports the DualShock 4 / DualSense touchpad click (`MISC1`, the
    // SDL table drops it) and the only one the trigger effects and the light
    // bar are written from. `auto` writes nothing, so the DLL beside larp.exe
    // still loads if it is there.
    if launch.pad_source == "native" {
        env.push(("LARP_SDL_PATH", native_pads_folder().display().to_string()));
    }
    if !launch.ds_triggers {
        env.push(("LARP_DS_TRIGGERS", "0".to_owned()));
    }
    if !launch.ds_haptics {
        env.push(("LARP_DS_HAPTICS", "0".to_owned()));
    }
    // The engine's trigger rumble is vibration on the DualSense (`0x26`);
    // `wall` swaps it for the rigid `0x21` feedback.
    if launch.ds_trigger_rumble == "wall" {
        env.push(("LARP_DS_TRIGGER_RUMBLE", "wall".to_owned()));
    }
    if launch.ds_lightbar != "dynamic" && !launch.ds_lightbar.is_empty() {
        env.push(("LARP_DS_LIGHTBAR", launch.ds_lightbar.clone()));
    }
    env
}

/// A folder the launcher keeps empty on purpose: naming it in `LARP_SDL_PATH`
/// makes `SDL3.dll` fail to load, which is how a launch asks the engine for its
/// own HID pad reader without touching the game's `bin` folder.
///
/// `%LOCALAPPDATA%` is writable for the account running the launcher; the temp
/// folder is the fallback when it is not.
fn native_pads_folder() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(std::env::temp_dir);
    let dir = base.join("LarpCeption").join("native-pads");
    // Best effort: an existing folder is what the engine sees, and a folder it
    // cannot create simply leaves SDL loading as before rather than failing.
    let _ = std::fs::create_dir_all(&dir);
    dir
}

fn prepare_command(config: &Config, root: &Path, kind: Kind) -> Result<Command> {
    let paths = &config.paths;
    ensure!(
        !config::is_launcher_exe(&paths.larp_exe),
        "LarpCeption Executable is set to larp-launcher.exe (the launcher itself). Select larp.exe in Settings -> Game & Paths."
    );
    let mut child = command(&paths.larp_exe);
    child.current_dir(root);
    child
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    // Clear only the launcher's own `LARP_*` keys: user overrides such as
    // `LARP_PIPELINE_WORKERS` or `LARP_RT_FAST_TRACE` reach the game (#57, #66).
    for (key, _) in std::env::vars_os() {
        let name = key.to_string_lossy().to_ascii_uppercase();
        if is_managed_larp_env(&name) {
            child.env_remove(key);
        }
    }
    child.env("LARP_LOG", "info").env("NO_COLOR", "1");
    if kind == Kind::Profile {
        return Ok(child);
    }

    config::validate_path("gameDir", &paths.game_dir)?;
    config::validate_path("cacheDir", &paths.cache_dir)?;
    config::validate_path("shaderReplace", &paths.shader_replace)?;

    fs::create_dir_all(&paths.cache_dir).context("Creating the shader cache directory")?;
    child
        .env("LARP_GAME_DIR", &paths.game_dir)
        .env("LARP_CACHE_DIR", &paths.cache_dir);
    let source_shaders = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../shaders/replace");
    let shader_replace = if !paths.shader_replace.as_os_str().is_empty() {
        if !paths.shader_replace.is_dir() {
            anyhow::bail!(
                "The configured shader-replace folder does not exist: {}. Extract the full LarpCeption-win64.zip archive or fix Shader Replacements in Settings -> Advanced.",
                paths.shader_replace.display()
            );
        }
        Some(paths.shader_replace.clone())
    } else {
        [root.join("shader-replace"), source_shaders]
            .into_iter()
            .find(|path| path.is_dir())
    };
    let Some(dir) = shader_replace else {
        anyhow::bail!(
            "Missing 'shader-replace' folder next to larp.exe ({}). Extract the full LarpCeption-win64.zip archive (including the shader-replace folder) into one folder, not just the .exe files.",
            root.join("shader-replace").display()
        );
    };
    child.env("LARP_SHADER_REPLACE", dir);
    if kind == Kind::Shaders {
        return Ok(child);
    }

    config::validate_path("bindings", &paths.bindings)?;
    let data = config::data_dir(&paths.data_dir)?;
    child.env("LARP_DATA_DIR", data);
    let dlss_dir = resolve_runtime_dir(root, &paths.game_dir, "dlss", "nvngx_dlss.dll")
        .unwrap_or_else(|| root.join("dlss"));
    let fsr_dir = resolve_runtime_dir(
        root,
        &paths.game_dir,
        "fsr",
        "amd_fidelityfx_loader_dx12.dll",
    )
    .unwrap_or_else(|| root.join("fsr"));
    let xess_dir = resolve_runtime_dir(root, &paths.game_dir, "xess", "libxess.dll")
        .or_else(|| resolve_runtime_dir(root, &paths.game_dir, "xess", "libxess_fg.dll"))
        .unwrap_or_else(|| root.join("xess"));
    let streamline_dir =
        resolve_runtime_dir(root, &paths.game_dir, "streamline", "sl.interposer.dll");
    child
        .env("LARP_DLSS_PATH", dlss_dir)
        .env("LARP_FSR_PATH", fsr_dir)
        .env("LARP_XESS_PATH", &xess_dir);
    if let Some(ref dir) = streamline_dir {
        child.env("LARP_STREAMLINE_DIR", dir);
    }
    // The file the launcher's editor writes, named explicitly: without this the
    // engine reads whichever `controls.ini` it finds first, and a stale copy at
    // the install root shadows the edited one (that is why bindings used to do
    // nothing in game).
    let controls_file = crate::bindings::resolve_path(&paths.bindings, &paths.larp_exe, root);
    let mirrors = crate::bindings::mirrors(&controls_file, &paths.larp_exe, &paths.data_dir);
    if !controls_file.is_file() {
        let _ = crate::bindings::save_mirrored(
            &controls_file,
            crate::bindings::Bindings::default(),
            &mirrors,
        );
    }
    if controls_file.is_file() {
        child.env("LARP_CONTROLS_INI", &controls_file);
        // Keep the copies the engine would otherwise prefer in step, so a launch
        // that bypasses the launcher answers the same keys.
        if let Ok(text) = std::fs::read(&controls_file) {
            for mirror in &mirrors {
                if mirror.parent().is_some_and(|dir| dir.is_dir()) {
                    let _ = crate::settings::atomic_write(mirror, &text);
                }
            }
        }
    }
    child.env("LARP_OVERLAY_THEME", overlay_theme_env(&config.theme));

    let launch = &config.launch;
    let saved_settings = crate::settings::load(&paths.data_dir).unwrap_or_default();
    let xess_fg_mult = if saved_settings
        .get("frame_generator")
        .map(String::as_str)
        == Some("xess")
    {
        match saved_settings.get("frame_generation").map(String::as_str) {
            Some("2x") => Some("2"),
            Some("3x") => Some("3"),
            Some("4x") => Some("4"),
            _ => None,
        }
    } else {
        None
    };
    if let Some(mult) = xess_fg_mult {
        child.env("LARP_XESS_FG", mult);
    } else if launch.use_mfg_unlocker && mfg_unlocker_applies(&saved_settings) {
        // The unlocker is built into the engine: `1` switches it on (on Ada it
        // patches the DLSS-G gate inside nvngx_dlssg, on either frame
        // generation backend; on Blackwell multi-frame generation is native).
        // It used to be sent only when Streamline was installed, so an RTX 40
        // without Streamline never got the built-in unlock.
        child.env("LARP_MFG_UNLOCKER", "1");
        // RTX 20/30 need the external MFG-Unlocker, which only works through
        // Streamline. The engine looks for it in `mfg\` beside larp.exe only:
        // a DLL chosen in the launcher or kept in the game's `bin\mfg` was
        // never loaded. Name it explicitly when Streamline is there to use it.
        let external = resolve_mfg_unlocker(root, &paths.game_dir, launch, streamline_dir.is_some())?;
        if let Some(dll) = &external {
            child.env("LARP_MFG_UNLOCKER_DLL", dll);
        }
        if external.is_some() {
            // LarpCeption already configures the unlocker: keep its first-launch menu closed.
            let ini = root.join(MFG_UI_INI);
            let text = fs::read_to_string(&ini).unwrap_or_default();
            if let Some(seen) = mfg_menu_marked_seen(&text) {
                if let Err(error) = fs::write(&ini, seen) {
                    eprintln!("could not write {}: {error}", ini.display());
                }
            }
        }
    } else {
        // Off, said out loud: unset, the engine takes `mfg_unlocker = 1` from
        // its own F10 menu file and switches the unlocker back on.
        child.env("LARP_MFG_UNLOCKER", "0");
        if !mfg_unlocker_applies(&saved_settings) {
            // MVFG, FSR and DittoSR are the engine's own generators: they only
            // present on its own swap chain, which Streamline's (a menu
            // `fg_backend = streamline`) replaces. `ngx` wins over both.
            child.env("LARP_FG_BACKEND", "ngx");
        }
    }
    // VI-Ultrawide (as VODKA ships it) sizes the title to the screen itself,
    // any shape; it steps aside whenever LARP_RESOLUTION is set, so a launch
    // that uses it leaves that unset.
    let display = crate::hardware::display().map(|d| (d.width, d.height));
    let vi_ultrawide = sync_vi_ultrawide(root, vi_ultrawide_wanted(launch, display));
    if launch.resolution != DEFAULT && !vi_ultrawide {
        let resolution = SETTINGS.iter().find(|def| def.key == "resolution").unwrap();
        // "native" follows the screen the game runs on: the title only
        // presents its fixed sizes, so the panel mode resolves to the
        // nearest supported one here, at launch.
        let resolved: Option<String> = if launch.resolution == "native" {
            crate::hardware::detect().display.map(|d| {
                crate::settings::nearest_supported_resolution_for(d.width, d.height, launch.ultrawide)
                    .to_owned()
            })
        } else {
            Some(launch.resolution.clone())
        };
        if let Some(value) = resolved {
            child.env(resolution.env.unwrap(), value);
        }
    }
    if launch.dlss_preset != DEFAULT {
        child.env("LARP_DLSS_PRESET", &launch.dlss_preset);
    }
    if launch.dlss_int8 != "off" {
        let dir = resolve_runtime_dir(root, &paths.game_dir, "dlss-int8", "dlssg_sm86.dll")
            .unwrap_or_else(|| root.join("dlss-int8"));
        child
            .env("LARP_DLSS_INT8", &launch.dlss_int8)
            .env("LARP_DLSS_INT8_DIR", dir);
    }
    let owned = [
        (launch.ultimate_edition, "9PN4LLBR8RCH"),
        (launch.vice_city_pack, "9PLVSSH8849X"),
    ]
    .into_iter()
    .filter_map(|(owned, id)| owned.then_some(id))
    .collect::<Vec<_>>();
    if !owned.is_empty() {
        child.env("LARP_OWNED", owned.join(","));
    }

    child
        .env("LARP_RT", "hardware")
        .env(
            "LARP_SUBRENDER_WORKERS",
            launch.subrender_workers.to_string(),
        )
        .env(
            "LARP_LAZY_PIPELINES",
            if launch.lazy_pipelines { "1" } else { "0" },
        )
        .env(
            "LARP_PERF_OVERLAY",
            if launch.perf_overlay { "1" } else { "0" },
        )
        .env("LARP_ULTRAWIDE", if launch.ultrawide { "1" } else { "0" });
    if launch.hide_pipeline_banner {
        child.env("LARP_HIDE_PIPELINE_BANNER", "1");
    }
    if !launch.game_language.is_empty() && launch.game_language != "auto" {
        child.env("LARP_GAME_LANGUAGE", &launch.game_language);
    }
    if !launch.allow_tearing {
        child.env("LARP_NO_TEARING", "1");
    }
    if launch.vsync {
        child.env("LARP_VSYNC", "1");
    }
    if !launch.async_compute {
        child.env("LARP_ASYNC_COMPUTE", "0");
    }
    if launch.weather_fix {
        child.env("LARP_WEATHER_FIX", "1");
    }
    for (key, value) in controller_env(launch) {
        child.env(key, value);
    }
    if let Some(bias) = launch.mip_bias {
        child.env("LARP_MIP_BIAS", bias.to_string());
    }
    if let Some(mb) = launch.kept_mips_mb {
        child.env("LARP_KEPT_MIPS_MB", mb.to_string());
    }
    if let Some(cap) = launch.dstorage_cache_gb {
        child.env("LARP_DSTORAGE_CACHE_GB", cap.to_string());
    }
    // The stability settings LarpCeption's own Play-Series*.bat launch with,
    // unless the user's environment already sets them (theirs pass through).
    for (key, value) in OFFICIAL_STABILITY_ENV {
        if std::env::var_os(key).is_none() {
            child.env(key, value);
        }
    }

    let game_exe =
        config::game_executable(&paths.game_dir).unwrap_or_else(|| paths.game_dir.join(GAME_EXE));
    child
        .arg("run")
        .arg(game_exe)
        .arg("--execute")
        .args(["--console", &launch.console]);
    for (flag, value) in [
        (
            "--stream-budget",
            launch_stream_budget_mb(
                &launch.console,
                launch.stream_budget,
                crate::hardware::detect().vram_bytes.map(|b| b as u64),
            ),
        ),
        ("--card-budget", launch.card_budget.or(Some(OFFICIAL_CARD_BUDGET_MB))),
    ] {
        if let Some(value) = value {
            child.arg(flag).arg(value.to_string());
        }
    }
    child.arg("--");
    if launch.skip_intro {
        child.arg("-skipToIIS");
    }
    Ok(child)
}

fn progress(text: &str) -> Option<(u64, u64)> {
    let text = text.trim();
    if let Some(rest) = text.strip_prefix("PROGRESS ") {
        let (done, total) = rest.split_whitespace().next()?.split_once('/')?;
        let (done, total): (u64, u64) = (done.parse().ok()?, total.parse().ok()?);
        return (total > 0).then_some((done.min(total), total));
    }
    if let Some(rest) = text.strip_prefix("programs ") {
        let (done, total) = rest.trim().split_once(" translated of ")?;
        let (done, total): (u64, u64) = (
            done.parse().ok()?,
            total.split_whitespace().next()?.parse().ok()?,
        );
        return (total > 0).then_some((done.min(total), total));
    }
    None
}

fn read_lines(stream: impl Read, source: &'static str, output: mpsc::Sender<Line>) {
    let mut reader = BufReader::new(stream);
    let mut bytes = Vec::new();
    loop {
        bytes.clear();
        match reader.read_until(b'\n', &mut bytes) {
            Ok(0) => break,
            Ok(_) => {
                let text = String::from_utf8_lossy(&bytes)
                    .trim_end_matches(['\n', '\r'])
                    .to_owned();
                if output.send(Line { source, text }).is_err() {
                    break;
                }
            }
            Err(error) => {
                let _ = output.send(Line {
                    source,
                    text: format!("Reading process output: {error}"),
                });
                break;
            }
        }
    }
}

struct RunReport {
    exit: ExitStatus,
    unknown_prepare: bool,
    compatibility_mode: bool,
    /// The first Rust panic LarpCeption printed (`panicked at <file>:<line>`), if any.
    panic: Option<String>,
    /// LarpCeption's own crash report lines (`larp: unhandled exception …` and the
    /// `title said:` lines after it), when the run ended on a fault.
    fault: Vec<String>,
}

struct Output {
    app: AppHandle,
    log: File,
    status: Status,
}

impl Output {
    fn message(&mut self, message: impl Into<String>) {
        self.status.message = message.into();
        let _ = self.app.emit("process-status", &self.status);
    }

    fn lines(&mut self, lines: &[Line]) {
        for line in lines {
            let _ = writeln!(self.log, "[{}] {}", line.source, line.text);
        }
        let _ = self.app.emit("process-log", lines);
    }

    fn note(&mut self, text: impl Into<String>) {
        self.lines(&[Line {
            source: "launcher",
            text: text.into(),
        }]);
    }
}

impl Runner {
    pub fn busy(&self) -> bool {
        self.active.lock().unwrap().kind.is_some()
    }

    pub fn stop(&self) -> Result<()> {
        let mut active = self.active.lock().unwrap();
        if active.kind.is_some() {
            active.cancelled = true;
            if let Some(child) = active.child.as_mut()
                && child.try_wait()?.is_none()
            {
                child.kill().context("Stopping larp.exe")?;
            }
        }
        Ok(())
    }

    pub fn start(
        &self,
        app: AppHandle,
        base: &Path,
        config: Config,
        kind: Kind,
        changes: Values,
    ) -> Result<()> {
        let mut active = self.active.lock().unwrap();
        ensure!(active.kind.is_none(), "An operation is already running");
        config.validate()?;
        let root = runtime_dir(&config.paths.larp_exe)?;
        let first = prepare_command(&config, &root, kind)?;
        if kind == Kind::Play {
            settings::save(&config.paths.data_dir, &changes)?;
        }
        let logs = base.join("logs");
        fs::create_dir_all(&logs)?;
        let log = OpenOptions::new()
            .create(true)
            .append(true)
            .open(logs.join("launcher.log"))?;
        let mut output = Output {
            app,
            log,
            status: Status {
                kind,
                active: true,
                message: String::new(),
                done: None,
                total: None,
                failed: false,
            },
        };
        *active = Active {
            kind: Some(kind),
            child: None,
            cancelled: false,
        };
        drop(active);
        let runner = self.clone();
        output.message(format!("Starting {}", kind.label()));
        thread::spawn(move || {
            output.note(format!(
                "{} • {}",
                kind.label(),
                config.paths.larp_exe.display()
            ));
            if kind == Kind::Play {
                let saved = crate::settings::load(&config.paths.data_dir).unwrap_or_default();
                if let Some(why) = frame_generation_blocked(&saved) {
                    output.note(why);
                }
                if let Some(done) = crate::dlss5::apply_streamline_hooks_advice(&root) {
                    output.note(done);
                }
                if config.launch.use_mfg_unlocker && !mfg_unlocker_applies(&saved) {
                    output.note("MFG Unlocker left off for this run (and frame generation kept on LarpCeption's own swap chain): the frame generator is not DLSS, and Streamline's swap chain would stop it from running.");
                }
            }
            let result = runner.run(first, &config, &root, &mut output);
            if kind == Kind::Play && config.launch.auto_minimize {
                if let Some(window) = output.app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            }
            let mut active = runner.active.lock().unwrap();
            output.status.active = false;
            let message = if active.cancelled {
                if kind == Kind::Play {
                    "Game stopped".into()
                } else {
                    "Operation canceled".into()
                }
            } else {
                match result {
                    Ok(report) if report.exit.success() && report.compatibility_mode => {
                        "Shader translation finished in compatibility mode".into()
                    }
                    Ok(report) if report.exit.success() => format!("{} finished", kind.label()),
                    Ok(report) if kind == Kind::Profile && report.exit.code() == Some(3) => {
                        "NVIDIA shader profile needs no changes".into()
                    }
                    Ok(report) => {
                        output.status.failed = true;
                        if kind == Kind::Profile && report.exit.code() == Some(2) {
                            "NVIDIA shader profile requires administrator rights".into()
                        } else {
                            diagnose_exit(kind, &report, &root, &config.paths.data_dir)
                        }
                    }
                    Err(error) => {
                        output.status.failed = true;
                        format!("{error:#}")
                    }
                }
            };
            output.note(&message);
            output.message(message);
            *active = Active::default();
        });
        Ok(())
    }

    fn run(
        &self,
        mut first: Command,
        config: &Config,
        root: &Path,
        output: &mut Output,
    ) -> Result<RunReport> {
        let kind = output.status.kind;
        match kind {
            Kind::Play => {
                warn_foreign_shaders(config, root, output);
                ensure_nvprofile(&config.paths.larp_exe, root, output);
            }
            Kind::Shaders => {
                warn_foreign_shaders(config, root, output);
                // LarpCeption has no `prepare-shaders`: `translate --pipelines` is
                // its command that translates every shader and makes the pipelines.
                first
                    .arg("translate")
                    .arg(&config.paths.game_dir)
                    .arg("--pipelines");
            }
            Kind::Profile => {
                first.arg("nv-profile");
            }
        };
        if kind == Kind::Profile && !self.active.lock().unwrap().cancelled {
            if nvprofile_missing(&config.paths.larp_exe, root) != Some(true) {
                output.message("NVIDIA shader profile already applied");
            } else {
                output.message("Applying NVIDIA shader profile (UAC prompt)…");
                if run_nvprofile_elevated(&config.paths.larp_exe, root) {
                    let mut recheck = prepare_command(config, root, kind)?;
                    recheck.arg("nv-profile");
                    return self.execute(recheck, output, false, None);
                }
            }
        }
        let mod_menu = if kind == Kind::Play {
            resolve_mod_menu(&config.launch, output)
        } else {
            None
        };
        let report = self.execute(
            first,
            output,
            kind == Kind::Play && config.launch.auto_minimize,
            mod_menu.as_deref(),
        )?;
        if kind == Kind::Shaders
            && !report.exit.success()
            && report.unknown_prepare
            && !self.active.lock().unwrap().cancelled
        {
            output.status.done = None;
            output.status.total = None;
            output.message("Translating shaders in compatibility mode");
            output.note("This LARP build uses translate --pipelines. Compatibility mode reports shader and pipeline results, and may leave the gameplay cache unchanged.");
            let mut fallback = prepare_command(config, root, kind)?;
            fallback
                .arg("translate")
                .arg(&config.paths.game_dir)
                .arg("--pipelines");
            let mut report = self.execute(fallback, output, false, None)?;
            report.compatibility_mode = true;
            return Ok(report);
        }
        Ok(report)
    }

    fn execute(
        &self,
        mut command: Command,
        output: &mut Output,
        minimize_window: bool,
        mod_menu: Option<&Path>,
    ) -> Result<RunReport> {
        let mut active = self.active.lock().unwrap();
        ensure!(!active.cancelled, "Operation canceled");
        let mut child = command.spawn().context("Starting larp.exe")?;
        let stdout = child.stdout.take().unwrap();
        let stderr = child.stderr.take().unwrap();
        active.child = Some(child);
        drop(active);

        // The game is spawning; Yasmani waits for it when started first.
        if let Some(exe) = mod_menu {
            let dir = exe.parent().unwrap_or_else(|| Path::new("."));
            match Command::new(exe)
                .current_dir(dir)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
            {
                Ok(_) => output.note(format!("Mod menu started • {}", exe.display())),
                Err(error) => output.note(format!("Could not start the mod menu: {error}")),
            }
        }

        if output.status.kind == Kind::Play {
            output.message("Game running");
            if minimize_window {
                if let Some(window) = output.app.get_webview_window("main") {
                    let _ = window.minimize();
                }
            }
        } else if output.status.kind == Kind::Profile {
            output.message("Applying NVIDIA shader profile");
        } else if !output.status.message.starts_with("Translating") {
            output.message("Preparing shaders");
        }
        let (send, receive) = mpsc::channel();
        let error_send = send.clone();
        thread::spawn(move || read_lines(stdout, "stdout", send));
        thread::spawn(move || read_lines(stderr, "stderr", error_send));
        let mut unknown_prepare = false;
        let mut panic: Option<String> = None;
        let mut fault: Vec<String> = Vec::new();
        let mut exit = None;
        let mut disconnected = false;
        let mut exited_at = None;
        while exit.is_none() || !disconnected {
            let mut lines = Vec::new();
            match receive.recv_timeout(Duration::from_millis(60)) {
                Ok(line) => lines.push(line),
                Err(mpsc::RecvTimeoutError::Disconnected) => disconnected = true,
                Err(mpsc::RecvTimeoutError::Timeout) => {}
            }
            for _ in 0..255 {
                match receive.try_recv() {
                    Ok(line) => lines.push(line),
                    Err(mpsc::TryRecvError::Disconnected) => {
                        disconnected = true;
                        break;
                    }
                    Err(mpsc::TryRecvError::Empty) => break,
                }
            }
            let mut update = None;
            for line in &lines {
                let lower = line.text.to_ascii_lowercase();
                if panic.is_none()
                    && let Some(at) = lower.find("panicked at ")
                {
                    panic = Some(line.text[at..].trim().to_owned());
                }
                if (fault.is_empty() && lower.contains("larp: unhandled exception"))
                    || (!fault.is_empty() && fault.len() < 4 && lower.trim_start().starts_with("title said:"))
                {
                    fault.push(line.text.trim().trim_start_matches("larp: ").to_owned());
                }
                unknown_prepare |= lower.contains("prepare-shaders")
                    && (lower.contains("unrecognized subcommand")
                        || lower.contains("unknown command")
                        || lower.contains("unexpected argument")
                        || lower.contains("unknown subcommand"));
                if output.status.kind == Kind::Shaders {
                    if let Some((done, total)) = progress(&line.text) {
                        output.status.done = Some(done);
                        output.status.total = Some(total);
                        update = Some(line.text.clone());
                    } else if lower.starts_with("containers ") || lower.starts_with("programs ") {
                        update = Some(line.text.clone());
                    }
                }
            }
            if !lines.is_empty() {
                output.lines(&lines);
            }
            if let Some(message) = update {
                output.message(message);
            }
            if exit.is_none() {
                exit = self
                    .active
                    .lock()
                    .unwrap()
                    .child
                    .as_mut()
                    .unwrap()
                    .try_wait()?;
                if exit.is_some() {
                    exited_at = Some(Instant::now());
                }
            }
            if exited_at.is_some_and(|time| time.elapsed() > Duration::from_secs(1)) {
                break;
            }
            if disconnected && exit.is_none() {
                thread::sleep(Duration::from_millis(60));
            }
        }
        self.active.lock().unwrap().child = None;
        Ok(RunReport {
            exit: exit.unwrap(),
            unknown_prepare,
            compatibility_mode: false,
            panic,
            fault,
        })
    }
}

fn read_recent_crash_tail(root: &Path, data_dir: &Path) -> String {
    let mut candidates = Vec::new();
    if !data_dir.as_os_str().is_empty() {
        candidates.push(data_dir.join("7952987A").join("crashes.log"));
    }
    if let Ok(default_dir) = config::data_dir(root) {
        candidates.push(default_dir.join("7952987A").join("crashes.log"));
    }
    let Some(path) = candidates.into_iter().find(|p| p.is_file()) else {
        return String::new();
    };
    let Ok(meta) = fs::metadata(&path) else {
        return String::new();
    };
    if let Ok(modified) = meta.modified()
        && modified.elapsed().is_ok_and(|age| age > Duration::from_secs(120))
    {
        return String::new();
    }
    let Ok(text) = fs::read_to_string(&path) else {
        return String::new();
    };
    let lines: Vec<&str> = text.lines().collect();
    let start = lines.len().saturating_sub(24);
    lines[start..].join("\n")
}

fn diagnose_exit(kind: Kind, report: &RunReport, root: &Path, data_dir: &Path) -> String {
    if let Some(panic) = &report.panic {
        return diagnose_panic(kind, report.exit.code(), panic);
    }
    let mut tail = read_recent_crash_tail(root, data_dir);
    for line in &report.fault {
        tail.push('\n');
        tail.push_str(line);
    }
    diagnose_exit_code(kind, report.exit.code(), &tail)
}

/// LarpCeption stopped on an internal error of its own (a Rust panic). Those also
/// end with 0xC0000409 (a panic on a thread that cannot unwind) or exit code
/// 101, which must not be reported as a VRAM, pagefile or GPU problem.
fn diagnose_panic(kind: Kind, code: Option<i32>, panic: &str) -> String {
    let code = code.map(|raw| format!(" ({:#010x})", raw as u32)).unwrap_or_default();
    let mut at: String = panic.chars().take(160).collect();
    if at.len() < panic.len() {
        at.push('…');
    }
    format!(
        "{} stopped on an internal LarpCeption error{code}: {at}. Update LarpCeption to the latest version; if it still happens, report it on GitHub with your logs (Console → Open Logs Folder).",
        kind.label()
    )
}

fn diagnose_exit_code(kind: Kind, code: Option<i32>, crash_tail: &str) -> String {
    let Some(raw) = code else {
        return format!("{} ended unexpectedly", kind.label());
    };
    let hex = raw as u32;
    let lower = crash_tail.to_ascii_lowercase();
    if lower.contains("os error 1455")
        || lower.contains("paging file is too small")
        || lower.contains("llvm error: out of memory")
    {
        return "Windows ran out of virtual memory / pagefile (os error 1455): Your Windows commit limit was exhausted. Set Windows pagefile to System Managed in PC Setup (with 20+ GB free on your Windows drive), close heavy background apps, and restart Windows.".into();
    }
    match hex {
        0xC000_0005 if kind == Kind::Shaders => {
            "Shader preparation crashed (0xC0000005). Click Prepare Shaders again: finished shaders are kept, so it continues where it stopped. If it keeps crashing, update your GPU driver, set your Windows pagefile to System Managed, and close other heavy apps.".into()
        }
        0xC000_0005 => {
            if lower.contains("+0x2215c35") || lower.contains("+0x23cf683") {
                "30-Second Hang Watchdog (0xC0000005): A game frame or shader/pipeline compile stalled for over 30s. Click Play again — compiled shaders are already saved. If it happens mid-game, close heavy background apps and check crashes.log.".into()
            } else if lower.contains("amdxc64.dll") {
                "Crash (0xC0000005 in AMD shader compiler): Update your AMD Radeon driver, delete the cache folder, and try Series S.".into()
            } else if lower.contains("nvwgf2umx.dll") || lower.contains("sl.interposer") || lower.contains("mfgunlocker") {
                "Crash (0xC0000005 in NVIDIA / Frame Gen driver): Try turning off Built-in MFG-Unlocker or Frame Generation, and update your NVIDIA driver.".into()
            } else if lower.contains("larp-image-") {
                "Crash (0xC0000005 inside game code): Check that your Windows pagefile is System Managed (at least 2x RAM) and verify your game .rpf files are not corrupted.".into()
            } else {
                "Crash (0xC0000005 access violation): Try disabling Built-in MFG-Unlocker in Settings -> Upscaling, ensure Windows pagefile is System Managed, and check crashes.log in Open Logs Folder.".into()
            }
        }
        0x887A_0005 | 0x887A_0006 => {
            "GPU Driver Reset / Device Removed (0x887A0005): On NVIDIA, run Apply NVIDIA Profile in Settings -> Advanced (sets 2 GB shader heap). On 8 GB GPUs, use Series S and close browsers/overlays.".into()
        }
        0xC000_0409 => {
            "Out of VRAM / Pagefile or Integrated GPU selected (0xC0000409): Set larp.exe to High Performance GPU in Windows Graphics Settings, use Series S, and ensure Windows Virtual Memory (pagefile) is System Managed.".into()
        }
        0x8000_0003 => {
            if lower.contains("+0x3e42541") {
                "Game Assertion (0x80000003): Missing data\\ttdb\\graphics\\ttdb_graphics.ttpf in your game folder. Re-verify your game dump.".into()
            } else if lower.contains("+0x2237178") || lower.contains("+0x2237320") {
                "Game Assertion (0x80000003): Missing or corrupted appdata0.rpf. Ensure game_scarlett_master.exe is in the same folder as your .rpf files.".into()
            } else if lower.contains("+0x2219650") {
                "Game Assertion (0x80000003): Series S does not support Native/DLAA upscaler mode. Set Upscaler Mode to Quality or Performance.".into()
            } else if lower.contains("+0x1ce6e13") || lower.contains("+0x29defb1") {
                "Game Assertion (0x80000003): Corrupted or truncated .rpf archive in your game folder. Re-copy your game files.".into()
            } else if lower.contains("+0x2215c35") || lower.contains("+0x23cf683") {
                "30-Second Hang Watchdog (0x80000003): First-time shader/pipeline compile took over 30s. Simply click Play again — compiled shaders are already saved!".into()
            } else {
                "Game Assertion / Breakpoint (0x80000003): Check data\\7952987A\\crashes.log for the +0x offset, or verify your game files.".into()
            }
        }
        0xE06D_7363 => diagnose_cpp_exception(kind, crash_tail),
        78 => {
            "Unsupported GPU (exit 78): Your GPU does not support DirectX 12 Hardware Ray Tracing (DXR), which GTA VI requires (RTX 20-series / RX 6000-series or newer).".into()
        }
        _ => format!("{} ended with exit code {raw} ({hex:#010x})", kind.label()),
    }
}

/// An unhandled C++ exception (0xE06D7363): thrown by the game or by a graphics
/// component (driver, Streamline, frame generation). LarpCeption's crash line names
/// what was thrown; it is shown, with a hint for the causes it points to.
fn diagnose_cpp_exception(kind: Kind, crash_tail: &str) -> String {
    let lower = crash_tail.to_ascii_lowercase();
    let thrown = crash_tail
        .lines()
        .find(|l| l.contains("0xe06d7363") || l.contains("0xE06D7363"))
        .and_then(|l| l.split_once("(C++ "))
        .map(|(_, rest)| rest.trim_end_matches(')').trim_end_matches(" thrown").to_owned());
    let said = crash_tail
        .lines()
        .filter_map(|l| l.trim().strip_prefix("title said:"))
        .map(str::trim)
        .find(|l| !l.is_empty());
    let mut message = format!(
        "{} stopped on an error the game or a graphics component did not handle (0xE06D7363)",
        kind.label()
    );
    if let Some(said) = said {
        let said: String = said.chars().take(140).collect();
        message.push_str(&format!(": the game said \"{said}\""));
    } else if let Some(thrown) = thrown {
        message.push_str(&format!(" ({thrown})"));
    }
    message.push_str(". ");
    let hint = if lower.contains("887a0005") || lower.contains("887a0006") || lower.contains("887a0007") {
        "The GPU driver reset: run Apply NVIDIA Profile in Settings -> Advanced, use Series S on 8 GB cards, and close browsers and overlays."
    } else if lower.contains("d3d12 xdxr error") || lower.contains("887e0003") {
        "D3D12 / Agility SDK initialization failed: open Runtimes -> verify Direct3D 12 Agility SDK, set larp.exe to High Performance NVIDIA GPU in Windows Graphics Settings, and close overlays (RivaTuner/MSI Afterburner)."
    } else if lower.contains("8007000e") || lower.contains("bad_alloc") || lower.contains("out of memory") {
        "Windows ran out of memory: set your pagefile to System Managed and close other heavy apps."
    } else if lower.contains("sl.") || lower.contains("mfgunlocker") || lower.contains("nvngx") {
        "It came from DLSS / Frame Generation: turn off Built-in MFG-Unlocker or Frame Generation and update your NVIDIA driver."
    } else {
        "Update your GPU driver, try with Frame Generation and Built-in MFG-Unlocker off, and click Play again. If it keeps happening, report it on GitHub with your logs (Console -> Open Logs Folder)."
    };
    message.push_str(hint);
    message
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn streaming_budget_follows_the_card_and_the_console() {
        const GB: u64 = 1 << 30;
        // 12 GB on Series X: the title's 6236 MB pool filled the card; 5000 MB by default.
        assert_eq!(launch_stream_budget_mb("series-x", None, Some(12 * GB)), Some(5000));
        assert_eq!(launch_stream_budget_mb("series-x", None, Some(12 * GB - (300 << 20))), Some(5000), "a 12 GB card reports a little less");
        assert_eq!(launch_stream_budget_mb("series-x", None, Some(16 * GB)), None, "16 GB keeps the game's own");
        assert_eq!(launch_stream_budget_mb("series-x", None, Some(8 * GB)), None, "under 10 GB the engine lowers it itself");
        assert_eq!(launch_stream_budget_mb("series-s", None, Some(12 * GB)), None);
        assert_eq!(launch_stream_budget_mb("series-x", None, None), None);
        // A saved value wins where the title can take it.
        assert_eq!(launch_stream_budget_mb("series-x", Some(3000), Some(12 * GB)), Some(3000));
        assert_eq!(launch_stream_budget_mb("series-x", Some(1500), Some(12 * GB)), None);
        assert_eq!(launch_stream_budget_mb("series-s", Some(3600), Some(8 * GB)), None, "the +0x2279daa crash");
        assert_eq!(launch_stream_budget_mb("series-s", Some(4000), Some(8 * GB)), Some(4000));
    }

    #[test]
    fn the_last_runs_memory_peak_and_crash_are_read_from_the_log() {
        let line = |used: u64, budget: u64| {
            format!("[stderr] 2026-12-13T13:21:46Z  INFO larp_gpu::host:   card memory, the system's count: the card's own in use {used} MB of a budget of {budget} MB, the PC's shared with the card in use 1157 MB of 15506 MB\n")
        };
        let mut log = String::from("[launcher] Play • C:\\old\\larp.exe\n");
        log += &line(11000, 11500);
        log += "larp: unhandled exception 0xc0000005\n";
        log += "[launcher] Play • C:\\new\\larp.exe\n";
        log += &line(9989, 10527);
        log += &line(10378, 10535);
        log += &line(10196, 10547);
        assert_eq!(
            last_run_in(&log),
            Some(LastRun { used_mb: 10378, budget_mb: 10535, crashed: false, base_fps: None }),
            "only the last run counts"
        );
        log += "larp: unhandled exception 0xc0000005 at larp-image.dll+0x3de5770\n";
        assert!(last_run_in(&log).unwrap().crashed);
        assert_eq!(last_run_in("[launcher] Play • x\nno memory lines\n"), None);

        // Frame rate: the title's own, median after the first quarter, loading screens out.
        let fps = |v: f64| format!("[stderr] 2026-12-13T13:21:51Z  INFO larp_gpu::host: {v:.1} fps, {:.1} ms/frame (3.0 ms preparing: copies 0.1 ms 0.2 MB; 0.0 ms on the GPU), 2818 draws/frame\n", 1000.0 / v);
        let mut run = String::from("[launcher] Play • C:\\larp.exe\n");
        run += &line(9000, 10500);
        for _ in 0..20 { run += &fps(60.0); } // menus, dropped with the first quarter
        for i in 0..60 { run += &fps(if i % 10 == 0 { 2.0 } else { 27.0 + (i % 3) as f64 }); }
        let measured = last_run_in(&run).unwrap();
        assert_eq!(measured.base_fps, Some(28.0));
        assert_eq!(fps_of("larp_gpu::host: 27.0 fps, 37.1 ms/frame (x)"), Some(27.0));
        assert_eq!(fps_of("Reflex: 141 sleeps, 15.6 ms on average"), None);
        let short: String = format!("[launcher] Play • x\n{}{}", line(1, 2), fps(40.0).repeat(10));
        assert_eq!(last_run_in(&short).unwrap().base_fps, None, "under two minutes says nothing");
        assert_eq!(last_run_in(""), None);
    }

    #[test]
    fn a_launch_on_mvfg_keeps_the_unlocker_and_streamline_out() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("launcher");
        let game = temp.path().join("game");
        fs::create_dir_all(&game).unwrap();
        fs::write(game.join(GAME_EXE), b"exe").unwrap();
        let config = Config {
            paths: config::Paths {
                game_dir: game,
                larp_exe: root.join("larp.exe"),
                data_dir: temp.path().join("data"),
                cache_dir: temp.path().join("cache"),
                ..Default::default()
            },
            ..Default::default()
        };
        assert!(config.launch.use_mfg_unlocker);
        let env_of = |config: &Config, key: &str| -> Option<String> {
            prepare_command(config, &root, Kind::Play)
                .unwrap()
                .get_envs()
                .find(|(k, _)| *k == key)
                .and_then(|(_, v)| v.map(|v| v.to_string_lossy().into_owned()))
        };
        let pick = |generator: &str| {
            let changes: crate::settings::Values = [("frame_generator".to_owned(), generator.to_owned())].into_iter().collect();
            crate::settings::save(&config.paths.data_dir, &changes).unwrap();
        };
        pick("mvfg");
        assert_eq!(env_of(&config, "LARP_MFG_UNLOCKER").as_deref(), Some("0"));
        assert_eq!(env_of(&config, "LARP_FG_BACKEND").as_deref(), Some("ngx"));
        pick("dlss");
        assert_eq!(env_of(&config, "LARP_MFG_UNLOCKER").as_deref(), Some("1"));
        assert_eq!(env_of(&config, "LARP_FG_BACKEND"), None, "the engine picks Streamline itself");
        // Unlocker switched off in the launcher: off for the engine too, not the menu's 1.
        let mut off = config.clone();
        off.launch.use_mfg_unlocker = false;
        assert_eq!(env_of(&off, "LARP_MFG_UNLOCKER").as_deref(), Some("0"));
    }

    #[test]
    fn vi_ultrawide_goes_into_mods_only_for_a_non_16_9_screen_with_ultrawide_on() {
        let mut launch = config::LaunchOptions::default();
        launch.resolution = "native".into();
        launch.ultrawide = true;
        assert!(vi_ultrawide_wanted(&launch, Some((3440, 1440))));
        assert!(vi_ultrawide_wanted(&launch, Some((2560, 1080))));
        assert!(vi_ultrawide_wanted(&launch, Some((5120, 1440))));
        assert!(vi_ultrawide_wanted(&launch, Some((1920, 1200))), "16:10");
        assert!(!vi_ultrawide_wanted(&launch, Some((2560, 1440))), "16:9 keeps the engine's path");
        assert!(!vi_ultrawide_wanted(&launch, Some((1080, 1920))), "a 16:9 screen on its side");
        assert!(!vi_ultrawide_wanted(&launch, None));
        launch.resolution = "1920x1080".into();
        assert!(!vi_ultrawide_wanted(&launch, Some((3440, 1440))), "an explicit size is the engine's");
        launch.resolution = "native".into();
        launch.ultrawide = false;
        assert!(!vi_ultrawide_wanted(&launch, Some((3440, 1440))));

        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        let live = root.join("mods").join(crate::runtimes::ULTRAWIDE_DLL);
        // Not installed: nothing placed even when wanted.
        assert!(!sync_vi_ultrawide(root, true));
        let staged = root.join(crate::runtimes::ULTRAWIDE_FOLDER).join(crate::runtimes::ULTRAWIDE_DLL);
        fs::create_dir_all(staged.parent().unwrap()).unwrap();
        fs::write(&staged, b"uw").unwrap();
        assert!(sync_vi_ultrawide(root, true));
        assert_eq!(fs::read(&live).unwrap(), b"uw");
        assert!(sync_vi_ultrawide(root, true), "already there");
        // Not wanted: taken out of mods, kept in its folder.
        assert!(!sync_vi_ultrawide(root, false));
        assert!(!live.exists() && staged.is_file());
    }

    #[test]
    fn mfg_unlocker_only_applies_to_dlss_generators() {
        let with = |generator: Option<&str>| -> crate::settings::Values {
            generator.map(|g| [("frame_generator".to_owned(), g.to_owned())].into_iter().collect()).unwrap_or_default()
        };
        for generator in [None, Some("default"), Some("dlss"), Some("skodar")] {
            assert!(mfg_unlocker_applies(&with(generator)), "{generator:?}");
        }
        for generator in ["mvfg", "fsr", "ditto"] {
            assert!(!mfg_unlocker_applies(&with(Some(generator))), "{generator}");
        }
    }

    #[test]
    fn frame_generation_without_a_usable_upscaler_is_reported() {
        let values = |pairs: &[(&str, &str)]| -> crate::settings::Values {
            pairs.iter().map(|(k, v)| ((*k).to_owned(), (*v).to_owned())).collect()
        };
        assert!(frame_generation_blocked(&values(&[("frame_generation", "2x"), ("upscaler", "off")])).is_some());
        assert!(frame_generation_blocked(&values(&[("frame_generation", "4x"), ("upscaler", "xess"), ("frame_generator", "dlss")])).is_none(), "XeSS gives the inputs too");
        assert!(frame_generation_blocked(&values(&[("frame_generation", "4x"), ("upscaler", "dlss")])).is_none());
        assert!(frame_generation_blocked(&values(&[("frame_generation", "4x")])).is_none(), "upscaler left at Auto");
        assert!(frame_generation_blocked(&values(&[("frame_generation", "off"), ("upscaler", "off")])).is_none());
    }

    #[test]
    fn engine_env_names_are_found_whole_not_as_prefixes() {
        // The engine's string table packs names end to end.
        let table = b"..LARP_VSYNCLARP_DS_TRIGGERSLARP_DS_LIGHTBAR..LARP_RT_FAST_TRACE\0";
        assert!(contains_env_name(table, "LARP_VSYNC"));
        assert!(contains_env_name(table, "LARP_DS_TRIGGERS"));
        assert!(contains_env_name(table, "LARP_DS_LIGHTBAR"));
        assert!(!contains_env_name(table, "LARP_RT"), "only as the start of LARP_RT_FAST_TRACE");
        assert!(!contains_env_name(table, "LARP_ULTRAWIDE"));
        let dir = std::env::temp_dir().join(format!("larp-env-support-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let exe = dir.join("larp.exe");
        fs::write(&exe, b"MZ LARP_PERF_OVERLAYLARP_MFG_UNLOCKER_DLL LARP_MFG_UNLOCKER\0").unwrap();
        let found = engine_env_support(&exe).unwrap();
        assert!(found.contains(&"LARP_PERF_OVERLAY".to_owned()));
        assert!(found.contains(&"LARP_MFG_UNLOCKER".to_owned()));
        assert!(!found.contains(&"LARP_GAME_LANGUAGE".to_owned()));
        assert_eq!(engine_env_support(&dir.join("missing.exe")), None);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn cpp_exceptions_show_what_was_thrown() {
        let tail = "unhandled exception 0xe06d7363 at KERNELBASE.dll+0xc569a (C++ .J = 0x887e0003 thrown)\ntitle said: D3D12 XDXR Error:";
        let message = diagnose_exit_code(Kind::Play, Some(0xE06D_7363_u32 as i32), tail);
        assert!(message.contains("0xE06D7363"), "{message}");
        assert!(message.contains("D3D12 XDXR Error:"), "{message}");
        let message = diagnose_exit_code(Kind::Play, Some(0xE06D_7363_u32 as i32), "");
        assert!(message.contains("Update your GPU driver"), "{message}");
        assert!(!message.contains("exit code"), "{message}");
    }

    #[test]
    fn shader_prepare_crashes_get_their_own_advice() {
        let message = diagnose_exit_code(Kind::Shaders, Some(0xC000_0005_u32 as i32), "");
        assert!(message.contains("Prepare Shaders again"), "{message}");
        assert!(!message.contains("MFG"), "{message}");
    }

    #[test]
    fn panics_are_not_reported_as_vram_problems() {
        let text = diagnose_panic(
            Kind::Shaders,
            Some(101),
            "panicked at crates\\larp-shader\\src\\emit\\bitcode\\opt.rs:4211:27:",
        );
        assert!(text.contains("internal LarpCeption error (0x00000065)"));
        assert!(text.contains("opt.rs:4211"));
        assert!(!text.contains("VRAM"));
    }

    #[test]
    fn shader_progress_accepts_both_cli_formats() {
        assert_eq!(progress("PROGRESS 4/12 compiling"), Some((4, 12)));
        assert_eq!(
            progress("programs     59 translated of 60 (600 IR instructions)"),
            Some((59, 60))
        );
        assert_eq!(progress("PROGRESS 0/0"), None);
        assert_eq!(progress("containers   10 (1 duplicates skipped)"), None);
    }

    #[test]
    fn play_sets_dlss_int8_environment_only_when_enabled() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("launcher");
        let game = temp.path().join("game");
        let runtime = game.join("bin").join("dlss-int8");
        fs::create_dir_all(&runtime).unwrap();
        fs::write(runtime.join("dlssg_sm86.dll"), b"marker").unwrap();
        fs::write(game.join(GAME_EXE), b"exe").unwrap();
        let mut config = Config {
            paths: config::Paths {
                game_dir: game,
                larp_exe: root.join("larp.exe"),
                data_dir: temp.path().join("data"),
                cache_dir: temp.path().join("cache"),
                ..Default::default()
            },
            ..Default::default()
        };

        let child = prepare_command(&config, &root, Kind::Play).unwrap();
        assert!(child.get_envs().all(|(key, value)| {
            !key.to_string_lossy().starts_with("LARP_DLSS_INT8") || value.is_none()
        }));

        config.launch.dlss_int8 = "m-int8".into();
        let child = prepare_command(&config, &root, Kind::Play).unwrap();
        let env: std::collections::HashMap<_, _> = child.get_envs().collect();
        assert_eq!(
            env[std::ffi::OsStr::new("LARP_DLSS_INT8")],
            Some(std::ffi::OsStr::new("m-int8"))
        );
        assert_eq!(
            env[std::ffi::OsStr::new("LARP_DLSS_INT8_DIR")],
            Some(runtime.as_os_str())
        );
    }

    #[test]
    fn mfg_first_launch_menu_is_marked_seen() {
        assert_eq!(mfg_menu_marked_seen("").unwrap(), "[Overlay]\r\nFirstLaunchMenuShown=1\r\n");
        assert_eq!(
            mfg_menu_marked_seen("[Overlay]\nLayoutScale=1.5\n[Diagnostics]\nLogging=0\n").unwrap(),
            "[Overlay]\r\nLayoutScale=1.5\r\nFirstLaunchMenuShown=1\r\n[Diagnostics]\r\nLogging=0\r\n"
        );
        assert_eq!(
            mfg_menu_marked_seen("[Overlay]\r\nFirstLaunchMenuShown=0\r\n").unwrap(),
            "[Overlay]\r\nFirstLaunchMenuShown=1\r\n"
        );
        assert_eq!(mfg_menu_marked_seen("[overlay]\nFirstLaunchMenuShown = 1\n"), None);
        assert_eq!(
            mfg_menu_marked_seen("[Diagnostics]\nLogging=0").unwrap(),
            "[Diagnostics]\r\nLogging=0\r\n\r\n[Overlay]\r\nFirstLaunchMenuShown=1\r\n"
        );
    }

    #[test]
    fn mfg_unlocker_auto_resolves_and_requires_streamline() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("bin");
        let game = temp.path().join("game");
        let mfg = root.join("mfg").join("MFGUnlocker.dll");
        fs::create_dir_all(mfg.parent().unwrap()).unwrap();
        fs::write(&mfg, b"dll").unwrap();

        let mut launch = config::LaunchOptions::default();
        assert!(launch.use_mfg_unlocker);
        assert_eq!(
            resolve_mfg_unlocker(&root, &game, &launch, false).unwrap(),
            None
        );
        assert_eq!(
            resolve_mfg_unlocker(&root, &game, &launch, true).unwrap(),
            Some(mfg.clone())
        );

        launch.use_mfg_unlocker = false;
        assert_eq!(
            resolve_mfg_unlocker(&root, &game, &launch, true).unwrap(),
            None
        );
    }

    #[test]
    fn mfg_unlocker_in_the_game_bin_is_named_to_the_engine() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("bin");
        let game = temp.path().join("game");
        // The engine itself only looks beside larp.exe; this one sits in the game's bin.
        let winmm = game.join("bin").join("mfg").join("winmm.dll");
        fs::create_dir_all(winmm.parent().unwrap()).unwrap();
        fs::write(&winmm, b"dll").unwrap();
        assert_eq!(find_mfg_unlocker_dll(&root, &game), Some(winmm.clone()));
        let launch = config::LaunchOptions::default();
        assert_eq!(resolve_mfg_unlocker(&root, &game, &launch, true).unwrap(), Some(winmm));
        assert!(!streamline_installed(&root, &game));
        fs::create_dir_all(game.join("bin").join("streamline")).unwrap();
        fs::write(game.join("bin").join("streamline").join("sl.interposer.dll"), b"dll").unwrap();
        assert!(streamline_installed(&root, &game));
    }

    /// Every `"LARP_*"` key literal in `prepare_command`'s source, so a key added there later
    /// without adding it to [`MANAGED_LARP_ENV_KEYS`] fails this test.
    fn prepare_command_literal_keys() -> Vec<String> {
        let source = include_str!("process.rs");
        let start = source.find("fn prepare_command(").expect("prepare_command in process.rs");
        // (up to its closing brace, the first line that is only `}`, whatever the line endings)
        let mut keys = Vec::new();
        let mut closed = false;
        for line in source[start..].lines() {
            if line.trim_end() == "}" {
                closed = true;
                break;
            }
            let mut rest = line;
            while let Some(at) = rest.find("\"LARP_") {
                let tail = &rest[at + 1..];
                let end = tail.find('"').expect("closing quote");
                keys.push(tail[..end].to_owned());
                rest = &tail[end + 1..];
            }
        }
        assert!(closed, "end of prepare_command");
        keys
    }

    #[test]
    fn every_key_prepare_command_sets_is_managed() {
        let literals = prepare_command_literal_keys();
        // (a sanity check that the scan found the body: these are set on every launch)
        for key in ["LARP_LOG", "LARP_GAME_DIR", "LARP_RT", "LARP_NO_TEARING", "LARP_XESS_FG", "LARP_XESS_PATH"] {
            assert!(literals.iter().any(|k| k == key), "{key} not found in prepare_command");
        }
        for key in &literals {
            assert!(is_managed_larp_env(key), "{key} is set by prepare_command but not managed");
        }
        for def in SETTINGS {
            if let Some(key) = def.env {
                assert!(is_managed_larp_env(&key.to_ascii_uppercase()), "SETTINGS env key {key} not managed");
            }
        }

        // And what a launch with every optional key turned on really sets.
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("launcher");
        let game = temp.path().join("game");
        let runtime = game.join("bin").join("dlss-int8");
        fs::create_dir_all(&runtime).unwrap();
        fs::write(runtime.join("dlssg_sm86.dll"), b"marker").unwrap();
        fs::write(game.join(GAME_EXE), b"exe").unwrap();
        let mut config = Config {
            paths: config::Paths {
                game_dir: game,
                larp_exe: root.join("larp.exe"),
                data_dir: temp.path().join("data"),
                cache_dir: temp.path().join("cache"),
                ..Default::default()
            },
            ..Default::default()
        };
        let launch = &mut config.launch;
        launch.resolution = "1920x1080".into();
        launch.dlss_preset = "k".into();
        launch.dlss_int8 = "m-int8".into();
        launch.ultimate_edition = true;
        launch.allow_tearing = false;
        launch.ds_triggers = false;
        launch.ds_haptics = false;
        launch.ds_lightbar = "off".into();
        launch.mip_bias = Some(-0.5);
        launch.kept_mips_mb = Some(1024);
        launch.dstorage_cache_gb = Some(4);
        let child = prepare_command(&config, &root, Kind::Play).unwrap();
        let set: Vec<String> = child
            .get_envs()
            .filter(|(_, value)| value.is_some())
            .map(|(key, _)| key.to_string_lossy().to_ascii_uppercase())
            .filter(|key| key.starts_with("LARP_"))
            .collect();
        for key in ["LARP_RESOLUTION", "LARP_NO_TEARING", "LARP_MIP_BIAS", "LARP_KEPT_MIPS_MB", "LARP_DSTORAGE_CACHE_GB"] {
            assert!(set.iter().any(|k| k == key), "{key} not set by the test launch");
        }
        // The official stability defaults are set, and stay unmanaged on
        // purpose: a value in the user's environment wins over them.
        for (key, value) in OFFICIAL_STABILITY_ENV {
            if std::env::var_os(key).is_none() {
                assert!(child.get_envs().any(|(k, v)| k == *key && v == Some(std::ffi::OsStr::new(value))), "{key}");
            }
            assert!(!is_managed_larp_env(key), "{key} must pass a user override through");
        }
        for key in &set {
            let official = OFFICIAL_STABILITY_ENV.iter().any(|(k, _)| k == key);
            assert!(official || is_managed_larp_env(key), "{key} is set by prepare_command but not managed");
        }
        // The official card budget when none is set; no stream budget below the title's pool.
        let args: Vec<String> = child.get_args().map(|a| a.to_string_lossy().into_owned()).collect();
        let at = args.iter().position(|a| a == "--card-budget").expect("card budget passed");
        assert_eq!(args[at + 1], "8900");
        assert!(!args.iter().any(|a| a == "--stream-budget"));
        config.launch.stream_budget = Some(3600);
        let child = prepare_command(&config, &root, Kind::Play).unwrap();
        assert!(!child.get_args().any(|a| a == "--stream-budget"), "3600 is the +0x2279daa crash");
        config.launch.stream_budget = Some(4500);
        config.launch.card_budget = Some(7000);
        let args: Vec<String> = prepare_command(&config, &root, Kind::Play)
            .unwrap()
            .get_args()
            .map(|a| a.to_string_lossy().into_owned())
            .collect();
        assert!(args.windows(2).any(|w| w[0] == "--stream-budget" && w[1] == "4500"));
        assert!(args.windows(2).any(|w| w[0] == "--card-budget" && w[1] == "7000"));
    }

    #[test]
    fn unmanaged_larp_overrides_pass_through() {
        for key in [
            "LARP_PIPELINE_WORKERS",
            "LARP_SL_BUFFERS",
            "LARP_RT_FAST_TRACE",
            "LARP_SLFG_NO_CAMERA",
            "LARP_SHADER_OPT",
            "LARP_NO_MODS",
        ] {
            assert!(!is_managed_larp_env(key), "{key} is a user override and must not be cleared");
        }
        // (a managed key matches whatever case the variable was set in)
        assert!(is_managed_larp_env("LARP_RESOLUTION"));
        assert!(is_managed_larp_env("LARP_CACHE_DIR"));
    }

    #[test]
    fn controller_env_asks_for_the_keyboard_layout_by_default() {
        let launch = config::LaunchOptions::default();
        let env = controller_env(&launch);
        // `auto` lets an active pad mute the keyboard (300 ms after each press,
        // for good while one reports a held button), so the shipped default is
        // `mnk`. The pad source defaults to the native HID reader, because
        // SDL3 taking over the pads starves it (adaptive triggers, light bar,
        // touchpad click); Xbox pads still arrive through XInput. Everything
        // else stays at Auto: `LARP_DS_TRIGGERS=1` would force the PS5 rumble
        // curve onto Xbox pads.
        assert_eq!(
            env,
            vec![
                ("LARP_CONTROLS", "mnk".to_owned()),
                (
                    "LARP_SDL_PATH",
                    native_pads_folder().display().to_string()
                ),
            ],
            "{env:?}"
        );
    }

    #[test]
    fn auto_controller_options_set_nothing() {
        let launch = config::LaunchOptions {
            controls: "auto".into(),
            pad_source: "auto".into(),
            ..config::LaunchOptions::default()
        };
        let env = controller_env(&launch);
        assert!(env.is_empty(), "{env:?}");
    }

    #[test]
    fn chosen_controller_options_are_written_out() {
        let launch = config::LaunchOptions {
            controls: "pad".into(),
            prompts: "playstation".into(),
            ds_trigger_rumble: "wall".into(),
            ds_triggers: false,
            ds_haptics: false,
            ds_lightbar: "off".into(),
            ..Default::default()
        };
        let env = controller_env(&launch);
        let get = |key: &str| {
            env.iter()
                .find(|(name, _)| *name == key)
                .map(|(_, value)| value.as_str())
        };
        assert_eq!(get("LARP_CONTROLS"), Some("pad"));
        assert_eq!(get("LARP_PROMPTS"), Some("playstation"));
        assert_eq!(get("LARP_DS_TRIGGER_RUMBLE"), Some("wall"));
        assert_eq!(get("LARP_DS_TRIGGERS"), Some("0"));
        assert_eq!(get("LARP_DS_HAPTICS"), Some("0"));
        assert_eq!(get("LARP_DS_LIGHTBAR"), Some("off"));
    }

    #[test]
    fn the_native_reader_points_sdl_at_an_empty_folder() {
        // `PlayStation (HID)` keeps SDL out of the way: the engine's own reader
        // is the only path that reports the touchpad click and drives the
        // adaptive triggers.
        let launch = config::LaunchOptions {
            pad_source: "native".into(),
            ..Default::default()
        };
        let env = controller_env(&launch);
        let folder = env
            .iter()
            .find(|(name, _)| *name == "LARP_SDL_PATH")
            .map(|(_, value)| value.as_str())
            .expect("LARP_SDL_PATH must be set");
        assert!(folder.ends_with("native-pads"), "{folder}");
        assert!(
            std::path::Path::new(folder).is_dir(),
            "{folder} must exist: SDL is asked to load from it and must find nothing"
        );
        assert!(!std::path::Path::new(folder).join("SDL3.dll").exists());
    }

    #[test]
    fn controller_keys_are_managed_so_stale_values_cannot_leak() {
        for key in [
            "LARP_CONTROLS",
            "LARP_PROMPTS",
            "LARP_SDL_PATH",
            "LARP_DS_TRIGGERS",
            "LARP_DS_TRIGGER_RUMBLE",
            "LARP_DS_LIGHTBAR",
            "LARP_DS_HAPTICS",
        ] {
            assert!(is_managed_larp_env(key), "{key} must be cleared before each launch");
        }
    }

    #[test]
    fn dynamic_light_bar_and_unknown_values_fall_back_to_the_engine() {
        let launch = config::LaunchOptions {
            ds_lightbar: "dynamic".into(),
            controls: "nonsense".into(),
            pad_source: "auto".into(),
            prompts: "".into(),
            ds_trigger_rumble: "nonsense".into(),
            ..Default::default()
        };
        let env = controller_env(&launch);
        assert!(env.is_empty(), "unexpected {env:?}");
    }
}
