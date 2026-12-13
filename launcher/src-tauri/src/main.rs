#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod advice;
mod bindings;
mod config;
mod dlss5;
mod hardware;
mod pcsetup;
mod process;
mod runtimes;
mod selfupdate;
mod settings;
mod updater;

use std::{
    fs,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};

use anyhow::{Context, Result, ensure};
use config::{Config, LaunchOptions, validate_path};
use serde::Serialize;
use settings::Values;
use tauri::{AppHandle, Manager, State, WindowEvent, async_runtime};

#[derive(Clone)]
struct Launcher {
    base: PathBuf,
    operations: Arc<Mutex<()>>,
    settings_io: Arc<Mutex<()>>,
    runner: process::Runner,
}

type Reply<T> = std::result::Result<T, String>;

fn reply<T>(result: Result<T>) -> Reply<T> {
    result.map_err(|error| format!("{error:#}"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Bootstrap {
    app_version: String,
    config: Config,
    config_path: PathBuf,
    default_launch: LaunchOptions,
    definitions: Vec<settings::Definition>,
    notice: Option<String>,
}

#[tauri::command]
fn bootstrap(state: State<'_, Launcher>) -> Bootstrap {
    let (config, notice) = match Config::load(&state.base) {
        Ok(config) => (config, None),
        Err(error) => (Config::initial(&state.base), Some(format!("{error:#}"))),
    };
    Bootstrap {
        app_version: updater::CURRENT_VERSION.to_owned(),
        config,
        config_path: state.base.join("launcher-config.json"),
        default_launch: LaunchOptions::default(),
        definitions: settings::definitions(),
        notice,
    }
}

#[tauri::command]
fn hardware_info() -> hardware::Hardware {
    hardware::detect()
}

/// The optional launch variables the installed engine reads; `None` when no
/// engine is installed at that path yet.
#[tauri::command]
async fn engine_env_support(larp_exe: PathBuf) -> Option<Vec<String>> {
    tauri::async_runtime::spawn_blocking(move || process::engine_env_support(&larp_exe))
        .await
        .ok()
        .flatten()
}

#[tauri::command]
fn check_path(key: String, path: PathBuf) -> Reply<()> {
    reply(validate_path(&key, &path))
}

#[tauri::command]
fn save_config(state: State<'_, Launcher>, config: Config) -> Reply<()> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config.save(&state.base))
}

#[tauri::command]
fn load_settings(state: State<'_, Launcher>, data_dir: PathBuf) -> Reply<Values> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config::data_dir(&data_dir).and_then(|dir| settings::load(&dir)))
}

#[tauri::command]
fn save_settings(state: State<'_, Launcher>, data_dir: PathBuf, changes: Values) -> Reply<Values> {
    let _lock = state.settings_io.lock().unwrap();
    reply(config::data_dir(&data_dir).and_then(|dir| settings::save(&dir, &changes)))
}

#[tauri::command]
fn pc_recommendation(current: std::collections::BTreeMap<String, String>) -> advice::Recommendation {
    advice::recommend(&current)
}

#[tauri::command]
fn load_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    larp_exe: PathBuf,
    data_dir: PathBuf,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &larp_exe, &state.base);
    let mirrors = bindings::mirrors(&target, &larp_exe, &data_dir);
    // Materialize the layout the first time the editor opens it: a file that
    // only existed at a mirror, or none at all, is written to the canonical
    // path and to every mirror. Without this the engine keeps reading the old
    // file (a hand-written `entries=1` stub, typically) until the player
    // happens to change a key.
    reply(bindings::load_with_mirrors(&target, &mirrors).and_then(|payload| {
        if payload.exists {
            return Ok(payload);
        }
        bindings::save_mirrored(&target, payload.bindings, &mirrors)
    }))
}

#[tauri::command]
fn save_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    larp_exe: PathBuf,
    data_dir: PathBuf,
    bindings: bindings::Bindings,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &larp_exe, &state.base);
    let mirrors = bindings::mirrors(&target, &larp_exe, &data_dir);
    reply(bindings::save_mirrored(&target, bindings, &mirrors))
}

