//! LarpCeption's installer: which build of LarpCeption this PC needs, and
//! fetching it from the project's GitHub releases, verified against the
//! SHA-256 GitHub publishes for the asset.
//!
//! The release holds three zips, all the whole `LarpCeption/` folder:
//!
//! | asset | runs on |
//! |---|---|
//! | `LarpCeption-intel.zip` | Intel 11th Gen (Rocket Lake) and newer |
//! | `LarpCeption-amd-zen3.zip` | AMD Zen 3 (Ryzen 5000 / 5000X3D) |
//! | `LarpCeption-amd-zen4.zip` | AMD Zen 4 / Zen 5 (Ryzen 7000 / 9000, AVX-512) |
//!
//! None has a `SHA256SUMS.txt`; the expected digest is the one GitHub's
//! release API reports for the asset (`digest: sha256:…`), which is what the
//! download is checked against.
//!
//! The download is never extracted over a folder that holds saves: it goes
//! to a folder of its own, and `data\` is left alone wherever it is found.

use std::fs::{self, File};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

use anyhow::{Context, Result, bail, ensure};
use reqwest::blocking::Client;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::AppHandle;
use tauri::Emitter;
use tempfile::NamedTempFile;
use zip::ZipArchive;

use crate::config::Config;

/// Where LarpCeption's releases are published.
pub const REPO: &str = "codyrainy-bit/LarpCeption";
/// The release's three builds, by asset name.
pub const ASSET_INTEL: &str = "LarpCeption-intel.zip";
pub const ASSET_AMD_ZEN3: &str = "LarpCeption-amd-zen3.zip";
pub const ASSET_AMD_ZEN4: &str = "LarpCeption-amd-zen4.zip";
pub const ASSET_AVX2: &str = "LarpCeption-avx2.zip";
/// The launcher's own version (the release's version is LarpCeption's).
pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

/// A release zip is about 165 MB; refuse anything far above that.
const MAX_RELEASE_ZIP: u64 = 512 * 1024 * 1024;
/// No single extracted file may be larger than this.
const MAX_RELEASE_MEMBER: u64 = 512 * 1024 * 1024;
/// The folder every release zip wraps its files in.
const PACKAGE_ROOT: &str = "LarpCeption";

/// The build this PC needs.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Build {
    /// Intel Rocket Lake (11th Gen) and newer.
    Intel,
    /// AMD Zen 3 (Ryzen 5000).
    AmdZen3,
    /// AMD Zen 4 / Zen 5 (Ryzen 7000 / 9000, AVX-512).
    AmdZen4,
    /// Any AVX2 CPU (Intel Haswell+, AMD Zen 1+): the most compatible one,
    /// for AMD Zen 1 / Zen 2 (no VAES) and any other vendor.
    Avx2,
}

impl Build {
    pub fn asset(self) -> &'static str {
        match self {
            Build::Intel => ASSET_INTEL,
            Build::AmdZen3 => ASSET_AMD_ZEN3,
            Build::AmdZen4 => ASSET_AMD_ZEN4,
            Build::Avx2 => ASSET_AVX2,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Build::Intel => "Intel 11th Gen+ (Rocket Lake and newer)",
            Build::AmdZen3 => "AMD Zen 3 (Ryzen 5000)",
            Build::AmdZen4 => "AMD Zen 4 / Zen 5 (Ryzen 7000 / 9000)",
            Build::Avx2 => "Any AVX2 CPU (most compatible)",
        }
    }

    /// The build for a CPU: AMD with AVX-512 is Zen 4 / Zen 5; AMD with VAES
    /// is Zen 3 (the Zen 3 build is compiled for it, and Ryzen 1000-3000 and
    /// the Zen 2 APUs lack it); any other AMD part, and any vendor that is
    /// neither, the plain AVX2 build. Intel takes the Intel build, which v2
    /// made plain x86-64-v3 (safe on every AVX2 Intel).
    pub fn for_cpu(brand: &str, avx512: bool, vaes: bool) -> Build {
        let lower = brand.to_ascii_lowercase();
        if lower.contains("amd") {
            if avx512 {
                Build::AmdZen4
            } else if vaes {
                Build::AmdZen3
            } else {
                Build::Avx2
            }
        } else if lower.contains("intel") {
            Build::Intel
        } else {
            Build::Avx2
        }
    }
}

