//! `controls.ini` ÔÇö the mouse & keyboard layout `larp.exe` actually reads.
//!
//! The engine looks for `controls.ini` beside `larp.exe` (or the file named by
//! `LARP_CONTROLS_INI`) and takes every key in the snake_case schema documented
//! in `docs/controls-and-input.md`. Nothing here is a launcher invention: the
//! names below are the ones the engine parses, and unknown lines are kept as
//! they are so a hand-written file survives a round trip through the UI.

use std::{
    collections::BTreeMap,
    fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result, bail, ensure};
use serde::{Deserialize, Serialize};

use crate::settings;

/// Every action the engine binds, in the order the editor groups them.
///
/// This is the engine's own list (`CONTROLS` in `gameinput/mouse.rs`, plus the
/// extra names it reads: `confirm`, `cancel`, `pause`, `map`, `melee`,
/// `handbrake`, `right_stick_mouse`). An action missing here would be dropped
/// on the next save, so the list is kept complete rather than convenient.
pub const ACTION_KEYS: &[&str] = &[
    // Movement
    "move_up",
    "move_down",
    "move_left",
    "move_right",
    // On foot
    "sprint",
    "confirm",
    "jump",
    "melee",
    "reload",
    "cancel",
    "enter_vehicle",
    "interact",
    "weapon_wheel",
    "cover",
    "crouch",
    "look_behind",
    "focus",
    "walk",
    // Camera & menus
    "view",
    "menu",
    "pause",
    "map",
    // Triggers
    "aim_key",
    "shoot_key",
    // D-Pad
    "dpad_up",
    "dpad_down",
    "dpad_left",
    "dpad_right",
    // Vehicle extras (cars, boats, bikes)
    "handbrake",
    "horn",
    "radio_wheel",
    "headlights",
    // Mouse-driven sticks
    "right_stick_mouse",
    "left_stick_drag",
    "right_stick_drag",
    // Aircraft
    "flight_throttle_up",
    "flight_throttle_down",
    "flight_yaw_left",
    "flight_yaw_right",
    "flight_pitch_up",
    "flight_pitch_down",
    "flight_roll_left",
    "flight_roll_right",
    "flight_fire",
    "flight_gear",
];

/// Every action unbound, so a table below only spells out what it binds.
fn empty_layout() -> BTreeMap<String, Vec<String>> {
    ACTION_KEYS
        .iter()
        .map(|&action| (action.to_owned(), Vec::new()))
        .collect()
}

fn with(mut keys: BTreeMap<String, Vec<String>>, table: &[(&str, &[&str])]) -> BTreeMap<String, Vec<String>> {
    for &(action, list) in table {
        keys.insert(action.to_owned(), list.iter().map(|k| (*k).to_owned()).collect());
    }
    keys
}

/// The stock PC layout: the engine's own built-in defaults (`build_bindings` in
/// `gameinput/mouse.rs`), written out.
///
/// These are the keys the game already answers without a `controls.ini`, which
/// is why every value here is also the engine's default for that name: a file
/// spelling them out and a file saying `profile = modern` bind the same thing.
pub fn modern_layout() -> BTreeMap<String, Vec<String>> {
    with(
        empty_layout(),
        &[
            ("move_up", &["W"][..]),
            ("move_down", &["S"][..]),
            ("move_left", &["A"][..]),
            ("move_right", &["D"][..]),
            ("sprint", &["SHIFT"][..]),
            ("confirm", &["ENTER"][..]),
            ("jump", &["SPACE"][..]),
            ("reload", &["R"][..]),
            ("cancel", &["BACKSPACE"][..]),
            ("enter_vehicle", &["F"][..]),
            ("interact", &["E"][..]),
            ("weapon_wheel", &["TAB"][..]),
            ("cover", &["Q"][..]),
            ("crouch", &["CTRL"][..]),
            ("look_behind", &["C"][..]),
            ("focus", &["CAPSLOCK"][..]),
            ("view", &["V"][..]),
            ("menu", &["ESC"][..]),
            ("pause", &["P"][..]),
            ("map", &["M"][..]),
            ("aim_key", &["Z"][..]),
            ("shoot_key", &["X"][..]),
            ("dpad_up", &["UP"][..]),
            ("dpad_down", &["DOWN"][..]),
            ("dpad_left", &["LEFT"][..]),
            ("dpad_right", &["RIGHT"][..]),
            ("handbrake", &["SPACE"][..]),
            ("right_stick_mouse", &["ALT"][..]),
        ],
    )
}