#[tauri::command]
fn reset_bindings(
    state: State<'_, Launcher>,
    bindings_path: PathBuf,
    larp_exe: PathBuf,
    data_dir: PathBuf,
) -> Reply<bindings::BindingsPayload> {
    let _lock = state.settings_io.lock().unwrap();
    let target = bindings::resolve_path(&bindings_path, &larp_exe, &state.base);
    let mirrors = bindings::mirrors(&target, &larp_exe, &data_dir);
    reply(bindings::save_mirrored(
        &target,
        bindings::Bindings::default(),
        &mirrors,
    ))
}

#[tauri::command]
fn start_process(
    app: AppHandle,
    state: State<'_, Launcher>,
    config: Config,
    kind: process::Kind,
    changes: Values,
) -> Reply<()> {
    let _operation = state
        .operations
        .try_lock()
        .map_err(|_| "Runtime installation is in progress".to_owned())?;
    let _settings = state.settings_io.lock().unwrap();
    reply(state.runner.start(app, &state.base, config, kind, changes))
}

#[tauri::command]
fn stop_process(state: State<'_, Launcher>) -> Reply<()> {
    reply(state.runner.stop())
}

#[tauri::command]
async fn runtime_status(larp_exe: PathBuf) -> Reply<Vec<runtimes::Status>> {
    async_runtime::spawn_blocking(move || {
        let root = process::runtime_dir(&larp_exe).ok();
        runtimes::list(root.as_deref())
    })
    .await
    .map_err(|error| error.to_string())
}

fn runtime_operation(
    state: &Launcher,
    exe: &Path,
    action: impl FnOnce(&Path) -> Result<()>,
) -> Result<Vec<runtimes::Status>> {
    let _operation = state
        .operations
        .try_lock()
        .map_err(|_| anyhow::anyhow!("An installation is already in progress"))?;
    ensure!(
        !state.runner.busy(),
        "Stop the current LARP operation before installing runtimes"
    );
    let root = process::runtime_dir(exe)?;
    action(&root)?;
    Ok(runtimes::list(Some(&root)))
}

#[tauri::command]
async fn install_runtimes(
    app: AppHandle,
    state: State<'_, Launcher>,
    larp_exe: PathBuf,
    id: Option<String>,
) -> Reply<Vec<runtimes::Status>> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply(runtime_operation(&state, &larp_exe, |root| {
            runtimes::install(&app, root, id.as_deref())
        }))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn import_runtime(
    app: AppHandle,
    state: State<'_, Launcher>,
    larp_exe: PathBuf,
    id: String,
    files: Vec<PathBuf>,
) -> Reply<Vec<runtimes::Status>> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply(runtime_operation(&state, &larp_exe, |root| {
            runtimes::import(&app, root, &id, &files)
        }))
    })
    .await
    .map_err(|error| error.to_string())?
}

/// The LarpCeption build this PC needs, from its processor.
fn recommended_build() -> (updater::Build, hardware::Cpu) {
    let cpu = hardware::cpu();
    (updater::Build::for_cpu(&cpu.brand, cpu.avx512, cpu.vaes), cpu)
}

#[tauri::command]
fn cpu_info() -> hardware::Cpu {
    hardware::cpu()
}