/// What this PC needs and whether a release is there.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    /// The launcher's version.
    pub current_version: String,
    /// The release's version (its tag).
    pub latest_version: String,
    /// Whether a release with a verified build for this PC exists.
    pub update_available: bool,
    pub release_name: String,
    pub release_url: String,
    pub notes: String,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    /// The SHA-256 GitHub publishes for the asset.
    pub asset_sha256: Option<String>,
    /// Which build this PC needs.
    pub build: Build,
    pub build_label: String,
    pub cpu: String,
    /// The release already on disk, when the launcher can tell (`v2` for an
    /// install that predates the marker, the release tag afterwards).
    pub installed_version: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgress {
    pub stage: String,
    pub message: String,
    pub bytes: u64,
    pub total: Option<u64>,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    body: String,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
    #[serde(default)]
    size: u64,
    #[serde(default)]
    digest: Option<String>,
    /// GitHub rewrites this when an asset is re-uploaded under the same tag.
    #[serde(default)]
    updated_at: Option<String>,
}

fn emit_progress(app: &AppHandle, stage: &str, message: impl Into<String>, bytes: u64, total: Option<u64>) {
    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: stage.to_owned(),
            message: message.into(),
            bytes,
            total,
        },
    );
}

fn http_client(timeout: Duration) -> Result<Client> {
    Client::builder()
        .timeout(timeout)
        .user_agent(format!("LarpCeption-Launcher/{CURRENT_VERSION}"))
        .build()
        .context("Building the HTTP client")
}

/// Only GitHub's own hosts are downloaded from.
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

/// `sha256:<hex>` as GitHub reports it, as the bare hex.
fn digest_hex(digest: Option<&str>) -> Option<String> {
    let hex = digest?.strip_prefix("sha256:")?;
    (hex.len() == 64 && hex.bytes().all(|b| b.is_ascii_hexdigit())).then(|| hex.to_ascii_lowercase())
}

/// Written beside `bin\` when the launcher installs a release itself, so the
/// next check knows that release is already on disk.
pub const RELEASE_MARKER: &str = ".larp-release.json";

/// What the install folder already holds.
#[derive(Clone, Debug, PartialEq, Eq)]
struct Installed {
    tag: String,
    /// The archive digest, when the launcher installed it itself.
    digest: Option<String>,
    /// When the files were written, in Unix seconds. Used to spot a release
    /// re-uploaded under the same tag after a manual install.
    seen: Option<u64>,
}

fn modified_secs(path: &Path) -> Option<u64> {
    fs::metadata(path)
        .ok()?
        .modified()
        .ok()?
        .duration_since(std::time::UNIX_EPOCH)
        .ok()
        .map(|elapsed| elapsed.as_secs())
}

/// The release on disk: its tag, the archive digest when the launcher
/// installed it, and when it landed. `None` when the folder is not a
/// LarpCeption install.
fn installed_release(root: &Path) -> Option<Installed> {
    let marker = root.join(RELEASE_MARKER);
    if let Ok(text) = fs::read_to_string(&marker) {
        if let Ok(value) = serde_json::from_str::<serde_json::Value>(&text) {
            if let Some(tag) = value.get("tag").and_then(|tag| tag.as_str()) {
                let sha = value
                    .get("sha256")
                    .and_then(|sha| sha.as_str())
                    .map(str::to_owned);
                return Some(Installed {
                    tag: tag.to_owned(),
                    digest: sha,
                    seen: modified_secs(&marker),
                });
            }
        }
    }
    // Installs made by hand, or before the marker existed, still carry the
    // build's own BUILD.txt whose `Tag: v2` line names the release.
    let build_txt = root.join("BUILD.txt");
    let seen = modified_secs(&build_txt).or_else(|| modified_secs(&root.join("bin").join("larp.exe")));
    let text = fs::read_to_string(&build_txt).ok()?;
    let tag = text.lines().find_map(|line| {
        let (key, value) = line.split_once(':')?;
        key.trim()
            .eq_ignore_ascii_case("tag")
            .then(|| value.trim().to_owned())
            .filter(|tag| !tag.is_empty())
    })?;
    Some(Installed { tag, digest: None, seen })
}

fn normalized_tag(tag: &str) -> String {
    tag.trim().trim_start_matches(['v', 'V']).to_ascii_lowercase()
}

