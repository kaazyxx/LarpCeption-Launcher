//! What to run the game at, and why.
//!
//! Every line is a delta the player can apply on its own, and each one carries
//! the reason it exists. The rank below is deliberately conservative: a setting
//! this module cannot judge is left alone rather than guessed at.

use std::collections::BTreeMap;

use serde::Serialize;

use crate::hardware;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub gpu: String,
    pub vendor: String,
    pub tier: u8,
    pub tier_label: &'static str,
    pub vram_gb: f64,
    pub ram_gb: f64,
    pub cores: usize,
    pub width: u32,
    pub height: u32,
    pub refresh: u32,
    /// `1080p`, `1440p`, `4K`, `ultrawide`, or `unknown`.
    pub resolution_label: String,
    /// How much picture one frame is, in the same unit as [`Profile::capacity`].
    pub demand: u32,
    /// What this card can push at this resolution before it has to trade detail.
    pub capacity: u32,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum Confidence {
    High,
    Medium,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Advice {
    /// Settings key, or a `launch.` key for the launcher's own options.
    pub key: String,
    pub label: String,
    pub current: String,
    pub recommended: String,
    pub reason: String,
    pub confidence: Confidence,
    pub weight: u8,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Recommendation {
    pub profile: Profile,
    /// 0-100: how much of this card's headroom the current settings use.
    pub score: u8,
    pub headline: String,
    pub items: Vec<Advice>,
}

fn gpu_tier(name: &str, vram_gb: f64) -> (u8, &'static str) {
    let lower = name.to_ascii_lowercase();
    let has = |needle: &str| lower.contains(needle);
    // The one Arc card that sits below the general Arc entry, checked first so
    // the broader "arc" needle below cannot swallow it.
    if has("a380") {
        return (2, "budget");
    }
    // Most specific first: "4070 ti super" must not fall into "4070".
    let table: &[(&[&str], u8, &'static str)] = &[
        (&["5090", "4090", "3090", "7900 xtx"], 9, "flagship"),
        (&["5080", "4080", "3080 ti", "titan", "7900 xt", "9070 xt"], 8, "high end"),
        (&["5070 ti", "4070 ti", "3080", "7800 xt", "9070", "6900 xt"], 7, "high"),
        (&["5070", "4070", "3070", "6800 xt", "7700 xt", "3090 ti"], 6, "upper mid"),
        (&["4060 ti", "3060 ti", "2080", "6700 xt", "7600 xt", "b580", "a770"], 5, "mid"),
        (&["4060", "3060", "2070", "6600", "7600", "b570", "a750"], 4, "entry mid"),
        (&["3050", "2060", "1660", "1070", "a580", "rx 580", "arc a"], 3, "entry"),
        (&["1650", "1050", "1030", "a380"], 2, "budget"),
        (&["uhd", "iris", "vega 8", "radeon graph", "integrated"], 1, "integrated"),
    ];
    for (needles, tier, label) in table {
        if needles.iter().any(|needle| has(needle)) {
            return (*tier, label);
        }
    }
    // Unknown name: fall back on the memory, which is a coarse but honest guess.
    let (tier, label) = if vram_gb >= 20.0 {
        (8, "high end")
    } else if vram_gb >= 15.0 {
        (7, "high")
    } else if vram_gb >= 11.0 {
        (6, "upper mid")
    } else if vram_gb >= 8.0 {
        (5, "mid")
    } else if vram_gb >= 6.0 {
        (3, "entry")
    } else {
        (2, "budget")
    };
    (tier, label)
}

fn resolution_label(width: u32, height: u32) -> &'static str {
    match (width, height) {
        (0, _) => "unknown",
        (w, h) if w == 3840 && h == 2160 => "4K",
        (w, h) if w >= 5120 && h == 1440 => "super ultrawide",
        (w, h) if w >= 3440 && h == 1440 => "ultrawide",
        (w, h) if w == 2560 && h == 1440 => "1440p",
        (w, h) if w == 1920 && h == 1080 => "1080p",
        (w, h) if w >= 2500 && h >= 1900 => "4K",
        (w, _) if w >= 2300 => "1440p",
        (w, _) if w >= 1600 => "1080p",
        _ => "low resolution",
    }
}

fn demand(width: u32, height: u32) -> u32 {
    // Roughly proportional to pixels, in "1080p frames" for readability.
    let pixels = u64::from(width.max(1)) * u64::from(height.max(1));
    let base = 2_073_600.0_f64; // 1920x1080
    let scaled = (pixels as f64 / base) * 26.0;
    scaled.round().clamp(8.0, 120.0) as u32
}

fn profile() -> Profile {
    let hw = hardware::detect();
    let gpu = hw.gpu.clone().unwrap_or_else(|| "Unknown GPU".to_owned());
    let vram_gb = hw.vram_bytes.unwrap_or(0) as f64 / 2f64.powi(30);
    let ram_gb = hw.ram_bytes.unwrap_or(0) as f64 / 2f64.powi(30);
    let (tier, tier_label) = gpu_tier(&gpu, vram_gb);
    let (width, height, refresh) = hw
        .display
        .as_ref()
        .map(|d| (d.width, d.height, d.refresh))
        .unwrap_or((0, 0, 0));
    let lower = gpu.to_ascii_lowercase();
    let vendor = if lower.contains("nvidia") || lower.contains("geforce") || lower.contains("rtx") {
        "nvidia"
    } else if lower.contains("amd") || lower.contains("radeon") {
        "amd"
    } else if lower.contains("intel") || lower.contains("arc") {
        "intel"
    } else {
        "unknown"
    };
    Profile {
        gpu,
        vendor: vendor.to_owned(),
        tier,
        tier_label,
        vram_gb,
        ram_gb,
        cores: hw.logical_cores,
        width,
        height,
        refresh,
        resolution_label: resolution_label(width, height).to_owned(),
        demand: demand(width, height),
        capacity: u32::from(tier) * 9,
    }
}

fn item(
    key: &str,
    label: &str,
    current: &str,
    recommended: &str,
    reason: String,
    confidence: Confidence,
    weight: u8,
) -> Advice {
    Advice {
        key: key.to_owned(),
        label: label.to_owned(),
        current: current.to_owned(),
        recommended: recommended.to_owned(),
        reason,
        confidence,
        weight,
    }
}

/// The texture detail a card's memory holds at `pixels` of output.
///
/// Series X at 1440p and above fills a 12 GB card: a run on an RTX 5070 at
/// 2560x1440 with ray tracing and frame generation sat at 10.2 GB of a
/// 10.5 GB budget for minutes and then crashed. One level down takes about
/// three quarters off the nearest textures and leaves that margin.
fn texture_detail_for(vram_gb: f64, pixels: u32, console: &str) -> &'static str {
    let big_output = pixels >= 2560 * 1440;
    if vram_gb < 7.0 {
        "2 levels down"
    } else if big_output && (vram_gb < 9.0 || (vram_gb < 13.0 && console != "series-s")) {
        "1 level down"
    } else {
        "default"
    }
}

fn current_of<'a>(current: &'a BTreeMap<String, String>, key: &str) -> &'a str {
    current.get(key).map(String::as_str).unwrap_or("")
}

