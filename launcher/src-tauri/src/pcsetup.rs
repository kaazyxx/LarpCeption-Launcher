//! PC Setup: checks of the PC that the usual crashes and slowdowns come from
//! (pagefile, NVIDIA shader heap profile, GPU choice, hardware scheduling,
//! driver, game files, remappers and overlays, RAM and disk), each with its
//! fix where one can be applied from here, and the import of saves from a
//! LarpCity install.
//!
//! The graphics preset by VRAM is decided here ([`recommended_preset`]) but
//! applied by the frontend, which owns the launcher config and settings.ini.

use std::{
    fs,
    path::{Path, PathBuf},
    time::SystemTime,
};

use anyhow::{Context, Result, bail, ensure};
use serde::Serialize;

use crate::{config::Config, process::command};

include!(concat!(env!("OUT_DIR"), "/shipped_shaders.rs"));

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Ok,
    Warn,
    Bad,
    Info,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Check {
    pub id: &'static str,
    pub title: &'static str,
    pub status: Status,
    pub detail: String,
    /// Label of the button that fixes it, when it can be fixed from here.
    pub fix: Option<&'static str>,
    /// The fix asks for administrator rights (one UAC prompt).
    pub admin: bool,
    /// The fix takes effect after a restart of Windows.
    pub reboot: bool,
}

impl Check {
    fn new(id: &'static str, title: &'static str, status: Status, detail: impl Into<String>) -> Self {
        Self { id, title, status, detail: detail.into(), fix: None, admin: false, reboot: false }
    }
    fn fix(mut self, label: &'static str, admin: bool, reboot: bool) -> Self {
        if self.status != Status::Ok {
            self.fix = Some(label);
            self.admin = admin;
            self.reboot = reboot;
        }
        self
    }
}

/// Recommended console profile and texture detail for a card with
/// `vram_gb` GB: Series S up to 10 GB, textures two levels down up to 6 GB
/// (suggested, never forced: the Setup tab applies it on request).
pub fn recommended_preset(vram_gb: f64) -> Option<(&'static str, &'static str)> {
    if vram_gb <= 0.0 {
        None
    } else if vram_gb < 7.0 {
        Some(("series-s", "2 levels down"))
    } else if vram_gb < 11.0 {
        Some(("series-s", "default"))
    } else {
        None
    }
}

// ---------------------------------------------------------------------------
// Small Windows readers, through the tools every Windows has (reg, tasklist).
// ---------------------------------------------------------------------------

fn run(program: &str, args: &[&str]) -> Option<String> {
    let out = command(program).args(args).output().ok()?;
    Some(String::from_utf8_lossy(&out.stdout).into_owned())
}

/// The data of value `name` under `key` as `reg query` prints it.
fn reg_value(key: &str, name: &str) -> Option<String> {
    let text = run("reg.exe", &["query", key, "/v", name])?;
    parse_reg_value(&text, name)
}

fn parse_reg_value(text: &str, name: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let line = line.trim();
        let rest = line.strip_prefix(name)?;
        let rest = rest.trim_start();
        let (_kind, data) = rest.split_once(char::is_whitespace)?;
        Some(data.trim().to_owned())
    })
}

fn dword(data: &str) -> Option<u32> {
    u32::from_str_radix(data.trim().trim_start_matches("0x"), 16).ok()
}

/// Lower-case image names of the running processes.
fn processes() -> Vec<String> {
    run("tasklist.exe", &["/FO", "CSV", "/NH"])
        .unwrap_or_default()
        .lines()
        .filter_map(|l| l.trim().strip_prefix('"')?.split('"').next().map(str::to_ascii_lowercase))
        .collect()
}

/// Runs `script` in an elevated PowerShell (one UAC prompt) and waits for it.
fn elevated_powershell(script: &str) -> Result<()> {
    let inner = script.replace('\'', "''");
    let outer = format!(
        "$p = Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -Wait -PassThru -ArgumentList '-NoProfile','-NonInteractive','-Command','{inner}'; exit $p.ExitCode"
    );
    let status = command("powershell.exe")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &outer])
        .status()
        .context("Starting PowerShell")?;
    if !status.success() {
        bail!("The change was not made (administrator approval canceled or failed).");
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Hardware facts
// ---------------------------------------------------------------------------

#[derive(Debug, Default)]
struct Facts {
    gpu: String,
    vendor: u32,
    vram_gb: f64,
    /// NVIDIA's driver version (e.g. 572.16), from the user-mode driver version.
    nvidia_driver: Option<(u32, u32)>,
    /// Hardware (non-software) adapters.
    adapters: usize,
    ram_gb: f64,
}

#[cfg(windows)]
fn facts() -> Facts {
    use windows::Win32::{
        Graphics::Dxgi::{CreateDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE, IDXGIAdapter1, IDXGIDevice, IDXGIFactory1, IDXGIFactory6, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE},
        System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX},
    };
    use windows::core::Interface;
    let mut facts = Facts::default();
    // SAFETY: plain DXGI queries; the descriptors are filled by DXGI.
    unsafe {
        if let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() {
            let mut adapters: Vec<IDXGIAdapter1> = Vec::new();
            if let Ok(f6) = factory.cast::<IDXGIFactory6>() {
                let mut i = 0;
                while let Ok(a) = f6.EnumAdapterByGpuPreference::<IDXGIAdapter1>(i, DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE) {
                    adapters.push(a);
                    i += 1;
                }
            } else {
                let mut i = 0;
                while let Ok(a) = factory.EnumAdapters1(i) {
                    adapters.push(a);
                    i += 1;
                }
            }
            let hardware: Vec<_> = adapters
                .into_iter()
                .filter_map(|a| a.GetDesc1().ok().map(|d| (a, d)))
                .filter(|(_, d)| d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 == 0)
                // Real GPUs only: virtual display adapters (Parsec, remote
                // desktop) have no video memory and are no choice for a game.
                .filter(|(_, d)| d.DedicatedVideoMemory > 0 || matches!(d.VendorId, 0x10de | 0x1002 | 0x8086))
                .collect();
            facts.adapters = hardware.len();
            if let Some((adapter, desc)) = hardware.first() {
                facts.gpu = String::from_utf16_lossy(&desc.Description).trim_end_matches('\0').to_owned();
                facts.vendor = desc.VendorId;
                facts.vram_gb = desc.DedicatedVideoMemory as f64 / (1u64 << 30) as f64;
                if desc.VendorId == 0x10de {
                    if let Ok(umd) = adapter.CheckInterfaceSupport(&IDXGIDevice::IID) {
                        facts.nvidia_driver = Some(nvidia_version(umd as u64));
                    }
                }
            }
        }
        let mut memory = MEMORYSTATUSEX { dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() };
        if GlobalMemoryStatusEx(&mut memory).is_ok() {
            facts.ram_gb = memory.ullTotalPhys as f64 / (1u64 << 30) as f64;
        }
    }
    facts
}

#[cfg(not(windows))]
fn facts() -> Facts {
    Facts::default()
}