/// The Classic PC layout: the engine's own `CLASSIC_PRESET`, table for table.
///
/// Traditional action-game keys laid over the title's Default pad scheme. The
/// engine wrote it so that no key is bound twice where the two actions can
/// happen at once: `interact` is dropped (`E` is already Enter Vehicle), the
/// map folds into `view` (`V` and `M`), and the aircraft keys only apply in the
/// pilot's seat. Copying it exactly is what keeps the launcher and the in-game
/// F10 panel saying the same thing.
pub fn classic_layout() -> BTreeMap<String, Vec<String>> {
    with(
        modern_layout(),
        &[
            ("walk", &["G"][..]),
            // Space -> A (jump / climb; handbrake in a vehicle): the ini's `sprint`.
            ("sprint", &["SPACE"][..]),
            // The ini's `jump` is X, which is melee in this game: Mouse3 / B.
            ("jump", &["Mouse3", "B"][..]),
            // Shift -> L3 (run). Not `sprint` (that is A).
            ("crouch", &["SHIFT"][..]),
            // Ctrl -> B (crouch / rest; headlights in a vehicle, superseded below).
            ("reload", &["CTRL"][..]),
            ("enter_vehicle", &["F", "E"][..]),
            ("interact", &[][..]),
            ("weapon_wheel", &["TAB"][..]),
            ("cover", &["Q"][..]),
            ("look_behind", &["C"][..]),
            ("focus", &["CAPSLOCK"][..]),
            ("confirm", &["ENTER"][..]),
            ("cancel", &["BACKSPACE"][..]),
            ("view", &["V", "M"][..]),
            ("menu", &["ESC"][..]),
            ("pause", &["P"][..]),
            ("map", &[][..]),
            ("dpad_up", &["UP", "T"][..]),
            ("dpad_down", &["DOWN"][..]),
            ("dpad_left", &["LEFT"][..]),
            ("dpad_right", &["RIGHT"][..]),
            ("aim_key", &["Z"][..]),
            ("shoot_key", &["X"][..]),
            ("handbrake", &["SPACE"][..]),
            ("right_stick_mouse", &["ALT"][..]),
            ("horn", &["G"][..]),
            // Q in a vehicle -> D-pad Left (radio on foot; indicator / vehicle
            // menu at the wheel). Needs Keyboard Driving, like `cover`.
            ("radio_wheel", &["Q"][..]),
            ("headlights", &["H"][..]),
            ("left_stick_drag", &["Mouse4"][..]),
            ("right_stick_drag", &["Mouse5"][..]),
            ("flight_throttle_up", &["NUMADD"][..]),
            ("flight_throttle_down", &["NUMSUBTRACT"][..]),
            ("flight_yaw_left", &["Q", "NUM7"][..]),
            ("flight_yaw_right", &["E", "NUM9"][..]),
            ("flight_pitch_down", &["W", "NUM8"][..]),
            ("flight_pitch_up", &["S", "NUM5"][..]),
            ("flight_roll_left", &["A", "NUM4"][..]),
            ("flight_roll_right", &["D", "NUM6"][..]),
            ("flight_fire", &["SPACE", "NUM0"][..]),
            ("flight_gear", &["G"][..]),
        ],
    )
}

pub fn preset_layout(profile: &str) -> BTreeMap<String, Vec<String>> {
    match profile {
        "classic" => classic_layout(),
        "azerty" => azerty_layout(),
        _ => modern_layout(),
    }
}

/// The Classic PC layout on a French AZERTY keyboard: the same physical keys,
/// so forward stays under the same finger and the cap simply reads Z instead of
/// W. Windows reports the character a key types, so the engine needs Z here ÔÇö a
/// file saying `W` would listen to the key printed W, in the bottom-left corner.
pub fn azerty_layout() -> BTreeMap<String, Vec<String>> {
    classic_layout()
        .into_iter()
        .map(|(action, keys)| {
            let swapped = keys.into_iter().map(|key| azerty_key(&key)).collect();
            (action, swapped)
        })
        .collect()
}

/// The layout a first run starts on: the Classic PC keys, transposed when the
/// keyboard prints AZERTY (Z Q S D under the same fingers as W A S D).
fn default_profile() -> &'static str {
    if azerty_keyboard() { "azerty" } else { "classic" }
}

/// Whether the active Windows keyboard layout is AZERTY, read the way the engine
/// reads keys: the *character* a key prints, not where it sits.
///
/// The key at scan code 0x10 (the US layout's Q) prints A on AZERTY and Q
/// everywhere else, which is the one difference that matters: Q/A and W/Z are
/// the only letters the two layouts swap.
pub fn azerty_keyboard() -> bool {
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetKeyboardLayout, MAPVK_VSC_TO_VK_EX, MapVirtualKeyExW,
    };
    // SAFETY: both calls take plain numbers; the layout handle may be null,
    // which makes Windows answer for the calling thread's layout.
    let layout = unsafe { GetKeyboardLayout(0) };
    let at_us_q = unsafe { MapVirtualKeyExW(0x10, MAPVK_VSC_TO_VK_EX, Some(layout.into())) };
    // VK_A. On QWERTZ the same place prints Q, and the swap does not apply.
    at_us_q == u32::from(b'A')
}