/// Whether the install on disk is of this release: the same archive digest,
/// or the same tag family (`v2` in BUILD.txt against the release's `v2-avx2`).
///
/// A matching tag is not proof the files are current: the same tag can be
/// re-uploaded with rebuilt assets. `up_to_date` pairs this with the asset's
/// upload time to tell a fresh download from a stale one.
fn same_release(installed: &Installed, latest: &str, latest_sha: Option<&str>) -> bool {
    if let (Some(have), Some(want)) = (installed.digest.as_deref(), latest_sha) {
        return have.eq_ignore_ascii_case(want);
    }
    let have = normalized_tag(&installed.tag);
    let want = normalized_tag(latest);
    have == want || want.starts_with(&format!("{have}-")) || have.starts_with(&format!("{want}-"))
}

/// `2026-12-12T20:17:43Z` as Unix seconds.
///
/// GitHub always sends this shape in the release API; anything else returns
/// `None` instead of a guessed date.
fn parse_utc(text: &str) -> Option<u64> {
    let bytes = text.as_bytes();
    if bytes.len() < 20 || bytes[4] != b'-' || bytes[7] != b'-' || bytes[10] != b'T' {
        return None;
    }
    let year: i64 = text.get(0..4)?.parse().ok()?;
    let month: u32 = text.get(5..7)?.parse().ok()?;
    let day: u32 = text.get(8..10)?.parse().ok()?;
    let hour: u64 = text.get(11..13)?.parse().ok()?;
    let minute: u64 = text.get(14..16)?.parse().ok()?;
    let second: u64 = text.get(17..19)?.parse().ok()?;
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) || hour > 23 || minute > 59 || second > 60 {
        return None;
    }
    // Days from civil (Howard Hinnant's algorithm), then the time of day.
    let y = if month <= 2 { year - 1 } else { year };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (month as i64 + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day as i64 - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    Some((days * 86_400 + (hour * 3_600 + minute * 60 + second) as i64).max(0) as u64)
}

/// Whether the release offers nothing newer than what is on disk.
///
/// A launcher-stamped install is compared by archive digest. A hand install
/// has no digest, so its tag is all there is — but a tag can be re-uploaded
/// with new builds under the same name, so the asset's upload time has to be
/// older than the files for the install to count as current.
fn up_to_date(installed: Option<&Installed>, latest: &str, latest_sha: Option<&str>, asset_updated: Option<u64>) -> bool {
    let Some(have) = installed else {
        return false;
    };
    if !same_release(have, latest, latest_sha) {
        return false;
    }
    if have.digest.is_none() {
        if let (Some(seen), Some(release_seen)) = (have.seen, asset_updated) {
            if release_seen > seen {
                return false;
            }
        }
    }
    true
}

/// The latest-release JSON, kept under the launcher folder so the next check
/// can be conditional: GitHub does not count a `304 Not Modified` against the
/// rate limit, and the last good answer is still used when the limit is hit.
pub(crate) fn cached_release(
    client: &Client,
    url: &str,
    cache_dir: Option<&Path>,
    name: &str,
) -> Result<String> {
    let body_path = cache_dir.map(|dir| dir.join(format!("{name}.json")));
    let etag_path = cache_dir.map(|dir| dir.join(format!("{name}.etag")));
    let cached = body_path.as_ref().and_then(|path| fs::read_to_string(path).ok());
    let etag = etag_path.as_ref().and_then(|path| fs::read_to_string(path).ok());

    let mut request = client
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .header("X-GitHub-Api-Version", "2022-11-28");
    if let Some(etag) = etag.as_deref() {
        request = request.header("If-None-Match", etag.trim());
    }
    let response = request.send().with_context(|| format!("Asking GitHub for {url}"))?;
    let status = response.status();

    if status == reqwest::StatusCode::NOT_MODIFIED {
        if let Some(cached) = cached.as_deref() {
            return Ok(cached.to_owned());
        }
    }
    if !status.is_success() {
        // Rate limited, offline, or a transient server error: the last good
        // answer still beats refusing to say anything.
        if let Some(cached) = cached.as_deref() {
            return Ok(cached.to_owned());
        }
        if status == reqwest::StatusCode::FORBIDDEN
            && response.headers().get("x-ratelimit-remaining").and_then(|v| v.to_str().ok())
                == Some("0")
        {
            bail!("GitHub's rate limit is reached; try again in a few minutes.");
        }
        bail!("GitHub returned HTTP {status}");
    }

    let etag = response.headers().get("etag").and_then(|value| value.to_str().ok()).map(str::to_owned);
    let body = response.text().with_context(|| format!("Reading the {url} response"))?;
    if let (Some(dir), Some(body_path)) = (cache_dir, body_path.as_ref()) {
        let _ = fs::create_dir_all(dir);
        let _ = fs::write(body_path, &body);
        if let (Some(etag), Some(etag_path)) = (etag, etag_path.as_ref()) {
            let _ = fs::write(etag_path, etag);
        }
    }
    Ok(body)
}