/// NVIDIA's version from the user-mode driver version `a.b.c.d` (e.g.
/// 32.0.15.7216 → 572.16): the last digit of `c` and the four of `d`.
fn nvidia_version(umd: u64) -> (u32, u32) {
    let c = ((umd >> 16) & 0xffff) as u32;
    let d = (umd & 0xffff) as u32;
    let joined = (c % 10) * 10000 + d;
    (joined / 100, joined % 100)
}

/// The oldest NVIDIA driver the Setup tab is happy with.
const MIN_NVIDIA_DRIVER: (u32, u32) = (572, 16);

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

const MEMORY_KEY: &str = r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Memory Management";
const GRAPHICS_KEY: &str = r"HKLM\SYSTEM\CurrentControlSet\Control\GraphicsDrivers";
const GPU_PREFS_KEY: &str = r"HKCU\Software\Microsoft\DirectX\UserGpuPreferences";

/// How the pagefile is set, from the `PagingFiles` value.
#[derive(Debug, PartialEq)]
enum Pagefile {
    None,
    /// System managed (on some drive, or on all of them).
    Managed,
    /// Fixed sizes: the largest maximum in MB.
    Custom(u64),
}

fn parse_pagefile(data: &str) -> Pagefile {
    let entries: Vec<&str> = data.split("\\0").map(str::trim).filter(|e| !e.is_empty()).collect();
    if entries.is_empty() {
        return Pagefile::None;
    }
    let mut largest = 0;
    for entry in entries {
        let parts: Vec<&str> = entry.split_whitespace().collect();
        let sizes: Vec<u64> = parts.iter().skip(1).filter_map(|p| p.parse().ok()).collect();
        if entry.starts_with('?') || sizes.is_empty() || sizes.iter().all(|&s| s == 0) {
            return Pagefile::Managed;
        }
        largest = largest.max(*sizes.last().unwrap_or(&0));
    }
    Pagefile::Custom(largest)
}

fn extract_drive(entry: &str) -> Option<String> {
    let trimmed = entry.trim().trim_start_matches(r"\??\");
    let bytes = trimmed.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        Some(format!("{}:", (bytes[0] as char).to_ascii_uppercase()))
    } else {
        None
    }
}

/// Drives that have a system-managed pagefile according to `PagingFiles` (and
/// `ExistingPageFiles` when `PagingFiles` uses `?:\pagefile.sys`), falling back
/// to `sys_drive` when no explicit drive letter is present (#236).
fn managed_pagefile_drives(paging_files: &str, existing: Option<&str>, sys_drive: &str) -> Vec<String> {
    let mut drives = Vec::new();
    let mut saw_auto = false;
    for entry in paging_files.split("\\0").map(str::trim).filter(|e| !e.is_empty()) {
        let parts: Vec<&str> = entry.split_whitespace().collect();
        let sizes: Vec<u64> = parts.iter().skip(1).filter_map(|p| p.parse().ok()).collect();
        let is_managed = entry.starts_with('?') || sizes.is_empty() || sizes.iter().all(|&s| s == 0);
        if !is_managed {
            continue;
        }
        if entry.starts_with('?') {
            saw_auto = true;
        } else if let Some(d) = extract_drive(entry)
            && !drives.contains(&d)
        {
            drives.push(d);
        }
    }
    if saw_auto
        && let Some(existing) = existing
    {
        for entry in existing.split("\\0").map(str::trim).filter(|e| !e.is_empty()) {
            if let Some(d) = extract_drive(entry)
                && !drives.contains(&d)
            {
                drives.push(d);
            }
        }
    }
    if drives.is_empty() {
        drives.push(extract_drive(sys_drive).unwrap_or_else(|| "C:".to_owned()));
    }
    drives
}

fn check_pagefile(facts: &Facts) -> Check {
    let title = "Windows pagefile";
    let raw = reg_value(MEMORY_KEY, "PagingFiles");
    let state = raw.as_deref().map(parse_pagefile);
    let ram_mb = (facts.ram_gb.max(0.0) * 1024.0) as u64;
    let min_commit_mb: u64 = 36 * 1024;
    let wanted_mb = min_commit_mb.saturating_sub(ram_mb).max(16 * 1024);
    let sys_drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    match state {
        Some(Pagefile::Managed) => {
            let existing = reg_value(MEMORY_KEY, "ExistingPageFiles");
            let drives = managed_pagefile_drives(raw.as_deref().unwrap_or(""), existing.as_deref(), &sys_drive);
            let best = drives
                .iter()
                .filter_map(|d| free_gb(Path::new(&format!("{d}\\"))).map(|free| (d.as_str(), free)))
                .max_by(|a, b| a.1.total_cmp(&b.1));
            if let Some((drive, free)) = best
                && free < 20.0
            {
                Check::new(
                    "pagefile",
                    title,
                    Status::Warn,
                    format!(
                        "System managed, but only {free:.1} GB free on {drive} — Windows needs ~20 GB free to grow the pagefile or the game can crash with os error 1455."
                    ),
                )
            } else {
                Check::new("pagefile", title, Status::Ok, "System managed: Windows grows it when the game needs more memory.")
            }
        }
        Some(Pagefile::Custom(mb)) if mb >= wanted_mb => {
            Check::new("pagefile", title, Status::Ok, format!("Custom, up to {} GB.", mb / 1024))
        }
        Some(Pagefile::Custom(mb)) => Check::new(
            "pagefile",
            title,
            Status::Bad,
            format!(
                "Custom and small (up to {} GB; commit limit ~{} GB). The game and shader compiler can crash with os error 1455 / 0xC0000409 when commit runs out.",
                mb / 1024,
                (ram_mb + mb) / 1024
            ),
        )
        .fix("Set to System Managed", true, true),
        Some(Pagefile::None) => Check::new("pagefile", title, Status::Bad, "Turned off. The game needs one: crashes with os error 1455 are likely.")
            .fix("Set to System Managed", true, true),
        None => Check::new("pagefile", title, Status::Info, "Could not be read."),
    }
}

fn check_gpu(facts: &Facts) -> Check {
    let title = "Graphics card";
    if facts.gpu.is_empty() {
        return Check::new("gpu", title, Status::Info, "Could not be read.");
    }
    let vram = format!("{} · {:.0} GB VRAM", facts.gpu, facts.vram_gb);
    match facts.vendor {
        0x10de => Check::new("gpu", title, Status::Ok, vram),
        0x1002 => Check::new(
            "gpu",
            title,
            Status::Warn,
            format!("{vram}. LarpCeption is tuned and tested on NVIDIA only; AMD cards often crash in the shader compiler. LarpCity has a separate AMD build."),
        )
        .fix("Open LarpCity releases", false, false),
        _ => Check::new("gpu", title, Status::Warn, format!("{vram}. LarpCeption is tuned and tested on NVIDIA only.")),
    }
}

