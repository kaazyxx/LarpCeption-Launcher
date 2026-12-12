//! `controls.ini` — the mouse & keyboard layout `larp.exe` actually reads.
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
    "horn",
    "radio_wheel",
    "headlights",
    // Puzzle drag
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

/// The stock PC layout: what the engine uses without a `controls.ini`.
pub fn modern_layout() -> BTreeMap<String, Vec<String>> {
    let mut keys: BTreeMap<String, Vec<String>> = ACTION_KEYS
        .iter()
        .map(|&action| (action.to_owned(), Vec::new()))
        .collect();
    for (action, list) in [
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
    ] {
        keys.insert(action.to_owned(), list.iter().map(|k| (*k).to_owned()).collect());
    }
    keys
}

/// The Classic PC layout: traditional action-game keys laid over the title's
/// Default pad scheme, plus the vehicle, puzzle-drag, and pilot-seat keys.
pub fn classic_layout() -> BTreeMap<String, Vec<String>> {
    let mut keys = modern_layout();
    for (action, list) in [
        ("melee", &["Mouse3", "B"][..]),
        ("map", &["V", "M"][..]),
        ("horn", &["G"][..]),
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
    ] {
        keys.insert(action.to_owned(), list.iter().map(|k| (*k).to_owned()).collect());
    }
    keys
}

pub fn preset_layout(profile: &str) -> BTreeMap<String, Vec<String>> {
    match profile {
        "classic" => classic_layout(),
        "azerty" => azerty_layout(),
        _ => modern_layout(),
    }
}

/// The stock layout on a French AZERTY keyboard: the same physical keys, so
/// forward stays under the same finger and the cap simply reads Z instead of W.
/// Windows reports the character a key types, so the engine needs Z here — a
/// file saying `W` would listen to the key printed W, in the bottom-left corner.
pub fn azerty_layout() -> BTreeMap<String, Vec<String>> {
    modern_layout()
        .into_iter()
        .map(|(action, keys)| {
            let swapped = keys.into_iter().map(|key| azerty_key(&key)).collect();
            (action, swapped)
        })
        .collect()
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
        Self {
            profile: "modern".to_owned(),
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
            keys: modern_layout(),
            extra: BTreeMap::new(),
        }
    }
}

/// `controls.ini` lives beside `larp.exe` unless the user pins a path.
pub fn resolve_path(bindings: &Path, larp_exe: &Path, base: &Path) -> PathBuf {
    if !bindings.as_os_str().is_empty() {
        return bindings.to_owned();
    }
    if let Some(dir) = larp_exe.parent() {
        return dir.join("controls.ini");
    }
    base.join("controls.ini")
}

fn parse_flag(input: &str) -> Option<bool> {
    match input.trim().to_ascii_lowercase().as_str() {
        "1" | "on" | "true" | "yes" => Some(true),
        "0" | "off" | "false" | "no" => Some(false),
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
                b.vehicle_auto_center = parse_flag(val).with_context(|| {
                    format!("controls.ini line {line_no}: invalid vehicle_auto_center")
                })?;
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
    "horn",
    "radio_wheel",
    "headlights",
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
    out.push_str(&format!(
        "vehicle_auto_center = {}\n",
        u8::from(b.vehicle_auto_center)
    ));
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

pub fn save(path: &Path, mut bindings: Bindings) -> Result<BindingsPayload> {
    // Keep any line this editor does not model from the file already there.
    if let Ok(existing) = fs::read_to_string(path)
        && let Ok(parsed) = parse(&existing)
    {
        for (key, value) in parsed.extra {
            bindings.extra.entry(key).or_insert(value);
        }
    }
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
        assert_eq!(azerty["reload"], vec!["R".to_owned()]);
        assert_eq!(azerty["jump"], vec!["SPACE".to_owned()]);
        // Aim sits where Z sits on QWERTY — the cap now reads W.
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
    fn default_is_the_stock_modern_layout() {
        let def = Bindings::default();
        assert_eq!(def.profile, "modern");
        assert_eq!(def.keys["move_up"], vec!["W".to_owned()]);
        assert_eq!(def.keys["jump"], vec!["SPACE".to_owned()]);
        assert_eq!(def.keys["enter_vehicle"], vec!["F".to_owned()]);
        assert_eq!(def.keys["shoot_key"], vec!["X".to_owned()]);
        assert_eq!(def.sensitivity, 1.0);
        assert!(!def.keyboard_driving);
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
}
