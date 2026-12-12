//! The launcher updates itself from its own GitHub releases.
//!
//! Separate from [`crate::updater`], which installs LarpCeption itself: that one
//! reads the game's repository and swaps `bin\`; this one reads
//! `kaazyxx/LarpCeption-Launcher`, downloads `larp-launcher.exe`, checks it
//! against the digest GitHub publishes, replaces the running executable and
//! restarts the launcher.

use std::{
    fs,
    io::Write,
    path::PathBuf,
    process::Command,
    time::{Duration, SystemTime},
};

use anyhow::{Context, Result, ensure};
use serde::Serialize;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

pub const REPO: &str = "kaazyxx/LarpCeption-Launcher";
pub const CURRENT: &str = env!("CARGO_PKG_VERSION");
/// The asset every launcher release carries.
const ASSET: &str = "larp-launcher.exe";

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LauncherUpdate {
    pub current_version: String,
    /// Version in the newest release, without the `launcher-v` prefix.
    pub latest_version: String,
    pub update_available: bool,
    pub release_name: String,
    pub release_url: String,
    pub notes: String,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub asset_sha256: Option<String>,
    /// Why no update can be offered, when the release is unusable.
    pub problem: Option<String>,
}

#[derive(Debug, serde::Deserialize)]
struct GitHubRelease {
    tag_name: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    body: String,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Debug, serde::Deserialize)]
struct GitHubAsset {
    name: String,
    #[serde(default)]
    browser_download_url: String,
    #[serde(default)]
    size: u64,
    #[serde(default)]
    digest: Option<String>,
}

fn http_client(timeout: Duration) -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(timeout)
        .user_agent(format!("LarpCeption-Launcher/{CURRENT}"))
        .build()
        .context("Building the HTTP client")
}

/// Only GitHub's own hosts are ever downloaded from.
fn allowed_download_url(url: &str) -> bool {
    let Some(rest) = url.strip_prefix("https://") else {
        return false;
    };
    let host = rest.split('/').next().unwrap_or("");
    matches!(
        host,
        "api.github.com"
            | "github.com"
            | "objects.githubusercontent.com"
            | "release-assets.githubusercontent.com"
            | "uploads.github.com"
    )
}

/// `sha256:<hex>` as GitHub reports it, as the bare lowercase hex.
fn digest_hex(digest: Option<&str>) -> Option<String> {
    let hex = digest?.strip_prefix("sha256:")?;
    (hex.len() == 64 && hex.bytes().all(|b| b.is_ascii_hexdigit())).then(|| hex.to_ascii_lowercase())
}

fn version_of(tag: &str) -> String {
    let tag = tag.trim();
    let tag = tag
        .strip_prefix("launcher-")
        .or_else(|| tag.strip_prefix("launcher/"))
        .unwrap_or(tag);
    tag.trim_start_matches(['v', 'V']).to_owned()
}

/// `0.5.8` → `[0, 5, 8]`. Anything unparsable compares as zero, so a weird tag
/// can never make the launcher think it is behind.
fn version_parts(version: &str) -> Vec<u64> {
    version
        .split(['.', '-', '+'])
        .map(|part| part.parse::<u64>().unwrap_or(0))
        .collect()
}

pub fn is_newer(latest: &str, current: &str) -> bool {
    let mut a = version_parts(latest);
    let mut b = version_parts(current);
    let len = a.len().max(b.len());
    a.resize(len, 0);
    b.resize(len, 0);
    a > b
}

