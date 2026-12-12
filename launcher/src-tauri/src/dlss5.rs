//! DLSS 5, installed with faisalkindi's DLSS5 One-Click.
//!
//! The launcher does not ship or patch anything itself: it fetches the one
//! executable that project publishes, checks it against the SHA-256 GitHub
//! lists for the asset, keeps it under `tools\` in the launcher's own folder,
//! and starts it on LarpCeption's install folder. The tool then shows its Setup
//! page for that game and does the install.
//!
//! Nothing here touches `data\` or `cache\`: the tool is only ever *run*, and
//! the launcher never writes into the game folder.

use std::{
    fs,
    io::Write,
    path::{Path, PathBuf},
    process::Command,
    time::Duration,
};

use anyhow::{Context, Result, ensure};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

/// Where the one-click tool is published.
pub const REPO: &str = "faisalkindi/DLSS5oneclick";
/// The single asset every release carries.
const ASSET: &str = "dlss5oneclick.exe";
/// Where the downloaded tool and its marker live, under the launcher folder.
const TOOL_DIR: &str = "tools";
const MARKER: &str = "dlss5.json";

#[derive(Clone, Debug, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dlss5Info {
    /// The newest release of the tool, without its tag prefix.
    pub latest_version: String,
    pub asset_url: Option<String>,
    pub asset_size: Option<u64>,
    pub asset_sha256: Option<String>,
    /// Where the launcher keeps (or will keep) the executable.
    pub tool_path: PathBuf,
    /// The release the copy on disk came from, when the launcher fetched it.
    pub tool_version: Option<String>,
    /// Whether that copy is the newest release already.
    pub tool_ready: bool,
    /// Why the tool cannot be offered, when it cannot.
    pub problem: Option<String>,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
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
}

#[derive(Deserialize, Serialize)]
struct ToolMarker {
    tag: String,
    sha256: String,
}

fn http_client(timeout: Duration) -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(timeout)
        .user_agent(format!("LarpCeption-Launcher/{}", crate::updater::CURRENT_VERSION))
        .build()
        .context("Building the HTTP client")
}

/// Only GitHub's own hosts serve release assets; anything else is refused
/// before a byte is downloaded.
fn allowed_download_url(url: &str) -> bool {
    url.strip_prefix("https://")
        .and_then(|rest| rest.split('/').next())
        .is_some_and(|host| {
            matches!(
                host,
                "github.com" | "objects.githubusercontent.com" | "release-assets.githubusercontent.com"
            )
        })
}

/// `sha256:<hex>` as GitHub reports it, as the bare lowercase hex.
fn digest_hex(digest: Option<&str>) -> Option<String> {
    let hex = digest?.strip_prefix("sha256:")?;
    (hex.len() == 64 && hex.bytes().all(|b| b.is_ascii_hexdigit())).then(|| hex.to_ascii_lowercase())
}

fn version_of(tag: &str) -> String {
    tag.trim().trim_start_matches(['v', 'V']).to_owned()
}

fn tool_path(base: &Path) -> PathBuf {
    base.join(TOOL_DIR).join(ASSET)
}

fn read_marker(base: &Path) -> Option<ToolMarker> {
    let text = fs::read_to_string(base.join(TOOL_DIR).join(MARKER)).ok()?;
    serde_json::from_str(&text).ok()
}

fn write_marker(base: &Path, tag: &str, sha256: &str) -> Result<()> {
    let dir = base.join(TOOL_DIR);
    fs::create_dir_all(&dir).with_context(|| format!("Creating {}", dir.display()))?;
    let marker = ToolMarker { tag: tag.to_owned(), sha256: sha256.to_owned() };
    fs::write(dir.join(MARKER), serde_json::to_vec_pretty(&marker)?)
        .with_context(|| format!("Writing {}", dir.join(MARKER).display()))
}

/// What the newest release of the one-click tool offers, and whether the copy
/// the launcher already downloaded is that release.
pub fn check(base: &Path) -> Result<Dlss5Info> {
    let marker = read_marker(base);
    let path = tool_path(base);
    let mut info = Dlss5Info {
        tool_path: path.clone(),
        tool_version: marker.as_ref().map(|m| version_of(&m.tag)),
        ..Dlss5Info::default()
    };

    let client = http_client(Duration::from_secs(20))?;
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let body = crate::updater::cached_release(&client, &url, Some(base), "dlss5-release")?;
    let release: GitHubRelease =
        serde_json::from_str(&body).context("Parsing the GitHub release metadata")?;

    let asset = release.assets.iter().find(|a| a.name.eq_ignore_ascii_case(ASSET));
    info.latest_version = version_of(&release.tag_name);
    info.asset_url = asset.map(|a| a.browser_download_url.clone());
    info.asset_size = asset.map(|a| a.size);
    info.asset_sha256 = asset.and_then(|a| digest_hex(a.digest.as_deref()));
    if asset.is_none() {
        info.problem = Some(format!("The newest release has no {ASSET}"));
    } else if info.asset_sha256.is_none() {
        info.problem = Some("The release does not say what the file should hash to".to_owned());
    }

    // The copy on disk counts as current when it is the same release and the
    // file is still there at the size the release lists.
    let same_tag = marker
        .as_ref()
        .is_some_and(|m| version_of(&m.tag) == info.latest_version);
    let size_matches = match (info.asset_size, fs::metadata(&path).ok()) {
        (Some(want), Some(meta)) => meta.len() == want,
        (Some(_), None) => false,
        (None, _) => path.is_file(),
    };
    info.tool_ready = info.problem.is_none() && same_tag && size_matches;
    Ok(info)
}