fn check_driver(facts: &Facts) -> Option<Check> {
    let (major, minor) = facts.nvidia_driver?;
    let title = "NVIDIA driver";
    let detail = format!("Version {major}.{minor:02}.");
    Some(if (major, minor) >= MIN_NVIDIA_DRIVER {
        Check::new("driver", title, Status::Ok, detail)
    } else {
        Check::new(
            "driver",
            title,
            Status::Warn,
            format!("{detail} Older than {}.{:02}: update for DLSS 4 / Frame Generation and fewer driver resets.", MIN_NVIDIA_DRIVER.0, MIN_NVIDIA_DRIVER.1),
        )
        .fix("Get the latest driver", false, false)
    })
}

fn check_preset(facts: &Facts, console: &str, texture: &str) -> Option<Check> {
    let (want_console, want_texture) = recommended_preset(facts.vram_gb)?;
    let title = "Settings for your VRAM";
    let ok = console == want_console && (want_texture == "default" || texture == want_texture);
    let wanted = if want_texture == "default" {
        "Series S".to_owned()
    } else {
        "Series S and Texture Detail −2 levels (fixes textures staying black or blurry on 6 GB cards)".to_owned()
    };
    Some(if ok {
        Check::new("preset", title, Status::Ok, format!("Matches the recommendation for {:.0} GB: {wanted}.", facts.vram_gb))
    } else {
        Check::new("preset", title, Status::Warn, format!("Recommended for {:.0} GB: {wanted}.", facts.vram_gb))
            .fix("Apply recommended", false, false)
    })
}

fn check_nvprofile(facts: &Facts, exe: &Path, root: &Path) -> Option<Check> {
    if facts.vendor != 0x10de || !exe.is_file() {
        return None;
    }
    let title = "NVIDIA shader cache profile";
    // LarpCeption's `nv-profile` prints the state and always exits 0, so the
    // state is read from what it prints ([`crate::process::nvprofile_missing`]).
    let missing = crate::process::nvprofile_missing(exe, root);
    Some(match missing {
        Some(false) => Check::new("nvprofile", title, Status::Ok, "The driver's shader heap is raised for larp.exe (fewer 0x887A0005 device resets)."),
        Some(true) => Check::new("nvprofile", title, Status::Warn, "The driver's shader heap is at its default 512 MB: 8 GB cards can hit 0x887A0005 device resets.")
            .fix("Apply NVIDIA profile", true, false),
        None => Check::new("nvprofile", title, Status::Info, "Could not be checked."),
    })
}

fn gpu_pref_value(exe: &Path) -> Option<String> {
    reg_value(GPU_PREFS_KEY, &exe.to_string_lossy())
}

fn check_gpu_preference(facts: &Facts, exe: &Path) -> Option<Check> {
    if facts.adapters < 2 || !exe.is_file() {
        return None;
    }
    let title = "GPU used by larp.exe";
    Some(if gpu_pref_value(exe).is_some_and(|v| v.contains("GpuPreference=2")) {
        Check::new("gpupref", title, Status::Ok, "Set to High performance.")
    } else {
        Check::new(
            "gpupref",
            title,
            Status::Warn,
            "This PC has more than one GPU. Windows may run the game on the integrated one (very slow, or 0xC0000409 crashes).",
        )
        .fix("Use High performance GPU", false, false)
    })
}

fn check_hags(facts: &Facts) -> Option<Check> {
    if facts.vendor != 0x10de {
        return None;
    }
    let title = "Hardware-accelerated GPU scheduling";
    let mode = reg_value(GRAPHICS_KEY, "HwSchMode").and_then(|d| dword(&d));
    Some(match mode {
        Some(2) => Check::new("hags", title, Status::Ok, "On (needed for DLSS Frame Generation)."),
        _ => Check::new("hags", title, Status::Warn, "Off: DLSS Frame Generation cannot run without it.").fix("Turn on", true, true),
    })
}

/// The GeForce RTX generation in an adapter name (20, 30, 40, 50), from the
/// model number after "RTX" ("RTX 4070 Ti", "RTX 3060 Laptop GPU"). `None` for
/// anything else, workstation cards ("RTX A4000", "RTX 4000 Ada") included.
fn rtx_generation(gpu: &str) -> Option<u32> {
    let upper = gpu.to_ascii_uppercase();
    let after = &upper[upper.find("RTX")? + 3..];
    let digits: String = after.trim_start().chars().take_while(char::is_ascii_digit).collect();
    if digits.len() != 4 {
        return None;
    }
    let generation: u32 = digits[..2].parse().ok()?;
    // A model number ends in 50..90 ("4060", "3090"); "4000" is a workstation card.
    let tier: u32 = digits[2..].parse().ok()?;
    (matches!(generation, 20 | 30 | 40 | 50) && tier >= 50).then_some(generation)
}

/// What DLSS frame generation needs on this card, when the MFG Unlocker is on.
/// RTX 50 has multi frame generation natively; RTX 40 gets the engine's
/// built-in unlock, unless an external unlocker DLL is loaded without
/// Streamline (the engine then defers to a DLL that cannot work); RTX 20/30
/// only get frame generation through Streamline plus the external unlocker.
fn check_mfg(facts: &Facts, config: &Config, root: &Path) -> Option<Check> {
    if facts.vendor != 0x10de || !config.launch.use_mfg_unlocker {
        return None;
    }
    let generation = rtx_generation(&facts.gpu)?;
    let game = &config.paths.game_dir;
    let streamline = crate::process::streamline_installed(root, game);
    let custom = !config.launch.mfg_unlocker.as_os_str().is_empty() && config.launch.mfg_unlocker.is_file();
    let dll = custom || crate::process::find_mfg_unlocker_dll(root, game).is_some();
    let title = "Frame generation (MFG Unlocker)";
    Some(match generation {
        50 => Check::new("mfg", title, Status::Ok, "RTX 50: multi frame generation up to 6x is native, nothing to unlock."),
        40 if dll && !streamline => Check::new(
            "mfg",
            title,
            Status::Warn,
            "RTX 40: an MFG-Unlocker DLL is installed but Streamline is not, so the DLL cannot work and LarpCeption skips its own unlock. Install Streamline in Runtimes (or remove the DLL from the mfg folder).",
        ),
        40 => Check::new("mfg", title, Status::Ok, "RTX 40: LarpCeption's built-in unlocker opens 3x and 4x on DLSS Frame Generation."),
        _ => {
            let mut missing = Vec::new();
            if !streamline {
                missing.push("Streamline");
            }
            if !dll {
                missing.push("MFG-Unlocker");
            }
            if missing.is_empty() {
                Check::new("mfg", title, Status::Ok, format!("RTX {generation}: Streamline and the MFG-Unlocker are installed for DLSS Frame Generation. If the game stays on \"DLSS-G through Streamline: off\", pick the MVFG frame generator: it runs on any card, up to 6x."))
            } else {
                Check::new(
                    "mfg",
                    title,
                    Status::Warn,
                    format!(
                        "RTX {generation}: DLSS Frame Generation only runs here through Streamline and the MFG-Unlocker. Missing: {}. Install them in Runtimes, or pick the MVFG frame generator, which needs neither.",
                        missing.join(", ")
                    ),
                )
            }
        }
    })
}

