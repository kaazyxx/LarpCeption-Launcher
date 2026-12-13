use std::{
    env, fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};

use crate::settings::{self, DEFAULT, SETTINGS};

pub const GAME_EXE: &str = "game_scarlett_master.exe";

/// The game binary is `game_scarlett_master.exe` in an untouched install, but
/// repacks rename it (`GTA6.exe`, `GTAVI.exe`, `game_scarlett.exe` …). A folder
/// is accepted when any of those names, or an exe that says GTA or Scarlett,
/// sits in it or in the single sub-folder it ships the binaries in.
pub const GAME_EXE_ALIASES: &[&str] = &[
    "game_scarlett_master.exe",
    "game_scarlett.exe",
    "GTA6.exe",
    "gta6.exe",
    "GTAVI.exe",
    "gtavi.exe",
    "GTA6_x64.exe",
];

fn looks_like_game_exe(path: &Path) -> bool {
    let is_exe = path
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("exe"));
    if !is_exe {
        return false;
    }
    let stem = path
        .file_stem()
        .map(|name| name.to_string_lossy().to_ascii_lowercase())
        .unwrap_or_default();
    GAME_EXE_ALIASES
        .iter()
        .any(|alias| Path::new(alias).file_stem().is_some_and(|a| a.to_string_lossy().eq_ignore_ascii_case(&stem)))
        || stem.contains("scarlett")
        || stem.contains("gta")
}

fn first_game_exe_in(dir: &Path) -> Option<PathBuf> {
    let entries = fs::read_dir(dir).ok()?;
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_file() && looks_like_game_exe(path))
        .min_by_key(|path| {
            // Prefer the documented name, then the shortest alias.
            let name = path.file_name().map(|n| n.to_string_lossy().to_ascii_lowercase());
            if name.as_deref() == Some(GAME_EXE) { 0 } else { 1 }
        })
}

/// The game executable inside a folder the player picked, if there is one.
pub fn game_executable(dir: &Path) -> Option<PathBuf> {
    if !dir.is_dir() {
        return None;
    }
    let direct = dir.join(GAME_EXE);
    if direct.is_file() {
        return Some(direct);
    }
    if let Some(found) = first_game_exe_in(dir) {
        return Some(found);
    }
    // A repack usually keeps the binaries one level down (`\bin`, `\game`…).
    let entries = fs::read_dir(dir).ok()?;
    entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| path.is_dir())
        .find_map(|sub| {
            let named = sub.join(GAME_EXE);
            if named.is_file() {
                Some(named)
            } else {
                first_game_exe_in(&sub)
            }
        })
}

/// What is actually in the folder, for an error the player can act on.
fn describe_game_folder(dir: &Path) -> String {
    let Ok(entries) = fs::read_dir(dir) else {
        return "the folder could not be read".to_owned();
    };
    let mut exes: Vec<String> = entries
        .flatten()
        .map(|entry| entry.path())
        .filter(|path| {
            path.extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("exe"))
        })
        .filter_map(|path| path.file_name().map(|n| n.to_string_lossy().into_owned()))
        .collect();
    exes.sort();
    if exes.is_empty() {
        "no .exe in it at the top level".to_owned()
    } else {
        let shown: Vec<String> = exes.into_iter().take(4).collect();
        format!("it holds {}", shown.join(", "))
    }
}

pub const THEME_TOKENS: &[&str] = &[
    "bg",
    "bg-elevated",
    "surface",
    "surface-hover",
    "border",
    "border-strong",
    "fg",
    "fg-muted",
    "fg-subtle",
    "accent",
    "accent-fg",
    "ok",
    "warn",
    "danger",
];