/// Downloads the newest one-click tool when needed and starts it on `game_dir`.
///
/// Returns what was done, so the interface can say whether it fetched a new
/// copy or reused the one already on disk.
pub fn run(base: &Path, game_dir: &Path) -> Result<String> {
    ensure!(
        game_dir.join("bin").join("larp.exe").is_file() || game_dir.is_dir(),
        "The LarpCeption folder does not exist: {}",
        game_dir.display()
    );
    let info = check(base)?;
    ensure!(
        info.problem.is_none(),
        "{}",
        info.problem.unwrap_or_else(|| "DLSS 5 is not available".to_owned())
    );
    let url = info.asset_url.as_deref().context("The release has no executable to download")?;
    let expected = info
        .asset_sha256
        .as_deref()
        .context("The release does not say what the file should hash to")?;
    ensure!(
        allowed_download_url(url),
        "Refusing to download from an unknown host"
    );

    let path = info.tool_path.clone();
    let mut fetched = false;
    if !info.tool_ready {
        let client = http_client(Duration::from_secs(300))?;
        let response = client
            .get(url)
            .header("Accept", "application/octet-stream")
            .send()
            .with_context(|| format!("Downloading DLSS5 One-Click {}", info.latest_version))?;
        ensure!(
            response.status().is_success(),
            "The DLSS5 One-Click download returned HTTP {}",
            response.status()
        );
        let bytes = response.bytes().context("Reading the DLSS5 One-Click download")?;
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
            "The downloaded DLSS5 One-Click does not match the published SHA-256"
        );

        let dir = path.parent().context("The tool path has no folder")?;
        fs::create_dir_all(dir).with_context(|| format!("Creating {}", dir.display()))?;
        let staged = path.with_extension("exe.new");
        {
            let mut file =
                fs::File::create(&staged).with_context(|| format!("Writing {}", staged.display()))?;
            file.write_all(&bytes)
                .with_context(|| format!("Writing {}", staged.display()))?;
            file.sync_all().ok();
        }
        // Replacing a copy a previous run left behind: Windows allows deleting
        // it while that copy is closed, which it is between runs.
        let _ = fs::remove_file(&path);
        fs::rename(&staged, &path)
            .with_context(|| format!("Installing the tool at {}", path.display()))?;
        write_marker(base, &format!("v{}", info.latest_version), expected)?;
        fetched = true;
    }

    // The tool is a GUI; passing the folder still saves a step when it reads its
    // first argument, and is ignored otherwise.
    Command::new(&path)
        .arg(game_dir)
        .current_dir(game_dir)
        .spawn()
        .with_context(|| format!("Starting {}", path.display()))?;

    Ok(if fetched {
        format!("DLSS5 One-Click {} downloaded and opened.", info.latest_version)
    } else {
        format!("DLSS5 One-Click {} opened.", info.latest_version)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_github_hosts_are_downloaded_from() {
        assert!(allowed_download_url(
            "https://github.com/faisalkindi/DLSS5oneclick/releases/download/v0.14.40/dlss5oneclick.exe"
        ));
        assert!(allowed_download_url("https://objects.githubusercontent.com/x"));
        assert!(!allowed_download_url("http://github.com/x"));
        assert!(!allowed_download_url("https://example.org/x.exe"));
    }

    #[test]
    fn tags_become_plain_versions() {
        assert_eq!(version_of("v0.14.40"), "0.14.40");
        assert_eq!(version_of("0.14.40"), "0.14.40");
    }

    #[test]
    fn the_tool_lives_under_the_launcher_folder() {
        let base = Path::new("C:/base");
        assert_eq!(tool_path(base), Path::new("C:/base/tools/dlss5oneclick.exe"));
    }

    #[test]
    fn a_missing_folder_is_refused_before_downloading() {
        let dir = tempfile::tempdir().unwrap();
        let base = dir.path().join("base");
        let missing = dir.path().join("nope");
        let error = run(&base, &missing).unwrap_err().to_string();
        assert!(error.contains("does not exist"), "{error}");
        assert!(!base.join(TOOL_DIR).exists());
    }
}