/// What the latest release offers for this PC.
pub fn check(
    build: Build,
    cpu: &str,
    install_root: Option<&Path>,
    cache_dir: Option<&Path>,
) -> Result<UpdateInfo> {
    let client = http_client(Duration::from_secs(20))?;
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let body = cached_release(&client, &url, cache_dir, "game-release")?;
    let release: GitHubRelease =
        serde_json::from_str(&body).context("Parsing the GitHub release metadata")?;

    let wanted = build.asset();
    let asset = release.assets.iter().find(|a| a.name.eq_ignore_ascii_case(wanted));
    let latest_version = release.tag_name.trim().trim_start_matches(['v', 'V']).to_owned();
    // A release is usable when it has the build for this PC and says what it
    // should hash to; without the digest the download cannot be verified.
    let sha256 = asset.and_then(|a| digest_hex(a.digest.as_deref()));
    let asset_updated = asset
        .and_then(|a| a.updated_at.as_deref())
        .and_then(parse_utc);
    // The release is usable when it has this PC's build and the digest to
    // verify it. It is only *news* when that exact archive is not the one
    // already sitting in the install folder.
    let installed = install_root.and_then(installed_release);
    let up_to_date = up_to_date(installed.as_ref(), &latest_version, sha256.as_deref(), asset_updated);
    let update_available = asset.is_some() && sha256.is_some() && !up_to_date;

    Ok(UpdateInfo {
        current_version: CURRENT_VERSION.to_owned(),
        latest_version,
        update_available,
        release_name: if release.name.trim().is_empty() {
            release.tag_name
        } else {
            release.name
        },
        release_url: if release.html_url.is_empty() {
            format!("https://github.com/{REPO}/releases/latest")
        } else {
            release.html_url
        },
        notes: release.body,
        asset_url: asset.map(|a| a.browser_download_url.clone()),
        asset_size: asset.map(|a| a.size),
        asset_sha256: sha256,
        build,
        build_label: build.label().to_owned(),
        cpu: cpu.to_owned(),
        installed_version: installed.map(|installed| installed.tag),
    })
}

/// Downloads the release's build for this PC and checks it against the
/// SHA-256 GitHub publishes. Returns the archive, still compressed.
fn download_verified_zip(app: &AppHandle, client: &Client, info: &UpdateInfo) -> Result<NamedTempFile> {
    let asset_url = info
        .asset_url
        .as_deref()
        .with_context(|| format!("The release has no {}", info.build.asset()))?;
    ensure!(
        allowed_download_url(asset_url),
        "Refusing to download from an unknown host"
    );
    let expected = info
        .asset_sha256
        .as_deref()
        .context("The release does not say what the file should hash to")?;

    emit_progress(
        app,
        "downloading",
        format!("Downloading LarpCeption {} ({})…", info.latest_version, info.build.asset()),
        0,
        info.asset_size,
    );
    let mut response = client
        .get(asset_url)
        .send()
        .with_context(|| format!("Downloading {}", info.build.asset()))?;
    ensure!(
        response.status().is_success(),
        "The download returned HTTP {}",
        response.status()
    );
    let total = response.content_length().or(info.asset_size);
    ensure!(total.unwrap_or(0) <= MAX_RELEASE_ZIP, "The release file is larger than expected");

    let mut temp = NamedTempFile::new().context("Creating the download file")?;
    let mut hasher = Sha256::new();
    let mut downloaded = 0u64;
    let mut buffer = vec![0u8; 1 << 16];
    let mut last_emit = Instant::now();
    loop {
        let n = response.read(&mut buffer).context("Reading the download")?;
        if n == 0 {
            break;
        }
        downloaded += n as u64;
        ensure!(downloaded <= MAX_RELEASE_ZIP, "The download is larger than expected");
        hasher.update(&buffer[..n]);
        temp.write_all(&buffer[..n]).context("Writing the download")?;
        if last_emit.elapsed() >= Duration::from_millis(100) {
            emit_progress(
                app,
                "downloading",
                format!("Downloading LarpCeption {} ({})…", info.latest_version, info.build.asset()),
                downloaded,
                total,
            );
            last_emit = Instant::now();
        }
    }
    temp.flush().context("Flushing the download")?;
    temp.as_file_mut().seek(SeekFrom::Start(0))?;

    emit_progress(app, "verifying", "Verifying SHA-256…", downloaded, total);
    let actual = format!("{:x}", hasher.finalize());
    ensure!(
        actual.eq_ignore_ascii_case(expected),
        "SHA-256 mismatch for {}: expected {expected}, got {actual}",
        info.build.asset()
    );
    Ok(temp)
}