/// The cap of the key that sits where `qwerty` sits.
fn azerty_key(token: &str) -> String {
    match token {
        "A" => "Q".to_owned(),
        "Q" => "A".to_owned(),
        "W" => "Z".to_owned(),
        "Z" => "W".to_owned(),
        other => other.to_owned(),
    }
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BindingsPayload {
    pub path: PathBuf,
    pub exists: bool,
    pub bindings: Bindings,
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
#[serde(default, rename_all = "camelCase")]
pub struct Bindings {
    /// `modern`, `classic`, or `custom`. The engine expands the first two and
    /// takes the explicit keys only for `custom`.
    pub profile: String,
    pub sensitivity: f32,
    pub invert_y: bool,
    pub wheel_invert: bool,
    pub vehicle_auto_center: bool,
    pub keyboard_driving: bool,
    pub walk_scale: f32,
    pub ads_sensitivity: f32,
    pub stick_drag_range: u32,
    pub flight_mouse: bool,
    pub lmb_melee: bool,
    pub keys: BTreeMap<String, Vec<String>>,
    /// Lines the engine may read but this editor does not model, kept verbatim.
    pub extra: BTreeMap<String, String>,
}

impl Default for Bindings {
    fn default() -> Self {
        let profile = default_profile();
        Self {
            profile: profile.to_owned(),
            sensitivity: 1.0,
            invert_y: false,
            wheel_invert: false,
            vehicle_auto_center: true,
            keyboard_driving: false,
            walk_scale: 0.4,
            ads_sensitivity: 1.0,
            stick_drag_range: 400,
            flight_mouse: false,
            lmb_melee: false,
            keys: preset_layout(profile),
            extra: BTreeMap::new(),
        }
    }
}

/// `controls.ini` lives beside `larp.exe` unless the user pins a path.
///
/// This is the one file the launcher edits and the one `LARP_CONTROLS_INI`
/// names, so the engine reads exactly what the editor shows. The engine also
/// takes a `controls.ini` at the install root (the folder holding `bin\`) before
/// the one beside the executable, so [`mirrors`] keeps those copies equal.
pub fn resolve_path(bindings: &Path, larp_exe: &Path, base: &Path) -> PathBuf {
    if !bindings.as_os_str().is_empty() {
        return bindings.to_owned();
    }
    if let Some(dir) = larp_exe.parent() {
        return dir.join("controls.ini");
    }
    base.join("controls.ini")
}

/// The other places the engine looks for `controls.ini`, in its own order,
/// for the install `larp_exe` belongs to.
///
/// The engine reads `LARP_CONTROLS_INI` first, then `<install root>/controls.ini`
/// and `<install root>/data/7952987A/controls.ini`, then the one beside the
/// executable. A file left at the install root therefore shadows the edited
/// one on a launch that bypasses the launcher; writing the same layout there
/// is what keeps a direct launch on the same bindings.
pub fn mirrors(path: &Path, larp_exe: &Path, data_dir: &Path) -> Vec<PathBuf> {
    let mut out: Vec<PathBuf> = Vec::new();
    let mut push = |file: PathBuf| {
        if file != path && !out.contains(&file) {
            out.push(file);
        }
    };
    if let Some(bin) = larp_exe.parent() {
        if let Some(root) = install_root(bin) {
            push(root.join("controls.ini"));
        }
    }
    // The install the saves belong to, which is a different folder whenever the
    // launcher runs its own copy of the executable.
    if let Some(root) = data_dir.parent() {
        if is_install(root) {
            push(root.join("controls.ini"));
        }
    }
    out
}

/// The folder holding `bin\`, for a path to that `bin`.
fn install_root(dir: &Path) -> Option<&Path> {
    let last = dir.file_name()?.to_string_lossy();
    if last.eq_ignore_ascii_case("bin") {
        dir.parent()
    } else {
        None
    }
}

/// An install is a folder with a `bin\` (or a `controls.ini` at its root).
fn is_install(dir: &Path) -> bool {
    dir.join("bin").is_dir() || dir.join("controls.ini").is_file()
}

fn parse_flag(input: &str) -> Option<bool> {
    match input.trim().to_ascii_lowercase().as_str() {
        "1" | "on" | "true" | "yes" => Some(true),
        "0" | "off" | "false" | "no" => Some(false),
        _ => None,
    }
}

/// The engine's `vehicle_auto_center` is a three-way mode, not a flag: `1`
/// (stock), `0` (never) and `auto` (hold the camera free for 1.5 s after mouse
/// motion, then center smoothly), which its own F10 panel writes into this
/// file. The editor models it as on/off, so `auto` reads as on; the raw value
/// is kept in `extra` so a save does not silently turn `auto` into `1`.
fn parse_vehicle_auto_center(input: &str) -> Option<bool> {
    match input.trim().to_ascii_lowercase().as_str() {
        "1" | "on" | "true" | "yes" | "stock" | "auto" | "delay" | "pc" => Some(true),
        "0" | "off" | "false" | "no" | "never" => Some(false),
        _ => None,
    }
}

fn is_unbound(input: &str) -> bool {
    matches!(
        input.trim().to_ascii_lowercase().as_str(),
        "" | "none" | "unbound" | "off"
    )
}

fn normalize_profile(input: &str) -> Option<&'static str> {
    match input.trim().to_ascii_lowercase().as_str() {
        "modern" | "default" | "stock" => Some("modern"),
        "classic" | "pc" | "pcclassic" => Some("classic"),
        "custom" => Some("custom"),
        // Launcher preset: written as `custom` plus the transposed keys.
        "azerty" | "azerty (zqsd)" | "zqsd" | "fr" => Some("azerty"),
        _ => None,
    }
}

fn canonical_action(name: &str) -> Option<&'static str> {
    ACTION_KEYS
        .iter()
        .copied()
        .find(|candidate| candidate.eq_ignore_ascii_case(name))
}