/// Files of the game dump whose absence the title asserts on.
const GAME_FILES: &[(&str, &str)] = &[
    ("appdata0.rpf", "appdata0.rpf next to game_scarlett_master.exe"),
    (r"data\ttdb\graphics\ttdb_graphics.ttpf", r"data\ttdb\graphics\ttdb_graphics.ttpf"),
];

fn check_game_files(game_dir: &Path) -> Check {
    let title = "Game files";
    if game_dir.as_os_str().is_empty() {
        return Check::new("gamefiles", title, Status::Info, "Choose the game folder in Settings → Game & Paths first.");
    }
    let missing: Vec<&str> = GAME_FILES.iter().filter(|(p, _)| !game_dir.join(p).is_file()).map(|(_, l)| *l).collect();
    if missing.is_empty() {
        Check::new("gamefiles", title, Status::Ok, "The files the game checks at start are there.")
    } else {
        Check::new("gamefiles", title, Status::Bad, format!("Missing: {}. Re-copy your game dump.", missing.join(", ")))
    }
}

/// Summary of files inside `shader-replace/` compared against LarpCeption's own shipped list.
#[derive(Debug, Default)]
pub struct ShaderPackAudit {
    pub vodka_files: usize,
    pub foreign_files: Vec<PathBuf>,
    pub foreign_dxil: usize,
    pub has_victory_marker: bool,
    pub is_source_tree: bool,
}

/// Resolves the active `shader-replace` directory the same way `process.rs` does.
pub fn resolve_shader_replace_dir(config: &Config, root: &Path) -> Option<PathBuf> {
    if !config.paths.shader_replace.as_os_str().is_empty() {
        return config.paths.shader_replace.is_dir().then(|| config.paths.shader_replace.clone());
    }
    let source_shaders = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../shaders/replace");
    [root.join("shader-replace"), source_shaders]
        .into_iter()
        .find(|p| p.is_dir())
}

/// Audits `dir` for foreign shader-pack files (e.g. Victory/ReVictory or LarpCity packs
/// mixed into LarpCeption's `shader-replace/`).
pub fn audit_shader_replace(dir: &Path) -> ShaderPackAudit {
    let mut audit = ShaderPackAudit::default();
    let Ok(entries) = fs::read_dir(dir) else {
        return audit;
    };
    let files: Vec<PathBuf> = entries
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_file())
        .collect();
    // Dev checkouts pointing directly at `shaders/replace` contain `.hlsl` sources.
    if files.iter().any(|p| p.extension().is_some_and(|e| e.eq_ignore_ascii_case("hlsl"))) {
        audit.is_source_tree = true;
        audit.vodka_files = files.len();
        return audit;
    }
    for path in files {
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        let lower = name.to_ascii_lowercase();
        if SHIPPED_SHADERS.binary_search(&lower.as_str()).is_ok() {
            audit.vodka_files += 1;
        } else {
            if lower == ".shader-pack-version" {
                audit.has_victory_marker = true;
            }
            if lower.ends_with(".dxil") {
                audit.foreign_dxil += 1;
            }
            audit.foreign_files.push(path);
        }
    }
    audit.foreign_files.sort();
    audit
}

fn check_shader_replace(config: &Config, root: &Path) -> Check {
    let title = "Shader replacements";
    let Some(dir) = resolve_shader_replace_dir(config, root) else {
        return Check::new(
            "shaders",
            title,
            Status::Bad,
            "Missing shader-replace folder next to larp.exe. Extract the full LarpCeption-win64.zip archive (including shader-replace) into one folder.",
        );
    };
    let audit = audit_shader_replace(&dir);
    if !audit.foreign_files.is_empty() {
        let n = audit.foreign_files.len();
        let detail = if audit.has_victory_marker {
            format!(
                "Found {n} foreign file(s) in shader-replace (Victory / ReVictory shader pack detected via .shader-pack-version). Foreign shader packs use a different layout and cause missing pipelines / a black 3D world."
            )
        } else if audit.foreign_dxil > 0 {
            format!(
                "Found {n} unrecognized file(s) in shader-replace ({} foreign .dxil). Mixing shader packs from other forks (Victory, LarpCity, etc.) causes missing pipelines and a black 3D world.",
                audit.foreign_dxil
            )
        } else {
            format!(
                "Found {n} unrecognized extra file(s) in shader-replace. Clean them so only LarpCeption's shipped shaders remain."
            )
        };
        let status = if audit.has_victory_marker || audit.foreign_dxil > 0 {
            Status::Bad
        } else {
            Status::Warn
        };
        return Check::new("shaders", title, status, detail).fix("Remove foreign shaders", false, false);
    }
    if audit.vodka_files == 0 && !audit.is_source_tree {
        return Check::new(
            "shaders",
            title,
            Status::Bad,
            "The shader-replace folder has no LarpCeption shader files. Re-extract shader-replace from LarpCeption-win64.zip.",
        );
    }
    Check::new(
        "shaders",
        title,
        Status::Ok,
        format!("Clean ({} LarpCeption shader files, no foreign shader packs).", audit.vodka_files),
    )
}

/// Programs that remap controllers (and can swap or double buttons) and
/// overlays that hook the game's presentation.
const REMAPPERS: &[(&str, &str)] = &[
    ("ds4windows.exe", "DS4Windows"),
    ("dsx.exe", "DSX"),
    ("rewasd.exe", "reWASD"),
    ("rewasdengine.exe", "reWASD"),
    ("x360ce.exe", "x360ce"),
    ("joytokey.exe", "JoyToKey"),
    ("antimicrox.exe", "AntiMicroX"),
];
const OVERLAYS: &[(&str, &str)] = &[("rtss.exe", "RivaTuner Statistics Server"), ("msiafterburner.exe", "MSI Afterburner")];