#[derive(Clone, Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Paths {
    pub game_dir: PathBuf,
    pub larp_exe: PathBuf,
    pub data_dir: PathBuf,
    pub cache_dir: PathBuf,
    pub bindings: PathBuf,
    pub shader_replace: PathBuf,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct LaunchOptions {
    pub console: String,
    pub resolution: String,
    pub skip_intro: bool,
    pub stream_budget: Option<u64>,
    pub card_budget: Option<u64>,
    pub kept_mips_mb: Option<u64>,
    pub ultimate_edition: bool,
    pub vice_city_pack: bool,
    pub dlss_preset: String,
    pub dlss_int8: String,
    pub rt: String,
    pub mip_bias: Option<f32>,
    pub subrender_workers: u8,
    pub lazy_pipelines: bool,
    pub perf_overlay: bool,
    pub hide_pipeline_banner: bool,
    pub auto_minimize: bool,
    pub game_language: String,
    pub ultrawide: bool,
    pub allow_tearing: bool,
    pub vsync: bool,
    pub async_compute: bool,
    pub weather_fix: bool,
    pub controls: String,
    pub prompts: String,
    pub pad_source: String,
    pub ds_triggers: bool,
    pub ds_trigger_rumble: String,
    pub ds_lightbar: String,
    pub ds_haptics: bool,
    pub dstorage_cache_gb: Option<u64>,
    pub use_mfg_unlocker: bool,
    pub mfg_unlocker: PathBuf,
    pub mod_menu: bool,
    pub mod_menu_exe: PathBuf,
}

impl Default for LaunchOptions {
    fn default() -> Self {
        Self {
            console: "series-s".into(),
            resolution: DEFAULT.into(),
            skip_intro: true,
            stream_budget: None,
            card_budget: None,
            kept_mips_mb: None,
            ultimate_edition: false,
            vice_city_pack: false,
            dlss_preset: DEFAULT.into(),
            dlss_int8: "off".into(),
            rt: "hardware".into(),
            mip_bias: None,
            subrender_workers: 8,
            lazy_pipelines: false,
            perf_overlay: false,
            hide_pipeline_banner: false,
            auto_minimize: true,
            game_language: "auto".into(),
            ultrawide: false,
            allow_tearing: true,
            vsync: false,
            async_compute: true,
            weather_fix: false,
            controls: "mnk".into(),
            prompts: "auto".into(),
            pad_source: "native".into(),
            ds_triggers: true,
            ds_trigger_rumble: "vibration".into(),
            ds_lightbar: "dynamic".into(),
            ds_haptics: true,
            dstorage_cache_gb: None,
            use_mfg_unlocker: true,
            mfg_unlocker: PathBuf::new(),
            mod_menu: true,
            mod_menu_exe: PathBuf::new(),
        }
    }
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(default)]
pub struct Theme {
    pub preset: String,
    pub colors: settings::Values,
}

impl Default for Theme {
    fn default() -> Self {
        Self {
            preset: "ember".into(),
            colors: Default::default(),
        }
    }
}

fn default_language() -> String {
    "en".into()
}

pub const SUPPORTED_LANGUAGES: &[&str] = &[
    "en", "zh-CN", "zh-TW", "es", "pt-BR", "fr", "de", "ru", "it", "pl", "tr", "ko",
];

pub const SUPPORTED_GAME_LANGUAGES: &[&str] = &[
    "auto", "en-US", "fr-FR", "de-DE", "it-IT", "es-ES", "es-MX", "pt-BR", "pt-PT", "ru-RU",
    "pl-PL", "ko-KR", "zh-CN", "zh-TW",
];

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(default)]
pub struct Config {
    pub paths: Paths,
    pub launch: LaunchOptions,
    pub theme: Theme,
    #[serde(default = "default_language")]
    pub language: String,
    /// One-time config moves already applied (see [`CONFIG_MIGRATIONS`]), so a
    /// choice the user makes afterwards is never moved back on the next start.
    #[serde(default)]
    pub migrations: u32,
}

/// The one-time moves `Config::load` knows: 1 moved `controls` and
/// `padSource` off `auto` (0.5.22). They used to run on every start, which made
/// Auto impossible to keep for either.
pub const CONFIG_MIGRATIONS: u32 = 1;

impl Default for Config {
    fn default() -> Self {
        Self {
            paths: Paths::default(),
            launch: LaunchOptions::default(),
            theme: Theme::default(),
            language: default_language(),
            migrations: CONFIG_MIGRATIONS,
        }
    }
}