/// One key token, spelled the way the engine reads it.
pub fn normalize_key(token: &str) -> Result<String> {
    let trimmed = token.trim();
    ensure!(!trimmed.is_empty(), "Key binding cannot be empty");
    let upper = trimmed.to_ascii_uppercase();
    if upper.len() == 1 && upper.as_bytes()[0].is_ascii_alphanumeric() {
        return Ok(upper);
    }
    if let Some(hex) = upper.strip_prefix("0X") {
        let code = u8::from_str_radix(hex, 16)
            .with_context(|| format!("Invalid hex virtual key code: {trimmed}"))?;
        ensure!(
            code > 0 && code < 255,
            "Virtual key code must be between 0x01 and 0xFE: {trimmed}"
        );
        return Ok(format!("0x{code:02X}"));
    }
    if let Some(rest) = upper.strip_prefix('F')
        && let Ok(n) = rest.parse::<u8>()
        && (1..=12).contains(&n)
    {
        return Ok(format!("F{n}"));
    }
    let named = match upper.as_str() {
        "MOUSE1" | "LMB" => "Mouse1",
        "MOUSE2" | "RMB" => "Mouse2",
        "MOUSE3" | "MMB" => "Mouse3",
        "MOUSE4" | "MB4" | "XBUTTON1" => "Mouse4",
        "MOUSE5" | "MB5" | "XBUTTON2" => "Mouse5",
        "WHEELUP" | "SCROLLUP" => "WHEELUP",
        "WHEELDOWN" | "SCROLLDOWN" => "WHEELDOWN",
        "BACKSPACE" | "BKSP" => "BACKSPACE",
        "TAB" => "TAB",
        "ENTER" | "RETURN" => "ENTER",
        "SHIFT" => "SHIFT",
        "LSHIFT" => "LSHIFT",
        "RSHIFT" => "RSHIFT",
        "CTRL" | "CONTROL" => "CTRL",
        "LCTRL" => "LCTRL",
        "RCTRL" => "RCTRL",
        "ALT" => "ALT",
        "LALT" => "LALT",
        "RALT" => "RALT",
        "CAPSLOCK" | "CAPS" => "CAPSLOCK",
        "ESC" | "ESCAPE" => "ESC",
        "SPACE" => "SPACE",
        "PAGEUP" | "PGUP" => "PAGEUP",
        "PAGEDOWN" | "PGDN" => "PAGEDOWN",
        "END" => "END",
        "HOME" => "HOME",
        "INSERT" | "INS" => "INSERT",
        "DELETE" | "DEL" => "DELETE",
        "LEFT" => "LEFT",
        "UP" => "UP",
        "RIGHT" => "RIGHT",
        "DOWN" => "DOWN",
        "PRINTSCREEN" => "PRINTSCREEN",
        "SCROLLLOCK" => "SCROLLLOCK",
        "PAUSE" | "BREAK" => "PAUSE",
        "NUMADD" | "NUMPLUS" => "NUMADD",
        "NUMSUBTRACT" | "NUMMINUS" => "NUMSUBTRACT",
        "NUMMULTIPLY" => "NUMMULTIPLY",
        "NUMDIVIDE" => "NUMDIVIDE",
        "NUMDECIMAL" => "NUMDECIMAL",
        "NUMENTER" => "NUMENTER",
        _ => {
            if let Some(rest) = upper
                .strip_prefix("NUMPAD")
                .or_else(|| upper.strip_prefix("NUM"))
                && rest.len() == 1
                && rest.as_bytes()[0].is_ascii_digit()
            {
                return Ok(format!("NUM{rest}"));
            }
            bail!("Unsupported key binding: {trimmed}")
        }
    };
    Ok(named.to_owned())
}

fn push_keys(entry: &mut Vec<String>, value: &str) -> Result<()> {
    if is_unbound(value) {
        entry.clear();
        return Ok(());
    }
    for part in value.split(',') {
        if is_unbound(part) {
            continue;
        }
        let norm = normalize_key(part).context("invalid key")?;
        if !entry.iter().any(|k| k.eq_ignore_ascii_case(&norm)) {
            entry.push(norm);
        }
    }
    Ok(())
}