pub fn check() -> Result<LauncherUpdate> {
    let client = http_client(Duration::from_secs(20))?;
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let response = client
        .get(&url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28")
        .send()
        .with_context(|| format!("Asking GitHub for the latest {REPO} release"))?;
    ensure!(
        response.status().is_success(),
        "GitHub returned HTTP {} for the launcher release",
        response.status()
    );
    let body = response
        .text()
        .context("Reading the launcher release response")?;
    let release: GitHubRelease =
        serde_json::from_str(&body).context("Parsing the launcher release metadata")?;

    let latest = version_of(&release.tag_name);
    let asset = release
        .assets
        .iter()
        .find(|asset| asset.name.eq_ignore_ascii_case(ASSET));
    let sha256 = asset.and_then(|asset| digest_hex(asset.digest.as_deref()));
    let problem = if asset.is_none() {
        Some(format!("The newest launcher release has no {ASSET}"))
    } else if sha256.is_none() {
        Some("The newest launcher release does not say what its file should hash to".to_owned())
    } else {
        None
    };

    Ok(LauncherUpdate {
        current_version: CURRENT.to_owned(),
        update_available: problem.is_none() && is_newer(&latest, CURRENT),
        latest_version: latest,
        release_name: if release.name.trim().is_empty() {
            release.tag_name.clone()
        } else {
            release.name.clone()
        },
        release_url: if release.html_url.is_empty() {
            format!("https://github.com/{REPO}/releases/latest")
        } else {
            release.html_url
        },
        notes: release.body,
        asset_url: asset.map(|asset| asset.browser_download_url.clone()),
        asset_size: asset.map(|asset| asset.size),
        asset_sha256: sha256,
        problem,
    })
}

fn emit_progress(app: &AppHandle, stage: &str, message: &str, bytes: u64, total: Option<u64>) {
    let _ = app.emit(
        "launcher-update-progress",
        serde_json::json!({
            "stage": stage,
            "message": message,
            "bytes": bytes,
            "total": total,
        }),
    );
}

/// Downloads the new launcher, verifies it, puts it where the current one is
/// and starts it. The running process exits on success: the caller never
/// returns a value the UI could use.
pub fn install(app: &AppHandle) -> Result<()> {
    let info = check()?;
    ensure!(
        info.update_available,
        "The launcher is already on the newest version"
    );
    let url = info
        .asset_url
        .as_deref()
        .context("The launcher release has no executable to download")?;
    ensure!(
        allowed_download_url(url),
        "Refusing to download from an unknown host"
    );
    let expected = info
        .asset_sha256
        .as_deref()
        .context("The launcher release does not say what the file should hash to")?;

    emit_progress(app, "downloading", "Downloading the new launcher…", 0, info.asset_size);
    let client = http_client(Duration::from_secs(180))?;
    let response = client
        .get(url)
        .header("Accept", "application/octet-stream")
        .send()
        .with_context(|| format!("Downloading launcher {}", info.latest_version))?;
    ensure!(
        response.status().is_success(),
        "The launcher download returned HTTP {}",
        response.status()
    );
    let bytes = response.bytes().context("Reading the launcher download")?;

    if let Some(total) = info.asset_size {
        ensure!(
            bytes.len() as u64 == total,
            "The download is {} bytes, the release says {total}",
            bytes.len()
        );
    }
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let actual = format!("{:x}", hasher.finalize());
    ensure!(
        actual.eq_ignore_ascii_case(expected),
        "The downloaded launcher does not match the published SHA-256"
    );
    emit_progress(
        app,
        "installing",
        "Replacing the launcher…",
        bytes.len() as u64,
        info.asset_size,
    );

    let exe = std::env::current_exe().context("Finding the launcher executable")?;
    let staged = exe.with_extension("new");
    {
        let mut file = fs::File::create(&staged)
            .with_context(|| format!("Writing {}", staged.display()))?;
        file.write_all(&bytes)
            .with_context(|| format!("Writing {}", staged.display()))?;
        file.sync_all().ok();
    }

    // Windows lets a running executable be renamed, not overwritten: park it,
    // put the new one in its place, then start it. The parked copy is removed
    // by the next start (`clean_leftovers`).
    let stamp = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map_or(0, |d| d.as_secs());
    let parked = exe.with_extension(format!("old-{stamp}"));
    fs::rename(&exe, &parked).with_context(|| {
        format!(
            "Moving the current launcher aside — is {} in a folder this account can write?",
            exe.display()
        )
    })?;
    if let Err(error) = fs::rename(&staged, &exe) {
        // Put the working launcher back before giving up.
        let _ = fs::rename(&parked, &exe);
        let _ = fs::remove_file(&staged);
        return Err(error).with_context(|| format!("Installing the new launcher at {}", exe.display()));
    }

    emit_progress(app, "restarting", "Restarting the launcher…", bytes.len() as u64, info.asset_size);
    Command::new(&exe)
        .spawn()
        .with_context(|| format!("Starting {}", exe.display()))?;
    app.exit(0);
    Ok(())
}

/// Deletes the parked executables a previous update left beside the launcher.
pub fn clean_leftovers() {
    let Ok(exe) = std::env::current_exe() else {
        return;
    };
    let Some(dir) = exe.parent() else { return };
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path: PathBuf = entry.path();
        let name = path
            .file_name()
            .map(|name| name.to_string_lossy().to_ascii_lowercase())
            .unwrap_or_default();
        if name.starts_with("larp-launcher.old-") || name == "larp-launcher.new" {
            let _ = fs::remove_file(&path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tags_become_plain_versions() {
        assert_eq!(version_of("launcher-v0.5.8"), "0.5.8");
        assert_eq!(version_of("v0.5.8"), "0.5.8");
        assert_eq!(version_of("0.5.8"), "0.5.8");
    }

    #[test]
    fn newer_is_numeric_not_lexicographic() {
        assert!(is_newer("0.5.10", "0.5.9"));
        assert!(is_newer("0.6.0", "0.5.99"));
        assert!(is_newer("1.0", "0.9.9"));
        assert!(!is_newer("0.5.8", "0.5.8"));
        assert!(!is_newer("0.5.8", "0.5.9"));
        // A tag the launcher cannot parse must never look like an update.
        assert!(!is_newer("nightly", "0.5.8"));
    }

    #[test]
    fn only_github_hosts_are_downloaded_from() {
        assert!(allowed_download_url(
            "https://github.com/kaazyxx/LarpCeption-Launcher/releases/download/x/y.exe"
        ));
        assert!(!allowed_download_url("http://github.com/x"));
        assert!(!allowed_download_url("https://example.com/larp-launcher.exe"));
    }
}