fn running(list: &[(&str, &'static str)], procs: &[String]) -> Vec<&'static str> {
    let mut found: Vec<&'static str> = list.iter().filter(|(exe, _)| procs.iter().any(|p| p == exe)).map(|(_, n)| *n).collect();
    found.dedup();
    found
}

fn check_controllers(procs: &[String]) -> Check {
    let title = "Controller remappers";
    let found = running(REMAPPERS, procs);
    if found.is_empty() {
        Check::new(
            "remappers",
            title,
            Status::Ok,
            "None running. If buttons still feel swapped, turn off Steam Input for LarpCeption (when added to Steam) and the controller's own remap app (e.g. SCUF).",
        )
    } else {
        Check::new(
            "remappers",
            title,
            Status::Warn,
            format!(
                "{} running: it can swap triggers and bumpers or send each button twice. Close it while playing (LarpCeption reads Xbox, PlayStation and most pads directly).",
                found.join(", ")
            ),
        )
    }
}

fn check_overlays(procs: &[String]) -> Option<Check> {
    let found = running(OVERLAYS, procs);
    (!found.is_empty()).then(|| {
        Check::new(
            "overlays",
            "Overlays",
            Status::Warn,
            format!("{} running: its overlay can crash Frame Generation or cost frames. Close it if you have problems.", found.join(", ")),
        )
    })
}

#[cfg(windows)]
fn free_gb(path: &Path) -> Option<f64> {
    let drive = path.components().next()?.as_os_str().to_string_lossy().into_owned();
    let text = run("powershell.exe", &["-NoProfile", "-NonInteractive", "-Command", &format!("(Get-PSDrive '{}').Free", drive.trim_end_matches(':'))])?;
    text.trim().parse::<f64>().ok().map(|b| b / (1u64 << 30) as f64)
}

#[cfg(not(windows))]
fn free_gb(_path: &Path) -> Option<f64> {
    None
}

fn check_memory(facts: &Facts, cache_dir: &Path) -> Check {
    let title = "Memory and disk";
    let mut notes = Vec::new();
    let mut status = Status::Ok;
    if facts.ram_gb > 0.0 {
        if facts.ram_gb < 15.0 {
            status = Status::Warn;
            notes.push(format!("{:.0} GB RAM: 16 GB or more is needed; keep the pagefile System Managed and close other apps.", facts.ram_gb));
        } else {
            notes.push(format!("{:.0} GB RAM.", facts.ram_gb));
        }
    }
    if let Some(free) = (!cache_dir.as_os_str().is_empty()).then(|| free_gb(cache_dir)).flatten() {
        if free < 20.0 {
            status = Status::Warn;
            notes.push(format!("Only {free:.0} GB free on the shader cache drive: keep at least 20 GB free."));
        } else {
            notes.push(format!("{free:.0} GB free on the shader cache drive."));
        }
    }
    Check::new("memory", title, status, notes.join(" "))
}

/// The graphics driver as the PC check shows it: NVIDIA's own version
/// (621.47), else the adapter's name alone. `None` without an adapter.
pub fn gpu_driver() -> Option<String> {
    let facts = facts();
    if facts.gpu.is_empty() {
        return None;
    }
    Some(match facts.nvidia_driver {
        Some((major, minor)) => format!("{major}.{minor:02}"),
        None => facts.gpu,
    })
}

/// The driver now against the one recorded in `<base>\last-driver.txt` at the
/// previous start: `Some((before, now))` when it changed. The file is updated
/// either way; the first start only records it.
pub fn driver_change(base: &Path) -> Option<(String, String)> {
    let now = gpu_driver()?;
    record_driver(base, &now)
}

fn record_driver(base: &Path, now: &str) -> Option<(String, String)> {
    let file = base.join("last-driver.txt");
    let before = std::fs::read_to_string(&file).ok().map(|t| t.trim().to_owned());
    if before.as_deref() != Some(now) {
        let _ = std::fs::write(&file, now);
    }
    before.filter(|b| !b.is_empty() && b != now).map(|b| (b, now.to_owned()))
}

/// Every check, for the launcher's config and the settings it read.
pub fn run_checks(config: &Config, root: &Path, console: &str, texture: &str) -> Vec<Check> {
    let facts = facts();
    let procs = processes();
    let exe = &config.paths.larp_exe;
    let mut checks = vec![check_gpu(&facts)];
    checks.extend(check_driver(&facts));
    checks.extend(check_preset(&facts, console, texture));
    checks.push(check_pagefile(&facts));
    checks.extend(check_nvprofile(&facts, exe, root));
    checks.extend(check_gpu_preference(&facts, exe));
    checks.extend(check_hags(&facts));
    checks.extend(check_mfg(&facts, config, root));
    checks.push(check_game_files(&config.paths.game_dir));
    checks.push(check_shader_replace(config, root));
    checks.push(check_controllers(&procs));
    checks.extend(check_overlays(&procs));
    checks.push(check_memory(&facts, &config.paths.cache_dir));
    checks
}

/// Applies the system fix of check `id` (the preset is the frontend's).
pub fn apply(id: &str, config: &Config, root: &Path) -> Result<String> {
    let exe = &config.paths.larp_exe;
    match id {
        "pagefile" => {
            let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
            elevated_powershell(&format!(
                "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Memory Management' -Name PagingFiles -Type MultiString -Value '{drive}\\pagefile.sys 0 0'"
            ))?;
            Ok("Pagefile set to System Managed. Restart Windows to apply it.".into())
        }
        "hags" => {
            elevated_powershell(
                "Set-ItemProperty -Path 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers' -Name HwSchMode -Type DWord -Value 2",
            )?;
            Ok("Hardware-accelerated GPU scheduling turned on. Restart Windows to apply it.".into())
        }
        "nvprofile" => {
            if crate::process::run_nvprofile_elevated(exe, root) {
                Ok("NVIDIA shader cache profile applied.".into())
            } else {
                bail!("The NVIDIA profile was not applied (administrator approval canceled or failed).")
            }
        }
        "gpupref" => {
            let status = command("reg.exe")
                .args(["add", GPU_PREFS_KEY, "/v", &exe.to_string_lossy(), "/t", "REG_SZ", "/d", "GpuPreference=2;", "/f"])
                .status()?;
            if !status.success() {
                bail!("Windows refused the GPU preference.");
            }
            Ok("larp.exe now runs on the High performance GPU.".into())
        }
        "shaders" => {
            let dir = resolve_shader_replace_dir(config, root)
                .context("Could not find the shader-replace folder to clean.")?;
            let audit = audit_shader_replace(&dir);
            let mut removed = 0usize;
            for file in &audit.foreign_files {
                fs::remove_file(file)
                    .with_context(|| format!("Removing foreign shader file {}", file.display()))?;
                removed += 1;
            }
            if removed == 0 {
                Ok("shader-replace is already clean.".into())
            } else {
                Ok(format!(
                    "Removed {removed} foreign file(s) from shader-replace. Run Prepare Shaders once if needed."
                ))
            }
        }
        other => bail!("Nothing to apply for {other}"),
    }
}

// ---------------------------------------------------------------------------
// Saves from LarpCity
// ---------------------------------------------------------------------------

const TITLE: &str = "7952987A";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSource {
    /// The `data` folder holding `7952987A\saves`.
    pub data_dir: PathBuf,
    pub label: String,
    /// Where it was found: `AppData`, `Documents`, `Chosen folder`…
    pub origin: String,
    /// Story save slots (`SARC*`).
    pub slots: usize,
    /// Profiles that hold at least one slot.
    pub profiles: usize,
    /// Total size of the save files, in megabytes (rounded up).
    pub size_mb: u64,
    /// Newest save, seconds since 1970.
    pub newest: u64,
}

fn save_stats(saves: &Path) -> (usize, usize, u64, u64) {
    let mut slots = 0;
    let mut profiles = 0;
    let mut newest = 0;
    let mut bytes = 0;
    let Ok(entries) = fs::read_dir(saves) else {
        return (0, 0, 0, 0)
    };
    for profile in entries.flatten() {
        let mut in_profile = 0;
        let Ok(titles) = fs::read_dir(profile.path()) else {
            continue;
        };
        for title in titles.flatten() {
            let Ok(items) = fs::read_dir(title.path()) else {
                continue;
            };
            for item in items.flatten() {
                let Ok(meta) = item.metadata() else { continue };
                if meta.is_file() {
                    bytes += meta.len();
                } else if meta.is_dir() {
                    bytes += dir_size(&item.path(), 0);
                }
                if item.file_name().to_string_lossy().starts_with("SARC") {
                    slots += 1;
                    in_profile += 1;
                    let time = meta
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
                        .map_or(0, |d| d.as_secs());
                    newest = newest.max(time);
                }
            }
        }
        if in_profile > 0 {
            profiles += 1;
        }
    }
    (slots, profiles, newest, bytes)
}

/// Bytes under `dir`, bounded so a strange tree cannot stall the scan.
fn dir_size(dir: &Path, depth: usize) -> u64 {
    if depth > 8 {
        return 0;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return 0;
    };
    entries
        .flatten()
        .map(|entry| match entry.metadata() {
            Ok(meta) if meta.is_dir() => dir_size(&entry.path(), depth + 1),
            Ok(meta) => meta.len(),
            Err(_) => 0,
        })
        .sum()
}


fn has_saves(dir: &Path) -> bool {
    dir.join(TITLE).join("saves").is_dir()
}

/// Folders a save scan has no business entering: they are either system trees
/// or caches that can hold thousands of directories.
fn skip_dir(name: &str) -> bool {
    matches!(
        name,
        "windows"
            | "winsxs"
            | "system32"
            | "syswow64"
            | "node_modules"
            | ".git"
            | "target"
            | "cache"
            | "cache2"
            | "webview"
            | "ebwebview"
            | "temp"
            | "tmp"
            | "appdata"
            | "packages"
            | "microsoft"
            | "program files"
            | "program files (x86)"
            | "drive_c"
            | "steamapps"
            | "shader"
            | "shaders"
            | "shader-replace"
    )
}

struct Budget {
    left: usize,
}

/// Depth-first hunt for any folder that holds `7952987A\saves`. Stops at the
/// first hit on a branch: a data folder does not sit inside another one.
fn hunt_for_saves(dir: &Path, depth: usize, budget: &mut Budget, found: &mut Vec<PathBuf>) {
    if depth == 0 || budget.left == 0 {
        return;
    }
    budget.left -= 1;
    if has_saves(dir) {
        found.push(dir.to_owned());
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        if budget.left == 0 {
            return;
        }
        let Ok(kind) = entry.file_type() else { continue };
        if !kind.is_dir() {
            continue;
        }
        let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
        if skip_dir(&name) {
            continue;
        }
        hunt_for_saves(&entry.path(), depth - 1, budget, found);
    }
}

/// Every place a LarpCity / LarpCeption save survives: the AppData folders the
/// earlier builds kept them in, the usual user folders (repacks on the Desktop
/// or in Downloads), and whatever folder the player picked. `current` (this
/// install) is left out, since importing into yourself is a no-op.
pub fn find_saves(current: &Path, extra: Option<&Path>) -> Vec<SaveSource> {
    let mut roots: Vec<(PathBuf, String)> = Vec::new();
    if let Some(local) = std::env::var_os("LOCALAPPDATA").map(PathBuf::from) {
        roots.push((local, "LocalAppData".to_owned()));
    }
    if let Some(roaming) = std::env::var_os("APPDATA").map(PathBuf::from) {
        roots.push((roaming, "AppData".to_owned()));
    }
    if let Some(home) = std::env::var_os("USERPROFILE").map(PathBuf::from) {
        for folder in ["Saved Games", "Documents", "Desktop", "Downloads"] {
            let path = home.join(folder);
            if path.is_dir() {
                roots.push((path, folder.to_owned()));
            }
        }
    }
    if let Some(extra) = extra {
        roots.push((extra.to_owned(), "Chosen folder".to_owned()));
        let data = extra.join("data");
        if data.is_dir() {
            roots.push((data, "Chosen folder".to_owned()));
        }
    }
    find_saves_under(current, &roots)
}

/// The scan itself, over explicit roots. Kept separate so a test can point it
/// at a temp folder instead of the whole disk.
pub(crate) fn find_saves_under(current: &Path, roots: &[(PathBuf, String)]) -> Vec<SaveSource> {
    let current = fs::canonicalize(current).unwrap_or_else(|_| current.to_owned());
    let mut data_dirs: Vec<(PathBuf, String)> = Vec::new();
    for (root, origin) in roots {
        let mut found = Vec::new();
        let mut budget = Budget { left: 20_000 };
        hunt_for_saves(root, 4, &mut budget, &mut found);
        for dir in found {
            data_dirs.push((dir, origin.clone()));
        }
    }

    let mut seen: Vec<PathBuf> = Vec::new();
    let mut sources: Vec<SaveSource> = Vec::new();
    for (dir, origin) in data_dirs {
        let canonical = fs::canonicalize(&dir).unwrap_or_else(|_| dir.clone());
        if canonical == current || seen.iter().any(|known| known == &canonical) {
            continue;
        }
        let (slots, profiles, newest, bytes) = save_stats(&dir.join(TITLE).join("saves"));
        if slots == 0 {
            continue;
        }
        seen.push(canonical);
        sources.push(SaveSource {
            label: describe_save_dir(&dir),
            origin,
            data_dir: dir,
            slots,
            profiles,
            size_mb: bytes.div_ceil(1_048_576),
            newest,
        });
    }
    sources.sort_by(|a, b| b.newest.cmp(&a.newest));
    sources
}

/// "LarpCeption-v2-windows-x64 — LarpCeption" — enough to tell two copies apart.
/// Root folders (Downloads, Desktop, Roaming…) and the generic `data` tail are
/// dropped, and the old launcher's app-id folders are shown as LarpCity.
fn describe_save_dir(dir: &Path) -> String {
    let mut parts: Vec<String> = Vec::new();
    for ancestor in dir.ancestors().take(4) {
        let Some(name) = ancestor.file_name() else {
            continue;
        };
        let name = name.to_string_lossy();
        let lower = name.to_ascii_lowercase();
        if matches!(
            lower.as_str(),
            "data"
                | "downloads"
                | "desktop"
                | "documents"
                | "saved games"
                | "roaming"
                | "local"
                | "localappdata"
                | "appdata"
                | "users"
        ) {
            continue;
        }
        // `app.skuza.vodka` is the legacy launcher's id: it is a LarpCity build.
        if lower.contains("skuza") || lower.contains("vodka") {
            parts.push("LarpCity (legacy)".to_owned());
        } else {
            parts.push(name.into_owned());
        }
    }
    if parts.is_empty() {
        return dir.display().to_string();
    }
    parts.reverse();
    parts.join(" — ")
}


fn copy_tree(from: &Path, to: &Path) -> Result<u64> {
    fs::create_dir_all(to)?;
    let mut copied = 0;
    for entry in fs::read_dir(from)? {
        let entry = entry?;
        let target = to.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            copied += copy_tree(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target)?;
            copied += 1;
        }
    }
    Ok(copied)
}

/// Copies several save folders into LarpCeption's `data_dir` at once, moving
/// the current saves to `saves-backup-<time>` first so nothing is lost.
pub fn import_saves_many(sources: &[PathBuf], data_dir: &Path) -> Result<String> {
    ensure!(!sources.is_empty(), "Pick at least one save folder");
    let title = data_dir.join(TITLE);
    fs::create_dir_all(&title).context("Creating the saves folder")?;
    let to = title.join("saves");
    let mut note = String::new();
    if to.exists() {
        let stamp = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .map_or(0, |d| d.as_secs());
        let backup = title.join(format!("saves-backup-{stamp}"));
        fs::rename(&to, &backup).with_context(|| format!("Backing up {}", to.display()))?;
        note = format!(" Your previous saves were kept in {}.", backup.display());
    }
    let mut files = 0;
    let mut used = 0;
    for source in sources {
        let from = source.join(TITLE).join("saves");
        if !from.is_dir() {
            continue;
        }
        files += copy_tree(&from, &to).with_context(|| format!("Copying {}", from.display()))?;
        used += 1;
    }
    ensure!(used > 0, "None of those folders still had saves");
    Ok(format!(
        "Imported {files} save files from {used} folder{}.{note}",
        if used == 1 { "" } else { "s" }
    ))
}

/// Copies the saves of `source` (a `data` folder) into LarpCeption's `data_dir`,
/// after moving LarpCeption's own saves to `saves-backup-<time>` beside them.
pub fn import_saves(source: &Path, data_dir: &Path) -> Result<String> {
    let from = source.join(TITLE).join("saves");
    if !from.is_dir() {
        bail!("No saves in {}", source.display());
    }
    let title = data_dir.join(TITLE);
    fs::create_dir_all(&title)?;
    let to = title.join("saves");
    let mut note = String::new();
    if to.exists() {
        let stamp = SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).map_or(0, |d| d.as_secs());
        let backup = title.join(format!("saves-backup-{stamp}"));
        fs::rename(&to, &backup).with_context(|| format!("Backing up {}", to.display()))?;
        note = format!(" Your previous LarpCeption saves were kept in {}.", backup.display());
    }
    let copied = copy_tree(&from, &to).context("Copying the saves")?;
    Ok(format!("Imported {copied} save files.{note}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_driver_change_is_reported_once() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(record_driver(dir.path(), "621.47"), None, "first start only records");
        assert_eq!(record_driver(dir.path(), "621.47"), None);
        assert_eq!(record_driver(dir.path(), "625.10"), Some(("621.47".into(), "625.10".into())));
        assert_eq!(record_driver(dir.path(), "625.10"), None, "said once");
    }

    #[test]
    fn rtx_generations_come_from_the_model_number() {
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 5070"), Some(50));
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 4070 Ti SUPER"), Some(40));
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 3060 Laptop GPU"), Some(30));
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 2080 SUPER"), Some(20));
        assert_eq!(rtx_generation("NVIDIA GeForce RTX 4050 Laptop GPU"), Some(40));
        assert_eq!(rtx_generation("NVIDIA RTX 4000 Ada Generation"), None);
        assert_eq!(rtx_generation("NVIDIA RTX A4000"), None);
        assert_eq!(rtx_generation("NVIDIA GeForce GTX 1080 Ti"), None);
        assert_eq!(rtx_generation("AMD Radeon RX 7900 XTX"), None);
    }

    fn nvidia(gpu: &str) -> Facts {
        Facts { gpu: gpu.into(), vendor: 0x10de, vram_gb: 12.0, nvidia_driver: None, adapters: 1, ram_gb: 32.0 }
    }

    #[test]
    fn mfg_check_names_what_each_generation_is_missing() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("bin");
        let mut config = Config::default();
        config.paths.game_dir = temp.path().join("game");
        config.launch.use_mfg_unlocker = true;
        let detail = |gpu: &str, config: &Config| {
            let c = check_mfg(&nvidia(gpu), config, &root).unwrap();
            (c.status, c.detail)
        };

        // Nothing installed.
        let (s, d) = detail("NVIDIA GeForce RTX 3070", &config);
        assert_eq!(s, Status::Warn);
        assert!(d.contains("Streamline, MFG-Unlocker"), "{d}");
        assert_eq!(detail("NVIDIA GeForce RTX 4070", &config).0, Status::Ok, "built-in unlock");
        assert_eq!(detail("NVIDIA GeForce RTX 5070", &config).0, Status::Ok);

        // The DLL alone: RTX 40 now loses its built-in unlock.
        fs::create_dir_all(root.join("mfg")).unwrap();
        fs::write(root.join("mfg").join("MFGUnlocker.dll"), b"dll").unwrap();
        assert_eq!(detail("NVIDIA GeForce RTX 4070", &config).0, Status::Warn);
        let (_, d) = detail("NVIDIA GeForce RTX 2060", &config);
        assert!(d.contains("Missing: Streamline."), "{d}");

        // Both: everyone is fine.
        fs::create_dir_all(root.join("streamline")).unwrap();
        fs::write(root.join("streamline").join("sl.interposer.dll"), b"dll").unwrap();
        for gpu in ["NVIDIA GeForce RTX 2060", "NVIDIA GeForce RTX 3080", "NVIDIA GeForce RTX 4090"] {
            assert_eq!(detail(gpu, &config).0, Status::Ok, "{gpu}");
        }

        // Unlocker off, AMD, GTX: no check at all.
        config.launch.use_mfg_unlocker = false;
        assert!(check_mfg(&nvidia("NVIDIA GeForce RTX 3070"), &config, &root).is_none());
        config.launch.use_mfg_unlocker = true;
        assert!(check_mfg(&nvidia("NVIDIA GeForce GTX 1660"), &config, &root).is_none());
    }

    #[test]
    fn presets_follow_vram() {
        assert_eq!(recommended_preset(5.9), Some(("series-s", "2 levels down")));
        assert_eq!(recommended_preset(8.0), Some(("series-s", "default")));
        assert_eq!(recommended_preset(10.0), Some(("series-s", "default")));
        assert_eq!(recommended_preset(12.0), None);
        assert_eq!(recommended_preset(0.0), None);
    }

    #[test]
    fn pagefile_values_are_read() {
        assert_eq!(parse_pagefile(r"?:\pagefile.sys"), Pagefile::Managed);
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 0 0"), Pagefile::Managed);
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 16 4096"), Pagefile::Custom(4096));
        assert_eq!(parse_pagefile(r"C:\pagefile.sys 1024 2048\0D:\pagefile.sys 8192 32768"), Pagefile::Custom(32768));
        assert_eq!(parse_pagefile(""), Pagefile::None);
        // Issue #236: configured non-C: managed pagefile drive is respected instead of assuming C:.
        assert_eq!(managed_pagefile_drives(r"g:\pagefile.sys 0 0", None, "C:"), vec!["G:"]);
        assert_eq!(
            managed_pagefile_drives(r"C:\pagefile.sys 1024 2048\0G:\pagefile.sys 0 0", None, "C:"),
            vec!["G:"]
        );
        assert_eq!(
            managed_pagefile_drives(r"?:\pagefile.sys", Some(r"\??\G:\pagefile.sys"), "C:"),
            vec!["G:"]
        );
        assert_eq!(managed_pagefile_drives(r"?:\pagefile.sys", None, "C:"), vec!["C:"]);
    }

    #[test]
    fn reg_query_output_is_parsed() {
        let text = "\r\nHKEY_LOCAL_MACHINE\\SYSTEM\\...\\GraphicsDrivers\r\n    HwSchMode    REG_DWORD    0x2\r\n\r\n";
        assert_eq!(parse_reg_value(text, "HwSchMode").as_deref(), Some("0x2"));
        assert_eq!(dword("0x2"), Some(2));
        let text = "    F:\\Games\\larp.exe    REG_SZ    GpuPreference=2;\r\n";
        assert_eq!(parse_reg_value(text, "F:\\Games\\larp.exe").as_deref(), Some("GpuPreference=2;"));
    }

    #[test]
    fn nvidia_versions_come_from_the_umd_version() {
        // 32.0.15.7216
        let umd = (32u64 << 48) | (15 << 16) | 7216;
        assert_eq!(nvidia_version(umd), (572, 16));
        // 32.0.16.2147 → 621.47
        assert_eq!(nvidia_version((32u64 << 48) | (16 << 16) | 2147), (621, 47));
    }

    #[test]
    fn saves_import_keeps_a_backup() {
        let temp = tempfile::tempdir().unwrap();
        let larp = temp.path().join("larp").join("data");
        let slot = larp.join(TITLE).join("saves").join("0009000000000001").join("t").join("SARC0001~x").join("v1");
        fs::create_dir_all(&slot).unwrap();
        fs::write(slot.join("0"), b"save").unwrap();
        let vodka = temp.path().join("vodka");
        let own = vodka.join(TITLE).join("saves").join("old");
        fs::create_dir_all(&own).unwrap();

        let found = find_saves_under(&vodka, &[(larp.clone(), "Chosen folder".to_owned())]);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].slots, 1);
        assert_eq!(found[0].profiles, 1);

        let message = import_saves(&larp, &vodka).unwrap();
        assert!(message.contains("Imported 1"), "{message}");
        assert!(vodka.join(TITLE).join("saves").join("0009000000000001").is_dir());
        let backups = fs::read_dir(vodka.join(TITLE)).unwrap().flatten().filter(|e| e.file_name().to_string_lossy().starts_with("saves-backup-")).count();
        assert_eq!(backups, 1);
    }

    #[test]
    fn a_scan_finds_saves_in_a_nested_build_folder() {
        let temp = tempfile::tempdir().unwrap();
        let build = temp
            .path()
            .join("LarpCeption-avx2")
            .join("LarpCeption")
            .join("data");
        let slot = build
            .join(TITLE)
            .join("saves")
            .join("0009000000000001")
            .join("t")
            .join("SARC0001~x")
            .join("v1");
        fs::create_dir_all(&slot).unwrap();
        fs::write(slot.join("0"), b"save bytes").unwrap();
        let own = temp.path().join("own").join("data");
        fs::create_dir_all(&own).unwrap();

        let found = find_saves_under(&own, &[(temp.path().to_owned(), "Chosen folder".to_owned())]);
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].slots, 1);
        assert_eq!(found[0].profiles, 1);
        assert!(found[0].label.contains("LarpCeption"), "{}", found[0].label);
        assert_eq!(found[0].origin, "Chosen folder");
    }

    #[test]
    fn a_scan_never_returns_the_install_itself() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        let slot = data
            .join(TITLE)
            .join("saves")
            .join("profile")
            .join("t")
            .join("SARC0001~x")
            .join("v1");
        fs::create_dir_all(&slot).unwrap();
        fs::write(slot.join("0"), b"x").unwrap();
        let found = find_saves_under(&data, &[(temp.path().to_owned(), "Chosen folder".to_owned())]);
        assert!(found.is_empty(), "{found:?}");
    }

    #[test]
    fn importing_several_folders_merges_them_and_backs_up_once() {
        let temp = tempfile::tempdir().unwrap();
        let data: PathBuf = temp.path().join("target").join("data");
        let own = data.join(TITLE).join("saves").join("mine");
        fs::create_dir_all(&own).unwrap();

        let mut sources = Vec::new();
        for (index, profile) in ["0009000000000001", "0009000000000002"].iter().enumerate() {
            let source = temp.path().join(format!("build{index}"));
            let slot = source
                .join(TITLE)
                .join("saves")
                .join(profile)
                .join("t")
                .join("SARC0001~x")
                .join("v1");
            fs::create_dir_all(&slot).unwrap();
            fs::write(slot.join("0"), b"save").unwrap();
            sources.push(source);
        }

        let message = import_saves_many(&sources, &data).unwrap();
        assert!(message.contains("from 2 folders"), "{message}");
        assert!(data.join(TITLE).join("saves").join("0009000000000001").is_dir());
        assert!(data.join(TITLE).join("saves").join("0009000000000002").is_dir());
        let backups = fs::read_dir(data.join(TITLE))
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().starts_with("saves-backup-"))
            .count();
        assert_eq!(backups, 1);
        assert!(import_saves_many(&[], &data).is_err());
    }

    #[test]
    fn shader_replace_audit_flags_and_removes_foreign_packs() {        assert!(!SHIPPED_SHADERS.is_empty(), "build.rs should populate SHIPPED_SHADERS");
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("shader-replace");
        fs::create_dir_all(&dir).unwrap();
        let shipped = SHIPPED_SHADERS[0];
        fs::write(dir.join(shipped), b"vodka").unwrap();

        let mut cfg = Config::default();
        cfg.paths.shader_replace = dir.clone();
        let clean = check_shader_replace(&cfg, temp.path());
        assert_eq!(clean.status, Status::Ok);
        assert!(clean.fix.is_none());

        fs::write(dir.join(".shader-pack-version"), b"1").unwrap();
        fs::write(dir.join("a53a7977fe762268.compute.dxil"), b"foreign").unwrap();
        let dirty = check_shader_replace(&cfg, temp.path());
        assert_eq!(dirty.status, Status::Bad);
        assert_eq!(dirty.fix, Some("Remove foreign shaders"));
        assert!(dirty.detail.contains("Victory"), "{}", dirty.detail);

        let msg = apply("shaders", &cfg, temp.path()).unwrap();
        assert!(msg.contains("Removed 2"), "{msg}");
        assert!(dir.join(shipped).is_file(), "LarpCeption's shipped file must remain");
        assert!(!dir.join(".shader-pack-version").exists());
        assert!(!dir.join("a53a7977fe762268.compute.dxil").exists());

        let after = check_shader_replace(&cfg, temp.path());
        assert_eq!(after.status, Status::Ok);
    }
}