/// The folder the archive wraps its tree in, with its trailing slash: the
/// `LarpCeption/` prefix releases historically had, a single `LarpCeption-…/`
/// folder a re-zip may add, or an empty string for the flat v2 re-upload.
fn archive_prefix(names: &[String]) -> String {
    let normalized: Vec<String> = names.iter().map(|name| name.replace('\\', "/")).collect();
    let root = format!("{PACKAGE_ROOT}/");
    if normalized.iter().any(|name| name.starts_with(&root)) {
        return root;
    }
    let mut firsts = normalized.iter().filter_map(|name| name.split('/').next());
    let first = match firsts.next() {
        Some(first) => first,
        None => return String::new(),
    };
    let single_folder = normalized.iter().all(|name| name.split('/').next() == Some(first));
    let has_root_file = normalized.iter().any(|name| !name.contains('/'));
    if single_folder && !has_root_file {
        format!("{first}/")
    } else {
        String::new()
    }
}

/// The path a zip entry may be extracted to, under `root`: inside the archive's
/// wrapping folder when it has one, without `..`, and never anything under
/// `data/` (the saves) or `cache/` (the shaders already built).
fn allowed_entry(raw: &str, prefix: &str) -> Option<PathBuf> {
    let normalized = raw.replace('\\', "/");
    let rest = if prefix.is_empty() {
        normalized.as_str()
    } else {
        normalized.strip_prefix(prefix)?
    };
    if rest.is_empty() {
        return None;
    }
    let mut out = PathBuf::new();
    for part in rest.split('/') {
        if part.is_empty() || part == "." || part == ".." {
            return None;
        }
        out.push(part);
    }
    let first = out.components().next()?.as_os_str().to_string_lossy().to_ascii_lowercase();
    if first == "data" || first == "cache" {
        return None;
    }
    Some(out)
}

/// Extracts the archive into `root` (a folder of its own): every file of the
/// package except `data/` and `cache/`, which are never replaced. Returns how
/// many files were written.
fn extract_package(archive_file: File, root: &Path) -> Result<usize> {
    fs::create_dir_all(root).with_context(|| format!("Creating {}", root.display()))?;
    let mut archive = ZipArchive::new(archive_file).context("Opening the downloaded archive")?;
    let names: Vec<String> = (0..archive.len())
        .filter_map(|index| archive.by_index(index).ok().map(|entry| entry.name().to_owned()))
        .collect();
    let prefix = archive_prefix(&names);
    let mut written = 0usize;
    for index in 0..archive.len() {
        let mut entry = archive.by_index(index).context("Reading an archive entry")?;
        if entry.is_dir() {
            continue;
        }
        let Some(relative) = allowed_entry(entry.name(), &prefix) else {
            continue;
        };
        ensure!(
            entry.size() <= MAX_RELEASE_MEMBER,
            "An archive entry is larger than expected: {}",
            entry.name()
        );
        let dest = root.join(&relative);
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).with_context(|| format!("Creating {}", parent.display()))?;
        }
        let mut out = File::create(&dest).with_context(|| format!("Writing {}", dest.display()))?;
        std::io::copy(&mut entry, &mut out).with_context(|| format!("Writing {}", dest.display()))?;
        written += 1;
    }
    ensure!(written > 0, "The downloaded archive held none of LarpCeption's files");
    Ok(written)
}

/// The package's `larp.exe`, as extracted into `root`.
fn package_exe(root: &Path) -> PathBuf {
    root.join("bin").join("larp.exe")
}