pub fn parse(text: &str) -> Result<Bindings> {
    let mut b = Bindings {
        profile: "modern".to_owned(),
        keys: ACTION_KEYS
            .iter()
            .map(|&action| (action.to_owned(), Vec::new()))
            .collect(),
        ..Bindings::default()
    };
    let mut profile_line = false;
    let mut seen_actions = std::collections::HashSet::<&'static str>::new();
    let mut authored = false;

    for (idx, raw) in text.lines().enumerate() {
        let line_no = idx + 1;
        let line = raw
            .split([';', '#'])
            .next()
            .unwrap_or("")
            .trim();
        if line.is_empty() {
            continue;
        }
        let Some((lhs, rhs)) = line.split_once('=') else {
            bail!("controls.ini line {line_no}: expected key = value");
        };
        let name = lhs.trim().to_ascii_lowercase();
        let val = rhs.trim();

        match name.as_str() {
            "profile" => {
                b.profile = normalize_profile(val)
                    .with_context(|| format!("controls.ini line {line_no}: invalid profile"))?
                    .to_owned();
                profile_line = true;
                continue;
            }
            "sensitivity" => {
                b.sensitivity = val
                    .parse()
                    .ok()
                    .filter(|v: &f32| v.is_finite() && *v > 0.0)
                    .with_context(|| format!("controls.ini line {line_no}: invalid sensitivity"))?;
                continue;
            }
            "invert_y" => {
                b.invert_y = parse_flag(val)
                    .with_context(|| format!("controls.ini line {line_no}: invalid invert_y"))?;
                continue;
            }
            "wheel_invert" => {
                b.wheel_invert = parse_flag(val).with_context(|| {
                    format!("controls.ini line {line_no}: invalid wheel_invert")
                })?;
                continue;
            }
            "vehicle_auto_center" => {
                b.vehicle_auto_center = parse_vehicle_auto_center(val).with_context(|| {
                    format!("controls.ini line {line_no}: invalid vehicle_auto_center")
                })?;
                let lowered = val.trim().to_ascii_lowercase();
                if matches!(lowered.as_str(), "auto" | "delay" | "pc") {
                    b.extra
                        .insert("vehicle_auto_center".to_owned(), lowered);
                } else {
                    b.extra.remove("vehicle_auto_center");
                }
                continue;
            }
            "keyboard_driving" => {
                b.keyboard_driving = parse_flag(val).with_context(|| {
                    format!("controls.ini line {line_no}: invalid keyboard_driving")
                })?;
                continue;
            }
            "walk_scale" => {
                b.walk_scale = val
                    .parse()
                    .ok()
                    .filter(|v: &f32| v.is_finite() && *v > 0.0)
                    .with_context(|| format!("controls.ini line {line_no}: invalid walk_scale"))?;
                continue;
            }
            "ads_sensitivity" => {
                b.ads_sensitivity = val
                    .parse()
                    .ok()
                    .filter(|v: &f32| v.is_finite() && *v > 0.0)
                    .with_context(|| {
                        format!("controls.ini line {line_no}: invalid ads_sensitivity")
                    })?;
                continue;
            }
            "stick_drag_range" => {
                b.stick_drag_range = val.parse().ok().with_context(|| {
                    format!("controls.ini line {line_no}: invalid stick_drag_range")
                })?;
                continue;
            }
            "flight_mouse" => {
                b.flight_mouse = parse_flag(val).with_context(|| {
                    format!("controls.ini line {line_no}: invalid flight_mouse")
                })?;
                continue;
            }
            "lmb_melee" => {
                b.lmb_melee = parse_flag(val)
                    .with_context(|| format!("controls.ini line {line_no}: invalid lmb_melee"))?;
                continue;
            }
            _ => {}
        }

        if let Some(action) = canonical_action(&name) {
            authored = true;
            seen_actions.insert(action);
            let entry = b.keys.entry(action.to_owned()).or_default();
            push_keys(entry, val)
                .with_context(|| format!("controls.ini line {line_no}: invalid key"))?;
            continue;
        }
        // Keep anything this editor does not model so a round trip is lossless.
        b.extra.insert(name, val.to_owned());
    }

    // A file with no key lines and no profile is simply Modern PC. When the
    // profile is a preset, the editor shows the layout the engine expands.
    if b.profile != "custom" {
        let preset = preset_layout(&b.profile);
        for (action, list) in preset {
            if !seen_actions.contains(action.as_str()) {
                b.keys.insert(action, list);
            }
        }
    }
    // A custom file may only name a few keys; show the stock key for the rest
    // rather than pretending they are unbound.
    if b.profile == "custom" && !authored {
        b.profile = if profile_line { "custom".to_owned() } else { "modern".to_owned() };
        if b.profile == "modern" {
            b.keys = modern_layout();
        }
    } else if b.profile == "custom" {
        let stock = modern_layout();
        for (action, list) in stock {
            if !seen_actions.contains(action.as_str()) {
                b.keys.insert(action, list);
            }
        }
    }
    // A file that spells out exactly the transposed stock layout is the AZERTY
    // preset: show it as such instead of a generic Custom.
    if b.profile == "custom" && b.keys == azerty_layout() {
        b.profile = "azerty".to_owned();
    }
    Ok(b)
}

pub fn validate_and_normalize(mut b: Bindings) -> Result<Bindings> {
    ensure!(
        b.sensitivity.is_finite() && (0.05..=5.0).contains(&b.sensitivity),
        "Mouse sensitivity must be between 0.05 and 5.0"
    );
    ensure!(
        b.walk_scale.is_finite() && (0.1..=0.95).contains(&b.walk_scale),
        "Walk scale must be between 0.1 and 0.95"
    );
    ensure!(
        b.ads_sensitivity.is_finite() && (0.1..=2.0).contains(&b.ads_sensitivity),
        "Aim-down-sights sensitivity must be between 0.1 and 2.0"
    );
    ensure!(
        (50..=5000).contains(&b.stick_drag_range),
        "Puzzle drag range must be between 50 and 5000"
    );
    b.profile = normalize_profile(&b.profile)
        .context("Profile must be modern, classic, custom, or azerty")?
        .to_owned();
    // The engine only knows modern, classic and custom: the AZERTY preset is
    // written out as custom with the keys already transposed.
    if b.profile == "azerty" {
        b.profile = "custom".to_owned();
        b.keys = azerty_layout();
    }

    let mut normalized: BTreeMap<String, Vec<String>> = ACTION_KEYS
        .iter()
        .map(|&action| (action.to_owned(), Vec::new()))
        .collect();
    for (action, list) in b.keys {
        let Some(canon) = canonical_action(&action) else {
            bail!("Unknown keybind action '{action}'");
        };
        let mut out = Vec::new();
        for token in list {
            if is_unbound(&token) {
                continue;
            }
            let norm = normalize_key(&token)?;
            if !out
                .iter()
                .any(|existing: &String| existing.eq_ignore_ascii_case(&norm))
            {
                out.push(norm);
            }
        }
        normalized.insert(canon.to_owned(), out);
    }
    b.keys = normalized;
    Ok(b)
}