#[tauri::command]
async fn check_update(state: State<'_, Launcher>) -> Reply<updater::UpdateInfo> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let (build, cpu) = recommended_build();
            // The folder `bin\` sits in: where an installed release keeps its
            // BUILD.txt / release marker.
            let install_root = Config::load(&base)
                .ok()
                .and_then(|config| process::runtime_dir(&config.paths.larp_exe).ok())
                .and_then(|bin| bin.parent().map(Path::to_path_buf));
            updater::check(build, &cpu.brand, install_root.as_deref(), Some(&base))
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn check_launcher_update(state: State<'_, Launcher>) -> Reply<selfupdate::LauncherUpdate> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || reply(selfupdate::check(Some(&base))))
        .await
        .map_err(|error| error.to_string())?
}

/// Replaces the running launcher with the newest release and restarts it. On
/// success the process is gone before this returns.
#[tauri::command]
async fn install_launcher_update(app: AppHandle) -> Reply<()> {
    async_runtime::spawn_blocking(move || reply(selfupdate::install(&app)))
        .await
        .map_err(|error| error.to_string())?
}

/// The executable DLSS 5 would be installed beside: the one the launcher runs.
fn dlss5_exe(base: &Path) -> Result<PathBuf> {
    let config = Config::load(base)?;
    let exe = config.paths.larp_exe.clone();
    ensure!(
        exe.is_file(),
        "Set the LarpCeption executable before installing DLSS 5 ({})",
        exe.display()
    );
    Ok(exe)
}

/// What DLSS 5 looks like for the game the launcher runs. No network: the
/// answer comes from the files next to `larp.exe` and the launcher's marker.
#[tauri::command]
async fn check_dlss5(state: State<'_, Launcher>) -> Reply<dlss5::Dlss5Info> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let exe = dlss5_exe(&base)?;
            dlss5::check(&exe)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Installs DLSS 5 in the game folder: ReShade, the Feeder add-on, LumeniteFX
/// and their ini files. The launcher does the install itself; nothing external
/// is downloaded and run.
#[tauri::command]
async fn install_dlss5(app: AppHandle, state: State<'_, Launcher>) -> Reply<dlss5::Dlss5Info> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let exe = dlss5_exe(&base)?;
            dlss5::install(&base, &exe, Some(&app))
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Removes exactly the files the launcher's own install placed.
#[tauri::command]
async fn remove_dlss5(app: AppHandle, state: State<'_, Launcher>) -> Reply<String> {
    let base = state.base.clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let exe = dlss5_exe(&base)?;
            dlss5::uninstall(&exe, Some(&app))
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Installs the LarpCeption build this PC needs into a folder of its own
/// (never over one that holds saves) and points the launcher at it.
#[tauri::command]
async fn install_larpception(
    app: AppHandle,
    state: State<'_, Launcher>,
    install_dir: Option<PathBuf>,
) -> Reply<updater::UpdateInfo> {
    let state = state.inner().clone();
    async_runtime::spawn_blocking(move || {
        reply((|| {
            let _operation = state
                .operations
                .try_lock()
                .map_err(|_| anyhow::anyhow!("Another installation is already in progress"))?;
            ensure!(!state.runner.busy(), "Stop LarpCeption before installing it");
            let (build, cpu) = recommended_build();
            let root = install_dir
                .filter(|dir| dir.is_absolute())
                .unwrap_or_else(|| state.base.join("LarpCeption"));
            ensure!(
                !crate::config::is_launcher_exe(&root.join("bin").join("larp.exe")),
                "That folder is the launcher's own"
            );
            updater::install(&app, &state.base, &root, build, &cpu.brand)
        })())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Community links the launcher may open. Only these fixed URLs are accepted.
const COMMUNITY_LINKS: &[(&str, &str)] = &[
    ("github", "https://github.com/codyrainy-bit/LarpCeption"),
    ("releases", "https://github.com/codyrainy-bit/LarpCeption/releases/latest"),
    ("larpcity-releases", "https://github.com/larpcity/larp/releases"),
    ("nvidia-driver", "https://www.nvidia.com/en-us/geforce/drivers/"),
];

/// The folder `larp.exe` runs from (its runtimes, the MFG ini), or the
/// launcher's own folder when larp.exe is not chosen yet.
fn runtime_root(state: &Launcher, config: &Config) -> PathBuf {
    process::runtime_dir(&config.paths.larp_exe).unwrap_or_else(|_| state.base.clone())
}

#[tauri::command]
async fn pc_checks(state: State<'_, Launcher>, config: Config, console: String, texture: String) -> Reply<Vec<pcsetup::Check>> {
    let root = runtime_root(&state, &config);
    async_runtime::spawn_blocking(move || pcsetup::run_checks(&config, &root, &console, &texture))
        .await
        .map_err(|error| error.to_string())
}

#[tauri::command]
async fn pc_fix(state: State<'_, Launcher>, config: Config, id: String) -> Reply<String> {
    let root = runtime_root(&state, &config);
    let result = async_runtime::spawn_blocking(move || pcsetup::apply(&id, &config, &root))
        .await
        .map_err(|error| error.to_string())?;
    reply(result)
}

#[tauri::command]
fn find_saves(data_dir: PathBuf, extra: Option<PathBuf>) -> Vec<pcsetup::SaveSource> {
    pcsetup::find_saves(&data_dir, extra.as_deref())
}

#[tauri::command]
fn import_saves(state: State<'_, Launcher>, source: PathBuf, data_dir: PathBuf) -> Reply<String> {
    let _settings = state.settings_io.lock().unwrap();
    reply(pcsetup::import_saves(&source, &data_dir))
}

#[tauri::command]
fn import_saves_many(
    state: State<'_, Launcher>,
    sources: Vec<PathBuf>,
    data_dir: PathBuf,
) -> Reply<String> {
    let _settings = state.settings_io.lock().unwrap();
    reply(pcsetup::import_saves_many(&sources, &data_dir))
}

#[tauri::command]
fn open_link(name: String) -> Reply<()> {
    reply((|| {
        let url = COMMUNITY_LINKS
            .iter()
            .find(|(key, _)| *key == name)
            .map(|(_, url)| *url)
            .context("Unknown link")?;
        let explorer = std::env::var_os("WINDIR")
            .map(PathBuf::from)
            .context("The Windows folder could not be located")?
            .join("explorer.exe");
        process::command(explorer)
            .arg(url)
            .spawn()
            .context("Opening the link in your browser")?;
        Ok(())
    })())
}

/// The graphics driver changed since the launcher's previous start: (before, now).
#[tauri::command]
async fn driver_change(state: State<'_, Launcher>) -> Result<Option<(String, String)>, String> {
    let base = state.base.clone();
    Ok(tauri::async_runtime::spawn_blocking(move || pcsetup::driver_change(&base)).await.ok().flatten())
}

/// The memory peak and outcome of the last game run, from `launcher.log`.
#[tauri::command]
async fn last_run(state: State<'_, Launcher>) -> Result<Option<process::LastRun>, String> {
    let base = state.base.clone();
    Ok(tauri::async_runtime::spawn_blocking(move || process::last_run(&base)).await.ok().flatten())
}

#[tauri::command]
fn open_logs(state: State<'_, Launcher>) -> Reply<()> {
    reply((|| {
        let logs = state.base.join("logs");
        fs::create_dir_all(&logs).context("Creating the logs folder")?;
        let explorer = std::env::var_os("WINDIR")
            .map(PathBuf::from)
            .context("The Windows folder could not be located")?
            .join("explorer.exe");
        process::command(explorer)
            .arg(logs)
            .spawn()
            .context("Opening the logs folder")?;
        Ok(())
    })())
}

/// The build's identity (`build.rs`), kept in the executable as
/// `LARPCEPTION-BUILD-ID:<id>;` for scripts/build-release.ps1 to check.
#[used]
static BUILD_ID: &str = concat!("LARPCEPTION-BUILD-ID:", env!("LARPCEPTION_BUILD_ID"), ";");

fn main() {
    std::hint::black_box(BUILD_ID);
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let user_data = Path::new("F:/UserData");
            let portable = std::env::current_exe()
                .ok()
                .and_then(|exe| exe.parent().map(Path::to_owned))
                .filter(|dir| dir.join("launcher-config.json").is_file());
            let base = if let Some(dir) = portable {
                dir
            } else if user_data.is_dir() {
                user_data.join("larp-launcher")
            } else {
                app.path().app_config_dir()?
            };
            let webview_data = base.join("webview");
            fs::create_dir_all(&webview_data)?;
            app.manage(Launcher {
                base,
                operations: Arc::default(),
                settings_io: Arc::default(),
                runner: process::Runner::default(),
            });
            let window = &app.config().app.windows[0];
            tauri::WebviewWindowBuilder::from_config(app, window)?
                .data_directory(webview_data)
                .build()?;
            // Executables parked by an earlier launcher update are dead weight.
            selfupdate::clean_leftovers();
            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(event, WindowEvent::CloseRequested { .. }) {
                let _ = window.state::<Launcher>().runner.stop();
            }
        })
        .invoke_handler(tauri::generate_handler![
            bootstrap,
            hardware_info,
            engine_env_support,
            last_run,
            driver_change,
            pc_recommendation,
            check_path,
            save_config,
            load_settings,
            save_settings,
            load_bindings,
            save_bindings,
            reset_bindings,
            start_process,
            stop_process,
            runtime_status,
            install_runtimes,
            import_runtime,
            check_update,
            check_launcher_update,
            install_launcher_update,
            check_dlss5,
            install_dlss5,
            remove_dlss5,
            install_larpception,
            cpu_info,
            open_logs,
            open_link,
            pc_checks,
            pc_fix,
            find_saves,
            import_saves,
            import_saves_many,
        ])
        .run(tauri::generate_context!())
        .expect("LARP Launcher failed to start");
}