impl Config {
    pub fn initial(base: &Path) -> Self {
        let from_env = |key| {
            env::var_os(key)
                .filter(|v| !v.is_empty())
                .map(PathBuf::from)
        };
        let cwd = env::current_dir().ok();
        let launcher = env::current_exe().ok();
        let beside = launcher.as_deref().and_then(Path::parent);
        let game_dir = from_env("LARP_GAME_DIR")
            .or_else(|| {
                [cwd.as_deref(), beside, beside.and_then(Path::parent)]
                    .into_iter()
                    .flatten()
                    .find(|dir| game_executable(dir).is_some())
                    .map(Path::to_owned)
            })
            .unwrap_or_default();
        let larp_exe = [beside, cwd.as_deref(), Some(game_dir.as_path())]
            .into_iter()
            .flatten()
            .filter(|dir| !dir.as_os_str().is_empty())
            .flat_map(|dir| {
                // LarpCeption ships `bin\larp.exe`; an older copy kept `larp.exe` beside.
                [
                    dir.join("bin").join("larp.exe"),
                    dir.join("larp.exe"),
                ]
            })
            .find(|file| file.is_file())
            .unwrap_or_default();
        let bindings = from_env("LARP_CONTROLS_INI").unwrap_or_else(|| {
            let file = larp_exe
                .parent()
                .map(|dir| dir.join("controls.ini"))
                .unwrap_or_default();
            if file.is_absolute() && file.is_file() {
                file
            } else {
                PathBuf::new()
            }
        });
        // LarpCeption keeps its saves in `data\` beside `bin\`, not beside the
        // game (the game's own `data\` holds its packed assets). Follow the
        // install first so an existing install keeps its saves; only fall back
        // to the launcher's folder when there is no install yet.
        let data_dir = from_env("LARP_DATA_DIR").unwrap_or_else(|| {
            install_data_dir(&larp_exe).filter(|dir| dir.is_dir()).unwrap_or_else(|| base.join("data"))
        });
        Self {
            paths: Paths {
                game_dir,
                larp_exe,
                data_dir,
                bindings,
                cache_dir: from_env("LARP_CACHE_DIR").unwrap_or_else(|| base.join("cache")),
                shader_replace: from_env("LARP_SHADER_REPLACE").unwrap_or_default(),
            },
            ..Self::default()
        }
    }