/// The actions written for a Custom profile, grouped like the editor.
const WRITE_ORDER: &[&str] = &[
    "move_up",
    "move_down",
    "move_left",
    "move_right",
    "sprint",
    "confirm",
    "jump",
    "melee",
    "reload",
    "cancel",
    "enter_vehicle",
    "interact",
    "weapon_wheel",
    "cover",
    "crouch",
    "look_behind",
    "focus",
    "walk",
    "view",
    "menu",
    "pause",
    "map",
    "aim_key",
    "shoot_key",
    "dpad_up",
    "dpad_down",
    "dpad_left",
    "dpad_right",
    "handbrake",
    "horn",
    "radio_wheel",
    "headlights",
    "right_stick_mouse",
    "left_stick_drag",
    "right_stick_drag",
    "flight_throttle_up",
    "flight_throttle_down",
    "flight_yaw_left",
    "flight_yaw_right",
    "flight_pitch_up",
    "flight_pitch_down",
    "flight_roll_left",
    "flight_roll_right",
    "flight_fire",
    "flight_gear",
];

pub fn format_ini(b: &Bindings) -> String {
    let mut out = String::new();
    out.push_str("# Mouse & keyboard layout for LarpCeption.\n");
    out.push_str("# Written by the launcher; the in-game F10 -> Controls screen shows the same values.\n");
    out.push_str("# profile = modern | classic | custom. Changing one key turns the profile custom.\n");
    out.push_str("# Several keys for one action are comma separated. Mouse1 = left, Mouse2 = right.\n");
    out.push_str("# Letters, numbers, named keys (SHIFT, CTRL, CAPSLOCK, Mouse1..5, WHEELUP, F1..F12,\n");
    out.push_str("# NUM0..NUM9, NUMADD, arrows) or Windows virtual key codes such as 0xA2.\n\n");

    out.push_str(&format!("profile = {}\n\n", b.profile));
    out.push_str("# Mouse look\n");
    out.push_str(&format!("sensitivity = {}\n", b.sensitivity));
    out.push_str(&format!("invert_y = {}\n", u8::from(b.invert_y)));
    out.push_str(&format!("wheel_invert = {}\n", u8::from(b.wheel_invert)));
    out.push_str(&format!("ads_sensitivity = {}\n", b.ads_sensitivity));
    out.push_str(&format!("lmb_melee = {}\n\n", u8::from(b.lmb_melee)));

    out.push_str("# Vehicle camera and keyboard driving\n");
    let vac_off;
    let vac_text = match b.extra.get("vehicle_auto_center") {
        Some(v) if matches!(v.as_str(), "auto" | "delay" | "pc") => v.as_str(),
        _ => {
            vac_off = u8::from(b.vehicle_auto_center).to_string();
            &vac_off
        }
    };
    out.push_str(&format!("vehicle_auto_center = {vac_text}\n"));
    out.push_str(&format!(
        "keyboard_driving = {}\n\n",
        u8::from(b.keyboard_driving)
    ));

    out.push_str("# Slow walk and puzzle drag\n");
    out.push_str(&format!("walk_scale = {}\n", b.walk_scale));
    out.push_str(&format!("stick_drag_range = {}\n\n", b.stick_drag_range));

    out.push_str("# Aircraft\n");
    out.push_str(&format!("flight_mouse = {}\n", u8::from(b.flight_mouse)));

    // A preset profile is expanded by the engine: writing keys would turn the
    // file into a Custom layout and freeze it.
    if b.profile == "custom" {
        out.push('\n');
        for action in WRITE_ORDER {
            let keys = b.keys.get(*action).cloned().unwrap_or_default();
            if keys.is_empty() {
                out.push_str(&format!("{action} = none\n"));
            } else {
                out.push_str(&format!("{action} = {}\n", keys.join(", ")));
            }
        }
    }

    for (key, value) in &b.extra {
        // Already written above in its three-way form.
        if key == "vehicle_auto_center" {
            continue;
        }
        out.push_str(&format!("{key} = {value}\n"));
    }
    out
}

pub fn load(path: &Path) -> Result<BindingsPayload> {
    match fs::read_to_string(path) {
        Ok(text) => Ok(BindingsPayload {
            path: path.to_owned(),
            exists: true,
            bindings: parse(&text)?,
        }),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(BindingsPayload {
            path: path.to_owned(),
            exists: false,
            bindings: Bindings::default(),
        }),
        Err(error) => Err(error).with_context(|| format!("Reading {}", path.display())),
    }
}

/// [`load`], falling back to a mirror that a direct launch left behind.
///
/// A `controls.ini` at the install root is read by the engine before the one
/// beside the executable, so an older launcher that wrote there owns bindings
/// this editor has not seen yet. Reading it back is what keeps them, instead of
/// showing the defaults and overwriting them on the next click.
pub fn load_with_mirrors(path: &Path, mirrors: &[PathBuf]) -> Result<BindingsPayload> {
    // A canonical file this editor cannot read (written by the in-game F10
    // panel, or edited by hand) must not dead-end the panel while a mirror
    // still parses: fall back to the mirrors and only surface the error when
    // nothing readable is left.
    let mut canonical_error = None;
    let payload = match load(path) {
        Ok(payload) => payload,
        Err(error) => {
            canonical_error = Some(error);
            BindingsPayload {
                path: path.to_owned(),
                exists: false,
                bindings: Bindings::default(),
            }
        }
    };
    if payload.exists {
        return Ok(payload);
    }
    for mirror in mirrors {
        if !mirror.is_file() {
            continue;
        }
        if let Ok(text) = fs::read_to_string(mirror)
            && let Ok(bindings) = parse(&text)
        {
            return Ok(BindingsPayload {
                path: path.to_owned(),
                exists: false,
                bindings,
            });
        }
    }
    match canonical_error {
        Some(error) => Err(error),
        None => Ok(payload),
    }
}