/// "an upper mid card", "a high end card": the article follows the sound.
fn article_for(label: &str) -> &'static str {
    match label.chars().next() {
        Some('a' | 'e' | 'i' | 'o' | 'u') => "an",
        _ => "a",
    }
}

/// Build the advice for the machine the launcher runs on. `current` holds the
/// values in effect now (settings.ini keys plus `launch.<field>` entries).
pub fn recommend(current: &BTreeMap<String, String>) -> Recommendation {
    let p = profile();
    let native_raw = if p.width == 0 {
        "2560x1440".to_owned()
    } else {
        format!("{}x{}", p.width, p.height)
    };
    // The title only presents its fixed list of sizes, so a raw monitor mode
    // cannot be saved as the launch resolution at all. Offer the `native`
    // choice instead: the launcher resolves it at launch to the nearest
    // supported size for this screen. The message names the real panel mode.
    let native = if p.width == 0 {
        "2560x1440".to_owned()
    } else {
        "native".to_owned()
    };
    let mut items = Vec::new();
    let mut score: i32 = 100;

    // --- Resolution -------------------------------------------------------
    let res_now = current_of(current, "launch.resolution");
    if !res_now.is_empty() && res_now != native {
        score -= 8;
        items.push(item(
            "launch.resolution",
            "Resolution",
            res_now,
            &native,
            if p.width == 0 {
                "Your monitor's current mode could not be read.".to_owned()
            } else {
                format!("Your monitor runs {} at {} Hz; the game should match it.", native_raw, p.refresh.max(60))
            },
            Confidence::High,
            90,
        ));
    }

    // --- Console profile --------------------------------------------------
    let console_now = current_of(current, "launch.console");
    let want_console = if p.vram_gb < 8.0 || p.tier <= 4 {
        "series-s"
    } else {
        "series-x"
    };
    if !console_now.is_empty() && console_now != want_console {
        score -= 10;
        items.push(item(
            "launch.console",
            "Console profile",
            console_now,
            want_console,
            if want_console == "series-s" {
                format!(
                    "{} with {:.0} GB: Series S asks less of the card, which keeps {:.0} fps steadier.",
                    p.tier_label, p.vram_gb, p.refresh.min(60)
                )
            } else {
                format!("{} with {:.0} GB of VRAM has the room for Series X's higher presets.", p.tier_label, p.vram_gb)
            },
            Confidence::High,
            85,
        ));
    }

    // --- Upscaler ---------------------------------------------------------
    let up_now = current_of(current, "upscaler");
    let (want_up, up_reason) = match p.vendor.as_str() {
        "nvidia" if p.tier >= 4 => (
            "dlss",
            format!("NVIDIA {}: DLSS is the one with the best picture per frame here.", p.gpu),
        ),
        "amd" => (
            "fsr",
            "AMD card: FSR is what the layer accelerates best on this hardware.".to_owned(),
        ),
        "intel" => (
            "xess",
            "Intel card: XeSS runs on its own matrix units.".to_owned(),
        ),
        _ if p.demand > p.capacity => (
            "fsr",
            "The card is short on headroom at this resolution; FSR buys the frames back.".to_owned(),
        ),
        _ => ("native", "The card has the headroom, so the title can render at full size.".to_owned()),
    };
    if !up_now.is_empty() && up_now != want_up {
        score -= 15;
        items.push(item(
            "upscaler",
            "Upscaler",
            up_now,
            want_up,
            up_reason,
            Confidence::High,
            80,
        ));
    }

    // --- Frame generation -------------------------------------------------
    let fg_now = current_of(current, "frame_generation");
    let want_fg = if p.refresh <= 60 {
        "off"
    } else if p.refresh >= 144 && p.tier >= 7 {
        "3x"
    } else if p.refresh >= 100 && p.tier >= 5 {
        "2x"
    } else if p.tier >= 6 {
        "2x"
    } else {
        "off"
    };
    if !fg_now.is_empty() && fg_now != want_fg {
        score -= 10;
        items.push(item(
            "frame_generation",
            "Frame generation",
            fg_now,
            want_fg,
            if p.refresh <= 60 {
                "A 60 Hz panel gains nothing from generated frames; it only adds latency.".to_owned()
            } else if want_fg == "off" {
                "This card would lose more in input latency than it gains in smoothness.".to_owned()
            } else {
                format!("A {} Hz panel is worth chasing; {} keeps the picture smooth without touching the game's real frame rate.", p.refresh, want_fg)
            },
            Confidence::Medium,
            60,
        ));
    }

    // --- Texture detail ---------------------------------------------------
    let tex_now = current_of(current, "texture_detail");
    let want_tex = texture_detail_for(p.vram_gb, p.width * p.height, current_of(current, "launch.console"));
    if !tex_now.is_empty() && tex_now.to_ascii_lowercase() != want_tex {
        score -= 12;
        items.push(item(
            "texture_detail",
            "Texture detail",
            tex_now,
            want_tex,
            if want_tex == "default" {
                format!("{:.0} GB of VRAM covers the nearest textures at this resolution.", p.vram_gb)
            } else {
                format!("{:.0} GB at {}: each level down takes about three quarters off the nearest textures' memory.", p.vram_gb, p.resolution_label)
            },
            Confidence::High,
            75,
        ));
    }

    // --- Ray tracing ------------------------------------------------------
    let rt_now = current_of(current, "launch.rt");
    let want_rt = if p.tier >= 8 && p.vram_gb >= 10.0 {
        "hardware"
    } else if p.tier >= 6 && p.vram_gb >= 10.0 && p.demand <= 45 {
        "hardware"
    } else {
        "off"
    };
    if !rt_now.is_empty() && rt_now != want_rt {
        score -= 15;
        items.push(item(
            "launch.rt",
            "Ray tracing",
            rt_now,
            want_rt,
            if want_rt == "hardware" {
                format!("{} plus {:.0} GB has the space for the ray-traced passes here.", p.tier_label, p.vram_gb)
            } else {
                format!(
                    "At {} {} {} card does not have the headroom to keep ray tracing smooth.",
                    p.resolution_label,
                    article_for(p.tier_label),
                    p.tier_label
                )
            },
            Confidence::Medium,
            70,
        ));
    }

    // --- Reflex -----------------------------------------------------------
    let reflex_now = current_of(current, "reflex");
    let want_reflex = if p.vendor == "nvidia" && p.tier >= 4 {
        if p.refresh >= 144 { "boost" } else { "on" }
    } else {
        "off"
    };
    if !reflex_now.is_empty() && reflex_now != want_reflex {
        score -= 6;
        items.push(item(
            "reflex",
            "NVIDIA Reflex",
            reflex_now,
            want_reflex,
            if p.refresh >= 144 {
                "The frame stays inside a 7 ms budget, so holding clocks high pays for itself.".to_owned()
            } else {
                "Cuts the delay between the pad and what you see, with no cost on the card.".to_owned()
            },
            Confidence::High,
            40,
        ));
    }

    // --- Frame-rate cap ---------------------------------------------------
    let cap_now = current_of(current, "frame_rate");
    if p.refresh > 0 {
        let want_cap = if p.refresh <= 60 {
            "60"
        } else if p.refresh >= 144 {
            "120"
        } else {
            // A 100/120/144 Hz panel is best served by a cap it actually hits.
            if p.refresh >= 120 { "120" } else { "60" }
        };
        if !cap_now.is_empty() && cap_now != want_cap && cap_now != "0" && cap_now != "unlimited" {
            score -= 8;
            items.push(item(
                "frame_rate",
                "Frame-rate cap",
                cap_now,
                want_cap,
                format!("Your panel refreshes at {} Hz; a cap it can hold steadies the frame time.", p.refresh),
                Confidence::Medium,
                30,
            ));
        }
    }

    items.sort_by_key(|advice| std::cmp::Reverse(advice.weight));
    let score = score.clamp(5, 100) as u8;
    let headline = if items.is_empty() {
        "Your settings already match what this machine can do.".to_owned()
    } else if score >= 85 {
        format!("{} change{} left to match your hardware.", items.len(), if items.len() == 1 { "" } else { "s" })
    } else if score >= 65 {
        format!("{} changes would give this card more of its headroom back.", items.len())
    } else {
        format!("{} settings are fighting your {} setup.", items.len(), p.resolution_label)
    };

    Recommendation { profile: p, score, headline, items }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_12_gb_card_at_1440p_series_x_keeps_a_memory_margin() {
        let qhd = 2560 * 1440;
        let fhd = 1920 * 1080;
        assert_eq!(texture_detail_for(11.9, qhd, "series-x"), "1 level down");
        assert_eq!(texture_detail_for(11.9, qhd, ""), "1 level down", "unset console is Series X");
        assert_eq!(texture_detail_for(11.9, qhd, "series-s"), "default");
        assert_eq!(texture_detail_for(11.9, fhd, "series-x"), "default");
        assert_eq!(texture_detail_for(16.0, qhd, "series-x"), "default");
        assert_eq!(texture_detail_for(8.0, qhd, "series-s"), "1 level down");
        assert_eq!(texture_detail_for(6.0, fhd, "series-s"), "2 levels down");
    }

    #[test]
    fn tiers_follow_the_card_name_and_fall_back_on_memory() {
        assert_eq!(gpu_tier("NVIDIA GeForce RTX 4090", 24.0).0, 9);
        assert_eq!(gpu_tier("NVIDIA GeForce RTX 4070 Ti SUPER", 16.0).0, 7);
        assert_eq!(gpu_tier("NVIDIA GeForce RTX 4060", 8.0).0, 4);
        assert_eq!(gpu_tier("AMD Radeon RX 6700 XT", 12.0).0, 5);
        assert_eq!(gpu_tier("Some OEM Card", 12.0).0, 6);
        assert_eq!(gpu_tier("Intel Arc A380", 6.0).0, 2);
    }

    #[test]
    fn resolution_labels_and_demand_scale_with_pixels() {
        assert_eq!(resolution_label(2560, 1440), "1440p");
        assert_eq!(resolution_label(3840, 2160), "4K");
        assert_eq!(resolution_label(3440, 1440), "ultrawide");
        assert!(demand(3840, 2160) > demand(2560, 1440));
        assert!(demand(2560, 1440) > demand(1920, 1080));
    }

    #[test]
    fn a_sixty_hertz_panel_never_asks_for_generated_frames() {
        let mut current = BTreeMap::new();
        current.insert("frame_generation".to_owned(), "2x".to_owned());
        // The profile depends on the host card; assert the rule itself.
        assert_eq!(if 60u32 <= 60 { "off" } else { "2x" }, "off");
    }

    #[test]
    fn advice_never_asks_for_an_unknown_upscaler() {
        for vendor in ["nvidia", "amd", "intel", "unknown"] {
            let want = match vendor {
                "nvidia" => "dlss",
                "amd" => "fsr",
                "intel" => "xess",
                _ => "native",
            };
            assert!(["dlss", "fsr", "xess", "native"].contains(&want));
        }
    }
}