    pub fn load(base: &Path) -> Result<Self> {
        let path = base.join("launcher-config.json");
        match fs::read(&path) {
            Ok(bytes) => {
                let mut config: Self = serde_json::from_slice(&bytes)
                    .with_context(|| format!("Reading {}", path.display()))?;
                let beside = env::current_exe()
                    .ok()
                    .and_then(|exe| exe.parent().map(Path::to_owned));
                let mut dirty = migrate_core_exe(&mut config.paths, beside.as_deref());
                // The launcher's own `<base>\data` is only a placeholder: if the
                // install it points at already holds saves, use those instead of
                // starting the game with empty slots.
                if let Some(dir) = install_data_dir(&config.paths.larp_exe) {
                    let placeholder = config.paths.data_dir.as_os_str().is_empty()
                        || config.paths.data_dir == base.join("data");
                    if placeholder && has_saves(&dir) {
                        config.paths.data_dir = dir;
                        dirty = true;
                    }
                }
                let clamped = config.launch.subrender_workers.clamp(5, 8);
                if clamped != config.launch.subrender_workers {
                    config.launch.subrender_workers = clamped;
                    dirty = true;
                }
                if config.launch.rt != "hardware" {
                    config.launch.rt = "hardware".into();
                    dirty = true;
                }
                // A resolution outside the title's fixed list (an old
                // recommendation took the monitor's raw mode: 1920x1200,
                // 1366x768...) makes every later save fail validation, so
                // the launcher looks broken before anyone touched a setting.
                // Fold the separator variants the game writes (`1920\u{d7}1080`)
                // onto the canonical form and snap the rest to the nearest
                // supported size.
                if config.launch.resolution != DEFAULT {
                    let normalized = config
                        .launch
                        .resolution
                        .trim()
                        .replace('\u{d7}', "x")
                        .replace('X', "x");
                    let supported = SETTINGS.iter().any(|def| {
                        def.key == "resolution"
                            && def
                                .choices
                                .iter()
                                .any(|choice| choice.text == normalized)
                    });
                    if !supported {
                        let snapped = normalized.split_once('x').and_then(|(w, h)| {
                            Some(crate::settings::nearest_supported_resolution(
                                w.trim().parse().ok()?,
                                h.trim().parse().ok()?,
                            ))
                        });
                        config.launch.resolution = snapped.unwrap_or(DEFAULT).to_owned();
                        dirty = true;
                    } else if normalized != config.launch.resolution {
                        config.launch.resolution = normalized;
                        dirty = true;
                    }
                }
                // `auto` hands the engine to whichever device moved last: any
                // pad press mutes the keyboard mapping for 300 ms, and a pad
                // that reports a held button (a drifting stick, a mod menu
                // holding a mask) mutes it for the whole session - which is
                // exactly how the keys "stop working" with a DualSense plugged
                // in. The title is played with keyboard and mouse here, so the
                // shipped default is `mnk`; the pad keeps working either way and
                // `pad` is still there for pad-only play.
                let first_move = config.migrations < 1;
                if first_move && config.launch.controls == "auto" {
                    config.launch.controls = "mnk".into();
                    dirty = true;
                }
                // SDL3 taking over the pads starves the engine's own HID
                // reader, and with it the adaptive triggers, the light bar
                // and the DualSense touchpad click (Xbox pads still arrive
                // through XInput). The shipped source is the native reader,
                // so an older `auto` file moves to it once, like `controls`.
                if first_move && config.launch.pad_source == "auto" {
                    config.launch.pad_source = "native".into();
                    dirty = true;
                }
                if config.migrations < CONFIG_MIGRATIONS {
                    config.migrations = CONFIG_MIGRATIONS;
                    dirty = true;
                }
                if !SUPPORTED_LANGUAGES.contains(&config.language.as_str()) {
                    config.language = default_language();
                    dirty = true;
                }
                if !SUPPORTED_GAME_LANGUAGES.contains(&config.launch.game_language.as_str()) {
                    config.launch.game_language = "auto".into();
                    dirty = true;
                }
                if dirty {
                    let _ = config.save(base);
                }
                Ok(config)
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(Self::initial(base)),
            Err(error) => Err(error).with_context(|| format!("Opening {}", path.display())),
        }
    }

    pub fn save(&self, base: &Path) -> Result<()> {
        self.validate()?;
        let mut bytes = serde_json::to_vec_pretty(self)?;
        bytes.push(b'\n');
        settings::atomic_write(&base.join("launcher-config.json"), &bytes)
    }

    pub fn validate(&self) -> Result<()> {
        let options = &self.launch;
        ensure!(
            matches!(options.console.as_str(), "series-x" | "series-s"),
            "Choose a console"
        );
        ensure!(
            options.resolution == DEFAULT
                || SETTINGS.iter().any(|def| {
                    def.key == "resolution"
                        && def
                            .choices
                            .iter()
                            .any(|choice| choice.text == options.resolution)
                }),
            "Choose a supported resolution"
        );
        ensure!(
            matches!(
                options.dlss_preset.as_str(),
                "default" | "M" | "L" | "K" | "J" | "E" | "D" | "C" | "B" | "A"
            ),
            "Choose a supported DLSS preset"
        );
        ensure!(
            matches!(
                options.dlss_int8.as_str(),
                "off"
                    | "auto-precision"
                    | "auto-performance"
                    | "m-int8"
                    | "m-perf"
                    | "l-int8"
                    | "l-perf"
            ),
            "Choose a supported DLSS INT8 mode"
        );
        ensure!(
            matches!(options.rt.as_str(), "hardware" | "off"),
            "Choose a ray tracing mode"
        );
        ensure!(
            SUPPORTED_LANGUAGES.contains(&self.language.as_str()),
            "Choose a supported launcher language"
        );
        ensure!(
            SUPPORTED_GAME_LANGUAGES.contains(&options.game_language.as_str()),
            "Choose a supported game language"
        );
        ensure!(
            options.mip_bias.is_none_or(f32::is_finite),
            "Mip bias must be a finite number"
        );
        ensure!(
            (5..=8).contains(&options.subrender_workers),
            "Subrender workers must be between 5 and 8"
        );
        for (label, value) in [
            ("Stream budget", options.stream_budget),
            ("Card budget", options.card_budget),
        ] {
            ensure!(
                value.is_none_or(|amount| (1..=(u64::MAX >> 20)).contains(&amount)),
                "{label} must be a positive number of MB"
            );
        }
        ensure!(
            options
                .dstorage_cache_gb
                .is_none_or(|amount| amount <= (u64::MAX >> 30)),
            "DirectStorage cache cap is too large"
        );
        ensure!(
            matches!(
                self.theme.preset.as_str(),
                "ember" | "obsidian" | "paper" | "zinc" | "chalk"
            ),
            "Unknown theme"
        );
        for (key, value) in &self.theme.colors {
            let digits = value.strip_prefix('#').unwrap_or("");
            ensure!(
                THEME_TOKENS.contains(&key.as_str())
                    && digits.len() == 6
                    && digits.bytes().all(|digit| digit.is_ascii_hexdigit()),
                "Invalid theme color {key}"
            );
        }
        Ok(())
    }
}

pub fn absolute(path: &Path) -> Result<PathBuf> {
    ensure!(path.is_absolute(), "Choose an absolute path");
    // Keep the user-facing Windows path syntax for arguments and environment variables.
    Ok(path.to_owned())
}

fn is_in_source_tree(path: &Path) -> bool {
    path.ancestors().any(|dir| dir.join(".larp-root").is_file())
}

pub fn writable_dir(path: &Path) -> Result<PathBuf> {
    let path = absolute(path)?;
    let parent = path
        .ancestors()
        .find(|dir| dir.exists())
        .context("This drive does not exist")?;
    let resolved = parent.canonicalize()?;
    ensure!(resolved.is_dir(), "{} is a file", parent.display());
    ensure!(
        !is_in_source_tree(&resolved),
        "Choose a folder outside the LARP source tree"
    );
    Ok(path)
}

pub fn data_dir(path: &Path) -> Result<PathBuf> {
    let dir = writable_dir(path)?;
    writable_dir(&dir.join("7952987A"))?;
    Ok(dir)
}

/// LarpCeption's own save folder for an executable: `..\data` beside `bin\`.
pub fn install_data_dir(larp_exe: &Path) -> Option<PathBuf> {
    larp_exe
        .parent()
        .and_then(Path::parent)
        .map(|root| root.join("data"))
}

/// True when the folder holds at least one save, so an install worth keeping
/// is never replaced by the launcher's generic folder.
fn has_saves(data: &Path) -> bool {
    fs::read_dir(data.join("7952987A").join("saves"))
        .map(|mut entries| entries.next().is_some())
        .unwrap_or(false)
}

pub fn is_launcher_exe(path: &Path) -> bool {
    let by_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .is_some_and(|n| {
            n.eq_ignore_ascii_case("larp-launcher.exe")
                || n.eq_ignore_ascii_case("larpception-launcher.exe")
        });
    if by_name {
        return true;
    }
    if let (Ok(given), Ok(current)) = (path.canonicalize(), std::env::current_exe().and_then(|p| p.canonicalize())) {
        return given == current;
    }
    false
}

pub fn validate_path(key: &str, path: &Path) -> Result<()> {
    match key {
        "gameDir" => {
            let dir = absolute(path)?;
            ensure!(
                game_executable(&dir).is_some(),
                "No {GAME_EXE} in that folder — {}. Pick the folder that holds the game's .exe.",
                describe_game_folder(&dir)
            );
        }
        "larpExe" => {
            ensure!(
                absolute(path)?.is_file()
                    && path
                        .extension()
                        .is_some_and(|ext| ext.eq_ignore_ascii_case("exe")),
                "Select the LarpCeption executable (larp.exe)"
            );
            ensure!(
                !is_launcher_exe(path),
                "That is the launcher itself. Select larp.exe instead."
            );
        }
        "dataDir" => {
            data_dir(path)?;
        }
        "cacheDir" => {
            writable_dir(path)?;
        }
        "shaderReplace" => {
            ensure!(
                path.as_os_str().is_empty() || absolute(path)?.is_dir(),
                "Select a shader replacement folder"
            );
        }
        "bindings" | "mfgUnlocker" | "modMenuExe" => {
            let ext = match key {
                "bindings" => "ini",
                "mfgUnlocker" => "dll",
                _ => "exe",
            };
            ensure!(
                path.as_os_str().is_empty()
                    || (absolute(path)?.is_file()
                        && path
                            .extension()
                            .is_some_and(|given| given.eq_ignore_ascii_case(ext))),
                "Select an existing .{ext} file"
            );
        }
        _ => anyhow::bail!("Unknown path field"),
    }
    Ok(())
}

/// LarpCeption has one executable name (`larp.exe`), so there is nothing to
/// migrate from: a saved path that no longer exists falls back to `bin\larp.exe`
/// beside the launcher. Kept as a function so the call sites stay as they are.
pub fn migrate_core_exe(paths: &mut Paths, beside: Option<&Path>) -> bool {
    if paths.larp_exe.is_file() {
        return false;
    }
    let Some(dir) = beside else { return false };
    let found = [dir.join("bin").join("larp.exe"), dir.join("larp.exe")]
        .into_iter()
        .find(|file| file.is_file());
    match found {
        Some(exe) => {
            paths.larp_exe = exe;
            true
        }
        None => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dlss_int8_defaults_to_off_and_validates_modes() {
        let mut config: Config =
            serde_json::from_str(r#"{"launch": {"dlssPreset": "K"}}"#).unwrap();
        assert_eq!(config.launch.dlss_int8, "off");
        for mode in [
            "off",
            "auto-precision",
            "auto-performance",
            "m-int8",
            "m-perf",
            "l-int8",
            "l-perf",
        ] {
            config.launch.dlss_int8 = mode.into();
            config.validate().unwrap();
        }
        config.launch.dlss_int8 = "unsupported".into();
        assert_eq!(
            config.validate().unwrap_err().to_string(),
            "Choose a supported DLSS INT8 mode"
        );
    }

    #[test]
    fn mod_menu_path_accepts_an_exe_and_an_empty_value() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("Yasmani.exe");
        std::fs::write(&exe, b"MZ").unwrap();
        assert!(validate_path("modMenuExe", &exe).is_ok());
        assert!(validate_path("modMenuExe", Path::new("")).is_ok());

        let dll = dir.path().join("menu.dll");
        std::fs::write(&dll, b"MZ").unwrap();
        assert!(validate_path("modMenuExe", &dll).is_err());
        assert_eq!(
            validate_path("modMenuExe", &dir.path().join("gone.exe")).unwrap_err().to_string(),
            "Select an existing .exe file"
        );
    }

    #[test]
    fn mod_menu_is_on_by_default() {
        assert!(LaunchOptions::default().mod_menu);
        assert!(LaunchOptions::default().mod_menu_exe.as_os_str().is_empty());
    }

    #[test]
    fn a_repack_folder_is_recognised_by_its_executable_name() {
        let dir = tempfile::tempdir().unwrap();
        // Untouched install.
        let plain = tempfile::tempdir().unwrap();
        std::fs::write(plain.path().join(GAME_EXE), b"MZ").unwrap();
        assert_eq!(
            game_executable(plain.path()).unwrap(),
            plain.path().join(GAME_EXE)
        );
        assert!(validate_path("gameDir", plain.path()).is_ok());

        // Renamed binary, still the same game.
        let renamed = dir.path().join("GTA6.Xbox.v1.0.2.1-CYBERLEEK");
        std::fs::create_dir_all(&renamed).unwrap();
        std::fs::write(renamed.join("GTA6.exe"), b"MZ").unwrap();
        assert_eq!(
            game_executable(&renamed).unwrap(),
            renamed.join("GTA6.exe")
        );
        assert!(validate_path("gameDir", &renamed).is_ok());

        // Binaries one level down, as repacks ship them.
        let nested = dir.path().join("nested");
        std::fs::create_dir_all(nested.join("bin")).unwrap();
        std::fs::write(nested.join("bin").join(GAME_EXE), b"MZ").unwrap();
        assert_eq!(
            game_executable(&nested).unwrap(),
            nested.join("bin").join(GAME_EXE)
        );
        assert!(validate_path("gameDir", &nested).is_ok());
    }

    #[test]
    fn a_folder_without_the_game_says_what_it_holds() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(dir.path().join("readme.txt"), b"hi").unwrap();
        std::fs::write(dir.path().join("setup.exe"), b"MZ").unwrap();
        let error = validate_path("gameDir", dir.path()).unwrap_err().to_string();
        assert!(error.contains(GAME_EXE), "{error}");
        assert!(error.contains("setup.exe"), "{error}");
        assert!(game_executable(dir.path()).is_none());
    }

    #[test]
    fn migrates_legacy_rt_off_to_hardware() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(
            dir.path().join("launcher-config.json"),
            r#"{"launch": {"rt": "off"}}"#,
        )
        .unwrap();
        let loaded = Config::load(dir.path()).unwrap();
        assert_eq!(loaded.launch.rt, "hardware");
    }