/// The edited file, then the same text at every `mirror` path that already
/// holds a `controls.ini` or whose folder exists.
///
/// Failures there are not the user's problem: the edited file is already
/// written, and a folder that cannot be read (a game on a disconnected drive)
/// must not fail the save. Lines this editor does not model are kept from the
/// file already on disk.
pub fn save_mirrored(
    path: &Path,
    bindings: Bindings,
    mirrors: &[PathBuf],
) -> Result<BindingsPayload> {
    let mut bindings = bindings;
    if let Ok(existing) = fs::read_to_string(path)
        && let Ok(parsed) = parse(&existing)
    {
        for (key, value) in parsed.extra {
            bindings.extra.entry(key).or_insert(value);
        }
    }
    let payload = write(path, bindings)?;
    let text = fs::read_to_string(path).unwrap_or_default();
    for mirror in mirrors {
        if let Some(dir) = mirror.parent()
            && dir.is_dir()
        {
            let _ = settings::atomic_write(mirror, text.as_bytes());
        }
    }
    Ok(payload)
}

fn write(path: &Path, bindings: Bindings) -> Result<BindingsPayload> {
    let clean = validate_and_normalize(bindings)?;
    let mut ini = format_ini(&clean);
    if ini.is_empty() {
        ini.push_str("profile = modern\n");
    }
    settings::atomic_write(path, ini.as_bytes())?;
    // Presets resolve to their layout for the editor, exactly as the engine does.
    let mut shown = clean;
    if shown.profile != "custom" {
        shown.keys = preset_layout(&shown.profile);
    } else if shown.keys == azerty_layout() {
        shown.profile = "azerty".to_owned();
    }
    Ok(BindingsPayload {
        path: path.to_owned(),
        exists: true,
        bindings: shown,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_azerty_preset_swaps_the_four_letters_the_french_layout_moves() {
        let azerty = azerty_layout();
        // Same physical cluster: the cap under the left middle finger is Z.
        assert_eq!(azerty["move_up"], vec!["Z".to_owned()]);
        assert_eq!(azerty["move_left"], vec!["Q".to_owned()]);
        assert_eq!(azerty["move_down"], vec!["S".to_owned()]);
        assert_eq!(azerty["move_right"], vec!["D".to_owned()]);
        // Everything that is not one of those four letters is untouched.
        assert_eq!(azerty["reload"], vec!["CTRL".to_owned()]);
        assert_eq!(azerty["jump"], vec!["Mouse3".to_owned(), "B".to_owned()]);
        // Aim sits where Z sits on QWERTY ÔÇö the cap now reads W.
        assert_eq!(azerty["aim_key"], vec!["W".to_owned()]);

        // Picking it from the editor is written as a Custom layout: the engine
        // does not know an `azerty` profile.
        let mut wanted = Bindings::default();
        wanted.profile = "azerty".to_owned();
        let clean = validate_and_normalize(wanted).unwrap();
        assert_eq!(clean.profile, "custom");
        assert_eq!(clean.keys, azerty_layout());

        let text = format_ini(&clean);
        assert!(text.contains("profile = custom"), "{text}");
        assert!(text.contains("move_up = Z"), "{text}");
        // And it comes back as AZERTY rather than a nameless Custom.
        assert_eq!(parse(&text).unwrap().profile, "azerty");
    }

    #[test]
    fn default_is_the_classic_layout_for_the_players_keyboard() {
        let def = Bindings::default();
        // Classic PC keys on a QWERTY keyboard, the same layout with Z Q S D
        // (and A / W where they sit) on an AZERTY one.
        assert!(
            def.profile == "classic" || def.profile == "azerty",
            "{}",
            def.profile
        );
        assert_eq!(def.keys, preset_layout(&def.profile));
        assert_eq!(def.sensitivity, 1.0);
        assert!(!def.keyboard_driving);
        // Space is the ini's `sprint` (pad A), Mouse3 / B its `jump` (pad X).
        assert_eq!(def.keys["sprint"], vec!["SPACE".to_owned()]);
        assert_eq!(def.keys["enter_vehicle"], vec!["F".to_owned(), "E".to_owned()]);
    }

    #[test]
    fn the_stock_layout_is_the_engines_own_defaults() {
        let modern = modern_layout();
        // Every value here is a default in `gameinput/mouse.rs`'s
        // `build_bindings`, so spelling it out changes nothing in game.
        assert_eq!(modern["move_up"], vec!["W".to_owned()]);
        assert_eq!(modern["sprint"], vec!["SHIFT".to_owned()]);
        assert_eq!(modern["jump"], vec!["SPACE".to_owned()]);
        assert_eq!(modern["shoot_key"], vec!["X".to_owned()]);
        assert_eq!(modern["aim_key"], vec!["Z".to_owned()]);
        assert_eq!(modern["handbrake"], vec!["SPACE".to_owned()]);
        assert_eq!(modern["right_stick_mouse"], vec!["ALT".to_owned()]);
        assert!(modern["melee"].is_empty());
        assert!(modern["horn"].is_empty());
    }

    #[test]
    fn the_classic_layout_binds_no_key_twice_where_both_actions_can_fire() {
        let classic = classic_layout();
        // `interact` (D-pad Right) would shadow Enter Vehicle's E.
        assert!(classic["interact"].is_empty());
        // The map is the same pad button as View, so M rides on `view`.
        assert!(classic["map"].is_empty());
        assert_eq!(classic["view"], vec!["V".to_owned(), "M".to_owned()]);
        // Aircraft keys only apply in the pilot's seat, so they may reuse WASD.
        assert_eq!(classic["flight_pitch_down"], vec!["W".to_owned(), "NUM8".to_owned()]);
    }

    #[test]
    fn parses_a_hand_written_controls_ini_and_keeps_unknown_lines() {
        let text = "\
profile = custom
sensitivity = 0.8
keyboard_driving = 1
move_up = W
horn = G
heads = 1
left_stick_drag = MOUSE4
";
        let b = parse(text).unwrap();
        assert_eq!(b.profile, "custom");
        assert_eq!(b.sensitivity, 0.8);
        assert!(b.keyboard_driving);
        assert_eq!(b.keys["horn"], vec!["G".to_owned()]);
        assert_eq!(b.keys["left_stick_drag"], vec!["Mouse4".to_owned()]);
        assert_eq!(b.extra.get("heads").map(String::as_str), Some("1"));
        // A custom file naming a few keys still shows the stock key elsewhere.
        assert_eq!(b.keys["crouch"], vec!["CTRL".to_owned()]);
    }

    #[test]
    fn a_preset_profile_expands_to_its_layout_and_is_not_frozen_by_saving() {
        let mut b = Bindings::default();
        b.profile = "classic".into();
        let ini = format_ini(&b);
        assert!(ini.contains("profile = classic"));
        assert!(!ini.contains("move_up ="), "a preset must not write explicit keys");
        let parsed = parse(&ini).unwrap();
        assert_eq!(parsed.keys["left_stick_drag"], vec!["Mouse4".to_owned()]);
        assert_eq!(parsed.keys["flight_fire"], vec!["SPACE".to_owned(), "NUM0".to_owned()]);
    }

    #[test]
    fn round_trip_keeps_every_bound_key() {
        let mut b = Bindings::default();
        // A QWERTY stock layout, so the file cannot come back as the AZERTY
        // preset whichever keyboard this test runs on.
        b.keys = modern_layout();
        b.profile = "custom".into();
        b.keys.insert("horn".into(), vec!["G".to_owned()]);
        b.keys.insert("flight_gear".into(), vec!["G".to_owned()]);
        let text = format_ini(&b);
        let back = parse(&text).unwrap();
        assert_eq!(back.keys, b.keys);
        assert_eq!(back.profile, "custom");
    }

    #[test]
    fn keys_are_normalized_to_the_engine_spelling() {
        assert_eq!(normalize_key("lmb").unwrap(), "Mouse1");
        assert_eq!(normalize_key("numpad7").unwrap(), "NUM7");
        assert_eq!(normalize_key("escape").unwrap(), "ESC");
        assert_eq!(normalize_key("pgdn").unwrap(), "PAGEDOWN");
        assert_eq!(normalize_key("scrollup").unwrap(), "WHEELUP");
        assert!(normalize_key("hyperkey").is_err());
    }

    #[test]
    fn values_outside_the_documented_ranges_are_refused() {
        let mut b = Bindings::default();
        b.walk_scale = 2.0;
        assert!(validate_and_normalize(b.clone()).is_err());
        b.walk_scale = 0.4;
        b.ads_sensitivity = 3.0;
        assert!(validate_and_normalize(b.clone()).is_err());
        b.ads_sensitivity = 1.0;
        b.stick_drag_range = 10;
        assert!(validate_and_normalize(b).is_err());
    }

    #[test]
    fn controls_ini_is_written_beside_the_executable() {
        let exe = Path::new("C:/Larp/bin/larp.exe");
        assert_eq!(
            resolve_path(Path::new(""), exe, Path::new("C:/base")),
            Path::new("C:/Larp/bin/controls.ini")
        );
        assert_eq!(
            resolve_path(Path::new("D:/mine.ini"), exe, Path::new("C:/base")),
            Path::new("D:/mine.ini")
        );
    }
    #[test]
    fn the_engines_auto_vehicle_mode_parses_and_survives_a_round_trip() {
        // The in-game F10 panel writes `vehicle_auto_center = auto`; the editor
        // used to reject the whole file over that one line.
        let b = parse("vehicle_auto_center = auto\n").unwrap();
        assert!(b.vehicle_auto_center);
        let text = format_ini(&b);
        assert!(text.contains("vehicle_auto_center = auto"), "{text}");
        assert!(parse(&text).unwrap().vehicle_auto_center);
        let off = parse("vehicle_auto_center = 0\n").unwrap();
        assert!(!off.vehicle_auto_center);
        assert!(format_ini(&off).contains("vehicle_auto_center = 0"));
        assert!(parse("vehicle_auto_center = banana\n").is_err());
    }

}