/// Downloads LarpCeption for this PC, verifies it, extracts it into
/// `install_root` and points the launcher's configuration at it. Nothing
/// outside `install_root` and the launcher's own configuration is written.
pub fn install(app: &AppHandle, base: &Path, install_root: &Path, build: Build, cpu: &str) -> Result<UpdateInfo> {
    let info = check(build, cpu, None, Some(base))?;
    if !info.update_available {
        bail!(
            "GitHub has no verified {} build of LarpCeption in its latest release ({}).",
            build.asset(),
            info.latest_version
        );
    }
    let client = http_client(Duration::from_secs(600))?;
    let temp = download_verified_zip(app, &client, &info)?;

    emit_progress(
        app,
        "installing",
        format!("Installing LarpCeption {}…", info.latest_version),
        0,
        None,
    );
    let archive_file = temp.reopen().context("Reopening the downloaded archive")?;
    let written = extract_package(archive_file, install_root)?;
    drop(temp);

    let exe = package_exe(install_root);
    ensure!(
        exe.is_file(),
        "The archive did not hold bin\\larp.exe ({} files extracted into {})",
        written,
        install_root.display()
    );

    // Remember what was installed so the next check does not offer it again.
    let marker = serde_json::json!({
        "tag": info.latest_version,
        "asset": info.build.asset(),
        "sha256": info.asset_sha256,
    });
    fs::write(
        install_root.join(RELEASE_MARKER),
        serde_json::to_vec_pretty(&marker).context("Encoding the release marker")?,
    )
    .with_context(|| format!("Writing {}", install_root.join(RELEASE_MARKER).display()))?;

    let mut config = Config::load(base)?;
    config.paths.larp_exe = exe;
    config.save(base).context("Saving the launcher's configuration")?;

    emit_progress(
        app,
        "done",
        format!("LarpCeption {} installed ({} files).", info.latest_version, written),
        0,
        None,
    );
    Ok(info)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn installed(tag: &str, digest: Option<&str>, seen: Option<u64>) -> Installed {
        Installed {
            tag: tag.to_owned(),
            digest: digest.map(str::to_owned),
            seen,
        }
    }

    #[test]
    fn same_release_accepts_tag_prefix_and_digest() {
        let manual = installed("v2", None, None);
        assert!(same_release(&manual, "v2-avx2", None));
        assert!(!same_release(&manual, "v3-avx2", None));

        let stamped = installed("2-avx2", Some("abc"), None);
        assert!(same_release(&stamped, "9-other", Some("ABC")));
        assert!(!same_release(&stamped, "9-other", Some("def")));
        assert!(!same_release(&installed("3", None, None), "2-avx2", None));
    }

    #[test]
    fn a_republished_tag_is_news_until_its_files_land() {
        // A manual install from the first upload: its files predate the
        // rebuilt assets GitHub now lists under the same tag.
        let stale = installed("v2", None, Some(1_000));
        assert!(!up_to_date(Some(&stale), "2-avx2", Some("new"), Some(2_000)));
        // Same tag, but the release's assets are older than the install.
        let fresh = installed("v2-avx2", None, Some(3_000));
        assert!(up_to_date(Some(&fresh), "2-avx2", Some("new"), Some(2_000)));
        // A launcher-stamped install is trusted by digest, clocks aside.
        let stamped = installed("2-avx2", Some("new"), Some(1_000));
        assert!(up_to_date(Some(&stamped), "2-avx2", Some("new"), None));
        // Nothing installed is never current.
        assert!(!up_to_date(None, "2-avx2", Some("new"), Some(2_000)));
    }

    #[test]
    fn installed_release_prefers_the_marker_and_falls_back_to_build_txt() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(installed_release(dir.path()), None);

        std::fs::write(dir.path().join("BUILD.txt"), "LarpCeption v2\nTag: v2\nCommit: abc\n").unwrap();
        let manual = installed_release(dir.path()).unwrap();
        assert_eq!(manual.tag, "v2");
        assert_eq!(manual.digest, None);
        assert!(manual.seen.is_some());

        std::fs::write(
            dir.path().join(RELEASE_MARKER),
            r#"{"tag":"2-avx2","asset":"LarpCeption-intel.zip","sha256":"abc"}"#,
        )
        .unwrap();
        let marked = installed_release(dir.path()).unwrap();
        assert_eq!(marked.tag, "2-avx2");
        assert_eq!(marked.digest.as_deref(), Some("abc"));
    }

    #[test]
    fn build_follows_the_cpu_vendor_and_avx512() {
        assert_eq!(Build::for_cpu("AMD Ryzen 9 7950X", true, true), Build::AmdZen4);
        assert_eq!(Build::for_cpu("AMD Ryzen 5 5600", false, true), Build::AmdZen3);
        assert_eq!(Build::for_cpu("AMD Ryzen 7 5800X3D", false, true), Build::AmdZen3);
        assert_eq!(Build::for_cpu("AMD Ryzen 5 3600", false, false), Build::Avx2, "Zen 2 has no VAES");
        assert_eq!(Build::for_cpu("AMD Ryzen 7 1700", false, false), Build::Avx2);
        assert_eq!(Build::for_cpu("Intel(R) Core(TM) i7-12700KF", true, true), Build::Intel);
        assert_eq!(Build::for_cpu("Intel(R) Core(TM) i7-12700KF", false, true), Build::Intel);
        assert_eq!(Build::for_cpu("Intel(R) Core(TM) i7-9700K", false, false), Build::Intel);
        assert_eq!(Build::for_cpu("Hygon C86 3250", false, false), Build::Avx2);
        assert_eq!(Build::Avx2.asset(), "LarpCeption-avx2.zip");
        assert_eq!(Build::Intel.asset(), "LarpCeption-intel.zip");
        assert_eq!(Build::AmdZen3.asset(), "LarpCeption-amd-zen3.zip");
        assert_eq!(Build::AmdZen4.asset(), "LarpCeption-amd-zen4.zip");
    }

    #[test]
    fn digest_is_read_as_bare_hex() {
        let d = digest_hex(Some("sha256:d352f668e45611f515356766defc586f70f84dd36cd3429bd2015435eee83ef7"));
        assert_eq!(d.as_deref(), Some("d352f668e45611f515356766defc586f70f84dd36cd3429bd2015435eee83ef7"));
        assert_eq!(digest_hex(Some("sha512:00")), None);
        assert_eq!(digest_hex(Some("sha256:zz")), None);
        assert_eq!(digest_hex(None), None);
    }

    #[test]
    fn only_github_hosts_are_downloaded_from() {
        assert!(allowed_download_url("https://github.com/codyrainy-bit/LarpCeption/releases/download/v2-avx2/x.zip"));
        assert!(allowed_download_url("https://objects.githubusercontent.com/github-production-release-asset/x"));
        assert!(!allowed_download_url("http://github.com/x"));
        assert!(!allowed_download_url("https://example.org/x.zip"));
    }

    #[test]
    fn entries_stay_inside_the_package_and_never_touch_data_or_cache() {
        let prefixed = "LarpCeption/";
        assert_eq!(
            allowed_entry("LarpCeption/bin/larp.exe", prefixed),
            Some(PathBuf::from("bin").join("larp.exe"))
        );
        assert_eq!(
            allowed_entry("LarpCeption\\bin\\larp.exe", prefixed),
            Some(PathBuf::from("bin").join("larp.exe"))
        );
        assert_eq!(allowed_entry("LarpCeption/data/7952987A/saves/x", prefixed), None);
        assert_eq!(allowed_entry("LarpCeption/cache/shaders/x", prefixed), None);
        assert_eq!(allowed_entry("LarpCeption/../evil", prefixed), None);
        assert_eq!(allowed_entry("other/bin/larp.exe", prefixed), None);
        assert_eq!(allowed_entry("LarpCeption/", prefixed), None);
        // The v2 re-upload is flat: bin\larp.exe at the archive root.
        assert_eq!(
            allowed_entry("bin\\larp.exe", ""),
            Some(PathBuf::from("bin").join("larp.exe"))
        );
        assert_eq!(allowed_entry("data/7952987A/saves/x", ""), None);
    }

    #[test]
    fn the_archive_root_is_found_whether_prefixed_flat_or_wrapped() {
        let owned = |names: &[&str]| names.iter().map(|name| (*name).to_owned()).collect::<Vec<_>>();
        assert_eq!(archive_prefix(&owned(&["LarpCeption/", "LarpCeption/bin/larp.exe"])), "LarpCeption/");
        assert_eq!(archive_prefix(&owned(&["bin\\larp.exe", "BUILD.txt"])), "");
        assert_eq!(
            archive_prefix(&owned(&["LarpCeption-amd-zen4\\bin\\larp.exe", "LarpCeption-amd-zen4\\BUILD.txt"])),
            "LarpCeption-amd-zen4/"
        );
    }
}