    #[test]
    fn config_round_trips_paths_launch_and_palette() {
        let dir = tempfile::tempdir().unwrap();
        let mut config = Config::initial(dir.path());
        config.launch.resolution = "2560x1440".into();
        config.launch.card_budget = Some(6144);
        config.theme.preset = "paper".into();
        config
            .theme
            .colors
            .insert("accent".into(), "#333333".into());
        config.save(dir.path()).unwrap();
        assert_eq!(Config::load(dir.path()).unwrap(), config);
        config
            .theme
            .colors
            .insert("accent".into(), "#xyzxyz".into());
        assert!(config.save(dir.path()).is_err());
        assert_eq!(
            Config::load(dir.path()).unwrap().theme.colors["accent"],
            "#333333"
        );
    }

    #[test]
    fn auto_controls_and_pad_source_move_once_then_stay_the_users_choice() {
        let dir = tempfile::tempdir().unwrap();
        // A file from before the migration marker: both on auto.
        fs::write(
            dir.path().join("launcher-config.json"),
            r#"{"launch": {"controls": "auto", "padSource": "auto"}}"#,
        )
        .unwrap();
        let moved = Config::load(dir.path()).unwrap();
        assert_eq!((moved.launch.controls.as_str(), moved.launch.pad_source.as_str()), ("mnk", "native"));
        assert_eq!(moved.migrations, CONFIG_MIGRATIONS);

        // The user then picks Auto for both (a Switch Pro pad needs SDL).
        let mut chosen = Config::load(dir.path()).unwrap();
        chosen.launch.controls = "auto".into();
        chosen.launch.pad_source = "auto".into();
        chosen.save(dir.path()).unwrap();
        let again = Config::load(dir.path()).unwrap();
        assert_eq!((again.launch.controls.as_str(), again.launch.pad_source.as_str()), ("auto", "auto"));
    }

    #[test]
    fn controller_options_default_to_the_keyboard_layout_and_ps5_behaviour() {
        let launch = LaunchOptions::default();
        // `mnk`, not `auto`: in `auto` a pad press mutes the keyboard mapping.
        assert_eq!(launch.controls, "mnk");
        assert_eq!(launch.pad_source, "native");
        assert_eq!(launch.prompts, "auto");
        assert_eq!(launch.ds_trigger_rumble, "vibration");
        assert!(launch.ds_triggers);
    }

    #[test]
    fn an_unsupported_saved_resolution_is_snapped_to_a_supported_one() {
        // A raw monitor mode an old recommendation stored (1920x1200) used to
        // make every save fail with "Choose a supported resolution".
        let dir = tempfile::tempdir().unwrap();
        fs::write(
            dir.path().join("launcher-config.json"),
            r#"{"launch": {"console": "series-x", "resolution": "1920x1200"}}"#,
        )
        .unwrap();
        let loaded = Config::load(dir.path()).unwrap();
        assert_eq!(loaded.launch.resolution, "1920x1080");
        assert!(loaded.validate().is_ok());

        let dir = tempfile::tempdir().unwrap();
        fs::write(
            dir.path().join("launcher-config.json"),
            "{\"launch\": {\"console\": \"series-x\", \"resolution\": \"1366\u{d7}768\"}}",
        )
        .unwrap();
        let loaded = Config::load(dir.path()).unwrap();
        assert_eq!(loaded.launch.resolution, "1280x720");
        assert!(loaded.validate().is_ok());
    }

    #[test]
    fn legacy_config_without_controller_keys_loads_with_defaults() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(
            dir.path().join("launcher-config.json"),
            r#"{"launch": {"console": "series-x", "dsTriggers": false}}"#,
        )
        .unwrap();
        let loaded = Config::load(dir.path()).unwrap();
        assert_eq!(loaded.launch.console, "series-x");
        assert!(!loaded.launch.ds_triggers);
        // Written by an older launcher: the new keys fall back, not to empty.
        // `controls` falls back to `mnk` like a fresh file (see `load`).
        assert_eq!(loaded.launch.controls, "mnk");
        assert_eq!(loaded.launch.prompts, "auto");
        assert_eq!(loaded.launch.ds_trigger_rumble, "vibration");
    }
}
