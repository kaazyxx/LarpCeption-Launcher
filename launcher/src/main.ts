import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open } from '@tauri-apps/plugin-dialog'
import {
  advancedEngineFields,
  advancedGroup,
  advancedGroups,
  advancedOverrideFields,
  controllerFields,
  controlsReference,
  friendlyDescriptions,
  gameTabLaunchFields,
  gameTabPathKeys,
  graphicsTabFields,
  icons,
  isBinarySwitchDef,
  keybindGroups,
  keybindProfileOptions,
  launchFields,
  pathFields,
  postfxFields,
  worldFields,
  runtimeHighlights,
  segmentedTitleControls,
  settingsTabs,
  upscalingTabFields,
  type LaunchFieldMeta,
  type SegmentedOption,
} from './controls'
import { renderHeadArt } from './banner'
import { LAUNCHER_LANGUAGES, setLanguage, t } from './i18n'
import { localizeDocument, relocalizeDocument, translateText } from './localize'
import {
  applyThemeToDocument,
  buildThemeForPreset,
  contrastInkForHex,
  CORE_TOKEN_KEYS,
  detectActivePreset,
  formatCssTokensSnippet,
  getPreset,
  hasCustomTokenOverrides,
  isValidHex,
  normalizeHex,
  PALETTE_PRESETS,
  resolveEffectiveTokens,
  THEME_TOKENS,
} from './palette'
import type {
  Bindings,
  BindingsPayload,
  Bootstrap,
  Config,
  Definition,
  Dlss5Info,
  Hardware,
  LastRun,
  LauncherUpdate,
  Language,
  LaunchOptions,
  LiveTelemetry,
  LogFilter,
  LogLine,
  Package,
  PathCheckState,
  Paths,
  PresetId,
  ProcessKind,
  ProcessStatus,
  Recommendation,
  RuntimeProgress,
  SaveSource,
  SetupCheck,
  SettingsTab,
  StoredLogLine,
  Tab,
  UpdateInfo,
  UpdateProgress,
  Values,
} from './types'
import './theme.css'
import './style.css'
import './shell.css'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'Play', label: 'Play', icon: icons.play },
  { id: 'Setup', label: 'PC Setup', icon: icons.setup },
  { id: 'Settings', label: 'Settings', icon: icons.settings },
  { id: 'Runtimes', label: 'Runtimes', icon: icons.runtimes },
  { id: 'Saves', label: 'Saves', icon: icons.download },
  { id: 'Console', label: 'Console', icon: icons.console },
]

const TITLE_CASE: Values = {
  default: 'Auto',
  borderless: 'Borderless',
  windowed: 'Windowed',
  dlss: 'DLSS',
  fsr: 'FSR',
  xess: 'XeSS',
  rcas: 'RCAS',
  cas: 'CAS',
  off: 'Off',
  on: 'On',
  boost: 'Boost',
  hardware: 'Hardware',
  native: 'Native / DLAA (Experimental)',
  quality: 'Quality',
  balanced: 'Balanced',
  performance: 'Perf',
  'ultra quality': 'Ultra Quality (Experimental)',
  'ultra performance': 'Ultra Perf',
  '2x': '2×',
  '3x': '3×',
  '4x': '4×',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  ultra: 'Ultra',
  full: 'Full',
}

const MAX_LOG_LINES = 8000
const app = document.querySelector<HTMLDivElement>('#app')!

/* Application State */
let boot: Bootstrap
let config: Config
let tab: Tab = 'Play'
let hardware: Hardware | undefined
let values: Values = {}
let definitions = new Map<string, Definition>()
let process: ProcessStatus | undefined
let starting = false
let stopping = false
let runtimeBusy = false
let runtimeLoading = false
let runtimeProgress: RuntimeProgress | undefined
let updateInfo: UpdateInfo | undefined
let updateChecking = false
let updateInstalling = false
let updateProgress: UpdateProgress | undefined
let updateDismissed = false
// DLSS5 One-Click: the launcher fetches and opens it; the game folder it is
// pointed at is the one LarpCeption runs from.
let dlss5Info: Dlss5Info | undefined
/** The last game run's memory peak, read from launcher.log (`last_run`). */
let lastRun: LastRun | undefined
let dlss5Loading = false
let dlss5Busy = false
let dlss5Checked = false
// The launcher's own release, checked beside LarpCeption's in the same pass.
let launcherUpdate: LauncherUpdate | undefined
let launcherInstalling = false
let launcherDismissed = false
let launcherProgress: UpdateProgress | undefined
// A release is only announced on its own when LarpCeption still has to be
// installed. Once it runs, the install prompt appears only after the user
// explicitly asks for a check.
let updateManual = false
let packages: Package[] = []
let runtimesChecked = false
let runtimeRequest = 0
let settingsRequest = 0
let configQueue: Promise<void> = Promise.resolve()
let settingsQueue: Promise<void> = Promise.resolve()
let pendingSettingWrites: Values = {}
let settingFlushTimer: number | undefined
let savingCount = 0
let saveFlashText = ''
let saveFlashTimer: number | undefined
let ready = false
let pathStates: Record<keyof Paths, PathCheckState> = {
  gameDir: { state: 'missing', detail: 'Checking…' },
  larpExe: { state: 'missing', detail: 'Checking…' },
  dataDir: { state: 'missing', detail: 'Checking…' },
  cacheDir: { state: 'missing', detail: 'Checking…' },
  bindings: { state: 'optional', detail: 'Optional' },
  shaderReplace: { state: 'optional', detail: 'Auto' },
}
type NoticeAction = { label: string; action: string; primary?: boolean }
let notice: { text: string; error: boolean; actions?: NoticeAction[] } | undefined
let logLines: StoredLogLine[] = []
let logFilter: LogFilter = 'all'
let autoScroll = true
let search = ''
let settingsTab: SettingsTab = 'graphics'
let untestedOpen = false
let paletteOpen = false
let tokensOpen = false
let colorSaveTimer: number | undefined
let copyFeedbackTimer: number | undefined
let bindingsState: Bindings | undefined
let bindingsPath = ''
let bindingsExists = false
let bindingsLoading = false
let bindingsError: string | undefined
let bindingsSaveTimer: number | undefined
let capturingBind: { action: string; index: number | null } | null = null

/** Boolean fields of `controls.ini` the editor toggles. */
type BindingToggle =
  | 'invertY'
  | 'wheelInvert'
  | 'keyboardDriving'
  | 'vehicleAutoCenter'
  | 'flightMouse'
  | 'lmbMelee'

/** Numeric fields of `controls.ini` the editor edits. */
type BindingNumber = 'sensitivity' | 'adsSensitivity' | 'walkScale' | 'stickDragRange'

const BINDING_NUMBER_RANGES: Record<BindingNumber, [number, number]> = {
  sensitivity: [0.05, 5],
  adsSensitivity: [0.1, 2],
  walkScale: [0.1, 0.95],
  stickDragRange: [50, 5000],
}

let telemetry: LiveTelemetry = { startedAt: null, fps: null, frameMs: null }

/* ============================================================================
 * Utilities
 * ============================================================================ */

function el<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null
}

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]!)
}

function displayToken(value: string): string {
  return TITLE_CASE[value] ?? value
}

function baseName(path: string): string {
  const clean = path.replace(/[\\/]+$/, '')
  return clean.split(/[\\/]/).pop() || clean
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(1).replace(/\.0$/, '') + ' GiB'
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1).replace(/\.0$/, '') + ' MiB'
  if (bytes >= 1024) return Math.round(bytes / 1024) + ' KiB'
  return bytes + ' B'
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return hours > 0 ? `${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`
}

function formatTimestamp(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function compactGpuName(gpu: string | null | undefined): string {
  if (!gpu) return hardware ? 'No GPU reported' : 'Detecting…'
  return gpu
    .replace(/\bNVIDIA\s+GeForce\s+/i, '')
    .replace(/\bAMD\s+Radeon\s+/i, 'Radeon ')
    .replace(/\bIntel\(R\)\s+/i, 'Intel ')
    .replace(/\(TM\)|\(R\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isNvidiaGpu(): boolean {
  return !hardware?.gpu || /nvidia|geforce|rtx|gtx/i.test(hardware.gpu)
}

function isIntelGpu(): boolean {
  return Boolean(hardware?.gpu && /\bintel\b|\barc\b/i.test(hardware.gpu))
}

function frameGenerationOptions(): SegmentedOption[] {
  const gen = settingValue('frame_generator')
  // FSR's and DittoSR's generators make one frame; DLSS / Skodar / MVFG go
  // up to 6x (the engine clamps to what the card offers).
  const only2x = gen === 'fsr' || gen === 'ditto'
  if (!only2x) return segmentedTitleControls.frame_generation
  const reason = gen === 'fsr' ? 'FSR Frame Generation supports 2× only.' : 'DittoSR Frame Generation supports 2× only.'
  return segmentedTitleControls.frame_generation.map(opt =>
    ['3x', '4x', '5x', '6x'].includes(opt.value) ? { ...opt, disabled: true, title: reason } : opt,
  )
}

function larpRootDir(): string {
  return config.paths.larpExe.replace(/[\\/][^\\/]+$/, '')
}

function isBusyProcess(): boolean {
  return starting || !!process?.active
}

function settingValue(key: string): string {
  return pendingSettingWrites[key] ?? values[key] ?? 'default'
}

function isTitleModified(key: string): boolean {
  return settingValue(key) !== 'default'
}

function isLaunchModified(key: keyof LaunchOptions): boolean {
  return config.launch[key] !== boot.defaultLaunch[key]
}

function isFieldModified(key: string): boolean {
  if (key === 'resolution') return config.launch.resolution !== boot.defaultLaunch.resolution
  const def = definitions.get(key)
  if (def && !def.launchOnly) return isTitleModified(key)
  return isLaunchModified(key as keyof LaunchOptions)
}

function dlssFgStackState(): {
  checked: boolean
  dlssReady: boolean
  streamlineReady: boolean
  mfgReady: boolean
  missingIds: string[]
} {
  if (!runtimesChecked || packages.length === 0) {
    return { checked: false, dlssReady: false, streamlineReady: false, mfgReady: false, missingIds: [] }
  }
  const ok = (id: string) => {
    const p = packages.find(pkg => pkg.id === id)
    return !!p && p.status !== 'Missing'
  }
  const dlssReady = ok('dlss')
  const streamlineReady = ok('streamline')
  const mfgReady = ok('mfg')
  const missingIds: string[] = []
  if (!dlssReady) missingIds.push('dlss')
  if (!streamlineReady) missingIds.push('streamline')
  if (!mfgReady) missingIds.push('mfg')
  return { checked: true, dlssReady, streamlineReady, mfgReady, missingIds }
}

/** Contextual dimming rules inspired by Downhill Revived (`when` + `offHint`). */
/**
 * The launch variable behind each launcher option that only some LarpCeption
 * builds read. `engineEnv` lists the ones the installed larp.exe contains
 * (undefined until read, or when no engine is installed: nothing is greyed).
 */
const ENGINE_ENV_OF: Record<string, string> = {
  asyncCompute: 'LARP_ASYNC_COMPUTE',
  dlssInt8: 'LARP_DLSS_INT8',
  gameLanguage: 'LARP_GAME_LANGUAGE',
  hidePipelineBanner: 'LARP_HIDE_PIPELINE_BANNER',
  lazyPipelines: 'LARP_LAZY_PIPELINES',
  mipBias: 'LARP_MIP_BIAS',
  ultimateEdition: 'LARP_OWNED',
  viceCityPack: 'LARP_OWNED',
  perfOverlay: 'LARP_PERF_OVERLAY',
  weatherFix: 'LARP_WEATHER_FIX',
  keptMipsMb: 'LARP_KEPT_MIPS_MB',
  dstorageCacheGb: 'LARP_DSTORAGE_CACHE_GB',
  dlssPreset: 'LARP_DLSS_PRESET',
  dsTriggers: 'LARP_DS_TRIGGERS',
  dsHaptics: 'LARP_DS_HAPTICS',
  dsTriggerRumble: 'LARP_DS_TRIGGER_RUMBLE',
  dsLightbar: 'LARP_DS_LIGHTBAR',
  useMfgUnlocker: 'LARP_MFG_UNLOCKER',
  subrenderWorkers: 'LARP_SUBRENDER_WORKERS',
  vsync: 'LARP_VSYNC',
  allowTearing: 'LARP_NO_TEARING',
}
let engineEnv: string[] | undefined
let engineEnvFor = ''

/** Reads which optional variables the installed engine knows, once per larp.exe path. */
async function refreshEngineEnv(): Promise<void> {
  const exe = config?.paths?.larpExe ?? ''
  if (!exe || exe === engineEnvFor) return
  engineEnvFor = exe
  try {
    const found = await invoke<string[] | null>('engine_env_support', { larpExe: exe })
    engineEnv = found ?? undefined
  } catch {
    engineEnv = undefined
  }
  if (tab === 'Settings') refreshSettingsViewPreservingFocus()
}

/** Whether the installed engine ignores the option `key` (it never reads its variable). */
function engineIgnores(key: string): boolean {
  const env = ENGINE_ENV_OF[key]
  return !!env && !!engineEnv && !engineEnv.includes(env)
}

function getFieldDimState(key: string): { disabled: boolean; offHint?: string } {
  if (engineIgnores(key)) {
    return {
      disabled: true,
      offHint: key === 'gameLanguage'
        ? 'This LarpCeption build has no game-language switch: the game uses the Windows display language.'
        : 'Not supported by the installed LarpCeption build: the engine ignores this option.',
    }
  }
  const up = settingValue('upscaler')
  const fg = settingValue('frame_generation')
  const fgOff = fg === 'default' || fg === 'off'
  const gen = settingValue('frame_generator')

  if (key === 'upscaler_mode' || key === 'upscaler_sharpening') {
    if (up === 'off') return { disabled: true, offHint: 'Only when Upscaler is enabled.' }
  }
  if (key === 'dlssPreset' || key === 'ray_reconstruction' || key === 'dlssInt8') {
    if (up === 'off' || up === 'fsr' || up === 'xess') {
      return { disabled: true, offHint: 'Only when Upscaler is set to DLSS or Auto.' }
    }
  }
  if (key === 'upscaler_sharpener') {
    if (up === 'off' || up === 'fsr' || up === 'xess') {
      return { disabled: true, offHint: 'Only when Upscaler is set to DLSS or Auto (FSR/XeSS handle sharpening).' }
    }
    const sharp = settingValue('upscaler_sharpening')
    if (sharp === 'off') {
      return { disabled: true, offHint: 'Turn on Upscaler Sharpening above to choose RCAS or CAS.' }
    }
  }
  // The DualSense effects are written by the engine's own HID reader, which
  // SDL3 replaces; and LARP_DS_TRIGGERS=0 switches the trigger rumble off
  // with the adaptive triggers (a fixed light bar colour still applies).
  if (key === 'dsTriggers' || key === 'dsTriggerRumble' || key === 'dsLightbar') {
    if (config.launch.padSource === 'auto') {
      return { disabled: true, offHint: 'Needs Controller Reader set to PlayStation (HID): SDL3 cannot send DualSense effects.' }
    }
    if (key === 'dsTriggerRumble' && !config.launch.dsTriggers) {
      return { disabled: true, offHint: 'Only when DualSense Adaptive Triggers is on.' }
    }
  }
  if (key === 'frame_generator') {
    if (fgOff) return { disabled: true, offHint: 'Turn on Frame Generation above to choose DLSS, FSR, or XeSS.' }
  }
  if (key === 'useMfgUnlocker') {
    if (fgOff) return { disabled: true, offHint: 'Turn on Frame Generation above to use MFG-Unlocker.' }
    if (gen === 'fsr' || gen === 'mvfg' || gen === 'ditto') return { disabled: true, offHint: 'Only used with DLSS Frame Generation.' }
  }
  return { disabled: false }
}

/* ============================================================================
 * Notices & Instant Auto-Save Persistence
 * ============================================================================ */

function setNotice(text?: unknown, error = false, actions?: NoticeAction[]): void {
  notice = text === undefined || text === '' ? undefined : { text: String(text), error, actions }
  renderNotice()
}

function refineFailureNotice(raw: string): { text: string; actions: NoticeAction[] } {
  const isPagefileOom = /os error 1455|virtual memory \/ pagefile|paging file is too small/i.test(raw)
  const isGpuReset = /0x887a000[567]|gpu driver reset|device removed/i.test(raw)
  const isVramOrOom = !isPagefileOom && /0xc0000409|out of vram/i.test(raw)
  const missingFixes = setupChecks.filter(c => c.fix && c.id !== 'gpu' && c.id !== 'driver')
  const warnings = setupChecks.filter(c => (c.status === 'bad' || c.status === 'warn') && !c.fix)

  const actions: NoticeAction[] = []
  if (missingFixes.length > 0) {
    actions.push({ label: `Apply missing fixes (${missingFixes.length})`, action: 'setup-apply-all', primary: true })
    actions.push({ label: 'Open PC Setup', action: 'notice-open-setup' })
  }

  if (isPagefileOom) {
    const pf = setupChecks.find(c => c.id === 'pagefile')
    if (pf?.fix) {
      return {
        text: `Windows ran out of virtual memory / pagefile (os error 1455): ${pf.detail} Click below to set your pagefile to System Managed, then restart Windows.`,
        actions: [
          { label: 'Set Pagefile to System Managed', action: 'setup-apply-all', primary: true },
          { label: 'Open PC Setup', action: 'notice-open-setup' },
          { label: 'Open Logs Folder', action: 'open-logs' },
        ],
      }
    }
    const detail = pf?.status === 'warn' ? ` ${pf.detail}` : ' Free up 20+ GB on your Windows drive (or add a pagefile on another SSD) and close browsers/heavy apps.'
    return {
      text: `Windows ran out of virtual memory / pagefile (os error 1455): Commit limit was exhausted.${detail}`,
      actions: [
        { label: 'Open PC Setup', action: 'notice-open-setup' },
        { label: 'Open Logs Folder', action: 'open-logs' },
      ],
    }
  }

  if (isGpuReset || isVramOrOom) {
    const code = /0x887a0006/i.test(raw)
      ? '0x887A0006'
      : /0x887a0007/i.test(raw)
        ? '0x887A0007'
        : isVramOrOom
          ? '0xC0000409'
          : '0x887A0005'
    const prefix = isVramOrOom
      ? `Out of VRAM / memory (${code})`
      : `GPU Driver Reset / Device Removed (${code})`

    if (missingFixes.length > 0) {
      const names = missingFixes.map(c => c.title).join(', ')
      return {
        text: `${prefix}: ${missingFixes.length} PC Setup ${missingFixes.length === 1 ? 'fix is' : 'fixes are'} not applied yet (${names}). Apply them below and try again.`,
        actions: [...actions, { label: 'Open Logs Folder', action: 'open-logs' }],
      }
    }

    // All PC Setup fixes are already applied — only suggest settings not yet lowered.
    const tips: string[] = []
    const tex = String(settingValue('texture_detail') ?? 'default').toLowerCase()
    if (tex === 'default' || tex === 'full' || tex === '0') tips.push('lower Texture Detail (-1 or -2)')
    const fg = String(settingValue('frame_generation') ?? 'off').toLowerCase()
    if (fg !== 'off' && fg !== 'default' && fg !== '0') tips.push('try Frame Generation Off')
    const mode = String(settingValue('upscaler_mode') ?? '').toLowerCase()
    if (mode === 'native' || mode === 'ultra quality' || mode === 'quality') {
      tips.push('lower Upscaler Mode to Balanced or Performance')
    }
    if (config.launch.console === 'series-x') {
      tips.push('try Series S profile to cut VRAM usage')
    }
    if (warnings.length > 0) {
      tips.push(`check ${warnings.map(w => w.title).join(', ')} in PC Setup`)
    }
    tips.push('close browsers and overlays (Discord, GeForce Experience, RivaTuner)')

    const nextStep = tips.length > 0 ? `To reduce GPU memory pressure: ${tips.join('; ')}.` : ''
    return {
      text: `${prefix}: your PC Setup checks already pass. ${nextStep} If it keeps happening, share your logs from Open Logs Folder.`,
      actions: [
        { label: 'Open Graphics Settings', action: 'notice-open-graphics', primary: true },
        { label: 'Open Logs Folder', action: 'open-logs' },
      ],
    }
  }

  actions.push({ label: 'Open Logs Folder', action: 'open-logs' })
  return { text: raw, actions }
}

function renderNotice(): void {
  const host = el('notice')
  if (!host) return
  if (!notice) {
    host.hidden = true
    return
  }
  host.hidden = false
  host.classList.toggle('error', notice.error)
  const actionsHtml = notice.actions?.length
    ? `<div class="notice-actions">${notice.actions
        .map(a => `<button type="button" class="btn sm${a.primary ? ' primary' : ''}" data-action="${esc(a.action)}"><span>${esc(a.label)}</span></button>`)
        .join('')}</div>`
    : ''
  host.innerHTML = `<div class="notice-body"><span>${esc(notice.text)}</span>${actionsHtml}</div>
    <button type="button" class="notice-close" data-action="dismiss-notice" aria-label="Dismiss notice">${icons.close}</button>`
}

function flashSaved(label: string): void {
  saveFlashText = label
  window.clearTimeout(saveFlashTimer)
  updateSyncPill()
  saveFlashTimer = window.setTimeout(() => {
    saveFlashText = ''
    updateSyncPill()
  }, 2400)
}

function updateSyncPill(): void {
  const pill = el('settings-sync-pill')
  if (!pill) return
  if (savingCount > 0) {
    pill.classList.add('is-busy')
    pill.innerHTML = `<span class="dot live"></span><span>Saving…</span>`
  } else if (saveFlashText) {
    pill.classList.remove('is-busy')
    pill.innerHTML = `<span class="dot ok"></span><span>${esc(saveFlashText)}</span>`
  } else {
    pill.classList.remove('is-busy')
    pill.innerHTML = `<span class="dot ok"></span><span>Auto-saved</span>`
  }
  pill.classList.toggle('is-flash', savingCount === 0 && !!saveFlashText)
  pill.title = 'Changes save automatically'
}

function saveConfig(flashLabel?: string): Promise<void> {
  const snapshot = structuredClone(config)
  savingCount++
  updateSyncPill()
  const write = configQueue.then(() => invoke<void>('save_config', { config: snapshot }))
  configQueue = write
    .then(() => {
      if (flashLabel) flashSaved(`Saved · ${flashLabel}`)
    })
    .catch(error => setNotice(error, true))
    .finally(() => {
      savingCount = Math.max(0, savingCount - 1)
      updateSyncPill()
    })
  return write
}

function flushSettingWrites(flashLabel?: string): Promise<void> {
  window.clearTimeout(settingFlushTimer)
  settingFlushTimer = undefined
  const batch = { ...pendingSettingWrites }
  const keys = Object.keys(batch)
  if (!keys.length) return settingsQueue
  pendingSettingWrites = {}

  if (!config.paths.dataDir) {
    setNotice('Configure Data Directory in Settings → Game & Paths to save settings.ini.', true)
    return Promise.resolve()
  }

  savingCount++
  settingsRequest++
  updateSyncPill()
  const dataDir = config.paths.dataDir
  const write = settingsQueue.then(() => invoke<Values>('save_settings', { dataDir, changes: batch }))
  settingsQueue = write
    .then(result => {
      values = result
      if (flashLabel) flashSaved(`Saved · ${flashLabel}`)
    })
    .catch(error => {
      setNotice(error, true)
      void refreshSettings()
    })
    .finally(() => {
      savingCount = Math.max(0, savingCount - 1)
      updateSyncPill()
    })
  return settingsQueue
}

function saveTitleSetting(key: string, nextValue: string, label?: string, debounceMs = 0): void {
  if (nextValue === 'default') delete values[key]
  else values[key] = nextValue
  pendingSettingWrites[key] = nextValue

  // Frame generation takes its inputs at the dispatch of the layer's upscaler
  // (DLSS, FSR, DittoSR, XeSS): with the upscaler off the title keeps its own
  // and nothing gives them, so the game shows "DLSS-G through Streamline: off
  // (on at the next frame with the upscaler's inputs)" all session.
  const fgOn = (v: unknown): boolean => !!v && v !== 'off' && v !== 'default' && v !== '0'
  if (key === 'frame_generation' && fgOn(nextValue) && settingValue('upscaler') === 'off') {
    delete values.upscaler
    pendingSettingWrites.upscaler = 'default'
    setNotice(t('Upscaler set to Auto: frame generation needs DLSS, FSR, DittoSR or XeSS upscaling.'))
  }
  if (key === 'upscaler' && nextValue === 'off' && fgOn(settingValue('frame_generation'))) {
    values.frame_generation = 'off'
    pendingSettingWrites.frame_generation = 'off'
    setNotice(t('Frame generation turned off: it does not run with the game\'s own upscaling.'))
  }

  // Clamp 3x/4x down to 2x when switching to a generator that caps this GPU at 2x.
  if (key === 'frame_generator' && (nextValue === 'fsr' || nextValue === 'ditto')) {
    const fg = settingValue('frame_generation')
    if (fg === '3x' || fg === '4x' || fg === '5x' || fg === '6x') {
      values.frame_generation = '2x'
      pendingSettingWrites.frame_generation = '2x'
    }
  }

  const readable = label ?? definitions.get(key)?.label ?? key
  const valLabel = nextValue === 'default' ? 'Auto' : formatChoiceLabel(nextValue)
  const flashMsg = `${readable}: ${valLabel}`

  if (debounceMs > 0) {
    window.clearTimeout(settingFlushTimer)
    settingFlushTimer = window.setTimeout(() => {
      void flushSettingWrites(flashMsg)
    }, debounceMs)
  } else {
    void flushSettingWrites(flashMsg)
  }
}

function scheduleColorSave(): void {
  window.clearTimeout(colorSaveTimer)
  colorSaveTimer = window.setTimeout(() => {
    void saveConfig().catch(() => undefined)
  }, 220)
}

/* ============================================================================
 * Live Process Log Parsing (FPS & Shader Prep Counters)
 * ============================================================================ */

function resetLiveMetrics(kind: ProcessKind): void {
  telemetry = { startedAt: Date.now(), fps: null, frameMs: null }
  if (kind === 'shaders') {
  }
}

function ingestLogMetrics(line: LogLine): void {
  const text = line.text
  if (process?.active && process.kind === 'play') {
    const fpsMatch = text.match(/\b(\d+(?:\.\d+)?)\s*fps(?:,\s*(\d+(?:\.\d+)?)\s*ms\/frame)?/i)
    if (fpsMatch) {
      const fps = Number.parseFloat(fpsMatch[1])
      if (Number.isFinite(fps)) telemetry.fps = fps
      if (fpsMatch[2]) {
        const ms = Number.parseFloat(fpsMatch[2])
        if (Number.isFinite(ms)) telemetry.frameMs = ms
      }
      updateHeroLiveReadout()
      updateTopbarLiveChip()
    }
  }
}

/* ============================================================================
 * Chrome, Navigation & Live Indicator Updates
 * ============================================================================ */

function getPageTitleHtml(): string {
  if (tab === 'Setup') return esc(t('PC Setup'))
  if (tab !== 'Play') return esc(t(tab))
  if (process?.active && process.kind === 'play') return 'Playing <b>GTA VI</b>'
  if (process?.active && process.kind === 'shaders') return esc(t('Prepare Shaders'))
  if (guideActive()) return `${esc(t('Set up'))} <b>LarpCeption</b>`
  return esc(t('Ready to play'))
}

function getTopbarSubtitle(): string {
  switch (tab) {
    case 'Play':
      return !guideActive()
        ? `LarpCeption · Quick settings save automatically and apply when the game starts.`
        : 'Four steps and you can play. The launcher does most of them for you.'
    case 'Setup':
      return 'Checks your PC for the usual causes of crashes and low FPS, and fixes them in one click.'
    case 'Settings':
      return 'Synced with settings.ini and the launcher config. Changes save automatically and apply the next time the game starts.'
    case 'Runtimes': {
      const verified = packages.filter(p => p.status === 'Verified').length
      return runtimesChecked
        ? `${verified} / ${packages.length} verified · SHA-256`
        : 'Signed runtimes & MFG-Unlocker'
    }
    case 'Saves':
      return 'Every LarpCeption and LarpCity save on this PC. Pick the ones to copy into this install.'
    case 'Console':
      return `${logLines.length.toLocaleString()} lines captured`
  }
}

function updateTopbarLiveChip(): void {
  const chip = el('topbar-live-chip')
  if (!chip) return
  if (process?.active) {
    chip.hidden = false
    const label = el('topbar-live-label')
    if (label) {
      if (process.kind === 'play') {
        const elapsed = telemetry.startedAt ? formatDuration(Date.now() - telemetry.startedAt) : '00:00'
        const fpsPart = telemetry.fps != null ? ` · ${telemetry.fps.toFixed(0)} FPS` : ''
        label.textContent = `Running ${elapsed}${fpsPart}`
      } else if (process.kind === 'shaders') {
        const pct =
          process.done != null && process.total != null && process.total > 0
            ? ` ${Math.round((Math.min(process.done, process.total) / process.total) * 100)}%`
            : ''
        label.textContent = `Shaders${pct}`
      } else {
        label.textContent = 'NV Profile…'
      }
    }
  } else if (runtimeBusy) {
    chip.hidden = false
    const label = el('topbar-live-label')
    if (label) label.textContent = runtimeProgress?.message ? `Installing · ${runtimeProgress.message}` : 'Installing runtimes…'
  } else {
    chip.hidden = true
  }
}

function updatePaletteTrigger(): void {
  const active = detectActivePreset(config.theme)
  const custom = hasCustomTokenOverrides(config.theme)
  const preset = getPreset(active)
  const resolved = resolveEffectiveTokens(config.theme)
  const nameEl = el('palette-trigger-name')
  const swatchesEl = el('palette-trigger-swatches')
  if (nameEl) nameEl.textContent = custom ? `${preset.name} (Custom)` : preset.name
  if (swatchesEl) {
    swatchesEl.innerHTML = [resolved.bg, resolved.surface, resolved.accent]
      .map(c => `<span class="swatch-dot" style="background:${c}"></span>`)
      .join('')
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.theme-chip[data-preset]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.preset === active && !custom))
  }
}

function updateChrome(): void {
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.nav-item[data-tab]')) {
    const selected = btn.dataset.tab === tab
    btn.setAttribute('aria-selected', String(selected))
    btn.tabIndex = selected ? 0 : -1
  }

  const runtimesBadge = el('nav-badge-runtimes')
  if (runtimesBadge) {
    const missing = packages.filter(p => p.status !== 'Verified').length
    if (!runtimesChecked || packages.length === 0 || missing === 0) {
      runtimesBadge.hidden = true
    } else {
      runtimesBadge.hidden = false
      runtimesBadge.textContent = String(missing)
    }
  }

  const consoleDot = el('nav-dot-console')
  if (consoleDot) consoleDot.hidden = !process?.active

  const statusDot = el('rail-status-dot')
  const statusText = el('rail-status-text')
  if (statusDot && statusText) {
    statusDot.className = 'dot'
    if (stopping) {
      statusDot.classList.add('warn')
      statusText.textContent = 'Stopping…'
    } else if (process?.active) {
      statusDot.classList.add('live')
      if (process.kind === 'play') {
        const elapsed = telemetry.startedAt ? formatDuration(Date.now() - telemetry.startedAt) : '00:00'
        statusText.textContent = `Running · ${elapsed}`
      } else if (process.kind === 'shaders') {
        const pct =
          process.done != null && process.total != null && process.total > 0
            ? ` · ${Math.round((Math.min(process.done, process.total) / process.total) * 100)}%`
            : ''
        statusText.textContent = `Shaders${pct}`
      } else {
        statusText.textContent = 'NV Profile…'
      }
    } else if (starting) {
      statusDot.classList.add('live')
      statusText.textContent = 'Starting…'
    } else if (updateInstalling) {
      statusDot.classList.add('live')
      statusText.textContent = 'Updating…'
    } else if (runtimeBusy) {
      statusDot.classList.add('live')
      statusText.textContent = 'Installing…'
    } else if (process?.failed) {
      statusDot.classList.add('danger')
      statusText.textContent = 'Last run failed'
    } else if (ready) {
      statusDot.classList.add('ok')
      statusText.textContent = 'Ready to play'
    } else {
      statusDot.classList.add('warn')
      statusText.textContent = 'Setup required'
    }
  }

  const titleEl = el('topbar-title')
  const metaEl = el('topbar-meta')
  if (titleEl) titleEl.innerHTML = getPageTitleHtml()
  if (metaEl) metaEl.textContent = getTopbarSubtitle()
  updateTopbarLiveChip()
  updatePaletteTrigger()

  const quickLaunch = el<HTMLButtonElement>('topbar-launch')
  if (quickLaunch) {
    const isRunning = !!process?.active
    const label = isRunning
      ? stopping
        ? process?.kind === 'play' ? t('Stopping…') : t('Canceling…')
        : process?.kind === 'play' ? t('Stop') : t('Cancel')
      : starting
        ? t('Starting…')
        : ready ? t('Play') : t('Finish setup')
    quickLaunch.innerHTML = `${isRunning ? icons.stop : ready ? icons.play : icons.arrowRight}<span>${esc(label)}</span>`
    quickLaunch.classList.toggle('is-running', isRunning)
    quickLaunch.disabled = stopping || starting || runtimeBusy || updateInstalling || guideInstalling
    quickLaunch.title = !isRunning && !ready ? t('Finish setup on the Play page first') : ''
  }

  updateHeroButtons()
  updateGuide()
  updateShaderDrawer()
  updateSyncPill()
  drawUpdateUi()

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-process]')) {
    btn.disabled = isBusyProcess() || runtimeBusy || updateInstalling || !config.paths.larpExe
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-runtime]')) {
    btn.disabled = isBusyProcess() || runtimeBusy || updateInstalling || btn.dataset.unavailable === 'true'
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-action="install-dlss-fg"]')) {
    btn.disabled = isBusyProcess() || runtimeBusy || updateInstalling || !config.paths.larpExe
  }
}

/* ============================================================================
 * Shared Control Renderers (Clean Flat Hairline Rows)
 * ============================================================================ */

function formatChoiceLabel(value: string): string {
  if (TITLE_CASE[value]) return TITLE_CASE[value]
  if (/^\d+x\d+$/.test(value)) return value.replace('x', '×')
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function renderSegmentedHtml(
  kind: 'setting' | 'option',
  key: string,
  current: string,
  options: SegmentedOption[],
  disabled = false,
): string {
  return `<div class="segmented" role="radiogroup" aria-label="${esc(key)}">${options
    .map(opt => {
      const pressed = opt.matches ? opt.matches.includes(current) : current === opt.value
      const isDisabled = disabled || Boolean(opt.disabled)
      const titleAttr = opt.title ? ` title="${esc(opt.title)}"` : ''
      return `<button type="button" class="seg-btn" data-seg-kind="${kind}" data-seg-key="${esc(key)}" data-seg-value="${esc(opt.value)}" aria-pressed="${pressed}"${titleAttr}${isDisabled ? ' disabled' : ''}>${esc(t(opt.label))}</button>`
    })
    .join('')}</div>`
}

function formatSliderReadout(
  key: string,
  val: string,
): { text: string; isDefault: boolean; index: number; min: number; max: number; pct: number } {
  if (key === 'upscaler_sharpening') {
    const steps = ['off', '0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9', '1']
    if (val === 'default') return { text: 'Auto (0.2)', isDefault: true, index: 2, min: 0, max: 10, pct: 20 }
    if (val === 'off') return { text: 'Off', isDefault: false, index: 0, min: 0, max: 10, pct: 0 }
    const idx = Math.max(0, steps.indexOf(val))
    const numeric = Number.parseFloat(val)
    return {
      text: Number.isFinite(numeric) ? numeric.toFixed(1) : val,
      isDefault: false,
      index: idx,
      min: 0,
      max: 10,
      pct: (idx / 10) * 100,
    }
  }
  if (val === 'default') {
    return { text: 'Auto (2.40)', isDefault: true, index: 15, min: 0, max: 30, pct: 50 }
  }
  const num = Number.parseInt(val, 10)
  const clamped = Number.isFinite(num) ? Math.min(30, Math.max(0, num)) : 15
  const gammaVal = (clamped * 0.0533 + 1.6).toFixed(2)
  return {
    text: `${clamped} · ${gammaVal}γ`,
    isDefault: false,
    index: clamped,
    min: 0,
    max: 30,
    pct: (clamped / 30) * 100,
  }
}

function defaultResolutionLabel(): string {
  return isSeriesS()
    ? t('Default ({0} · {1})', '1920×1080', 'Series S')
    : t('Default ({0} · {1})', '3840×2160', 'Series X')
}

/** The screen shape of a size: 0 for 16:9 and narrower, 1 for 21:9, 2 for 32:9. */
function shapeClass(width: number, height: number): number {
  const aspect = width / height
  return aspect >= 3 ? 2 : aspect >= 2.1 ? 1 : 0
}

/** VI-Ultrawide is installed (Runtimes) and this launch would use it: the same rule as Rust's `vi_ultrawide_wanted`. */
function viUltrawideActive(): boolean {
  const d = hardware?.display
  if (!d || !d.width || !d.height || !config.launch.ultrawide) return false
  if (config.launch.resolution !== 'native' && config.launch.resolution !== 'default') return false
  const installed = packages.some(pkg => pkg.id === 'ultrawide' && pkg.status !== 'Missing')
  const [w, h] = [Math.max(d.width, d.height), Math.min(d.width, d.height)]
  return installed && Math.abs(w / h - 16 / 9) > 0.05
}

/**
 * The size "Native" becomes at launch: the same choice as Rust's
 * `nearest_supported_resolution_for` (screen shape first, then pixel count;
 * the ultrawide sizes only with Ultrawide on).
 */
function nativeResolutionTarget(): string | undefined {
  const display = hardware?.display
  if (!display || !display.width || !display.height) return undefined
  // VI-Ultrawide renders at the screen's own size.
  if (viUltrawideActive()) return `${display.width}x${display.height}`
  let [w, h] = [display.width, display.height]
  if (h > w) [w, h] = [h, w]
  const screen = shapeClass(w, h)
  const wanted = config.launch.ultrawide ? screen : 0
  const target = screen > wanted ? Math.log((h * 16) / 9) + Math.log(h) : Math.log(w) + Math.log(h)
  const choices = definitions.get('resolution')?.choices ?? []
  let best = '2560x1440'
  let bestDiff = Infinity
  for (const choice of choices) {
    const m = /^(\d+)x(\d+)$/.exec(choice)
    if (!m) continue
    const cw = Number(m[1])
    const ch = Number(m[2])
    if (shapeClass(cw, ch) !== wanted) continue
    const diff = Math.abs(Math.log(cw) + Math.log(ch) - target)
    if (diff < bestDiff) {
      bestDiff = diff
      best = choice
    }
  }
  return best
}

/** The game's output size in pixels for the current launch settings. */
function outputPixels(): number {
  const res = config.launch.resolution
  const size = res === 'native' ? nativeResolutionTarget() : res === 'default' ? (isSeriesS() ? '1920x1080' : '3840x2160') : res
  const m = /^(\d+)x(\d+)$/.exec(size ?? '')
  return m ? Number(m[1]) * Number(m[2]) : 0
}

/** "Native (2560×1440)", or "Native (1920×1200 → 1920×1080)" when the game gets another size. */
function nativeResolutionLabel(): string {
  const display = hardware?.display
  if (!display) return t('Native')
  const screen = `${display.width}\u00d7${display.height}`
  const target = nativeResolutionTarget()
  const shown = target ? target.replace('x', '\u00d7') : screen
  return shown === screen
    ? t('Native ({0}\u00d7{1})', String(display.width), String(display.height))
    : `${t('Native')} (${screen} \u2192 ${shown})`
}

function renderResolutionSelectHtml(id: string): string {
  const resDef = definitions.get('resolution')
  const choices = resDef?.choices ?? ['native', '1280x720', '1600x900', '1920x1080', '2560x1440', '3840x2160']
  const current = config.launch.resolution
  const nativeLabel = nativeResolutionLabel()
  const opts: [string, string][] = [
    ['default', defaultResolutionLabel()],
    ...choices.map(c => [c, c === 'native' ? nativeLabel : formatChoiceLabel(c)] as [string, string]),
  ]
  return `
    <div class="select-wrap">
      <select id="${id}" class="select-native" data-option="resolution">
        ${opts.map(([v, l]) => `<option value="${esc(v)}"${current === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
      </select>
      <span class="select-chevron">${icons.chevron}</span>
    </div>`
}

/** The game asserts at a native render size on Series S, so Native / DLAA is Series X only. */
function isSeriesS(): boolean {
  return config.launch.console === 'series-s'
}

/** A setting's choices as this console can take them. */
function choicesFor(key: string, choices: string[]): string[] {
  return key === 'upscaler_mode' && isSeriesS() ? choices.filter(c => c !== 'native') : choices
}

/** On Series S a saved Native / DLAA becomes Quality. */
function dropNativeOnSeriesS(): void {
  if (isSeriesS() && settingValue('upscaler_mode') === 'native') {
    saveTitleSetting('upscaler_mode', 'quality', 'Upscaler Mode (Native is Series X only)')
  }
}

function renderUpscalerModeSelectHtml(id: string, disabled = false): string {
  const def = definitions.get('upscaler_mode')
  const choices = choicesFor('upscaler_mode', def?.choices ?? ['native', 'ultra quality', 'quality', 'balanced', 'performance', 'ultra performance'])
  const current = settingValue('upscaler_mode')
  const opts: [string, string][] = [
    ['default', 'Auto'],
    ...choices.map(c => [c, formatChoiceLabel(c)] as [string, string]),
  ]
  return `
    <div class="select-wrap">
      <select id="${id}" class="select-native" data-setting="upscaler_mode"${disabled ? ' disabled' : ''}>
        ${opts.map(([v, l]) => `<option value="${esc(v)}"${current === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
      </select>
      <span class="select-chevron">${icons.chevron}</span>
    </div>`
}

/* ============================================================================
 * PLAY VIEW (First-Run 2-Step Setup OR Ready Quick-Launch + Quick Graphics)
 * ============================================================================ */

// The Play/Stop button lives in the footer (updateChrome); the Play page only shows live stats.
function updateHeroButtons(): void {
  updateHeroLiveReadout()
}

function updateHeroLiveReadout(): void {
  const box = el('hero-telemetry')
  if (!box) return
  const show = !!process?.active && process.kind === 'play'
  box.hidden = !show
  if (!show) return

  const elapsedEl = el('telemetry-elapsed')
  const fpsEl = el('telemetry-fps')
  const msEl = el('telemetry-ms')
  if (elapsedEl) {
    elapsedEl.textContent = telemetry.startedAt ? formatDuration(Date.now() - telemetry.startedAt) : '00:00'
  }
  if (fpsEl) {
    fpsEl.innerHTML = telemetry.fps != null ? `${telemetry.fps.toFixed(1)}<small>fps</small>` : '—'
  }
  if (msEl) {
    msEl.innerHTML = telemetry.frameMs != null ? `${telemetry.frameMs.toFixed(1)}<small>ms</small>` : '—'
  }
}

function updateShaderDrawer(): void {
  const drawer = el('shader-drawer')
  if (!drawer) return
  const show = !!process?.active && process.kind === 'shaders'
  drawer.hidden = !show
  if (!show || !process) return

  const msgEl = el('shader-msg')
  const cElapsed = el('shader-c-elapsed')
  const cancelBtn = el<HTMLButtonElement>('shader-cancel')

  if (msgEl) {
    const raw = process.message?.trim() ?? ''
    msgEl.textContent =
      !raw || /^(preparing shaders|starting)/i.test(raw)
        ? 'Opening the game to prepare its shaders. Leave its window open, it closes by itself.'
        : raw
  }
  if (cancelBtn) cancelBtn.disabled = stopping

  if (cElapsed) {
    cElapsed.textContent = telemetry.startedAt ? formatDuration(Date.now() - telemetry.startedAt) : '00:00'
  }
}

/* First-run guide: shown on the Play page until LarpCeption can start, then
 * until its components are in place or the player leaves it. */
const GUIDE_KEY = 'larpception.guide'
let guideStarted = false
let guideInstalling = false
let guideHtml = ''

function guideRemember(active: boolean): void {
  guideStarted = active
  try {
    if (active) localStorage.setItem(GUIDE_KEY, '1')
    else localStorage.removeItem(GUIDE_KEY)
  } catch {
    // No storage: the guide still follows this session.
  }
}

function guideActive(): boolean {
  return !ready || guideStarted
}

type GuideState = { game: boolean; engine: boolean; missing: number; components: boolean; problems: number; pc: boolean }

function guideState(): GuideState {
  const engine = pathStates.larpExe.state === 'ok'
  const missing = packages.filter(p => p.status === 'Missing').length
  const problems = setupChecks.filter(c => c.status === 'bad' || c.status === 'warn').length
  return {
    game: pathStates.gameDir.state === 'ok',
    engine,
    missing,
    components: engine && runtimesChecked && packages.length > 0 && missing === 0,
    problems,
    pc: engine && setupChecks.length > 0 && problems === 0,
  }
}

function guideDone(g: GuideState): number {
  return [g.game, g.engine, g.components, g.pc].filter(Boolean).length
}

function renderGuideProgress(): string {
  const progress = updateInstalling ? updateProgress : runtimeBusy ? runtimeProgress : undefined
  if (!progress && !guideInstalling) return ''
  const total = progress?.total ?? 0
  const pct = total > 0 ? Math.min(100, Math.round(((progress?.bytes ?? 0) / total) * 100)) : null
  const size = pct != null ? `${formatBytes(progress!.bytes)} / ${formatBytes(total)} · ${pct} %` : ''
  return `
    <div class="guide-progress" role="status">
      <div class="guide-progress-text"><span>${esc(translateText(progress?.message || 'Preparing…'))}</span><span>${esc(size)}</span></div>
      <div class="update-banner-track${pct == null ? ' indeterminate' : ''}"><div class="update-banner-fill" style="width:${pct ?? 35}%"></div></div>
    </div>`
}

function renderGuideInner(): string {
  const g = guideState()
  const busy = guideInstalling || updateInstalling || runtimeBusy
  const installed = g.engine && g.components
  const doneCount = guideDone(g)
  const current = !g.game ? 1 : !g.engine ? 2 : !g.components ? 3 : 4
  const off = busy ? ' disabled' : ''
  const step = (n: number, done: boolean, title: string, text: string, bad: boolean, button: string): string => `
    <li class="setup-step ${done ? 'done' : n === current ? 'now' : ''}"${n === current && !done ? ' aria-current="step"' : ''}>
      <span class="step-num">${done ? icons.check : n}</span>
      <div class="step-copy">
        <strong>${esc(title)}</strong>
        <small class="${bad ? 'bad' : ''}">${esc(text)}</small>
      </div>
      ${button}
    </li>`

  const gameBad = pathStates.gameDir.state === 'error'
  const engineBad = pathStates.larpExe.state === 'error'
  const folderIssue = !g.game || !g.engine
    ? ''
    : pathStates.dataDir.state !== 'ok'
      ? `${t('Data Directory')}: ${pathStates.dataDir.detail}`
      : pathStates.cacheDir.state !== 'ok'
        ? `${t('Cache Directory')}: ${pathStates.cacheDir.detail}`
        : ''

  const steps = [
    step(
      1, g.game, t('Choose your game folder'),
      g.game ? config.paths.gameDir : gameBad ? translateText(pathStates.gameDir.detail) : t('The folder of your copy of the game, the one with game_scarlett_master.exe in it.'),
      gameBad,
      `<button type="button" class="btn sm${g.game ? '' : ' primary'}" data-pick="gameDir"${off}>${icons.folder}<span>${esc(g.game ? t('Change') : t('Choose Folder'))}</span></button>`,
    ),
    step(
      2, g.engine, t('Install LarpCeption'),
      g.engine ? config.paths.larpExe : engineBad ? translateText(pathStates.larpExe.detail) : t('It runs the game on your PC. The launcher picks the right version for your processor.'),
      engineBad,
      `<button type="button" class="btn sm ghost" data-pick="larpExe"${off}><span>${esc(g.engine ? t('Change') : t('I already have it'))}</span></button>`,
    ),
    step(
      3, g.components, t('Install the components'),
      g.components
        ? t('DLSS, FSR, XeSS and Direct3D files are in place.')
        : g.engine && g.missing
          ? t('{0} to download: DLSS, FSR, XeSS, Direct3D. Each file is verified.', g.missing)
          : t('DLSS, FSR, XeSS and Direct3D: the files that give you more FPS.'),
      false,
      g.engine ? `<button type="button" class="btn sm ghost" data-tab="Runtimes"><span>${esc(t('Details'))}</span></button>` : '',
    ),
    step(
      4, g.pc, t('Check your PC'),
      g.pc
        ? t('Nothing to fix.')
        : g.problems
          ? t('{0} to look at to avoid crashes and low FPS. Recommended, not required.', g.problems)
          : t('Finds the usual causes of crashes and low FPS, and fixes them in one click.'),
      false,
      `<button type="button" class="btn sm${installed && !g.pc ? ' primary' : ' ghost'}" data-tab="Setup"><span>${esc(g.pc ? t('Details') : t('Check and fix'))}</span></button>`,
    ),
  ].join('')

  const main = installed && ready
    ? `<button type="button" class="btn primary guide-main" data-action="guide-finish"${off}>${icons.check}<span>${esc(t('Finish'))}</span></button>
       <span class="guide-hint">${esc(g.pc ? t('Everything is installed. You can play.') : t('Everything is installed. Step 4 is optional.'))}</span>`
    : `<button type="button" class="btn primary guide-main" data-action="guide-install"${busy || !g.game || installed ? ' disabled' : ''}>${icons.download}<span>${esc(busy ? t('Installing…') : t('Install everything for me'))}</span></button>
       <span class="guide-hint">${esc(
         !g.game
           ? t('Start with step 1: choose your game folder.')
           : busy
             ? t('You can leave this window open, it continues by itself.')
             : t('Does steps 2 and 3 by itself, from the official releases.'),
       )}</span>
       ${ready && !busy ? `<button type="button" class="link-btn" data-action="guide-finish">${esc(t('Skip'))}</button>` : ''}`

  return `
    <div class="guide-head">
      <strong>${esc(t('Getting started'))}</strong>
      <span>${doneCount} / 4</span>
    </div>
    ${renderGuideProgress()}
    <ol class="setup-steps">${steps}</ol>
    ${folderIssue ? `<div class="setup-extra-issue"><span class="dot warn"></span><span>${esc(folderIssue)}</span><button type="button" class="link-btn" data-jump-settings="game">${esc(t('Fix in Game & Paths'))}</button></div>` : ''}
    <div class="guide-foot">${main}</div>`
}

function renderFirstRunSetup(): string {
  guideHtml = renderGuideInner()
  return `<section class="onboarding-card" id="guide" aria-label="${esc(t('Getting started'))}">${guideHtml}</section>`
}

/** On the pages the guide opens, the way back to it. */
function renderGuideBack(): string {
  if (!guideActive()) return ''
  return `<div class="guide-back"><span>${esc(`${t('Getting started')} · ${guideDone(guideState())} / 4`)}</span><button type="button" class="btn sm" data-tab="Play"><span>${esc(t('Back to the guide'))}</span></button></div>`
}

function updateGuide(): void {
  const host = el('guide')
  if (!host) return
  const next = renderGuideInner()
  if (next === guideHtml) return
  guideHtml = next
  host.innerHTML = next
}

/** Steps 2 and 3 in one go: LarpCeption, then the components beside it. */
async function guideInstall(): Promise<void> {
  if (guideInstalling || updateInstalling || runtimeBusy || isBusyProcess()) return
  guideInstalling = true
  updateGuide()
  try {
    if (pathStates.larpExe.state !== 'ok') {
      await installUpdate()
      await refreshReady()
    }
    if (pathStates.larpExe.state !== 'ok') return
    await refreshRuntimes(false)
    if (packages.some(p => p.status === 'Missing')) await runRuntimeAction('all')
    await refreshSetup()
  } finally {
    guideInstalling = false
    updateChrome()
  }
}

function guideFinish(): void {
  guideRemember(false)
  renderPane()
  setNotice(
    t('All set. Your first start is long: the game prepares its shaders. Wait for the counter at the top of its window to fill up; the keys and the controller only answer after that.'),
  )
}

function renderMfgBannerOnPlay(): string {
  if (!isNvidiaGpu()) return ''
  const stack = dlssFgStackState()
  const fgVal = settingValue('frame_generation')
  const fgActive = fgVal !== 'default' && fgVal !== 'off'
  const genVal = settingValue('frame_generator')
  const usingDlssFg = fgActive && genVal !== 'fsr' && genVal !== 'xess'

  if (!stack.checked) return ''

  if (stack.streamlineReady && stack.mfgReady) {
    const enabled = config.launch.useMfgUnlocker
    return `
      <div class="mfg-inline-bar">
        <div class="mfg-inline-info">
          <span class="dot ${enabled ? 'ok' : 'hollow'}"></span>
          <span>
            <strong>MFG-Unlocker v1.7.3</strong>
            <span class="mfg-inline-sub">${
              enabled
                ? usingDlssFg
                  ? 'Active · DLSS Frame Gen unlocked for RTX 20/30/40'
                  : 'Ready · unlocks DLSS Frame Gen (2×–4×) on RTX 20/30/40'
                : 'Installed but turned off'
            }</span>
          </span>
        </div>
        <div class="mfg-inline-actions">
          ${
            !usingDlssFg
              ? `<button type="button" class="btn sm" data-action="apply-best-preset">Enable DLSS FG 2×</button>`
              : ''
          }
          <label class="switch" title="Toggle built-in MFG-Unlocker">
            <input type="checkbox" data-option="useMfgUnlocker"${enabled ? ' checked' : ''}>
            <span class="switch-track"></span>
          </label>
        </div>
      </div>`
  }

  return `
    <div class="mfg-inline-bar is-missing">
      <div class="mfg-inline-info">
        <span class="dot warn"></span>
        <span>
          <strong>Unlock Native DLSS Frame Generation</strong>
          <span class="mfg-inline-sub">Install Streamline + built-in MFG-Unlocker (RTX 20/30/40) — much cleaner than FSR FG.</span>
        </span>
      </div>
      <div class="mfg-inline-actions">
        <button type="button" class="btn sm primary" data-action="install-dlss-fg">
          ${icons.download}<span>Install &amp; Unlock</span>
        </button>
      </div>
    </div>`
}

function renderXessBannerOnPlay(): string {
  if (!runtimesChecked) return ''
  const up = settingValue('upscaler')
  const fg = settingValue('frame_generation')
  const fgActive = fg !== 'default' && fg !== 'off'
  const gen = settingValue('frame_generator')
  const wantsXess = up === 'xess' || (fgActive && gen === 'xess')
  if (!wantsXess) return ''
  const missing = packages.some(pkg => pkg.id === 'xess' && pkg.status === 'Missing')
  if (!missing) return ''
  const unavailable = !config.paths.larpExe
  const disabled = unavailable || runtimeBusy || isBusyProcess() || updateInstalling
  return `
    <div class="mfg-inline-bar is-missing">
      <div class="mfg-inline-info">
        <span class="dot warn"></span>
        <span>
          <strong>Intel XeSS 3.0.2 Runtime Required</strong>
          <span class="mfg-inline-sub">Download verified Intel XeSS SR + Frame Gen + XeLL DLLs in one click.</span>
        </span>
      </div>
      <div class="mfg-inline-actions">
        <button type="button" class="btn sm primary" data-runtime="xess" data-unavailable="${unavailable}"${disabled ? ' disabled' : ''}>
          ${icons.download}<span>Install XeSS</span>
        </button>
      </div>
    </div>`
}

function renderQuickGraphicsInner(): string {
  const up = settingValue('upscaler')
  const fg = settingValue('frame_generation')
  const fgOff = fg === 'default' || fg === 'off'
  const gen = settingValue('frame_generator')

  const row = (label: string, hint: string, control: string): string => `
      <div class="quick-item">
        <div class="quick-copy">
          <span class="quick-label">${label}</span>
          <small class="quick-hint">${hint}</small>
        </div>
        <div class="quick-pair">${control}</div>
      </div>`

  return `
    <div class="quick-grid">
      ${row(
        'Console profile',
        'Which Xbox the game runs as. Series S asks less of the GPU.',
        renderSegmentedHtml('option', 'console', config.launch.console, [
          { value: 'series-s', label: 'Series S' },
          { value: 'series-x', label: 'Series X' },
        ]),
      )}
      ${row(
        'Yasmani menu',
        config.launch.modMenuExe
          ? 'Starts Yasmani.exe with the game; F4 opens it in game.'
          : 'Pick Yasmani.exe in Settings → Game & Paths to enable.',
        `<label class="switch"><input type="checkbox" data-option="modMenu"${config.launch.modMenu ? ' checked' : ''}><span class="switch-track"></span></label>`,
      )}
      ${row(t('Resolution'), t('Size of the game window.'), renderResolutionSelectHtml('quick-resolution'))}
      ${row(
        t('Upscaler'),
        t('Draws at a lower resolution and upscales the picture.'),
        renderSegmentedHtml('setting', 'upscaler', up, segmentedTitleControls.upscaler) +
          renderUpscalerModeSelectHtml('quick-upscaler-mode', up === 'off'),
      )}
      ${row(
        t('Frame generation'),
        !fgOff && gen === 'xess' && !isIntelGpu()
          ? 'Intel XeSS runs at 2× on NVIDIA/AMD (3×/4× require Intel Arc).'
          : !fgOff && gen === 'fsr'
            ? 'AMD FSR inserts 1 generated frame (2×) on any GPU.'
            : 'Inserts generated frames between rendered ones.',
        renderSegmentedHtml('setting', 'frame_generation', fg, frameGenerationOptions()) +
          renderSegmentedHtml('setting', 'frame_generator', gen, segmentedTitleControls.frame_generator, fgOff),
      )}
      ${row(
        'FPS cap',
        'Highest frame rate the game runs at.',
        renderSegmentedHtml('setting', 'frame_rate', settingValue('frame_rate'), segmentedTitleControls.frame_rate),
      )}
    </div>
    ${renderXessBannerOnPlay()}
    ${renderMfgBannerOnPlay()}`
}

function updateQuickGraphics(): void {
  const host = el('quick-graphics-body')
  if (host) host.innerHTML = renderQuickGraphicsInner()
  updatePlayOverview()
  updateChrome()
}

function renderFactsBarInner(): string {
  const gpuShort = compactGpuName(hardware?.gpu)
  const vram = hardware?.vramBytes != null ? formatBytes(hardware.vramBytes) : ''
  const gpuLine = vram ? `${gpuShort} · ${vram}` : gpuShort
  const gameName = config.paths.gameDir ? baseName(config.paths.gameDir) : 'Not set'
  const verifiedCount = packages.filter(p => p.status === 'Verified').length
  const totalCount = packages.length || 9
  const rtOk = runtimesChecked && verifiedCount === totalCount
  const rtLabel = !runtimesChecked
    ? 'Checking runtimes…'
    : rtOk
      ? `${verifiedCount}/${totalCount} runtimes verified`
      : `${totalCount - verifiedCount} runtime${totalCount - verifiedCount === 1 ? '' : 's'} missing`

  return `
    <span class="fact-item" title="${esc(hardware?.gpu ?? '')}">
      <span class="dot ok"></span>
      <span>${esc(gpuLine)}</span>
    </span>
    <button type="button" class="fact-item clickable" data-jump-settings="game" title="${esc(config.paths.gameDir)}">
      ${icons.folder}
      <span>${esc(gameName)}</span>
    </button>
    <button type="button" class="fact-item clickable" data-tab="Runtimes">
      <span class="dot ${!runtimesChecked ? 'hollow' : rtOk ? 'ok' : 'warn'}"></span>
      <span>${esc(rtLabel)}</span>
    </button>`
}

function updateFactsBar(): void {
  const bar = el('play-facts')
  if (bar) bar.innerHTML = renderFactsBarInner()
}

/* ============================================================================
 * PLAY OVERVIEW (design J): health strip, alerts, profile, memory, picture, pad
 * ============================================================================ */

type PlayProfileId = 'perf' | 'balanced' | 'quality'

/** One click sets the settings that decide most of the memory and frame rate. */
const PLAY_PROFILES: { id: PlayProfileId; label: string; note: string; values: Record<string, string> }[] = [
  {
    id: 'perf',
    label: 'Performance',
    note: 'Textures two levels down and the upscaler on Performance: the most headroom for frame generation.',
    values: { texture_detail: '2 levels down', upscaler_mode: 'performance' },
  },
  {
    id: 'balanced',
    label: 'Balanced',
    note: 'Textures one level down and the upscaler on Balanced: sharp, and well inside a 12 GB card at 1440p.',
    values: { texture_detail: '1 level down', upscaler_mode: 'balanced' },
  },
  {
    id: 'quality',
    label: 'Quality',
    note: 'Full textures and the upscaler on Quality: the best picture, and the most video memory.',
    values: { texture_detail: 'full', upscaler_mode: 'quality' },
  },
]

/** The profile the current settings match, or undefined for a hand-made mix. */
function currentPlayProfile(): PlayProfileId | undefined {
  const norm = (key: string, v: string): string => (key === 'texture_detail' && (v === 'default' || v === '0') ? 'full' : v)
  return PLAY_PROFILES.find(p =>
    Object.entries(p.values).every(([key, value]) => norm(key, String(settingValue(key) ?? 'default')) === value),
  )?.id
}

function applyPlayProfile(id: string): void {
  const profile = PLAY_PROFILES.find(p => p.id === id)
  if (!profile) return
  for (const [key, value] of Object.entries(profile.values)) {
    values[key] = value
    pendingSettingWrites[key] = value
  }
  void flushSettingWrites(`${t('Profile')}: ${t(profile.label)}`)
  updatePlayOverview()
}

async function refreshLastRun(): Promise<void> {
  try {
    lastRun = (await invoke<LastRun | null>('last_run')) ?? undefined
  } catch {
    lastRun = undefined
  }
  updatePlayOverview()
}

const fgOnValue = (v: unknown): boolean => !!v && v !== 'off' && v !== 'default' && v !== '0'

type Health = { level: 'ok' | 'warn' | 'danger' | 'hollow'; label: string; jump?: string; tab?: string }

function playHealth(): Health[] {
  const list: Health[] = []
  const up = settingValue('upscaler')
  const fg = settingValue('frame_generation')
  if (!fgOnValue(fg)) list.push({ level: 'hollow', label: t('Frame generation off'), jump: 'upscaling' })
  else if (up === 'off') list.push({ level: 'danger', label: t('Frame generation blocked'), jump: 'upscaling' })
  else list.push({ level: 'ok', label: `${t('Frame generation')} ${String(fg).replace('x', '×')}`, jump: 'upscaling' })

  const pad = hardware?.pads?.[0]
  if (pad && config.launch.padSource === 'auto') list.push({ level: 'warn', label: `${pad.name} · SDL3`, jump: 'keybinds' })
  else if (pad) list.push({ level: 'ok', label: `${pad.name} · HID`, jump: 'keybinds' })
  else list.push({ level: 'hollow', label: t('Keyboard and mouse'), jump: 'keybinds' })

  if (bindingsState) {
    const n = keyConflicts(bindingsState.keys).length
    list.push(n ? { level: 'warn', label: t('{0} key conflicts', n), jump: 'keybinds' } : { level: 'ok', label: t('No key conflict'), jump: 'keybinds' })
  }
  if (lastRun) {
    const ratio = lastRun.usedMb / Math.max(1, lastRun.budgetMb)
    list.push({
      level: ratio >= 0.95 ? 'danger' : ratio >= 0.9 ? 'warn' : 'ok',
      label: `VRAM ${Math.round(ratio * 100)} %`,
      jump: 'graphics',
    })
  }
  if (dlss5Info?.installed) {
    list.push(dlss5Info.problem ? { level: 'warn', label: 'DLSS 5', tab: 'Runtimes' } : { level: 'ok', label: 'DLSS 5', tab: 'Runtimes' })
  }
  return list
}

type PlayAlert = { level: 'warn' | 'danger'; text: string; button?: string; action?: string; profile?: string; jump?: string }

function playAlerts(): PlayAlert[] {
  const alerts: PlayAlert[] = []
  if (fgOnValue(settingValue('frame_generation')) && settingValue('upscaler') === 'off') {
    alerts.push({
      level: 'danger',
      text: t('Frame generation is on but the upscaler is off: it never starts with the game’s own upscaling.'),
      button: t('Fix'),
      action: 'play-fix-upscaler',
    })
  }
  // A base frame rate too low for frame generation already calls for Performance:
  // the memory alert then offers the same profile, so the two never disagree.
  const lowBase = lastRun?.baseFps != null && lastRun.baseFps < 30 && fgOnValue(settingValue('frame_generation'))
  if (lastRun) {
    const ratio = lastRun.usedMb / Math.max(1, lastRun.budgetMb)
    const current = currentPlayProfile()
    // Balanced already frees about a gigabyte of textures over Full: no need to push further.
    if (ratio >= 0.93 && current !== 'perf' && current !== 'balanced') {
      alerts.push({
        level: lastRun.crashed ? 'danger' : 'warn',
        text: lastRun.crashed
          ? t('Your last game crashed with the video memory almost full ({0} %). A lighter profile leaves the card room.', Math.round(ratio * 100))
          : t('Your last game filled {0} % of the video memory. A lighter profile avoids a crash.', Math.round(ratio * 100)),
        button: lowBase ? t('Switch to Performance') : t('Switch to Balanced'),
        action: 'play-profile',
        profile: lowBase ? 'perf' : 'balanced',
      })
    } else if (lastRun.crashed) {
      alerts.push({ level: 'warn', text: t('Your last game ended on a crash.'), button: t('Open Logs Folder'), action: 'open-logs' })
    }
  }
  // The frame rate of the game itself in the last run (before frame generation).
  const base = lastRun?.baseFps
  if (base != null) {
    const fps = base.toFixed(1).replace('.', ',')
    const fgOn = fgOnValue(settingValue('frame_generation'))
    const current = currentPlayProfile()
    if (fgOn && base < 30) {
      // The memory alert above already offers Performance: one button is enough.
      const memoryOffersPerf = alerts.some(a => a.profile === 'perf')
      alerts.push({
        level: 'warn',
        text: t('Your last game ran at {0} fps before frame generation: too low, generated frames add lag without making it smooth. Aim for 40 or more.', fps),
        button: memoryOffersPerf ? undefined : current === 'perf' ? t('Turn frame generation off') : t('Switch to Performance'),
        action: current === 'perf' ? 'play-fg-off' : 'play-profile',
        profile: current === 'perf' ? undefined : 'perf',
      })
    } else if (!fgOn && base >= 40 && base < 45 && !isSeriesS() && isNvidiaGpu()) {
      alerts.push({
        level: 'warn',
        text: t('Your last game ran at {0} fps: just under the game’s 60. Frame generation ×2 closes the gap.', fps),
        button: t('Turn on ×2'),
        action: 'play-fg-2x',
      })
    }
    if (settingValue('upscaler') === 'off' && outputPixels() >= 2560 * 1440 && base < 45) {
      alerts.push({
        level: 'warn',
        text: t('No upscaler at this size, and your last game ran at {0} fps. Upscaling renders fewer pixels for almost the same picture.', fps),
        button: t('Fix'),
        action: 'play-fix-upscaler',
      })
    }
  }
  if (bindingsState && keyConflicts(bindingsState.keys).length) {
    alerts.push({ level: 'warn', text: t('Some keys do two things at once in game.'), button: t('Open controls'), jump: 'keybinds' })
  }
  return alerts
}

function renderPlayOverviewInner(): string {
  const health = playHealth()
  const alerts = playAlerts()
  const worst = health.some(h => h.level === 'danger') ? 'danger' : health.some(h => h.level === 'warn') ? 'warn' : 'ok'
  const headline = worst === 'ok' ? t('Everything is ready') : worst === 'warn' ? t('Ready, with one thing to look at') : t('Something will get in the way')
  const chip = (h: Health): string => {
    const target = h.tab ? `data-tab="${esc(h.tab)}"` : h.jump ? `data-jump-settings="${esc(h.jump)}"` : ''
    return `<button type="button" class="ov-chip is-${h.level}" ${target}><span class="dot ${h.level === 'hollow' ? 'hollow' : h.level}"></span><span>${esc(h.label)}</span></button>`
  }
  const alertHtml = alerts
    .map(a => {
      const btn = !a.button
        ? ''
        : a.jump
          ? `<button type="button" class="btn sm primary" data-jump-settings="${esc(a.jump)}">${esc(a.button)}</button>`
          : `<button type="button" class="btn sm primary" data-action="${esc(a.action ?? '')}"${a.profile ? ` data-profile="${esc(a.profile)}"` : ''}>${esc(a.button)}</button>`
      return `<div class="ov-alert is-${a.level}" role="status"><span class="dot ${a.level}"></span><span class="ov-alert-text">${esc(a.text)}</span>${btn}</div>`
    })
    .join('')

  const current = currentPlayProfile()
  const profileNote = current ? t(PLAY_PROFILES.find(p => p.id === current)!.note) : t('Your own mix of settings. Pick a profile to reset them in one click.')
  const profileButtons = PLAY_PROFILES.map(
    p => `<button type="button" class="seg-btn" data-action="play-profile" data-profile="${p.id}" aria-pressed="${current === p.id}">${esc(t(p.label))}</button>`,
  ).join('')

  let vramCard: string
  if (lastRun) {
    const used = lastRun.usedMb / 1024
    const budget = lastRun.budgetMb / 1024
    const ratio = lastRun.usedMb / Math.max(1, lastRun.budgetMb)
    const level = ratio >= 0.95 ? 'danger' : ratio >= 0.9 ? 'warn' : 'ok'
    const fmt = (gb: number): string => gb.toFixed(1).replace('.', ',')
    const sub =
      level === 'ok'
        ? t('Peak of your last game. {0} GB to spare.', fmt(Math.max(0, budget - used)))
        : t('Peak of your last game: too close to the limit, the game can crash in town.')
    vramCard = `
      <div class="ov-card">
        <div class="ov-row"><span class="ov-label">${esc(t('Video memory'))}</span><span class="ov-sub"><b class="ov-num">${fmt(used)}</b> / ${fmt(budget)} ${esc(t('GB'))}</span></div>
        <div class="ov-gauge is-${level}"><span style="width:${Math.min(100, Math.round(ratio * 100))}%"></span></div>
        <span class="ov-sub${level === 'ok' ? '' : ' is-' + level}">${esc(sub)}</span>
      </div>`
  } else {
    vramCard = `
      <div class="ov-card">
        <span class="ov-label">${esc(t('Video memory'))}</span>
        <span class="ov-big">${hardware?.vramBytes ? esc(formatBytes(hardware.vramBytes)) : '—'}</span>
        <span class="ov-sub">${esc(t('Play once and the launcher shows how much of it the game really uses.'))}</span>
      </div>`
  }

  const streamLine = config.launch.streamBudget ? t('Streaming budget: {0} MB (yours).', config.launch.streamBudget) : ''
  vramCard = vramCard.replace(/<\/div>\s*$/, streamLine ? `<span class="ov-sub">${esc(streamLine)}</span></div>` : '</div>')

  const up = settingValue('upscaler')
  const fg = settingValue('frame_generation')
  const res = config.launch.resolution === 'native' ? nativeResolutionLabel() : config.launch.resolution === 'default' ? defaultResolutionLabel() : formatChoiceLabel(config.launch.resolution)
  const upLabel = up === 'default' ? t('Upscaler Auto') : up === 'off' ? t('No upscaler') : String(up).toUpperCase()
  const fgLabel = fgOnValue(fg) ? `${t('frame generation')} ${String(fg).replace('x', '×')}` : t('no frame generation')

  const pad = hardware?.pads?.[0]
  const padName = pad ? pad.name : t('Keyboard and mouse')
  const padSub = pad
    ? `${config.launch.padSource === 'native' ? t('PlayStation reader (HID)') : t('Auto reader (SDL3)')} · ${config.launch.dsTriggers ? t('adaptive triggers on') : t('adaptive triggers off')}`
    : t('No PlayStation controller found. Xbox pads work as they are.')

  return `
    <div class="ov-health">
      <span class="ov-health-main"><span class="dot ${worst}"></span>${esc(headline)}</span>
      <span class="ov-sep" aria-hidden="true"></span>
      ${health.map(chip).join('')}
    </div>
    ${alertHtml}
    <div class="ov-grid">
      <div class="ov-card">
        <span class="ov-label">${esc(t('Profile'))}</span>
        <div class="segmented" role="radiogroup" aria-label="${esc(t('Profile'))}">${profileButtons}</div>
        <span class="ov-sub">${esc(profileNote)}</span>
      </div>
      ${vramCard}
      <button type="button" class="ov-card ov-link" data-jump-settings="graphics">
        <span class="ov-label">${esc(t('Picture'))}</span>
        <span class="ov-big">${esc(res)}</span>
        <span class="ov-sub">${esc(upLabel)} · ${esc(fgLabel)}</span>
        ${lastRun?.baseFps != null ? `<span class="ov-sub">${esc(t('Last game: {0} fps before frame generation', lastRun.baseFps.toFixed(1).replace('.', ',')))}</span>` : ''}
      </button>
      <button type="button" class="ov-card ov-link" data-jump-settings="keybinds">
        <span class="ov-label">${esc(t('Controller'))}</span>
        <span class="ov-big">${esc(padName)}</span>
        <span class="ov-sub">${esc(padSub)}</span>
      </button>
    </div>`
}

function updatePlayOverview(): void {
  const host = el('play-overview')
  if (host) host.innerHTML = renderPlayOverviewInner()
}

function renderPlay(): string {
  if (guideActive()) {
    return `
      <div class="play-stack">
        ${renderFirstRunSetup()}
      </div>`
  }

  return `
    <div class="play-stack">
      <section class="live-panel" id="hero-telemetry" aria-label="Live game stats" hidden>
        <div class="live-stat">
          <span class="live-stat-label">Frame rate</span>
          <span class="live-stat-val" id="telemetry-fps">—</span>
        </div>
        <div class="live-stat">
          <span class="live-stat-label">Frame time</span>
          <span class="live-stat-val" id="telemetry-ms">—</span>
        </div>
        <div class="live-stat">
          <span class="live-stat-label">Session</span>
          <span class="live-stat-val" id="telemetry-elapsed">00:00</span>
        </div>
      </section>
        <div class="shader-drawer" id="shader-drawer" aria-label="Shader preparation" hidden>
          <div class="shader-drawer-top">
            <div class="shader-drawer-title">
              <span class="dot live"></span>
              <span>Preparing Shaders</span>
              <span class="shader-drawer-msg" id="shader-msg">Starting…</span>
            </div>
            <div class="shader-drawer-right">
              <button type="button" class="btn sm" id="shader-cancel" data-action="stop-process">Cancel</button>
            </div>
          </div>
          <div class="progress-track indeterminate" id="shader-track" role="progressbar" aria-label="Shader preparation progress">
            <div class="progress-fill" style="width:34%"></div>
          </div>
          <dl class="shader-counters">
            <div class="shader-counter"><dt>Elapsed</dt><dd id="shader-c-elapsed">00:00</dd></div>
          </dl>
        </div>

      <section class="ov" id="play-overview" aria-label="${esc(t('Overview'))}">${renderPlayOverviewInner()}</section>

      <section class="quick-card" aria-label="Quick graphics settings">
        <div class="section-head">
          <h2 class="section-title">Quick settings</h2>
          <button type="button" class="link-btn" data-jump-settings="graphics">
            <span>All settings</span>${icons.arrowRight}
          </button>
        </div>
        <div id="quick-graphics-body">${renderQuickGraphicsInner()}</div>
      </section>

      <footer class="facts-bar" id="play-facts">${renderFactsBarInner()}</footer>
    </div>`
}

/* ============================================================================
 * SETTINGS VIEW (Downhill Revived Style: Clean Tabs, Flat Rows, Auto-Save)
 * ============================================================================ */

function renderTitleSettingRow(def: Definition): string {
  const isRes = def.launchOnly && def.key === 'resolution'
  const current = isRes ? config.launch.resolution : settingValue(def.key)
  const modified = isRes ? isLaunchModified('resolution') : isTitleModified(def.key)
  const dim = getFieldDimState(def.key)
  const id = 'setting-' + def.key
  const desc = dim.disabled && dim.offHint ? dim.offHint : friendlyDescriptions[def.key] ?? def.description

  let controlHtml = ''
  let cellClass = 'setting-control-cell'

  if (!isRes && (def.key === 'upscaler_sharpening' || def.key === 'gamma')) {
    const sl = formatSliderReadout(def.key, current)
    controlHtml = `
      <div class="slider-control">
        <input type="range" id="${id}" class="slider-input ${sl.isDefault ? 'is-default' : ''}"
          data-slider="${esc(def.key)}" min="${sl.min}" max="${sl.max}" step="1" value="${sl.index}"
          style="--fill:${sl.pct}%" aria-label="${esc(def.label)}"${dim.disabled ? ' disabled' : ''}>
        <span class="slider-readout ${sl.isDefault ? 'is-default' : ''}" id="slider-readout-${esc(def.key)}">${esc(sl.text)}</span>
      </div>`
  } else if (!isRes && segmentedTitleControls[def.key]) {
    const segOptions = def.key === 'frame_generation' ? frameGenerationOptions() : segmentedTitleControls[def.key]
    controlHtml = renderSegmentedHtml('setting', def.key, current, segOptions, dim.disabled)
  } else if (!isRes && isBinarySwitchDef(def)) {
    controlHtml = renderSegmentedHtml(
      'setting',
      def.key,
      current,
      [
        { value: 'default', label: 'Auto' },
        { value: 'off', label: 'Off' },
        { value: 'on', label: 'On' },
      ],
      dim.disabled,
    )
  } else {
    cellClass += ' wide'
    const defaultLabel = isRes
      ? defaultResolutionLabel()
      : def.defaultDetail
        ? `${t('Auto')} (${t(formatChoiceLabel(def.defaultDetail))})`
        : t('Auto')
    const nativeResLabel = nativeResolutionLabel()
    const opts: [string, string][] = [
      ['default', defaultLabel],
      ...choicesFor(def.key, def.choices).map(choice => [choice, isRes && choice === 'native' ? nativeResLabel : t(formatChoiceLabel(choice))] as [string, string]),
    ]
    const attr = isRes ? 'data-option="resolution"' : `data-setting="${esc(def.key)}"`
    controlHtml = `
      <div class="select-wrap">
        <select id="${id}" class="select-native" ${attr}${dim.disabled ? ' disabled' : ''}>
          ${opts.map(([v, l]) => `<option value="${esc(v)}"${current === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}
        </select>
        <span class="select-chevron">${icons.chevron}</span>
      </div>`
  }

  return `
    <div class="setting-row ${modified ? 'is-modified' : ''} ${dim.disabled ? 'is-dimmed' : ''}" data-row-key="${esc(def.key)}">
      <div class="setting-info">
        <div class="setting-label-row">
          <label class="setting-label" for="${id}">${esc(t(def.label))}</label>
          <span class="mod-dot" title="${esc(t('Modified from default'))}"></span>
        </div>
        <p class="setting-desc">${esc(t(desc))}</p>
      </div>
      <div class="${cellClass}">
        <button type="button" class="btn sm icon-only ghost revert-btn"
          data-revert-kind="${isRes ? 'option' : 'setting'}" data-revert-key="${esc(def.key)}"
          title="Reset ${esc(t(def.label))}" aria-label="Reset ${esc(t(def.label))}"${dim.disabled ? ' disabled' : ''}>${icons.revert}</button>
        ${controlHtml}
      </div>
    </div>`
}

function renderLaunchFieldRow(field: LaunchFieldMeta): string {
  const id = 'option-' + field.key
  const val = config.launch[field.key]
  const modified = isLaunchModified(field.key)
  const dim = getFieldDimState(field.key)

  let desc = dim.disabled && dim.offHint ? dim.offHint : field.description
  let extraAction = ''

  if (field.key === 'useMfgUnlocker' && !dim.disabled) {
    const stack = dlssFgStackState()
    if (stack.checked) {
      if (stack.streamlineReady && stack.mfgReady) {
        desc = 'MFG-Unlocker v1.7.3 verified — unlocks native DLSS Frame Gen (2×–4×) on RTX 20/30/40.'
      } else {
        desc = 'Requires NVIDIA Streamline + MFG-Unlocker runtimes to unlock DLSS Frame Gen on RTX 20/30/40.'
        extraAction = `<button type="button" class="btn sm primary" data-action="install-dlss-fg">${icons.download}<span>Install</span></button>`
      }
    }
  }

  if (field.control === 'dll' || field.control === 'exe') {
    const pathId = 'path-' + field.key
    const strVal = String(val ?? '')
    return `
      <div class="setting-row is-path-row ${modified ? 'is-modified' : ''}" data-row-key="${esc(field.key)}">
        <div class="setting-path-head">
          <div class="setting-info">
            <div class="setting-label-row">
              <label class="setting-label" for="${pathId}">${esc(field.label)}</label>
              <span class="mod-dot" title="Modified from default"></span>
            </div>
            <p class="setting-desc">${esc(desc)}</p>
          </div>
          <button type="button" class="btn sm icon-only ghost revert-btn"
            data-revert-kind="option" data-revert-key="${esc(field.key)}"
            title="Clear ${esc(field.label)}" aria-label="Clear ${esc(field.label)}">${icons.revert}</button>
        </div>
        <div class="path-input-group">
          <input class="input" id="${pathId}" data-path="${esc(field.key)}" spellcheck="false"
            value="${esc(strVal)}" placeholder="${esc(field.placeholder ?? '')}" title="${esc(strVal)}">
          ${strVal ? `<button type="button" class="btn sm icon-only ghost" data-clear-path="${esc(field.key)}" title="Clear" aria-label="Clear">${icons.close}</button>` : ''}
          <button type="button" class="btn sm" data-pick="${esc(field.key)}">${icons.folder}<span>Browse</span></button>
        </div>
      </div>`
  }

  let controlHtml = ''
  let cellClass = 'setting-control-cell'

  if (field.control === 'segmented' && field.choices) {
    controlHtml = renderSegmentedHtml(
      'option',
      field.key,
      String(val),
      field.choices.map(([v, l]) => ({ value: v, label: l })),
      dim.disabled,
    )
  } else if (field.control === 'select' && field.choices) {
    cellClass += ' wide'
    controlHtml = `
      <div class="select-wrap">
        <select id="${id}" class="select-native" data-option="${esc(field.key)}"${dim.disabled ? ' disabled' : ''}>
          ${field.choices.map(([v, l]) => `<option value="${esc(v)}"${String(val) === v ? ' selected' : ''}>${esc(t(l))}</option>`).join('')}
        </select>
        <span class="select-chevron">${icons.chevron}</span>
      </div>`
  } else if (field.control === 'toggle') {
    controlHtml = `
      ${extraAction}
      <label class="switch">
        <input id="${id}" type="checkbox" data-option="${esc(field.key)}"${val ? ' checked' : ''}${dim.disabled ? ' disabled' : ''}>
        <span class="switch-track"></span>
      </label>`
  } else {
    cellClass += ' num-cell'
    controlHtml = `
      <div class="num-wrap ${field.unit ? 'has-unit' : ''}">
        <input id="${id}" class="input" type="number" data-option="${esc(field.key)}"
          value="${val == null ? '' : esc(val)}"
          ${field.min != null ? `min="${field.min}"` : ''}
          ${field.max != null ? `max="${field.max}"` : ''}
          step="${field.control === 'integer' ? '1' : 'any'}"
          placeholder="${esc(t(field.placeholder ?? ''))}"${dim.disabled ? ' disabled' : ''}>
        ${field.unit ? `<span class="num-unit">${esc(field.unit)}</span>` : ''}
      </div>`
  }

  return `
    <div class="setting-row ${modified ? 'is-modified' : ''} ${dim.disabled ? 'is-dimmed' : ''}" data-row-key="${esc(field.key)}">
      <div class="setting-info">
        <div class="setting-label-row">
          <label class="setting-label" for="${id}">${esc(t(field.label))}</label>
          <span class="mod-dot" title="${esc(t('Modified from default'))}"></span>
        </div>
        <p class="setting-desc">${esc(t(desc))}</p>
      </div>
      <div class="${cellClass}">
        <button type="button" class="btn sm icon-only ghost revert-btn"
          data-revert-kind="option" data-revert-key="${esc(field.key)}"
          title="Reset ${esc(t(field.label))}" aria-label="Reset ${esc(t(field.label))}"${dim.disabled ? ' disabled' : ''}>${icons.revert}</button>
        ${controlHtml}
      </div>
    </div>`
}

function renderPathSettingRow(key: keyof Paths): string {
  const field = pathFields.find(f => f.key === key)!
  const val = config.paths[key]
  const st = pathStates[key]
  const dotCls = st.state === 'ok' ? 'ok' : st.state === 'optional' ? 'hollow' : 'warn'
  const stateCls = st.state === 'ok' ? 'ok' : st.state === 'optional' ? '' : 'warn'
  const clearBtn =
    field.optional && val
      ? `<button type="button" class="btn sm icon-only ghost" data-clear-path="${field.key}" title="Clear ${esc(field.label)}" aria-label="Clear ${esc(field.label)}">${icons.close}</button>`
      : ''

  return `
    <div class="setting-row is-path-row" data-path-row="${field.key}">
      <div class="setting-path-head">
        <div class="setting-info">
          <div class="setting-label-row">
            <span class="dot ${dotCls}" id="path-dot-${field.key}"></span>
            <label class="setting-label" for="path-${field.key}">${esc(field.label)}</label>
            <span class="path-state-inline ${stateCls}" id="path-state-${field.key}">${esc(st.detail)}</span>
          </div>
          <p class="setting-desc">${esc(field.help)}</p>
        </div>
      </div>
      <div class="path-input-group">
        <input class="input" id="path-${field.key}" data-path="${field.key}" spellcheck="false"
          value="${esc(val)}" placeholder="${esc(field.help)}" title="${esc(val)}">
        ${clearBtn}
        <button type="button" class="btn sm" data-pick="${field.key}">${icons.folder}<span>Browse</span></button>
      </div>
    </div>`
}

function renderFieldByKey(key: string): string {
  const def = definitions.get(key)
  if (def) return renderTitleSettingRow(def)
  const lf = launchFields.find(f => f.key === key)
  if (lf) return renderLaunchFieldRow(lf)
  return ''
}

function renderUpscalingCallout(): string {
  const nvidia = isNvidiaGpu()
  const stack = dlssFgStackState()

  if (!nvidia) {
    return `
      <div class="callout" role="note">
        <div class="callout-body">
          <span class="callout-icon">${icons.info}</span>
          <p class="callout-text">
            <strong>Recommended Setup:</strong> Enable <strong>FSR Quality</strong> and <strong>FSR 2× Frame Generation</strong> for smooth 60+ FPS on AMD and Intel GPUs.
          </p>
        </div>
        <div class="callout-actions">
          <button type="button" class="btn sm primary" data-action="apply-best-preset">Apply FSR 2× Setup</button>
        </div>
      </div>`
  }

  const needsInstall = stack.checked && (!stack.streamlineReady || !stack.mfgReady)
  return `
    <div class="callout" role="note">
      <div class="callout-body">
        <span class="callout-icon">${icons.spark}</span>
        <p class="callout-text">
          <strong>Native DLSS Frame Gen (RTX 20/30/40/50):</strong> Built-in <strong>MFG-Unlocker v1.7.3</strong> unlocks NVIDIA Streamline DLSS Frame Generation (2×–4×) + Reflex with far cleaner image quality than FSR Frame Gen.
        </p>
      </div>
      <div class="callout-actions">
        ${
          needsInstall
            ? `<button type="button" class="btn sm primary" data-action="install-dlss-fg">${icons.download}<span>Install DLSS FG + MFG</span></button>`
            : ''
        }
        <button type="button" class="btn sm ${needsInstall ? '' : 'primary'}" data-action="apply-best-preset">Apply Best RTX Setup</button>
      </div>
    </div>`
}

function renderDlssRuntimeCallouts(): string {
  if (!runtimesChecked) return ''
  const dlssAvailable = !getFieldDimState('dlssInt8').disabled
  const fg = settingValue('frame_generation')
  const fgActive = fg !== 'default' && fg !== 'off'
  const wantsXess = settingValue('upscaler') === 'xess' || (fgActive && settingValue('frame_generator') === 'xess')
  const features = [
    { enabled: wantsXess, id: 'xess', label: 'Intel XeSS 3.0.2' },
    { enabled: dlssAvailable && settingValue('ray_reconstruction') === 'on', id: 'dlss-rr', label: 'DLSS Ray Reconstruction' },
    { enabled: dlssAvailable && config.launch.dlssInt8 !== 'off', id: 'dlss-int8', label: 'DLSS INT8 Accelerator' },
  ]
  const unavailable = !config.paths.larpExe
  const disabled = unavailable || runtimeBusy || isBusyProcess() || updateInstalling
  return features
    .filter(({ enabled, id }) => enabled && packages.some(pkg => pkg.id === id && pkg.status === 'Missing'))
    .map(({ id, label }) => `
      <div class="callout" role="note">
        <div class="callout-body">
          <span class="callout-icon">${icons.info}</span>
          <p class="callout-text">Install the <strong>${esc(label)}</strong> runtime to use this setting.</p>
        </div>
        <div class="callout-actions">
          <button type="button" class="btn sm primary" data-runtime="${esc(id)}" data-unavailable="${unavailable}"${disabled ? ' disabled' : ''}>
            ${icons.download}<span>Install ${esc(label)}</span>
          </button>
        </div>
      </div>`)
    .join('')
}

/**
 * DLSS 5, installed by the launcher itself: ReShade as `dxgi.dll`, the
 * DLSS5-Feeder add-on, LumeniteFX and their ini files. Nothing external is
 * downloaded and run, and `data\` and `cache\` are never touched.
 */
function renderDlss5Section(): string {
  const info = dlss5Info
  const busy = dlss5Loading || dlss5Busy
  let status = t('Not installed.')
  if (dlss5Loading) {
    status = t('Reading the game folder…')
  } else if (info?.problem) {
    status = t('Unavailable: {0}', translateText(info.problem))
  } else if (info?.installed) {
    const when = info.installedAt ? new Date(info.installedAt * 1000).toLocaleDateString() : ''
    status = t(
      'Installed ({0} files) · Feeder {1} · ReShade {2} · RenoDX {3} · {4}',
      info.files.length,
      info.feederVersion ?? '?',
      info.reshadeVersion ?? '?',
      info.renodxVersion ?? '?',
      when,
    )
  } else if (info) {
    status = t('Not installed. About 60 MB of downloads; data\\ and cache\\ are left alone.')
  }
  const missing =
    info && info.missing.length > 0
      ? `<p class="setting-desc">${esc(
          t(
            '{0} file(s) were deleted since the install; install again to put them back.',
            String(info.missing.length),
          ),
        )}</p>`
      : ''
  const label = info?.installed ? t('Reinstall') : t('Install DLSS 5')
  const removeButton = info?.installed
    ? `<button type="button" class="btn sm" data-action="dlss5-remove"${busy ? ' disabled' : ''}>
              ${icons.revert}<span>${esc(t('Remove'))}</span>
            </button>`
    : ''
  return `
    <div class="adv-section">
      <h3 class="adv-section-title">${esc(t('DLSS 5 — Neural Rendering'))}</h3>
      <p class="adv-section-hint">${esc(
        t(
          "DLSS 5 replaces the upscaler with the leaked neural build: ReShade, the DLSS5-Feeder add-on (LumeniteFX supplies its motion vectors), the RenoDX DLSS5 neural consumer and the NVIDIA DLSSNR runtime. The launcher installs it itself, straight into the game folder — ReShade becomes dxgi.dll, the effects go under reshade-shaders\\. In game, Home opens ReShade: the DLSS 5 Neural Rendering tab (F6 inside it) drives the neural pass. Needs an RTX card.",
        ),
      )}</p>
      <div class="flat-rows">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row"><span class="setting-label">${esc(t('Neural rendering (DLSS 5)'))}</span></div>
            <p class="setting-desc" data-dlss5-stage>${esc(status)}</p>
            ${missing}
          </div>
          <div class="setting-control-cell">
            ${removeButton}
            <button type="button" class="btn sm primary" data-action="dlss5-install"${busy || Boolean(info?.problem) ? ' disabled' : ''}>
              ${icons.download}<span>${esc(label)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>`
}

function formatKeyLabel(token: string): string {
  const map: Record<string, string> = {
    Mouse1: 'LMB',
    Mouse2: 'RMB',
    Mouse3: 'MMB',
    Mouse4: 'MB4',
    Mouse5: 'MB5',
    WHEELUP: 'Wheel \u2191',
    WHEELDOWN: 'Wheel \u2193',
    CAPSLOCK: 'Caps',
    BACKSPACE: 'Bksp',
    SPACE: 'Space',
    ENTER: 'Enter',
    ESC: 'Esc',
    SHIFT: 'Shift',
    CTRL: 'Ctrl',
    ALT: 'Alt',
    TAB: 'Tab',
    LEFT: '\u2190',
    UP: '\u2191',
    RIGHT: '\u2192',
    DOWN: '\u2193',
    NUMADD: 'Num +',
    NUMSUBTRACT: 'Num -',
    NUMMULTIPLY: 'Num *',
    NUMDIVIDE: 'Num /',
    NUMDECIMAL: 'Num .',
    NUMENTER: 'Num Ent',
    PRINTSCREEN: 'PrtSc',
    SCROLLLOCK: 'ScrLk',
    PAGEUP: 'PgUp',
    PAGEDOWN: 'PgDn',
    INSERT: 'Ins',
    DELETE: 'Del',
    HOME: 'Home',
    END: 'End',
    PAUSE: 'Pause',
  }
  if (map[token]) return map[token]
  if (/^NUM[0-9]$/.test(token)) return `Num ${token.slice(3)}`
  if (/^0x[0-9a-f]{2}$/i.test(token)) {
    const code = Number.parseInt(token.slice(2), 16)
    const vkNames: Record<number, string> = {
      0x14: 'Caps',
      0x21: 'PgUp',
      0x22: 'PgDn',
      0x23: 'End',
      0x24: 'Home',
      0x2d: 'Ins',
      0x2e: 'Del',
      0xa0: 'LShift',
      0xa1: 'RShift',
      0xa2: 'LCtrl',
      0xa3: 'RCtrl',
      0xa4: 'LAlt',
      0xa5: 'RAlt',
      0xba: ';',
      0xbb: '=',
      0xbc: ',',
      0xbd: '-',
      0xbe: '.',
      0xbf: '/',
      0xc0: '`',
      0xdb: '[',
      0xdc: '\\',
      0xdd: ']',
      0xde: "'",
    }
    if (vkNames[code]) return vkNames[code]
  }
  return token
}

function domKeyToToken(event: KeyboardEvent): string | null {
  const { code, key } = event
  // The engine polls Windows virtual keys, and a letter key reports the
  // character its layout produces: on AZERTY the key printed "Z" (where QWERTY
  // has W) reports VK_Z. Reading `key` is what makes a French keyboard record
  // the key the player actually pressed; reading the physical position would
  // store W and that bind would never fire in game.
  const numpad: Record<string, string> = {
    NumpadAdd: 'NUMADD',
    NumpadSubtract: 'NUMSUBTRACT',
    NumpadMultiply: 'NUMMULTIPLY',
    NumpadDivide: 'NUMDIVIDE',
    NumpadDecimal: 'NUMDECIMAL',
  }
  // Numpad first: with NumLock on it also reports a plain digit as `key`.
  if (numpad[code]) return numpad[code]
  if (/^Numpad([0-9])$/.test(code)) return 'NUM' + code.slice(6)
  if (/^[a-z]$/i.test(key)) return key.toUpperCase()
  // Digit keys keep their position: their virtual key is VK_1..VK_0 on every
  // layout, even when the cap prints `&` (AZERTY) or `"` (German).
  if (/^Digit([0-9])$/.test(code)) return code.slice(5)
  // Non-Latin layouts still fall back to the physical key position.
  if (/^Key([A-Z])$/.test(code)) return code.slice(3)
  if (key.length === 1 && /^[a-z0-9]$/i.test(key)) return key.toUpperCase()
  const named: Record<string, string> = {
    Backspace: 'BACKSPACE',
    Tab: 'TAB',
    Enter: 'ENTER',
    NumpadEnter: 'NUMENTER',
    ShiftLeft: 'SHIFT',
    ShiftRight: 'SHIFT',
    ControlLeft: 'CTRL',
    ControlRight: 'CTRL',
    AltLeft: 'ALT',
    AltRight: 'ALT',
    CapsLock: 'CAPSLOCK',
    Space: 'SPACE',
    Escape: 'ESC',
    PrintScreen: 'PRINTSCREEN',
    ScrollLock: 'SCROLLLOCK',
    Pause: 'PAUSE',
    ArrowLeft: 'LEFT',
    ArrowUp: 'UP',
    ArrowRight: 'RIGHT',
    ArrowDown: 'DOWN',
  }
  if (named[code]) return named[code]
  if (/^F([1-9]|1[0-2])$/.test(code)) {
    return code
  }
  const extraVk: Record<string, number> = {
    CapsLock: 0x14,
    PageUp: 0x21,
    PageDown: 0x22,
    End: 0x23,
    Home: 0x24,
    Insert: 0x2d,
    Delete: 0x2e,
    Semicolon: 0xba,
    Equal: 0xbb,
    Comma: 0xbc,
    Minus: 0xbd,
    Period: 0xbe,
    Slash: 0xbf,
    Backquote: 0xc0,
    BracketLeft: 0xdb,
    Backslash: 0xdc,
    BracketRight: 0xdd,
    Quote: 0xde,
  }
  if (extraVk[code] != null) {
    return '0x' + extraVk[code].toString(16).toUpperCase().padStart(2, '0')
  }
  return null
}

function mouseButtonToToken(button: number): string | null {
  switch (button) {
    case 0:
      return 'Mouse1'
    case 2:
      return 'Mouse2'
    case 1:
      return 'Mouse3'
    case 3:
      return 'Mouse4'
    case 4:
      return 'Mouse5'
    default:
      return null
  }
}

async function refreshBindings(notify = false): Promise<void> {
  bindingsLoading = true
  bindingsError = undefined
  try {
    const payload = await invoke<BindingsPayload>('load_bindings', {
      bindingsPath: config.paths.bindings,
      larpExe: config.paths.larpExe,
      dataDir: config.paths.dataDir,
    })
    bindingsState = payload.bindings
    bindingsPath = payload.path
    bindingsExists = payload.exists
    if (notify) setNotice('Reloaded controls.ini from disk.')
  } catch (error) {
    bindingsError = error instanceof Error ? error.message : String(error)
    if (notify) setNotice(error, true)
  } finally {
    bindingsLoading = false
    if (tab === 'Settings' && settingsTab === 'keybinds') drawSettingsTabContent()
    updatePlayOverview()
  }
}

async function persistBindings(label = 'Saved'): Promise<void> {
  if (!bindingsState) return
  savingCount++
  updateSyncPill()
  try {
    const payload = await invoke<BindingsPayload>('save_bindings', {
      bindingsPath: config.paths.bindings,
      larpExe: config.paths.larpExe,
      dataDir: config.paths.dataDir,
      bindings: bindingsState,
    })
    bindingsState = payload.bindings
    bindingsPath = payload.path
    bindingsExists = payload.exists
    bindingsError = undefined
    flashSaved(label)
  } catch (error) {
    setNotice(error, true)
  } finally {
    savingCount = Math.max(0, savingCount - 1)
    updatePlayOverview()
    updateSyncPill()
  }
}

function scheduleBindingsSave(label = 'Saved', delay = 180): void {
  window.clearTimeout(bindingsSaveTimer)
  bindingsSaveTimer = window.setTimeout(() => {
    void persistBindings(label)
  }, delay)
}

function commitCapturedKey(token: string): void {
  if (!capturingBind || !bindingsState) return
  const { action, index } = capturingBind
  capturingBind = null
  // Editing one key freezes the layout: the engine expands a preset itself, so
  // a single change has to turn the file into a full Custom layout.
  bindingsState.profile = 'custom'
  const current = [...(bindingsState.keys[action] ?? [])]
  const existingIdx = current.findIndex(k => k.toLowerCase() === token.toLowerCase())
  if (index === null) {
    if (existingIdx === -1) current.push(token)
  } else {
    if (existingIdx !== -1 && existingIdx !== index) {
      current.splice(existingIdx, 1)
    }
    const targetIdx = Math.min(index, current.length)
    if (targetIdx < current.length) current[targetIdx] = token
    else current.push(token)
  }
  bindingsState.keys[action] = current
  drawSettingsTabContent()
  void persistBindings('Keybind saved')
}

function renderAppearanceSection(): string {
  const active = detectActivePreset(config.theme)
  const custom = hasCustomTokenOverrides(config.theme)
  const preset = getPreset(active)
  const resolved = resolveEffectiveTokens(config.theme)
  const chips = PALETTE_PRESETS.map(p => {
    const pressed = p.id === active && !custom
    return `<button type="button" class="theme-chip" data-preset="${p.id}" aria-pressed="${pressed}" title="${esc(p.tagline)}">
      <span class="theme-chip-dots" aria-hidden="true">
        <span style="background:${p.tokens.bg}"></span>
        <span style="background:${p.tokens.surface}"></span>
        <span style="background:${p.tokens.accent}"></span>
      </span>
      <span>${esc(p.name)}</span>
    </button>`
  }).join('')

  const currentLang = config.language ?? 'en'
  const langSelectHtml = `
    <div class="select-wrap">
      <select id="launcher-language" class="select-native" data-launcher-language="1">
        ${LAUNCHER_LANGUAGES.map(([code, label]) => `<option value="${esc(code)}"${currentLang === code ? ' selected' : ''}>${esc(label)}</option>`).join('')}
      </select>
      <span class="select-chevron">${icons.chevron}</span>
    </div>`

  return `
    <div class="adv-section">
      <h3 class="adv-section-title">${esc(t('Appearance & Language'))}</h3>
      <div class="flat-rows">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row">
              <label class="setting-label" for="launcher-language">${esc(t('Launcher Language'))}</label>
            </div>
            <p class="setting-desc">${esc(t('Changes the language of the LarpCeption launcher interface.'))}</p>
          </div>
          <div class="setting-control-cell wide">${langSelectHtml}</div>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row">
              <span class="setting-label">${esc(t('Interface size'))}</span>
            </div>
            <p class="setting-desc">${esc(t('Auto grows the launcher with its window, so a maximized window on a big screen gets bigger text and controls.'))}</p>
          </div>
          <div class="setting-control-cell">${renderUiScaleControl()}</div>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row">
              <span class="setting-label">${esc(t('Color Theme'))}</span>
            </div>
            <p class="setting-desc">${esc(t('Applies to the LarpCeption launcher and all in-game overlays (F9 performance HUD, F10 menu, pipeline progress). Default: Ember.'))}</p>
          </div>
          <div class="setting-control-cell">
            <div class="theme-presets-inline">${chips}</div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row">
              <span class="setting-label">${esc(t('Palette Studio'))}</span>
            </div>
            <p class="setting-desc">${esc(t('Fine-tune individual background, surface, text, and accent colors for both launcher and overlays.'))}</p>
          </div>
          <div class="setting-control-cell">
            <button type="button" class="palette-trigger" id="palette-trigger"
              data-action="open-palette" aria-haspopup="dialog" aria-expanded="${paletteOpen}" aria-controls="palette-drawer">
              <span class="swatch-trio" id="palette-trigger-swatches" aria-hidden="true">
                ${[resolved.bg, resolved.surface, resolved.accent].map(c => `<span class="swatch-dot" style="background:${c}"></span>`).join('')}
              </span>
              <span id="palette-trigger-name">${esc(custom ? `${preset.name} (Custom)` : preset.name)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>`
}

/** What Windows last reported on the Raw Input list, in plain words. */
function padSummary(): string {
  const pads = hardware?.pads ?? []
  if (!pads.length) {
    return 'None detected. Plug a DualSense or DualShock 4 in over USB, or pair it in Windows Bluetooth settings; the engine picks it up as soon as it appears, even mid-game.'
  }
  return pads
    .map(pad => `${pad.name} — ${pad.connection === 'bluetooth' ? t('Bluetooth') : t('USB')}`)
    .join(' · ')
}

/** Vehicle-only extras: they may share a key with an on-foot action by design. */
const VEHICLE_EXTRAS = new Set(['handbrake', 'horn', 'radio_wheel', 'headlights'])
/** What drives a car from the keyboard: an extra on one of these fires both at the wheel. */
const DRIVING_KEYS = new Set(['move_up', 'move_down', 'move_left', 'move_right', 'aim_key', 'shoot_key'])

/**
 * Keys bound to two actions that the engine fires together, as
 * `[key, [action labels]]`. Follows the engine's contexts (`gameinput/mouse.rs`):
 * on-foot and general actions all share one context; the vehicle extras only
 * apply at the wheel, where they clash with the driving keys alone (Space on
 * Jump and Handbrake is the engine's own Classic layout); the aircraft keys
 * only apply in the pilot's seat, over the movement keys by design. The worst
 * case is Aim or Shoot on a movement key: in a car that presses brake and gas
 * at once, so the car barely moves. Keys 1 to 4 are always the D-pad.
 */
function keyConflicts(keys: Record<string, string[]>): [string, string[]][] {
  const labelOf = new Map<string, string>()
  for (const group of keybindGroups) for (const action of group.actions) labelOf.set(action.key, action.label)
  const owners = new Map<string, Set<string>>()
  const add = (token: string, action: string): void => {
    const key = token.trim().toUpperCase()
    if (!key || key === 'NONE') return
    if (!owners.has(key)) owners.set(key, new Set())
    owners.get(key)!.add(action)
  }
  for (const [action, tokens] of Object.entries(keys)) for (const token of tokens ?? []) add(token, action)
  const out: [string, string[]][] = []
  for (const [key, set] of owners) {
    const actions = [...set]
    const flight = actions.filter(a => a.startsWith('flight_'))
    const extras = actions.filter(a => VEHICLE_EXTRAS.has(a))
    const general = actions.filter(a => !a.startsWith('flight_') && !VEHICLE_EXTRAS.has(a))
    const clash = new Set<string>()
    if (general.length > 1) general.forEach(a => clash.add(a))
    if (extras.length > 1) extras.forEach(a => clash.add(a))
    if (flight.length > 1) flight.forEach(a => clash.add(a))
    const driving = general.filter(a => DRIVING_KEYS.has(a))
    if (extras.length && driving.length) [...extras, ...driving].forEach(a => clash.add(a))
    if (/^[1-4]$/.test(key)) general.filter(a => !a.startsWith('dpad_')).forEach(a => clash.add(a))
    if (/^[1-4]$/.test(key) && general.some(a => !a.startsWith('dpad_'))) clash.add('dpad (1-4)')
    if (clash.size > 1 || (clash.size === 1 && /^[1-4]$/.test(key))) {
      out.push([key, [...clash].map(a => (a === 'dpad (1-4)' ? 'D-pad (1–4, fixed)' : labelOf.get(a) ?? a))])
    }
  }
  return out.sort((a, b) => a[0].localeCompare(b[0]))
}

function renderKeybindsTab(): string {
  if (bindingsLoading && !bindingsState) {
    return `<div class="empty-state">Loading controls.ini…</div>`
  }
  if (!bindingsState) {
    return `<div class="empty-state">${esc(bindingsError || 'Could not load controls.ini.')}
      <div style="margin-top:10px"><button type="button" class="btn sm" data-action="reload-bindings">${icons.refresh}<span>Retry</span></button></div>
    </div>`
  }
  const b = bindingsState

  const sensPct = (value: number, min: number, max: number): string =>
    `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`

  const toggleRow = (key: string, label: string, desc: string, checked: boolean): string => `
    <div class="setting-row">
      <div class="setting-info">
        <div class="setting-label-row"><span class="setting-label">${esc(label)}</span></div>
        <p class="setting-desc">${esc(desc)}</p>
      </div>
      <div class="setting-control-cell">
        <label class="switch">
          <input type="checkbox" data-kb-bool="${esc(key)}"${checked ? ' checked' : ''}>
          <span class="switch-track"></span>
        </label>
      </div>
    </div>`

  const numberRow = (
    key: string,
    label: string,
    desc: string,
    value: number,
    min: number,
    max: number,
    step: number,
    unit = '',
  ): string => `
    <div class="setting-row">
      <div class="setting-info">
        <div class="setting-label-row"><span class="setting-label">${esc(label)}</span></div>
        <p class="setting-desc">${esc(desc)}</p>
      </div>
      <div class="setting-control-cell">
        <div class="kb-sens-control">
          <input type="range" class="range" data-kb-range="${esc(key)}" min="${min}" max="${max}" step="${step}"
            value="${Math.min(max, Math.max(min, value))}" style="--fill:${sensPct(value, min, max)}">
          <input type="number" class="input num" data-kb-num="${esc(key)}" min="${min}" max="${max}" step="${step}"
            value="${value}" title="${esc(unit)}">
        </div>
      </div>
    </div>`

  const groupsHtml = keybindGroups
    .map(group => {
      const rowsHtml = group.actions
        .map(action => {
          const bound = b.keys[action.key] ?? []
          const isCapturingHere = capturingBind?.action === action.key
          const pillsHtml = bound
            .map((token, idx) => {
              if (isCapturingHere && capturingBind?.index === idx) {
                return `<span class="kb-capture-box">
                  <span class="kb-capture-prompt">Press key / mouse…</span>
                  <button type="button" class="btn sm ghost" data-kb-bind-esc="1" title="Bind Escape key">Esc</button>
                  <button type="button" class="btn sm ghost" data-kb-cancel="1">Cancel</button>
                </span>`
              }
              return `<span class="kb-pill">
                <button type="button" class="kb-pill-key" data-kb-capture="${esc(action.key)}" data-kb-index="${idx}" title="Click to rebind (${esc(token)})">${esc(formatKeyLabel(token))}</button>
                <button type="button" class="kb-pill-remove" data-kb-remove="${esc(action.key)}" data-kb-index="${idx}" aria-label="Remove ${esc(token)} from ${esc(action.label)}">${icons.close}</button>
              </span>`
            })
            .join('')

          const addCaptureHtml =
            isCapturingHere && capturingBind?.index === null
              ? `<span class="kb-capture-box">
                  <span class="kb-capture-prompt">Press key / mouse…</span>
                  <button type="button" class="btn sm ghost" data-kb-bind-esc="1" title="Bind Escape key">Esc</button>
                  <button type="button" class="btn sm ghost" data-kb-cancel="1">Cancel</button>
                </span>`
              : `<button type="button" class="kb-add-btn" data-kb-capture="${esc(action.key)}">${bound.length ? '+ Add' : '+ Bind'}</button>`

          return `
            <div class="setting-row">
              <div class="setting-info">
                <div class="setting-label-row">
                  <span class="setting-label">${esc(action.label)}</span>
                  <span class="kb-pad-tag">${esc(action.pad)}</span>
                </div>
                <p class="setting-desc">${esc(action.description)}</p>
              </div>
              <div class="setting-control-cell">
                <div class="kb-pills">${pillsHtml}${addCaptureHtml}</div>
              </div>
            </div>`
        })
        .join('')

      return `
        <div class="adv-section">
          <h3 class="adv-section-title">${esc(group.title)}</h3>
          ${group.subtitle ? `<p class="adv-section-hint">${esc(group.subtitle)}</p>` : ''}
          <div class="flat-rows">${rowsHtml}</div>
        </div>`
    })
    .join('')

  const conflicts = keyConflicts(b.keys)
  const conflictsHtml = conflicts.length
    ? `<div class="adv-section">
        <h3 class="adv-section-title">${esc(t('Key conflicts'))}</h3>
        <p class="adv-section-hint">${esc(t('These keys do two things at once in game. Rebind one of them.'))}</p>
        <div class="flat-rows">${conflicts
          .map(
            ([key, actions]) => `
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label-row"><span class="setting-label">${esc(formatKeyLabel(key))}</span></div>
              <p class="setting-desc">${actions.map(a => `<span>${esc(a)}</span>`).join(' + ')}</p>
            </div>
          </div>`,
          )
          .join('')}</div>
      </div>`
    : ''

  const referenceHtml = controlsReference
    .map(
      group => `
      <details class="card adv-disclosure">
        <summary>
          <span class="card-head-left">
            <span class="card-title">${esc(group.title)}</span>
            <span class="card-subtitle">${group.rows.length} actions</span>
          </span>
          <span class="chevron">${icons.chevron}</span>
        </summary>
        <div class="flat-rows inset">
          ${group.rows
            .map(
              row => `
            <div class="setting-row">
              <div class="setting-info"><div class="setting-label-row"><span class="setting-label">${esc(row.action)}</span></div></div>
              <div class="setting-control-cell"><span class="kb-ref-keys">${esc(row.keys)}</span></div>
            </div>`,
            )
            .join('')}
        </div>
      </details>`,
    )
    .join('')

  return `
    <div class="kb-toolbar">
      <div class="kb-toolbar-meta">
        <span class="kb-toolbar-path" title="${esc(bindingsPath)}">${esc(bindingsPath || 'controls.ini')}${bindingsExists ? '' : ' (will be created on edit)'}</span>
        <span class="kb-toolbar-hint">Click any binding to rebind with keyboard, mouse buttons (LMB–MB5), or scroll wheel. Esc cancels capture. Keys are stored as the character your layout types, so AZERTY, QWERTZ and Dvorak all work.</span>
      </div>
      <div class="kb-toolbar-actions">
        <button type="button" class="btn sm ghost" data-action="reload-bindings" title="Reload controls.ini from disk">
          ${icons.refresh}<span>Reload</span>
        </button>
        <button type="button" class="btn sm ghost" data-action="reset-bindings" title="Back to the recommended Classic PC layout">
          <span>Reset</span>
        </button>
      </div>
    </div>

    <div class="adv-section">
      <h3 class="adv-section-title">Layout</h3>
      <div class="flat-rows">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row"><span class="setting-label">Controls profile</span></div>
            <p class="setting-desc">Classic PC is the recommended layout: it maps traditional PC keys onto the game's Default pad scheme so every key does what its name says ÔÇö Space jumps, Shift runs, Ctrl crouches. Modern PC keeps the engine's stock defaults, where the ini names follow the Xbox buttons instead, so Shift lands on A (the jump button) and Space lands on X (melee). AZERTY (ZQSD) is the Classic PC layout written with French key caps, so forward stays under the same finger ÔÇö the launcher picks it by itself on a French keyboard. Editing any key turns the profile into Custom.</p>
          </div>
          <div class="setting-control-cell">
            <div class="segmented" role="radiogroup" aria-label="Controls profile">${keybindProfileOptions
              .map(
                opt =>
                  `<button type="button" class="seg-btn" data-kb-profile="${esc(opt.value)}" aria-pressed="${b.profile === opt.value}">${esc(opt.label)}</button>`,
              )
              .join('')}</div>
          </div>
        </div>
      </div>
    </div>

    ${conflictsHtml}

    ${groupsHtml}

    <div class="adv-section">
      <h3 class="adv-section-title">Mouse &amp; Aim</h3>
      <div class="flat-rows">
        ${numberRow('sensitivity', 'Mouse Look Sensitivity', 'How far the camera turns per mouse count (stock 1.0).', b.sensitivity, 0.05, 5, 0.05)}
        ${numberRow('adsSensitivity', 'Aim-Down-Sights Multiplier', 'Look speed while aiming a weapon. 1.0 leaves it unchanged.', b.adsSensitivity, 0.1, 2, 0.05)}
        ${numberRow('walkScale', 'Slow Walk Scale', 'Stick length while the Slow Walk key is held (stock 0.4).', b.walkScale, 0.1, 0.95, 0.05)}
        ${numberRow('stickDragRange', 'Puzzle Drag Range', 'Mouse counts from the centre to a full stick for the puzzle drag keys.', b.stickDragRange, 50, 5000, 10, 'counts')}
        ${toggleRow('invertY', 'Invert Y-Axis', 'Swaps up and down for mouse look.', b.invertY)}
        ${toggleRow('wheelInvert', 'Invert Weapon Wheel Scroll', 'Reverses which way the scroll wheel cycles the wheel.', b.wheelInvert)}
        ${toggleRow('lmbMelee', 'Left Click Punches Unarmed', 'On foot and unarmed, the left mouse button also throws a punch. Never with a weapon out.', b.lmbMelee)}
      </div>
    </div>

    <div class="adv-section">
      <h3 class="adv-section-title">Controllers — Keyboard, Mouse, PS5 &amp; PS4</h3>
      <p class="adv-section-hint">Both layers run at once in Auto: the keyboard/mouse bindings above and the controller's own scheme. The engine reads PlayStation pads straight from HID, so no Steam Input or DS4Windows remapper is needed.</p>
      <div class="flat-rows">
        <div class="setting-row">
          <div class="setting-info">
            <div class="setting-label-row">
              <span class="setting-label">Connected Controller</span>
            </div>
            <p class="setting-desc">${esc(padSummary())}</p>
          </div>
          <div class="setting-control-cell">
            <button type="button" class="btn sm ghost" data-action="refresh-pads" title="Scan for controllers again">
              ${icons.refresh}<span>Rescan</span>
            </button>
          </div>
        </div>
        ${controllerFields.map(renderFieldByKey).join('')}
      </div>
      <p class="adv-section-hint">DualSense: adaptive L2/R2 triggers, haptic feedback over USB, light bar, PS5 rumble curve. DualShock 4: rumble and light bar only — it has no adaptive trigger motors, so the trigger rows above do nothing on it. Everything here applies on the next launch.</p>
    </div>

    <div class="adv-section">
      <h3 class="adv-section-title">Vehicle &amp; Aircraft</h3>
      <div class="flat-rows">
        ${toggleRow('keyboardDriving', 'Keyboard Driving', 'At the wheel of a car, a boat or a bike: W/S are gas and brake, the arrow keys lean, and the Horn, Radio and Headlights keys work. F5 toggles it in game.', b.keyboardDriving)}
        ${toggleRow('vehicleAutoCenter', 'Vehicle Camera Auto-Center', 'On: the camera stays where you leave it. Off: it swings back on its own. F8 cycles it in game.', b.vehicleAutoCenter)}
        ${toggleRow('flightMouse', 'Fly With the Mouse', 'In a plane or helicopter cockpit, the mouse flies pitch and roll instead of turning the camera. Needs the aircraft keys bound.', b.flightMouse)}
      </div>
    </div>

    <div class="callout">
      <div class="callout-body">
        <span class="callout-icon">${icons.info}</span>
        <span class="callout-text"><strong>In-game scheme.</strong> Keep GTA VI's own controller scheme on <strong>Default</strong> (Pause → Settings → Controls). The launcher maps your keys onto that scheme, so the on-screen prompts and the actual effects match.</span>
      </div>
    </div>

    <div class="adv-section">
      <h3 class="adv-section-title">Reference — what each key does in game</h3>
      ${referenceHtml}
    </div>`
}

function drawSettingsTabContent(): void {
  const host = el('settings-content')
  if (!host) return

  // Update underline tabs active state
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-settings-tab]')) {
    const active = btn.dataset.settingsTab === settingsTab
    btn.setAttribute('aria-selected', String(active))
  }

  // Update Reset Tab button label/visibility
  const resetBtn = el<HTMLButtonElement>('reset-tab-btn')
  if (resetBtn) {
    resetBtn.hidden = settingsTab === 'game'
  }

  if (settingsTab === 'graphics') {
    host.innerHTML = `
      ${renderOptimizations()}
      <div class="flat-rows">${graphicsTabFields.map(renderFieldByKey).join('')}</div>
      <div class="adv-section">
        <h3 class="adv-section-title">${esc(t('Post-Processing & Screen Effects'))}</h3>
        <div class="flat-rows">${postfxFields.map(renderFieldByKey).join('')}</div>
      </div>
      <div class="adv-section">
        <h3 class="adv-section-title">${esc(t('World & Performance'))}</h3>
        <div class="flat-rows">${worldFields.map(renderFieldByKey).join('')}</div>
      </div>`
    return
  }

  if (settingsTab === 'upscaling') {
    host.innerHTML = `
      ${renderUpscalingCallout()}
      ${renderDlssRuntimeCallouts()}
      ${renderDlss5Section()}
      <div class="flat-rows">${upscalingTabFields.map(renderFieldByKey).join('')}</div>`
    if (!dlss5Checked && !dlss5Loading) void refreshDlss5()
    return
  }

  if (settingsTab === 'keybinds') {
    if (!bindingsState && !bindingsLoading && !bindingsError) {
      void refreshBindings()
    }
    host.innerHTML = renderKeybindsTab()
    return
  }

  if (settingsTab === 'game') {
    host.innerHTML = `
      <div class="flat-rows">
        ${gameTabLaunchFields.map(renderFieldByKey).join('')}
      </div>
      ${renderAppearanceSection()}
      <div class="adv-section">
        <h3 class="adv-section-title">${esc(t('Paths & Driver Profile'))}</h3>
        <div class="flat-rows">
          ${gameTabPathKeys.map(renderPathSettingRow).join('')}
          <div class="setting-row">
            <div class="setting-info">
              <div class="setting-label-row">
                <span class="setting-label">NVIDIA Driver Shader Profile</span>
              </div>
              <p class="setting-desc">Applies NVIDIA driver profile tweaks via <code>larp nv-profile</code> (may ask for admin rights).</p>
            </div>
            <div class="setting-control-cell">
              <button type="button" class="btn sm" data-process="profile">${icons.spark}<span>Apply NV Profile</span></button>
            </div>
          </div>
        </div>
      </div>`
    updateChrome()
    return
  }

  // Advanced tab: search bar + Engine Tuning + Overrides + Untested 65 engine fields
  const words = search.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const matches = (...parts: string[]): boolean => {
    if (!words.length) return true
    const hay = parts.join(' ').toLowerCase()
    return words.every(w => hay.includes(w))
  }

  const filterKeys = (keys: string[], groupLabel: string): string =>
    keys
      .map(key => {
        const def = definitions.get(key)
        if (def && matches(groupLabel, key, def.label, def.description, ...def.choices)) {
          return renderTitleSettingRow(def)
        }
        const lf = launchFields.find(f => f.key === key)
        if (lf && matches(groupLabel, key, lf.label, lf.description, ...(lf.choices?.map(c => c[1]) ?? []))) {
          return renderLaunchFieldRow(lf)
        }
        return ''
      })
      .join('')

  const engineHtml = filterKeys(advancedEngineFields, 'engine performance tuning')
  const overridesHtml =
    filterKeys(advancedOverrideFields, 'overrides entitlements mfg unlocker') +
    (matches('shader replacements folder override', 'shaderReplace') ? renderPathSettingRow('shaderReplace') : '')

  const advancedDefs = [...definitions.values()].filter(def => def.advanced)
  let untestedCount = 0
  const untestedGroupsHtml = advancedGroups
    .map(group => {
      const defs = advancedDefs.filter(
        def =>
          advancedGroup(def) === group &&
          matches('untested engine graphics', group, def.key, def.label, def.description, ...def.choices),
      )
      if (!defs.length) return ''
      untestedCount += defs.length
      return `<div class="adv-group-title">${esc(group)} · ${defs.length}</div>
        <div class="flat-rows inset">${defs.map(renderTitleSettingRow).join('')}</div>`
    })
    .join('')

  let sections = ''
  if (engineHtml) {
    sections += `
      <div class="adv-section">
        <h3 class="adv-section-title">Engine &amp; Performance Tuning</h3>
        <div class="flat-rows">${engineHtml}</div>
      </div>`
  }
  if (overridesHtml) {
    sections += `
      <div class="adv-section">
        <h3 class="adv-section-title">Overrides &amp; Entitlements</h3>
        <div class="flat-rows">${overridesHtml}</div>
      </div>`
  }
  if (untestedGroupsHtml) {
    const isOpen = words.length > 0 || untestedOpen
    sections += `
      <details class="card adv-disclosure" id="advanced-disclosure"${isOpen ? ' open' : ''}>
        <summary>
          <span class="card-head-left">
            <span class="card-title">Untested Title Graphics</span>
            <span class="card-subtitle">${untestedCount} raw engine settings · host effect untested</span>
          </span>
          <span class="chevron">${icons.chevron}</span>
        </summary>
        ${untestedGroupsHtml}
      </details>`
  }

  host.innerHTML = `
    <div class="adv-search-row">
      <div class="search-wrap">
        <span class="search-icon">${icons.search}</span>
        <input type="text" class="input" id="setting-search" value="${esc(search)}"
          placeholder="Filter advanced &amp; engine settings…" autocomplete="off" spellcheck="false" aria-label="Filter advanced settings">
        <button type="button" class="search-clear" id="search-clear" data-action="clear-search" aria-label="Clear search"${search ? '' : ' hidden'}>${icons.close}</button>
      </div>
      <button type="button" class="btn sm ghost" data-action="reload-settings" title="Reload settings.ini from disk">
        ${icons.refresh}<span>Reload INI</span>
      </button>
    </div>
    ${sections || `<div class="empty-state">No advanced settings match “${esc(search.trim())}”.</div>`}`
}

/* ============================================================================
 * Settings optimizations
 * ========================================================================== */

interface Optimization {
  id: string
  title: string
  detail: string
  from: string
  to: string
  apply: () => void
}

// Set once settings.ini has been read for the current data folder, even when
// the file is missing: an empty file still means every value is "Auto".
let settingsLoaded = false

function vramGb(): number {
  return (hardware?.vramBytes ?? 0) / 2 ** 30
}

const OPTIMIZATION_LABELS: Record<string, string> = {
  '1 level down': '-1 Level',
  '2 levels down': '-2 Levels',
}

function optimizationLabel(value: string): string {
  if (value === 'default') return 'Auto'
  return OPTIMIZATION_LABELS[value] ?? formatChoiceLabel(value)
}

function launchLabel(key: string, value: unknown): string {
  if (typeof value === 'boolean') return value ? 'On' : 'Off'
  if (key === 'console') return value === 'series-x' ? 'Series X' : 'Series S'
  if (key === 'subrenderWorkers') return `${value} workers`
  return String(value)
}

/**
 * The only two output sizes the engine presents natively on an ultrawide
 * panel (`apps/larp/src/run.rs`). Anything else is a scaled 16:9 stage.
 */
const NATIVE_ULTRAWIDE = /^(3440x1440|5120x1440)$/

/** Reads the PC and the current values, and lists what would actually change. */
function buildOptimizations(): Optimization[] {
  const list: Optimization[] = []
  const gb = vramGb()
  const nvidia = isNvidiaGpu()
  const intel = isIntelGpu()

  const setting = (key: string, to: string, title: string, detail: string): void => {
    const current = settingValue(key)
    if (current === to) return
    list.push({
      id: `setting:${key}`,
      title,
      detail,
      from: optimizationLabel(current),
      to: optimizationLabel(to),
      apply: () => {
        values[key] = to
        pendingSettingWrites[key] = to
      },
    })
  }

  const launch = <K extends keyof LaunchOptions>(key: K, to: LaunchOptions[K], title: string, detail: string): void => {
    if (config.launch[key] === to) return
    // Never recommend an option the installed engine does not read.
    if (engineIgnores(key)) return
    list.push({
      id: `launch:${key}`,
      title,
      detail,
      from: launchLabel(key, config.launch[key]),
      to: launchLabel(key, to),
      apply: () => {
        config.launch[key] = to
      },
    })
  }

  if (hardware) {
    // Same thresholds as `pcsetup::recommended_preset`: the Setup tab and this
    // card must never disagree about the same card.
    if (gb > 0 && gb < 11) {
      launch(
        'console',
        'series-s',
        'Console profile: Series S',
        `Your card reports ${gb.toFixed(1)} GB of VRAM. Series S asks for less memory and keeps the frame time steadier.`,
      )
    } else if (gb >= 11.5) {
      launch(
        'console',
        'series-x',
        'Console profile: Series X',
        `Your card reports ${gb.toFixed(1)} GB of VRAM: the higher console presets fit, so Series X gives the better picture.`,
      )
    }
    if (gb > 0 && gb < 7) {
      setting(
        'texture_detail',
        '2 levels down',
        'Texture detail: 2 levels down',
        `At ${gb.toFixed(1)} GB, full textures fill the card's memory. Two levels down frees the most VRAM with the smallest visible difference.`,
      )
    } else if (gb >= 11) {
      setting(
        'texture_detail',
        'full',
        'Texture detail: Full',
        `${gb.toFixed(1)} GB of VRAM leaves room for the full texture stream, so nothing needs to be coarsened.`,
      )
    }
    if (hardware.logicalCores >= 8) {
      launch(
        'subrenderWorkers',
        8,
        'Subrender workers: 8',
        `${hardware.logicalCores} logical cores: the maximum of 8 workers keeps geometry submission off the main thread.`,
      )
    }
    if (gb > 0 && gb < 8) {
      launch(
        'lazyPipelines',
        true,
        'Lazy pipelines: On',
        `Under ${gb.toFixed(1)} GB of VRAM, compiling pipelines only when first needed avoids the memory spikes that show up as stutter.`,
      )
    }
  }

  const upscaler = settingValue('upscaler')
  if (upscaler === 'default' || upscaler === 'off') {
    if (nvidia) {
      setting('upscaler', 'dlss', 'Upscaler: DLSS', 'Your NVIDIA card runs DLSS: the same picture at a lower internal resolution, usually 25 to 45% more frames.')
    } else if (intel) {
      setting('upscaler', 'xess', 'Upscaler: XeSS', 'Arc GPUs run XeSS on their own matrix units: sharper than FSR at a similar cost.')
    } else {
      setting('upscaler', 'fsr', 'Upscaler: FSR', 'FSR runs on every card and buys back the frames of a lower internal resolution.')
    }
  }

  const activeUpscaler = settingValue('upscaler')
  const mode = settingValue('upscaler_mode')
  if (
    (activeUpscaler === 'dlss' || activeUpscaler === 'fsr' || activeUpscaler === 'xess') &&
    (mode === 'default' || mode === 'native') &&
    !isSeriesS()
  ) {
    setting(
      'upscaler_mode',
      'quality',
      'Upscaler mode: Quality',
      'Quality renders at two thirds of the output size: the usual sweet spot between sharpness and frame rate.',
    )
  }

  if (nvidia) {
    const reflex = settingValue('reflex')
    if (reflex === 'off' || reflex === 'default') {
      setting('reflex', 'on', 'NVIDIA Reflex: On', 'Starts each frame as late as the card allows, cutting input latency by 10 to 30 ms for almost no cost.')
    }
  }

  const streamlineReady = packages.some(pkg => pkg.id === 'streamline' && pkg.status !== 'Missing')
  const frameGen = settingValue('frame_generation')
  if (nvidia && gb >= 8 && streamlineReady && (frameGen === 'off' || frameGen === 'default')) {
    setting(
      'frame_generation',
      '2x',
      'Frame generation: 2x',
      'Streamline and the MFG-Unlocker are installed: 2x doubles the displayed frames on top of DLSS for a small latency cost.',
    )
    setting('frame_generator', 'dlss', 'Frame generator: DLSS', 'DLSS frame generation is the cleanest generator on NVIDIA cards: no FSR artifacts on the HUD and particles.')
  }

  // The engine has a native output path for exactly two sizes (apps/larp/src/
  // run.rs): 3440x1440 (21:9) and 5120x1440 (32:9). It needs the size requested
  // and, for the HUD to reach the corners instead of sitting in a 16:9 box in
  // the middle, `hud_placement = screen edges`.
  if (NATIVE_ULTRAWIDE.test(config.launch.resolution)) {
    launch(
      'ultrawide',
      true,
      'Ultrawide: On',
      `${config.launch.resolution} is one of the two sizes LarpCeption presents natively: real output mode, no stretched 16:9 stage.`,
    )
    setting(
      'hud_placement',
      'screen edges',
      'HUD placement: screen edges',
      'On a 21:9 or 32:9 screen a centred HUD leaves empty bands either side of the radar and the meters; screen edges puts them at the corners.',
    )
  }
  // An ultrawide monitor left at the default 3840x2160 only gets that size.
  const panel = hardware?.display ? `${hardware.display.width}x${hardware.display.height}` : ''
  if (NATIVE_ULTRAWIDE.test(panel) && !NATIVE_ULTRAWIDE.test(config.launch.resolution)) {
    // "Native" already follows the panel once Ultrawide is on.
    if (config.launch.resolution !== 'native') launch(
      'resolution',
      panel,
      `Resolution: ${formatChoiceLabel(panel)}`,
      `Your monitor reports ${formatChoiceLabel(panel)}, the only kind of screen LarpCeption can present natively. The default 3840x2160 would be scaled to it.`,
    )
    launch(
      'ultrawide',
      true,
      'Ultrawide: On',
      `Fills ${formatChoiceLabel(panel)} with its own output mode instead of a scaled 16:9 image.`,
    )
    setting(
      'hud_placement',
      'screen edges',
      'HUD placement: screen edges',
      'On a 21:9 or 32:9 screen a centred HUD leaves empty bands either side of the radar and the meters; screen edges puts them at the corners.',
    )
  }

  if (config.launch.vsync && config.launch.allowTearing) {
    launch('vsync', false, 'VSync: Off (VRR)', 'Allow Tearing is on: VSync would override G-SYNC/FreeSync and add a frame of latency.')
  }

  return list
}

function renderOptimizations(): string {
  // Wait for the first read of settings.ini: before it lands, every value looks
  // like "Auto" and the card would recommend changes that are already set.
  if (!hardware || !settingsLoaded) return ''
  const list = buildOptimizations()
  const gpu = compactGpuName(hardware.gpu) || 'this PC'
  const mem = hardware.vramBytes ? ` · ${formatBytes(hardware.vramBytes)} VRAM` : ''
  const sub = list.length
    ? `${list.length} change${list.length === 1 ? '' : 's'} for ${gpu}${mem}. Game settings apply when the game starts; launch options on the next launch.`
    : `Everything is already tuned for ${gpu}${mem}.`
  return `
    <section class="optimize-card" aria-label="Optimizations for this PC">
      <div class="optimize-head">
        <span class="optimize-icon">${icons.spark}</span>
        <div class="optimize-head-copy">
          <span class="optimize-title">Optimizations for this PC</span>
          <span class="optimize-sub">${esc(sub)}</span>
        </div>
        ${
          list.length
            ? `<button type="button" class="btn sm primary" data-action="optimize-all">${icons.check}<span>Apply all (${list.length})</span></button>`
            : `<span class="optimize-done">${icons.check}<span>Tuned</span></span>`
        }
      </div>
      ${
        list.length
          ? `<div class="optimize-rows">${list
              .map(
                opt => `
        <div class="optimize-row">
          <div class="optimize-copy">
            <strong>${esc(opt.title)}</strong>
            <p>${esc(opt.detail)}</p>
          </div>
          <div class="optimize-delta">
            <span class="opt-from">${esc(opt.from)}</span>
            <span class="opt-arrow">${icons.chevron}</span>
            <span class="opt-to">${esc(opt.to)}</span>
          </div>
          <button type="button" class="btn sm" data-optimize="${esc(opt.id)}">Apply</button>
        </div>`,
              )
              .join('')}</div>`
          : ''
      }
    </section>`
}

async function applyOptimization(id: string): Promise<void> {
  // Shows the outcome right away: any storage error raised by the writes below
  // replaces this notice, so a failure is never hidden behind a green message.
  const opt = buildOptimizations().find(candidate => candidate.id === id)
  if (!opt) return
  opt.apply()
  setNotice(`Applied ${opt.title}`)
  const isLaunch = opt.id.startsWith('launch:')
  const flushed = Object.keys(pendingSettingWrites).length ? flushSettingWrites(opt.title) : Promise.resolve()
  if (isLaunch) await saveConfig(opt.title)
  await flushed
  drawSettingsTabContent()
}

async function applyAllOptimizations(): Promise<void> {
  const list = buildOptimizations()
  if (!list.length) return
  let launchChanged = false
  for (const opt of list) {
    opt.apply()
    if (opt.id.startsWith('launch:')) launchChanged = true
  }
  setNotice(`${list.length} optimization${list.length === 1 ? '' : 's'} applied for ${compactGpuName(hardware?.gpu) || 'this PC'}.`)
  const flushed = Object.keys(pendingSettingWrites).length ? flushSettingWrites('Optimizations') : Promise.resolve()
  if (launchChanged) await saveConfig('Optimizations')
  await flushed
  drawSettingsTabContent()
}

function renderSettings(): string {
  return `
    <div class="settings-shell">
      <div class="tabs-row">
        <div class="underline-tabs" role="tablist" aria-label="Settings categories">
          ${settingsTabs
            .map(
              item => `<button type="button" class="underline-tab" role="tab" data-settings-tab="${item.id}" aria-selected="${settingsTab === item.id}">${esc(t(item.label))}</button>`,
            )
            .join('')}
        </div>
        <div class="settings-header-right">
          <span class="sync-pill" id="settings-sync-pill"><span class="dot ok"></span><span>${esc(t('Auto-saved'))}</span></span>
          <button type="button" class="link-btn quiet" id="reset-tab-btn" data-action="reset-tab">
            ${icons.revert}<span>${esc(t('Reset tab'))}</span>
          </button>
        </div>
      </div>
      <div class="settings-content" id="settings-content"></div>
    </div>`
}

function syncSliderInPlace(key: string): void {
  const current = settingValue(key)
  const slider = document.querySelector<HTMLInputElement>(`input[data-slider="${CSS.escape(key)}"]`)
  if (!slider) return
  const sl = formatSliderReadout(key, current)
  slider.value = String(sl.index)
  slider.style.setProperty('--fill', `${sl.pct}%`)
  slider.classList.toggle('is-default', sl.isDefault)
  const readout = el('slider-readout-' + key)
  if (readout) {
    readout.textContent = sl.text
    readout.classList.toggle('is-default', sl.isDefault)
  }
  const row = slider.closest<HTMLElement>('.setting-row')
  if (row) row.classList.toggle('is-modified', isTitleModified(key))
}

function refreshSettingsViewPreservingFocus(): void {
  if (tab === 'Play') {
    updateQuickGraphics()
    return
  }
  if (tab !== 'Settings') return
  const activeEl = document.activeElement
  const activeKey =
    activeEl instanceof HTMLElement
      ? activeEl.id || activeEl.dataset.segKey || activeEl.dataset.option || activeEl.dataset.setting
      : undefined
  const activeSegVal = activeEl instanceof HTMLElement ? activeEl.dataset.segValue : undefined
  drawSettingsTabContent()
  if (activeKey) {
    const nextFocus = activeSegVal
      ? document.querySelector<HTMLElement>(
          `button[data-seg-key="${CSS.escape(activeKey)}"][data-seg-value="${CSS.escape(activeSegVal)}"]`,
        )
      : el(activeKey)
    nextFocus?.focus({ preventScroll: true })
  }
}

/* ============================================================================
 * RUNTIMES VIEW
 * ============================================================================ */

function runtimeFolderFor(pkg: Package): string {
  const root = larpRootDir()
  if (!root) return ''
  return pkg.folder ? `${root}\\${pkg.folder}` : root
}

function renderRuntimeBadgeHtml(status: string): string {
  if (status === 'Verified') return `${icons.shieldCheck}<span>SHA-256 Verified</span>`
  if (status === 'Downloading') return `<span class="dot live"></span><span>Downloading</span>`
  if (status === 'Installed') return `<span class="dot warn"></span><span>Hash Mismatch</span>`
  return `<span class="dot hollow"></span><span>Missing</span>`
}

function renderRuntimes(): string {
  const root = larpRootDir()
  const missingCount = packages.filter(p => p.status === 'Missing').length
  const verifiedCount = packages.filter(p => p.status === 'Verified').length
  const canInstallAll = missingCount > 0 && !!config.paths.larpExe

  const listHtml = packages.length
    ? packages
        .map(pkg => {
          const isDownloading = runtimeBusy && runtimeProgress?.id === pkg.id
          const status = isDownloading ? 'Downloading' : pkg.status
          const installLabel = pkg.status === 'Installed' ? 'Repair' : 'Install'
          const highlight = runtimeHighlights[pkg.id]
          const folderDisp = pkg.folder ? `${pkg.folder}\\` : '.\\'
          const dotCls =
            status === 'Verified'
              ? 'ok'
              : status === 'Downloading'
                ? 'live'
                : status === 'Installed'
                  ? 'warn'
                  : 'hollow'
          const missingNote = pkg.missing.length ? `Missing: ${pkg.missing.join(', ')}` : ''
          const mismatchNote = pkg.mismatched.length ? `SHA-256 differs: ${pkg.mismatched.join(', ')}` : ''

          return `
            <article class="runtime-row">
              <div class="runtime-info">
                <div class="runtime-title-line">
                  <span class="dot ${dotCls}" id="rt-dot-${esc(pkg.id)}"></span>
                  <h2 class="runtime-title">${esc(pkg.title)}</h2>
                  ${highlight ? `<span class="runtime-tag">${esc(highlight)}</span>` : ''}
                  <span class="runtime-folder-tag">${esc(folderDisp)}</span>
                </div>
                <p class="runtime-detail">${esc(pkg.detail)}</p>
                ${missingNote ? `<p class="runtime-files-note">${esc(missingNote)}</p>` : ''}
                ${mismatchNote ? `<p class="runtime-files-note">${esc(mismatchNote)}</p>` : ''}
              </div>
              <div class="runtime-actions">
                <span class="verify-badge" id="badge-${esc(pkg.id)}" data-status="${esc(status)}">${renderRuntimeBadgeHtml(status)}</span>
                ${
                  pkg.status !== 'Verified'
                    ? `<button type="button" class="btn sm primary" data-runtime="${esc(pkg.id)}" data-unavailable="${!config.paths.larpExe}">${icons.download}<span>${installLabel}</span></button>`
                    : ''
                }
                <button type="button" class="btn sm" data-runtime="import" data-package="${esc(pkg.id)}" data-unavailable="${!config.paths.larpExe}" title="Import local verified files">
                  ${icons.upload}<span>Import</span>
                </button>
                <button type="button" class="btn sm ghost" data-open-runtime-folder="${esc(pkg.id)}" ${!root ? 'disabled' : ''} title="Open ${esc(runtimeFolderFor(pkg) || 'runtime folder')}">
                  ${icons.folder}<span>Folder</span>
                </button>
              </div>
              <div class="runtime-progress-slot" id="progress-${esc(pkg.id)}" hidden>
                <div class="runtime-progress-meta">
                  <span id="progress-label-${esc(pkg.id)}"></span>
                  <span id="progress-pct-${esc(pkg.id)}"></span>
                </div>
                <div class="progress-track indeterminate" id="progress-track-${esc(pkg.id)}">
                  <div class="progress-fill" id="progress-fill-${esc(pkg.id)}"></div>
                </div>
              </div>
            </article>`
        })
        .join('')
    : `<div class="empty-state">${runtimeLoading ? 'Verifying local runtime SHA-256 digests…' : 'Configure larp.exe first to inspect runtimes.'}</div>`

  return `
    <div class="runtimes-stack">
      ${renderGuideBack()}
      <section class="runtimes-header-bar">
        <div class="runtimes-summary">
          <div class="runtimes-summary-top">
            <span class="card-title">Verified Runtimes &amp; MFG-Unlocker</span>
            <span class="readiness-pill">
              <span class="dot ${verifiedCount === packages.length && packages.length > 0 ? 'ok' : 'warn'}"></span>
              <span>${verifiedCount}/${packages.length || 8} Verified</span>
            </span>
          </div>
          <div class="runtimes-dir">
            <span class="runtimes-dir-text" title="${esc(root || 'Not configured')}">${esc(root || 'Configure larp.exe to set runtime directory')}</span>
            ${root ? `<button type="button" class="btn sm icon-only ghost" data-action="copy-runtime-dir" title="Copy runtime folder path" aria-label="Copy runtime folder path">${icons.copy}</button>` : ''}
          </div>
        </div>
        <div class="runtimes-top-actions">
          <button type="button" class="btn sm" data-action="refresh-runtimes"${runtimeLoading ? ' disabled' : ''}>
            ${icons.refresh}<span>Recheck</span>
          </button>
          <button type="button" class="btn sm" data-open-runtime-folder="" ${!root ? 'disabled' : ''}>
            ${icons.folder}<span>Open Folder</span>
          </button>
          <button type="button" class="btn primary" data-runtime="all" data-unavailable="${!canInstallAll}">
            ${icons.download}<span>${missingCount > 0 ? `Install All Missing (${missingCount})` : 'All Runtimes Verified'}</span>
          </button>
        </div>
      </section>

      <section class="card" id="runtime-list" aria-label="Runtime packages">
        ${listHtml}
      </section>
    </div>`
}

function drawRuntimeProgress(): void {
  for (const pkg of packages) {
    const slot = el('progress-' + pkg.id)
    const badge = el('badge-' + pkg.id)
    const dot = el('rt-dot-' + pkg.id)
    if (!slot || !badge) continue

    const update = runtimeProgress
    if (runtimeBusy && update?.id === pkg.id) {
      slot.hidden = false
      badge.dataset.status = 'Downloading'
      badge.innerHTML = renderRuntimeBadgeHtml('Downloading')
      if (dot) dot.className = 'dot live'

      const labelEl = el('progress-label-' + pkg.id)
      const pctEl = el('progress-pct-' + pkg.id)
      const track = el('progress-track-' + pkg.id)
      const fill = el('progress-fill-' + pkg.id)

      const sizeText = update.total
        ? `${formatBytes(update.bytes)} / ${formatBytes(update.total)}`
        : update.bytes > 0
          ? formatBytes(update.bytes)
          : ''
      if (labelEl) labelEl.textContent = sizeText ? `${update.message} · ${sizeText}` : update.message

      const hasTotal = update.total != null && update.total > 0
      const pct = hasTotal ? Math.min(100, Math.round((Math.min(update.bytes, update.total!) / update.total!) * 100)) : null
      if (pctEl) pctEl.textContent = pct != null ? `${pct}%` : '…'
      if (track && fill) {
        track.classList.toggle('indeterminate', !hasTotal)
        fill.style.width = pct != null ? `${pct}%` : '34%'
      }
    } else {
      slot.hidden = true
      badge.dataset.status = pkg.status
      badge.innerHTML = renderRuntimeBadgeHtml(pkg.status)
      if (dot) {
        dot.className = 'dot ' + (pkg.status === 'Verified' ? 'ok' : pkg.status === 'Installed' ? 'warn' : 'hollow')
      }
    }
  }
}

/* ============================================================================
 * CONSOLE VIEW
 * ============================================================================ */

function filteredLogs(): StoredLogLine[] {
  if (logFilter === 'all') return logLines
  return logLines.filter(line => line.category === logFilter)
}

function logFilterCounts(): { all: number; game: number; shaders: number } {
  let game = 0
  let shaders = 0
  for (const line of logLines) {
    if (line.category === 'shaders') shaders++
    else game++
  }
  return { all: logLines.length, game, shaders }
}

function formatPlainLog(line: StoredLogLine): string {
  return `[${line.timestamp}] [${line.source}] ${line.text}\n`
}

function createLogRowElement(line: StoredLogLine): HTMLDivElement {
  const row = document.createElement('div')
  row.className = 'log-row'
  row.dataset.source = line.source

  const time = document.createElement('span')
  time.className = 'log-time'
  time.textContent = line.timestamp

  const src = document.createElement('span')
  src.className = 'log-src'
  src.textContent = line.source === 'stdout' ? 'OUT' : line.source === 'stderr' ? 'ERR' : 'SYS'

  const msg = document.createElement('span')
  msg.className = 'log-msg'
  msg.textContent = line.text

  row.append(time, src, msg)
  return row
}

function updateConsoleFilterCounts(): void {
  const counts = logFilterCounts()
  const cAll = el('log-count-all')
  const cGame = el('log-count-game')
  const cShaders = el('log-count-shaders')
  if (cAll) cAll.textContent = String(counts.all)
  if (cGame) cGame.textContent = String(counts.game)
  if (cShaders) cShaders.textContent = String(counts.shaders)
  if (tab === 'Console') {
    const meta = el('topbar-meta')
    if (meta) meta.textContent = getTopbarSubtitle()
  }
}

function renderConsole(): string {
  const counts = logFilterCounts()
  return `
    <div class="console-shell">
      <div class="console-toolbar">
        <div class="pill-bar" role="group" aria-label="Console output filter">
          <button type="button" class="filter-pill" data-log-filter="all" aria-pressed="${logFilter === 'all'}">
            <span>All</span><span class="filter-pill-count" id="log-count-all">${counts.all}</span>
          </button>
          <button type="button" class="filter-pill" data-log-filter="game" aria-pressed="${logFilter === 'game'}">
            <span>Game</span><span class="filter-pill-count" id="log-count-game">${counts.game}</span>
          </button>
          <button type="button" class="filter-pill" data-log-filter="shaders" aria-pressed="${logFilter === 'shaders'}">
            <span>Shaders</span><span class="filter-pill-count" id="log-count-shaders">${counts.shaders}</span>
          </button>
        </div>
        <div class="console-actions">
          <button type="button" class="filter-pill" id="toggle-autoscroll" data-action="toggle-autoscroll" aria-pressed="${autoScroll}">
            <span>Auto-scroll</span>
          </button>
          <button type="button" class="btn sm" id="copy-logs-btn" data-action="copy-logs">${icons.copy}<span>Copy</span></button>
          <button type="button" class="btn sm" data-action="clear-logs">Clear</button>
          <button type="button" class="btn sm" data-action="open-logs">${icons.folder}<span>Open Logs Folder</span></button>
        </div>
      </div>
      <div class="console-surface">
        <div class="console-output" id="log-console" role="log" aria-label="Process output" tabindex="0"></div>
        <button type="button" class="btn sm primary jump-latest" id="jump-latest" data-action="jump-latest" hidden>Jump to latest</button>
      </div>
    </div>`
}

function appendConsoleLines(lines: StoredLogLine[], reset = false): void {
  const output = el('log-console')
  if (!output) return

  const matching = logFilter === 'all' ? lines : lines.filter(l => l.category === logFilter)

  if (reset) {
    output.replaceChildren()
    if (!matching.length) {
      output.innerHTML = `<div class="console-empty">No ${logFilter === 'all' ? '' : logFilter + ' '}output yet. Launch the game or prepare shaders to stream live logs.</div>`
      return
    }
  } else {
    if (!matching.length) return
    const empty = output.querySelector('.console-empty')
    if (empty) empty.remove()
  }

  const fragment = document.createDocumentFragment()
  for (const line of matching) fragment.append(createLogRowElement(line))
  output.append(fragment)

  while (output.childElementCount > MAX_LOG_LINES) {
    output.firstElementChild?.remove()
  }

  if (autoScroll) {
    output.scrollTop = output.scrollHeight
    const jump = el('jump-latest')
    if (jump) jump.hidden = true
  }
}

/* ============================================================================
 * PALETTE STUDIO (Slide-over Drawer)
 * ============================================================================ */

function setPaletteOpen(next: boolean): void {
  paletteOpen = next
  const drawer = el('palette-drawer')
  const backdrop = el('drawer-backdrop')
  const trigger = el('palette-trigger')
  if (drawer) {
    drawer.classList.toggle('open', next)
    drawer.setAttribute('aria-hidden', String(!next))
  }
  if (backdrop) backdrop.classList.toggle('open', next)
  if (trigger) trigger.setAttribute('aria-expanded', String(next))

  if (next) {
    drawPaletteDrawer()
    window.setTimeout(() => {
      drawer?.querySelector<HTMLElement>('button, input')?.focus()
    }, 50)
  } else {
    trigger?.focus()
  }
}

function drawPaletteDrawer(): void {
  const body = el('palette-drawer-body')
  const resetBtn = el<HTMLButtonElement>('palette-reset-btn')
  if (!body) return

  const activePreset = detectActivePreset(config.theme)
  const custom = hasCustomTokenOverrides(config.theme)
  const resolved = resolveEffectiveTokens(config.theme)

  const presetsHtml = PALETTE_PRESETS.map(preset => {
    const isPressed = preset.id === activePreset && !custom
    return `
      <button type="button" class="preset-card" data-preset="${preset.id}" aria-pressed="${isPressed}">
        <span class="preset-card-left">
          <span class="preset-chip" aria-hidden="true">
            <span style="background:${preset.tokens.bg}"></span>
            <span style="background:${preset.tokens.surface}"></span>
            <span style="background:${preset.tokens.accent}"></span>
          </span>
          <span>
            <span class="preset-name">${esc(preset.name)}</span><br>
            <span class="preset-tagline">${esc(preset.tagline)}</span>
          </span>
        </span>
        <span class="preset-check">${icons.check}</span>
      </button>`
  }).join('')

  const coreHtml = CORE_TOKEN_KEYS.map(key => {
    const meta = THEME_TOKENS.find(t => t.key === key)!
    const val = resolved[key]
    return `
      <div class="swatch-field">
        <span class="swatch-field-label">${esc(meta.label)}</span>
        <div class="swatch-input-row">
          <input type="color" class="swatch-picker" data-swatch-picker="${key}" value="${val}" aria-label="${esc(meta.label)} color picker">
          <input type="text" class="swatch-hex" data-swatch-hex="${key}" value="${val}" maxlength="7" spellcheck="false" aria-label="${esc(meta.label)} hex">
        </div>
      </div>`
  }).join('')

  const allTokensHtml = THEME_TOKENS.map(meta => {
    const val = resolved[meta.key]
    return `
      <div class="token-row">
        <span class="token-row-label" title="--${meta.key}">${esc(meta.label)}</span>
        <input type="color" class="swatch-picker" data-swatch-picker="${meta.key}" value="${val}" aria-label="${esc(meta.label)} picker">
        <input type="text" class="swatch-hex" data-swatch-hex="${meta.key}" value="${val}" maxlength="7" spellcheck="false" aria-label="${esc(meta.label)} hex">
      </div>`
  }).join('')

  body.innerHTML = `
    <div>
      <div class="drawer-section-label">Color Presets</div>
      <div class="preset-list">${presetsHtml}</div>
    </div>
    <div>
      <div class="drawer-section-label">Quick Swatches</div>
      <div class="swatch-grid">${coreHtml}</div>
    </div>
    <details class="tokens-disclosure" id="palette-tokens-disclosure"${tokensOpen ? ' open' : ''}>
      <summary>
        <span>All 14 CSS Tokens</span>
        <span class="chevron">${icons.chevron}</span>
      </summary>
      <div class="token-list">${allTokensHtml}</div>
    </details>`

  if (resetBtn) {
    resetBtn.textContent = custom ? 'Reset Overrides' : 'Reset Default'
    resetBtn.disabled = !custom && activePreset === 'ember'
  }
}

function applyTokenColorChange(tokenKey: string, hexValue: string, fromCoreAccent = false): void {
  const normalized = normalizeHex(hexValue)
  if (!isValidHex(normalized)) return

  if (detectActivePreset(config.theme) === 'ink') {
    const inkTokens = getPreset('ink').tokens
    config.theme.colors = { ...inkTokens, ...config.theme.colors }
  }

  config.theme.colors[tokenKey] = normalized

  if (fromCoreAccent && tokenKey === 'accent') {
    const autoInk = contrastInkForHex(normalized)
    config.theme.colors['accent-fg'] = autoInk
    for (const input of document.querySelectorAll<HTMLInputElement>(
      `[data-swatch-picker="accent-fg"], [data-swatch-hex="accent-fg"]`,
    )) {
      input.value = autoInk
      input.removeAttribute('aria-invalid')
    }
  }

  for (const input of document.querySelectorAll<HTMLInputElement>(
    `[data-swatch-picker="${CSS.escape(tokenKey)}"], [data-swatch-hex="${CSS.escape(tokenKey)}"]`,
  )) {
    if (document.activeElement !== input) input.value = normalized
    input.removeAttribute('aria-invalid')
  }

  applyThemeToDocument(config.theme)
  updatePaletteTrigger()

  const activePreset = detectActivePreset(config.theme)
  const custom = hasCustomTokenOverrides(config.theme)
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.preset-card[data-preset]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.preset === activePreset && !custom))
  }
  const resetBtn = el<HTMLButtonElement>('palette-reset-btn')
  if (resetBtn) {
    resetBtn.textContent = custom ? 'Reset Overrides' : 'Reset Default'
    resetBtn.disabled = !custom && activePreset === 'ember'
  }

  scheduleColorSave()
}

/* ============================================================================
 * Main View Renderer
 * ============================================================================ */

function renderPane(): void {
  const canvas = el('canvas')
  const pane = el('pane')
  if (!canvas || !pane) return

  canvas.classList.toggle('is-console', tab === 'Console')
  canvas.classList.toggle('is-play', tab === 'Play')
  pane.setAttribute('aria-labelledby', 'tab-' + tab)

  switch (tab) {
    case 'Play':
      pane.innerHTML = renderPlay()
      break
    case 'Setup':
      pane.innerHTML = renderSetup()
      break
    case 'Settings':
      pane.innerHTML = renderSettings()
      drawSettingsTabContent()
      break
    case 'Runtimes':
      pane.innerHTML = renderRuntimes()
      drawRuntimeProgress()
      break
    case 'Saves':
      pane.innerHTML = renderSavesTab()
      break
    case 'Console':
      pane.innerHTML = renderConsole()
      appendConsoleLines(logLines, true)
      wireConsoleScroll()
      break
  }

  updateChrome()
}

function wireConsoleScroll(): void {
  const output = el('log-console')
  if (!output) return
  output.addEventListener('scroll', () => {
    const atBottom = output.scrollHeight - output.scrollTop - output.clientHeight < 36
    const jump = el('jump-latest')
    if (!atBottom && autoScroll) {
      autoScroll = false
      const btn = el('toggle-autoscroll')
      if (btn) btn.setAttribute('aria-pressed', 'false')
      if (jump) jump.hidden = false
    } else if (atBottom && !autoScroll) {
      if (jump) jump.hidden = true
    }
  })
}

/* ============================================================================
 * Backend Data Sync & IPC Actions
 * ============================================================================ */

async function refreshReady(): Promise<void> {
  const allKeys: (keyof Paths)[] = ['gameDir', 'larpExe', 'dataDir', 'cacheDir', 'bindings', 'shaderReplace']
  const requiredKeys: (keyof Paths)[] = ['gameDir', 'larpExe', 'dataDir', 'cacheDir']
  const snapshot = allKeys.map(k => config.paths[k])

  const results = await Promise.allSettled(
    allKeys.map((key, i) => invoke<void>('check_path', { key, path: snapshot[i] })),
  )

  if (allKeys.some((k, i) => config.paths[k] !== snapshot[i])) return

  const wasReady = ready
  allKeys.forEach((key, i) => {
    const field = pathFields.find(f => f.key === key)!
    const raw = snapshot[i]
    const res = results[i]
    if (res.status === 'fulfilled') {
      if (field.optional && !raw) {
        pathStates[key] = { state: 'optional', detail: key === 'shaderReplace' ? 'Auto' : 'Optional' }
      } else {
        pathStates[key] = { state: 'ok', detail: field.optional ? 'Active' : 'Ready' }
      }
    } else {
      const reason = String(res.reason ?? 'Invalid path')
      pathStates[key] = {
        state: raw ? 'error' : 'missing',
        detail: raw ? reason : 'Not set',
      }
    }
  })

  ready = requiredKeys.every(k => pathStates[k].state === 'ok')
  // A first setup (a path never set, not one that went missing) keeps the
  // guide on screen until Finish, past the moment the game could start.
  if (!guideStarted && (['gameDir', 'larpExe'] as const).some(k => pathStates[k].state === 'missing')) guideRemember(true)
  if (tab === 'Play' && wasReady !== ready) {
    renderPane()
  } else if (tab === 'Play') {
    updateFactsBar()
    updateChrome()
  } else if (tab === 'Settings' && (settingsTab === 'game' || settingsTab === 'advanced')) {
    drawSettingsTabContent()
    updateChrome()
  } else {
    updateChrome()
  }
}

async function refreshSettings(report = false): Promise<void> {
  if (savingCount > 0 || Object.keys(pendingSettingWrites).length > 0 || !config.paths.dataDir) return
  const request = ++settingsRequest
  try {
    const snapshot = await invoke<Values>('load_settings', { dataDir: config.paths.dataDir })
    if (request !== settingsRequest) return
    const changed = JSON.stringify(snapshot) !== JSON.stringify(values)
    values = snapshot
    settingsLoaded = true
    if (changed) {
      if (tab === 'Play') updateQuickGraphics()
      else if (tab === 'Settings') refreshSettingsViewPreservingFocus()
    }
    if (report) setNotice('Reloaded settings.ini from disk.')
  } catch (error) {
    if (report && request === settingsRequest) setNotice(error, true)
  }
}

type LaunchPathKey = 'mfgUnlocker' | 'modMenuExe'
type AnyPathKey = keyof Paths | LaunchPathKey

function isLaunchPath(key: AnyPathKey): key is LaunchPathKey {
  return key === 'mfgUnlocker' || key === 'modMenuExe'
}

async function changePath(key: AnyPathKey, value: string): Promise<void> {
  const previous = isLaunchPath(key) ? config.launch[key] : config.paths[key]
  if (value === previous) return
  try {
    await invoke<void>('check_path', { key, path: value })
    if (key === 'dataDir') await flushSettingWrites()
    if (isLaunchPath(key)) config.launch[key] = value
    else config.paths[key] = value
    if (key === 'larpExe') void refreshEngineEnv()
    const field = el<HTMLInputElement>('path-' + key)
    if (field) {
      field.value = value
      field.title = value
      field.removeAttribute('aria-invalid')
    }
    setNotice()
    const label = isLaunchPath(key)
      ? launchFields.find(f => f.key === key)?.label
      : pathFields.find(f => f.key === key)?.label
    await saveConfig(label)

    if (key === 'dataDir') {
      settingsRequest++
      values = {}
      settingsLoaded = false
      await refreshSettings()
      if (previous) {
        setNotice(`Data folder changed. Existing saves in "${previous}" were not moved — use PC Setup → Import Saves if you want to copy them here.`)
      }
    }
    if (key === 'bindings' || key === 'gameDir') {
      bindingsState = undefined
      await refreshBindings()
    }
    if (key === 'larpExe') {
      packages = []
      runtimesChecked = false
      runtimeRequest++
      void refreshRuntimes(tab === 'Runtimes')
    }
    if (tab === 'Settings') drawSettingsTabContent()
    await refreshReady()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!isLaunchPath(key)) {
      pathStates[key] = { state: 'error', detail: message }
    }
    if (tab === 'Play') renderPane()
    else if (tab === 'Settings') drawSettingsTabContent()
    // Keep what was typed on screen so the message refers to something visible.
    const again = el<HTMLInputElement>('path-' + key)
    if (again) {
      again.value = value
      again.title = message
      again.setAttribute('aria-invalid', 'true')
    }
    setNotice(message, true)
  }
}

async function pickPath(key: AnyPathKey): Promise<void> {
  const pathField = pathFields.find(f => f.key === key)
  const launchField = isLaunchPath(key) ? launchFields.find(f => f.key === key) : undefined
  const ext = key === 'mfgUnlocker' ? 'dll' : key === 'modMenuExe' ? 'exe' : pathField?.ext
  const current = isLaunchPath(key) ? config.launch[key] : config.paths[key]
  const chosen = await open({
    title: 'Select ' + (launchField?.label ?? pathField?.label ?? 'File'),
    directory: !ext,
    multiple: false,
    defaultPath: current || undefined,
    filters: ext ? [{ name: ext.toUpperCase() + ' files', extensions: [ext] }] : undefined,
  })
  if (typeof chosen === 'string') await changePath(key, chosen)
}

async function launchProcess(kind: ProcessKind): Promise<void> {
  if (isBusyProcess() || runtimeBusy) return
  if (kind === 'play' && !ready) return
  starting = true
  resetLiveMetrics(kind)
  updateChrome()
  setNotice()

  try {
    await flushSettingWrites()
    await Promise.all([configQueue, settingsQueue])
    await invoke<void>('start_process', { config, kind, changes: {} })
  } catch (error) {
    telemetry.startedAt = null
    setNotice(error, true)
  } finally {
    starting = false
    updateChrome()
  }
}

async function stopProcess(): Promise<void> {
  if (stopping || !process?.active) return
  stopping = true
  updateChrome()
  try {
    await invoke<void>('stop_process')
  } catch (error) {
    stopping = false
    setNotice(error, true)
    updateChrome()
  }
}

async function refreshRuntimes(rerender = true): Promise<void> {
  const request = ++runtimeRequest
  runtimeLoading = true
  if (rerender && tab === 'Runtimes') renderPane()
  try {
    const next = await invoke<Package[]>('runtime_status', { larpExe: config.paths.larpExe })
    if (request === runtimeRequest) {
      packages = next
      runtimesChecked = true
    }
  } catch (error) {
    if (request === runtimeRequest && rerender) setNotice(error, true)
  } finally {
    if (request === runtimeRequest) {
      runtimeLoading = false
      if (tab === 'Runtimes') renderPane()
      else if (tab === 'Play') {
        updateQuickGraphics()
        updateFactsBar()
      } else if (tab === 'Settings' && (settingsTab === 'upscaling' || settingsTab === 'graphics')) {
        drawSettingsTabContent()
        updateChrome()
      } else {
        updateChrome()
      }
    }
  }
}

async function installRuntimeIds(ids: string[]): Promise<void> {
  if (runtimeBusy || isBusyProcess() || !config.paths.larpExe || !ids.length) return
  runtimeBusy = true
  runtimeRequest++
  runtimeLoading = false
  setNotice()
  updateChrome()

  try {
    const larpExe = config.paths.larpExe
    for (const id of ids) {
      runtimeProgress = { id, message: `Installing ${id}…`, bytes: 0, total: null }
      updateChrome()
      drawRuntimeProgress()
      packages = await invoke<Package[]>('install_runtimes', { larpExe, id })
    }
    runtimesChecked = true
    setNotice('Installed and verified DLSS Frame Gen + MFG-Unlocker runtimes.')
  } catch (error) {
    setNotice(error, true)
    await refreshRuntimes(false)
  } finally {
    runtimeBusy = false
    runtimeProgress = undefined
    if (tab === 'Runtimes') renderPane()
    else if (tab === 'Play') {
      updateQuickGraphics()
      updateFactsBar()
    } else if (tab === 'Settings') {
      drawSettingsTabContent()
      updateChrome()
    } else {
      updateChrome()
    }
  }
}

async function runRuntimeAction(act: string, id?: string): Promise<void> {
  if (runtimeBusy || isBusyProcess() || !config.paths.larpExe) return
  let files: string[] = []
  if (act === 'import') {
    const selection = await open({
      title: 'Import runtime files',
      multiple: true,
      filters: [{ name: 'Runtime files', extensions: ['dll', 'zip', 'nupkg', 'txt'] }],
    })
    files = Array.isArray(selection) ? selection : selection ? [selection] : []
    if (!files.length || runtimeBusy || isBusyProcess()) return
  }

  runtimeBusy = true
  runtimeRequest++
  runtimeLoading = false
  runtimeProgress = {
    id: id ?? (act === 'all' ? '' : act),
    message: 'Preparing…',
    bytes: 0,
    total: null,
  }
  updateChrome()
  drawRuntimeProgress()
  setNotice()

  try {
    const larpExe = config.paths.larpExe
    packages =
      act === 'import'
        ? await invoke<Package[]>('import_runtime', { larpExe, id, files })
        : await invoke<Package[]>('install_runtimes', { larpExe, id: act === 'all' ? null : act })
    runtimesChecked = true
    setNotice(act === 'import' ? 'Verified and imported runtime files.' : 'Runtime installation complete.')
  } catch (error) {
    setNotice(downloadError(error), true)
    await refreshRuntimes(false)
  } finally {
    runtimeBusy = false
    runtimeProgress = undefined
    if (tab === 'Runtimes') renderPane()
    else if (tab === 'Play') {
      updateQuickGraphics()
      updateFactsBar()
    } else if (tab === 'Settings') {
      drawSettingsTabContent()
      updateChrome()
    } else {
      updateChrome()
    }
  }
}

async function openRuntimeFolderDialog(pkgId: string): Promise<void> {
  const root = larpRootDir()
  if (!root) return
  const pkg = packages.find(p => p.id === pkgId)
  const targetDir = pkg && pkg.status !== 'Missing' && pkg.folder ? `${root}\\${pkg.folder}` : root
  try {
    await open({
      title: pkg ? `${pkg.title} — ${targetDir}` : `Runtime Directory — ${root}`,
      directory: true,
      multiple: false,
      defaultPath: targetDir,
    })
  } catch {
    await open({
      title: `Runtime Directory — ${root}`,
      directory: true,
      multiple: false,
      defaultPath: root,
    })
  }
}

/* ============================================================================
 * Settings Mutation & Presets
 * ============================================================================ */

/**
 * The engine presents 3440x1440 and 5120x1440 with its own output mode; every
 * other size is a scaled 16:9 stage. Turning the switch on does the two things
 * the run actually needs — ask for a native size, and move the HUD off the
 * centre so it is not boxed in the middle of the screen.
 */
function explainUltrawide(on: boolean): void {
  if (!on) return
  const display = hardware?.display
  const panel = display ? `${display.width}x${display.height}` : ''
  const nativeWide = config.launch.resolution === 'native' && NATIVE_ULTRAWIDE.test(nativeResolutionTarget() ?? '')
  if (viUltrawideActive()) {
    setNotice(t('VI-Ultrawide will run the game at your screen\'s size ({0}), with the field of view and the HUD scaled to it.', formatChoiceLabel(panel)))
    return
  }
  if (config.launch.resolution === 'native' && panel && !packages.some(pkg => pkg.id === 'ultrawide' && pkg.status !== 'Missing')) {
    const [w, h] = [Math.max(display!.width, display!.height), Math.min(display!.width, display!.height)]
    if (Math.abs(w / h - 16 / 9) > 0.05 && !NATIVE_ULTRAWIDE.test(panel)) {
      setNotice(t('Install VI-Ultrawide in Runtimes to fill this {0} screen: without it only 3440×1440 and 5120×1440 are native.', formatChoiceLabel(panel)), true)
    }
  }
  if (nativeWide) {
    // "Native" already follows the screen: with Ultrawide on it becomes its ultrawide size.
  } else if (!NATIVE_ULTRAWIDE.test(config.launch.resolution)) {
    if (NATIVE_ULTRAWIDE.test(panel)) {
      config.launch.resolution = panel
      setNotice(`Resolution set to ${formatChoiceLabel(panel)}: the size your monitor presents natively.`)
    } else if (panel) {
      setNotice(
        `Ultrawide only helps 3440×1440 and 5120×1440. This monitor is ${formatChoiceLabel(panel)}, so the image stays scaled.`,
        true,
      )
      return
    }
  } else if (panel && panel !== config.launch.resolution) {
    setNotice(
      `${formatChoiceLabel(config.launch.resolution)} is not this monitor's size (${formatChoiceLabel(panel)}): the game asks Windows for a mode the panel does not have, which usually means a black screen.`,
      true,
    )
  }
  if (settingValue('hud_placement') !== 'screen edges') {
    pendingSettingWrites.hud_placement = 'screen edges'
    void flushSettingWrites('Ultrawide')
  }
}

function setLaunchOptionValue(key: keyof LaunchOptions, value: string | boolean | number | null): void {
  Object.assign(config.launch, { [key]: value })
  if (key === 'console') dropNativeOnSeriesS()
  if (key === 'ultrawide') explainUltrawide(value === true || value === 'true')
  const field = launchFields.find(f => f.key === key)
  const label = key === 'resolution' ? 'Resolution' : field?.label ?? key
  const valStr = typeof value === 'boolean' ? (value ? 'On' : 'Off') : value == null ? 'Default' : formatChoiceLabel(String(value))
  void saveConfig(`${label}: ${valStr}`).catch(() => undefined)
  refreshSettingsViewPreservingFocus()
}

function handleLaunchInput(target: HTMLInputElement | HTMLSelectElement, key: keyof LaunchOptions): void {
  if (!target.reportValidity()) return
  const field = launchFields.find(f => f.key === key)
  let value: string | boolean | number | null = target.value
  if (target instanceof HTMLInputElement) {
    if (target.type === 'checkbox') value = target.checked
    else if (target.type === 'number') value = target.value === '' ? null : target.valueAsNumber
  } else if (key === 'subrenderWorkers') {
    value = Number(target.value)
  }
  if (
    typeof value === 'number' &&
    (!Number.isFinite(value) || (field?.control === 'integer' && !Number.isSafeInteger(value)))
  ) {
    setNotice(`Enter a valid number for ${field?.label ?? key}.`, true)
    return
  }
  setLaunchOptionValue(key, value)
}

function applyBestPreset(): void {
  const nvidia = isNvidiaGpu()
  if (nvidia) {
    config.launch.useMfgUnlocker = true
    void saveConfig('MFG-Unlocker: On').catch(() => undefined)
    pendingSettingWrites.upscaler = 'dlss'
    pendingSettingWrites.upscaler_mode = 'quality'
    pendingSettingWrites.frame_generation = '2x'
    pendingSettingWrites.frame_generator = 'dlss'
    pendingSettingWrites.reflex = 'on'
    values.upscaler = 'dlss'
    values.upscaler_mode = 'quality'
    values.frame_generation = '2x'
    values.frame_generator = 'dlss'
    values.reflex = 'on'
    void flushSettingWrites('DLSS Quality + DLSS FG 2× + Reflex')
  } else {
    pendingSettingWrites.upscaler = 'fsr'
    pendingSettingWrites.upscaler_mode = 'quality'
    pendingSettingWrites.frame_generation = '2x'
    pendingSettingWrites.frame_generator = 'fsr'
    values.upscaler = 'fsr'
    values.upscaler_mode = 'quality'
    values.frame_generation = '2x'
    values.frame_generator = 'fsr'
    void flushSettingWrites('FSR Quality + FSR FG 2×')
  }
  refreshSettingsViewPreservingFocus()
}

async function resetActiveSettingsTab(): Promise<void> {
  if (settingsTab === 'keybinds') {
    capturingBind = null
    savingCount++
    updateSyncPill()
    try {
      const payload = await invoke<BindingsPayload>('reset_bindings', {
        bindingsPath: config.paths.bindings,
        larpExe: config.paths.larpExe,
        dataDir: config.paths.dataDir,
      })
      bindingsState = payload.bindings
      bindingsPath = payload.path
      bindingsExists = payload.exists
      bindingsError = undefined
      if (!config.paths.bindings && payload.path) {
        config.paths.bindings = payload.path
        await invoke<void>('save_config', { config })
      }
      drawSettingsTabContent()
      flashSaved('Keybinds reset')
    } catch (error) {
      setNotice(error, true)
    } finally {
      savingCount = Math.max(0, savingCount - 1)
      updateSyncPill()
    }
    return
  }

  const resetKeys = (keys: string[]) => {
    let launchChanged = false
    for (const key of keys) {
      if (key === 'resolution') {
        config.launch.resolution = boot.defaultLaunch.resolution
        launchChanged = true
        continue
      }
      const def = definitions.get(key)
      if (def && !def.launchOnly) {
        delete values[key]
        pendingSettingWrites[key] = 'default'
      } else if (key in boot.defaultLaunch) {
        Object.assign(config.launch, { [key]: boot.defaultLaunch[key as keyof LaunchOptions] })
        launchChanged = true
      }
    }
    return launchChanged
  }

  let launchChanged = false
  let tabLabel = ''
  if (settingsTab === 'graphics') {
    tabLabel = 'Graphics'
    launchChanged = resetKeys([...graphicsTabFields, ...postfxFields, ...worldFields])
  } else if (settingsTab === 'upscaling') {
    tabLabel = 'Upscaling & Frame Gen'
    launchChanged = resetKeys(upscalingTabFields)
  } else if (settingsTab === 'advanced') {
    tabLabel = 'Advanced'
    const allAdv = [
      ...advancedEngineFields,
      ...advancedOverrideFields,
      ...[...definitions.values()].filter(d => d.advanced).map(d => d.key),
    ]
    launchChanged = resetKeys(allAdv)
  }

  drawSettingsTabContent()
  if (launchChanged) await saveConfig(`${tabLabel} reset`)
  await flushSettingWrites(`${tabLabel} reset`)
}

/* ============================================================================
 * PC Setup
 * ============================================================================ */

let setupChecks: SetupCheck[] = []
let setupLoading = false
let setupBusy: string | null = null
let setupResults: Record<string, string> = {}
let saveSources: SaveSource[] | null = null
let savesExtra: string | null = null
let savesScan: SaveSource[] | null = null
let savesScanning = false
let savesPicked = new Set<string>()
let savesImporting = false
let recommendation: Recommendation | undefined
let recBusy = false

/** The values in effect now, keyed the way `advice.rs` reads them. */
function recommendationInput(): Record<string, string> {
  const current: Record<string, string> = {}
  for (const key of [
    'upscaler',
    'frame_generation',
    'texture_detail',
    'reflex',
    'frame_rate',
  ]) {
    const value = settingValue(key)
    if (value) current[key] = value
  }
  current['launch.resolution'] = config.launch.resolution
  current['launch.console'] = config.launch.console
  current['launch.rt'] = config.launch.rt
  return current
}

async function refreshRecommendation(): Promise<void> {
  try {
    recommendation = await invoke<Recommendation>('pc_recommendation', {
      current: recommendationInput(),
    })
  } catch (error) {
    recommendation = undefined
    setNotice(error, true)
  }
}

/** Apply one line of the recommendation. `launch.` keys touch the launcher's
 *  own launch options; everything else is a title setting. */
async function applyRecommendationItem(key: string): Promise<void> {
  const item = recommendation?.items.find(entry => entry.key === key)
  if (!item || recBusy) return
  recBusy = true
  if (tab === 'Setup') renderPane()
  try {
    if (key === 'launch.resolution') {
      config.launch.resolution = item.recommended
      await saveConfig('Resolution: ' + item.recommended)
    } else if (key === 'launch.console') {
      config.launch.console = item.recommended
      await saveConfig('Console profile: ' + item.recommended)
      if (item.recommended === 'series-s') dropNativeOnSeriesS()
    } else if (key === 'launch.rt') {
      config.launch.rt = item.recommended
      await saveConfig('Ray tracing: ' + item.recommended)
    } else {
      saveTitleSetting(key, item.recommended, item.label)
      await flushSettingWrites(item.label)
    }
    setupResults['rec:' + key] = `Set to ${item.recommended}.`
    await refreshRecommendation()
  } catch (error) {
    setupResults['rec:' + key] = String(error)
  } finally {
    recBusy = false
    if (tab === 'Setup') renderPane()
  }
}

async function applyAllRecommendations(): Promise<void> {
  if (!recommendation || recBusy) return
  const keys = recommendation.items.map(item => item.key)
  for (const key of keys) await applyRecommendationItem(key)
  await refreshSetup()
  setNotice('Recommended settings applied.')
}

async function refreshSetup(): Promise<void> {
  if (setupLoading) return
  setupLoading = true
  if (tab === 'Setup') renderPane()
  try {
    const [checks, saves] = await Promise.all([
      invoke<SetupCheck[]>('pc_checks', {
        config,
        console: config.launch.console,
        texture: settingValue('texture_detail'),
      }),
      config.paths.dataDir
        ? invoke<SaveSource[]>('find_saves', { dataDir: config.paths.dataDir, extra: savesExtra })
        : Promise.resolve([] as SaveSource[]),
      refreshRecommendation(),
    ])
    setupChecks = checks
    saveSources = saves
  } catch (error) {
    setNotice(error, true)
  } finally {
    setupLoading = false
    if (tab === 'Setup') renderPane()
    updateSetupBadge()
  }
}

function updateSetupBadge(): void {
  updateGuide()
  const badge = el('nav-badge-setup')
  if (!badge) return
  const problems = setupChecks.filter(c => c.status === 'bad' || c.status === 'warn').length
  badge.hidden = problems === 0
  badge.textContent = String(problems)
}

async function applySetupFix(id: string): Promise<boolean> {
  setupBusy = id
  if (tab === 'Setup') renderPane()
  try {
    if (id === 'preset') {
      await applyAllRecommendations()
      return true
    } else if (id === 'gpu') {
      await invoke<void>('open_link', { name: 'larpcity-releases' })
    } else if (id === 'driver') {
      await invoke<void>('open_link', { name: 'nvidia-driver' })
    } else {
      setupResults[id] = await invoke<string>('pc_fix', { config, id })
    }
    return true
  } catch (error) {
    setupResults[id] = String(error)
    return false
  } finally {
    setupBusy = null
  }
}

async function applyAllSetupFixes(): Promise<void> {
  // Links (AMD notice, driver page) are not fixes: leave them to their buttons.
  const fixable = setupChecks.filter(c => c.fix && c.id !== 'gpu' && c.id !== 'driver')
  for (const check of fixable) await applySetupFix(check.id)
  await refreshSetup()
  const reboot = fixable.some(c => c.reboot)
  setNotice(reboot ? 'Recommended fixes applied. Restart Windows so the pagefile / GPU scheduling changes take effect.' : 'Recommended fixes applied.')
}

function renderSetupRow(check: SetupCheck): string {
  const dot = check.status === 'ok' ? 'ok' : check.status === 'info' ? 'hollow' : 'warn'
  const label = check.status === 'ok' ? 'OK' : check.status === 'bad' ? 'Fix needed' : check.status === 'warn' ? 'Recommended' : 'Info'
  const busy = setupBusy === check.id
  const result = setupResults[check.id]
  const flags = [check.admin ? 'asks for admin' : '', check.reboot ? 'needs a restart' : ''].filter(Boolean).join(' · ')
  return `
    <article class="runtime-row setup-row" data-status="${esc(check.status)}">
      <div class="runtime-info">
        <div class="runtime-title-line">
          <span class="dot ${dot}"></span>
          <h2 class="runtime-title">${esc(check.title)}</h2>
          <span class="runtime-tag setup-tag-${esc(check.status)}">${label}</span>
        </div>
        <p class="runtime-detail">${esc(check.detail)}</p>
        ${result ? `<p class="runtime-files-note">${esc(result)}</p>` : ''}
      </div>
      <div class="runtime-actions">
        ${
          check.fix
            ? `<button type="button" class="btn sm ${check.status === 'bad' ? 'primary' : ''}" data-action="setup-fix" data-fix="${esc(check.id)}"${busy || setupBusy ? ' disabled' : ''} title="${esc(flags)}">
                ${busy ? icons.refresh : icons.check}<span>${esc(busy ? 'Applying…' : check.fix)}</span>
              </button>`
            : ''
        }
        ${flags && check.fix ? `<span class="setup-flags">${esc(flags)}</span>` : ''}
      </div>
    </article>`
}

function renderSaves(): string {
  if (!config.paths.dataDir) return ''
  const list = saveSources ?? []
  const rows = list.length
    ? list
        .map(src => {
          const when = src.newest ? new Date(src.newest * 1000).toLocaleString() : 'unknown date'
          return `
            <article class="runtime-row">
              <div class="runtime-info">
                <div class="runtime-title-line">
                  <span class="dot ok"></span>
                  <h2 class="runtime-title">${esc(src.label)}</h2>
                  <span class="runtime-tag">${src.slots} save${src.slots === 1 ? '' : 's'}</span>
                </div>
                <p class="runtime-detail">${esc(src.dataDir)} · newest ${esc(when)}</p>
                ${setupResults['saves:' + src.dataDir] ? `<p class="runtime-files-note">${esc(setupResults['saves:' + src.dataDir])}</p>` : ''}
              </div>
              <div class="runtime-actions">
                <button type="button" class="btn sm primary" data-action="saves-import" data-source="${esc(src.dataDir)}"${setupBusy ? ' disabled' : ''}>
                  ${icons.download}<span>Import saves</span>
                </button>
              </div>
            </article>`
        })
        .join('')
    : `<div class="empty-state">${saveSources === null ? 'Looking for LarpCity saves…' : 'No LarpCity saves found automatically. Pick the LarpCity folder (the one with larp.exe or its data folder).'}</div>`
  return `
    <section class="runtimes-header-bar">
      <div class="runtimes-summary">
        <div class="runtimes-summary-top">
          <span class="card-title">Coming from LarpCity?</span>
        </div>
        <div class="runtimes-dir"><span class="runtimes-dir-text">Bring your story saves over. Your current LarpCeption saves are backed up first, never deleted.</span></div>
      </div>
      <div class="runtimes-top-actions">
        <button type="button" class="btn sm" data-action="saves-browse">${icons.folder}<span>Pick folder</span></button>
      </div>
    </section>
    <section class="card" aria-label="LarpCity saves">${rows}</section>`
}

function renderRecommendation(): string {
  const rec = recommendation
  if (!rec) {
    return `<section class="card" aria-label="Recommended settings">
      <div class="empty-state">${setupLoading ? 'Reading your display and graphics card…' : 'Compute a recommendation with Recheck.'}</div>
    </section>`
  }
  const p = rec.profile
  const rows = rec.items.length
    ? rec.items
        .map(item => {
          const busy = recBusy
          const result = setupResults['rec:' + item.key]
          const conf = item.confidence === 'high' ? 'High confidence' : 'Measured guess'
          return `
            <article class="runtime-row setup-row">
              <div class="runtime-info">
                <div class="runtime-title-line">
                  <span class="dot warn"></span>
                  <h2 class="runtime-title">${esc(item.label)}</h2>
                  <span class="runtime-tag">${esc(item.current)} &rarr; ${esc(item.recommended)}</span>
                </div>
                <p class="runtime-detail">${esc(item.reason)}</p>
                <p class="runtime-files-note">${esc(conf)}${result ? ' · ' + esc(result) : ''}</p>
              </div>
              <div class="runtime-actions">
                <button type="button" class="btn sm primary" data-action="rec-apply" data-key="${esc(item.key)}"${busy ? ' disabled' : ''}>
                  ${icons.check}<span>${busy ? 'Applying…' : `Apply ${esc(item.recommended)}`}</span>
                </button>
              </div>
            </article>`
        })
        .join('')
    : `<div class="empty-state">Nothing to change: the current settings already match this machine.</div>`

  return `
    <section class="card" aria-label="Recommended settings">
      <article class="runtime-row">
        <div class="runtime-info">
          <div class="runtime-title-line">
            <span class="dot ${rec.score >= 85 ? 'ok' : 'warn'}"></span>
            <h2 class="runtime-title">${esc(p.gpu)}</h2>
            <span class="runtime-tag">${esc(p.resolutionLabel)}${p.refresh ? ` · ${p.refresh} Hz` : ''}${p.vramGb > 0 ? ` · ${Math.round(p.vramGb)} GB` : ''}</span>
          </div>
          <p class="runtime-detail">${esc(rec.headline)}</p>
          <p class="runtime-files-note">${esc(p.tierLabel)} class card · score ${rec.score}/100</p>
        </div>
        <div class="runtime-actions">
          <div class="rec-score" aria-label="Match score">${rec.score}</div>
          <button type="button" class="btn primary" data-action="rec-apply-all"${!rec.items.length || recBusy ? ' disabled' : ''}>
            ${icons.check}<span>${rec.items.length ? `Apply all (${rec.items.length})` : 'Tuned'}</span>
          </button>
        </div>
      </article>
      ${rows}
    </section>`
}

async function importSaveSources(sources: string[]): Promise<void> {
  if (!sources.length || savesImporting) return
  if (!config.paths.dataDir) {
    setNotice('Set the Data Directory first, that is where the saves go.', true)
    settingsTab = 'game'
    selectTab('Settings')
    return
  }
  savesImporting = true
  if (tab === 'Saves') renderPane()
  try {
    const message = await invoke<string>('import_saves_many', {
      sources,
      dataDir: config.paths.dataDir,
    })
    savesPicked = new Set()
    setNotice(message)
    await refreshSaves()
    await refreshSettings()
  } catch (error) {
    setNotice(error, true)
  } finally {
    savesImporting = false
    if (tab === 'Saves') renderPane()
  }
}

async function refreshSaves(): Promise<void> {  if (savesScanning) return
  savesScanning = true
  if (tab === 'Saves') renderPane()
  try {
    const found = await invoke<SaveSource[]>('find_saves', {
      dataDir: config.paths.dataDir,
      extra: savesExtra,
    })
    savesScan = found
    // Drop selections that no longer exist.
    const alive = new Set(found.map(source => source.dataDir))
    savesPicked = new Set([...savesPicked].filter(dir => alive.has(dir)))
  } catch (error) {
    savesScan = []
    setNotice(error, true)
  } finally {
    savesScanning = false
    if (tab === 'Saves') renderPane()
  }
}

function formatSavesWhen(seconds: number): string {
  if (!seconds) return 'unknown date'
  return new Date(seconds * 1000).toLocaleString()
}

function renderSavesTab(): string {
  const found = savesScan
  const picked = savesPicked
  const totalSlots = (found ?? []).reduce((sum, source) => sum + source.slots, 0)
  const totalMb = (found ?? []).reduce((sum, source) => sum + source.sizeMb, 0)
  const busy = savesImporting

  const rows = (found ?? [])
    .map(source => {
      const checked = picked.has(source.dataDir)
      return `
        <article class="runtime-row">
          <div class="runtime-info">
            <label class="runtime-title-line save-pick">
              <input type="checkbox" data-save-pick="${esc(source.dataDir)}"${checked ? ' checked' : ''}${busy ? ' disabled' : ''}>
              <span class="dot ${checked ? 'ok' : 'hollow'}"></span>
              <h2 class="runtime-title">${esc(source.label)}</h2>
              <span class="runtime-tag">${esc(source.origin)}</span>
            </label>
            <p class="runtime-detail">${esc(source.dataDir)}</p>
            <p class="runtime-files-note">${source.slots} save${source.slots === 1 ? '' : 's'} · ${source.profiles} profile${source.profiles === 1 ? '' : 's'} · ${source.sizeMb} MB · newest ${esc(formatSavesWhen(source.newest))}</p>
          </div>
          <div class="runtime-actions">
            <button type="button" class="btn sm" data-action="saves-import-one" data-source="${esc(source.dataDir)}"${busy ? ' disabled' : ''}>
              ${icons.download}<span>Import this</span>
            </button>
          </div>
        </article>`
    })
    .join('')

  const body =
    found === null
      ? `<div class="empty-state">${savesScanning ? 'Looking through AppData, Documents, Desktop and Downloads…' : 'Press Scan to look for saves.'}</div>`
      : found.length === 0
        ? `<div class="empty-state">No save folder found. Point the launcher at the folder that holds the game's <code>data\\7952987A\\saves</code> with Pick folder.</div>`
        : rows

  return `
    <div class="runtimes-stack">
      <section class="runtimes-header-bar">
        <div class="runtimes-summary">
          <div class="runtimes-summary-top">
            <span class="card-title">Saves on this PC</span>
            <span class="readiness-pill">
              <span class="dot ${found && found.length ? 'ok' : 'hollow'}"></span>
              <span>${savesScanning ? 'Scanning…' : found === null ? 'Not scanned' : `${found.length} folder${found.length === 1 ? '' : 's'} · ${totalSlots} slot${totalSlots === 1 ? '' : 's'}`}</span>
            </span>
          </div>
          <div class="runtimes-dir"><span class="runtimes-dir-text">Every LarpCeption or LarpCity build on this PC: AppData, Documents, Desktop, Downloads, and the folder you pick. Importing copies the saves here; your current ones are moved to <code>saves-backup-…</code> first, never deleted.</span></div>
        </div>
        <div class="runtimes-top-actions">
          <button type="button" class="btn sm" data-action="saves-scan"${savesScanning || busy ? ' disabled' : ''}>${icons.refresh}<span>Scan again</span></button>
          <button type="button" class="btn sm" data-action="saves-pick"${busy ? ' disabled' : ''}>${icons.folder}<span>Pick folder</span></button>
          <button type="button" class="btn primary" data-action="saves-import-selected"${!picked.size || busy ? ' disabled' : ''}>
            ${icons.download}<span>${picked.size ? `Import ${picked.size} selected` : 'Import selected'}</span>
          </button>
        </div>
      </section>
      ${found && found.length ? `<section class="card" aria-label="Save folders"><div class="save-select-bar"><label class="save-pick"><input type="checkbox" data-save-all${picked.size === found.length ? ' checked' : ''}> <span>Select all</span></label><span class="runtime-files-note">${totalMb} MB in total</span></div>${body}</section>` : `<section class="card" aria-label="Save folders">${body}</section>`}
    </div>`
}

function renderSetup(): string {  const problems = setupChecks.filter(c => c.status === 'bad' || c.status === 'warn')
  const fixable = setupChecks.filter(c => c.fix && c.id !== 'gpu' && c.id !== 'driver')
  const needsAdmin = fixable.some(c => c.admin)
  const list = setupChecks.length
    ? setupChecks.map(renderSetupRow).join('')
    : `<div class="empty-state">${setupLoading ? 'Checking your PC…' : 'Press Recheck to check your PC.'}</div>`
  return `
    <div class="runtimes-stack">
      ${renderGuideBack()}
      <section class="runtimes-header-bar">
        <div class="runtimes-summary">
          <div class="runtimes-summary-top">
            <span class="card-title">PC Setup</span>
            <span class="readiness-pill">
              <span class="dot ${problems.length ? 'warn' : setupChecks.length ? 'ok' : 'hollow'}"></span>
              <span>${setupLoading ? 'Checking…' : problems.length ? `${problems.length} to look at` : setupChecks.length ? 'All good' : 'Not checked'}</span>
            </span>
          </div>
          <div class="runtimes-dir"><span class="runtimes-dir-text">${needsAdmin ? 'Some fixes ask for administrator approval once. ' : ''}Nothing changes until you press a button.</span></div>
        </div>
        <div class="runtimes-top-actions">
          <button type="button" class="btn sm" data-action="setup-recheck"${setupLoading ? ' disabled' : ''}>${icons.refresh}<span>Recheck</span></button>
          <button type="button" class="btn primary" data-action="setup-apply-all"${!fixable.length || setupBusy || setupLoading ? ' disabled' : ''}>
            ${icons.check}<span>${fixable.length ? `Apply all recommended (${fixable.length})` : 'Nothing to fix'}</span>
          </button>
        </div>
      </section>
      <section class="card" aria-label="PC checks">${list}</section>
      ${renderRecommendation()}
      ${renderSaves()}
    </div>`
}

function selectTab(next: Tab, focus = false): void {
  if (tab !== next) {
    tab = next
    if (notice && !notice.error) setNotice()
    renderPane()
    const canvas = el('canvas')
    if (canvas) canvas.scrollTop = 0
    if (tab === 'Settings' || tab === 'Play') void refreshSettings()
    if (tab === 'Runtimes' && !runtimeBusy) void refreshRuntimes()
    if (tab === 'Setup') void refreshSetup()
    if (tab === 'Saves' && savesScan === null) void refreshSaves()
  }
  if (focus) el('tab-' + next)?.focus()
}

/* ============================================================================
 * Named Actions
 * ============================================================================ */

async function runAction(name: string, triggerBtn?: HTMLButtonElement): Promise<void> {
  switch (name) {
    case 'dismiss-notice':
      setNotice()
      break
    case 'guide-install':
      await guideInstall()
      break
    case 'guide-finish':
      guideFinish()
      break
    case 'notice-open-setup':
      selectTab('Setup')
      break
    case 'play-profile':
      applyPlayProfile(triggerBtn?.dataset.profile ?? '')
      break
    case 'notice-prepare-shaders':
      setNotice()
      await launchProcess('shaders')
      break
    case 'play-fg-off':
    case 'play-fg-2x': {
      const to = name === 'play-fg-off' ? 'off' : '2x'
      values.frame_generation = to
      pendingSettingWrites.frame_generation = to
      void flushSettingWrites(`${t('Frame generation')}: ${to === 'off' ? t('Off') : '2×'}`)
      updatePlayOverview()
      break
    }
    case 'play-fix-upscaler':
      delete values.upscaler
      pendingSettingWrites.upscaler = 'default'
      void flushSettingWrites(`${t('Upscaler')}: ${t('Auto')}`)
      updatePlayOverview()
      break
    case 'notice-open-graphics':
      settingsTab = 'graphics'
      selectTab('Settings')
      break
    case 'hero-play':
    case 'topbar-launch':
      if (process?.active) await stopProcess()
      else if (!ready) {
        selectTab('Play')
        document.querySelector<HTMLElement>('#guide .btn.primary:not(:disabled)')?.focus()
      } else await launchProcess('play')
      break
    case 'stop-process':
      await stopProcess()
      break
    case 'rail-status':
      if (process?.active || process?.failed) selectTab('Console')
      else selectTab('Play')
      break
    case 'open-palette':
      setPaletteOpen(!paletteOpen)
      break
    case 'close-palette':
      setPaletteOpen(false)
      break
    case 'win-min':
      await getCurrentWindow().minimize()
      break
    case 'win-max':
      await getCurrentWindow().toggleMaximize()
      await syncWindowMaxState()
      break
    case 'win-close':
      await getCurrentWindow().close()
      break
    case 'palette-reset': {
      const activePreset = detectActivePreset(config.theme)
      const custom = hasCustomTokenOverrides(config.theme)
      config.theme = custom ? buildThemeForPreset(activePreset) : buildThemeForPreset('ember')
      applyThemeToDocument(config.theme)
      drawPaletteDrawer()
      updatePaletteTrigger()
      await saveConfig()
      break
    }
    case 'palette-copy': {
      const css = formatCssTokensSnippet(config.theme)
      await navigator.clipboard.writeText(css)
      if (triggerBtn) {
        const prev = triggerBtn.innerHTML
        triggerBtn.innerHTML = `${icons.check}<span>Copied</span>`
        window.clearTimeout(copyFeedbackTimer)
        copyFeedbackTimer = window.setTimeout(() => {
          triggerBtn.innerHTML = prev
        }, 1600)
      }
      break
    }
    case 'clear-search': {
      search = ''
      const inp = el<HTMLInputElement>('setting-search')
      if (inp) {
        inp.value = ''
        inp.focus()
      }
      drawSettingsTabContent()
      break
    }
    case 'apply-best-preset':
      applyBestPreset()
      break
    case 'optimize-all':
      await applyAllOptimizations()
      break
    case 'install-dlss-fg': {
      const stack = dlssFgStackState()
      const toInstall = stack.missingIds.length ? stack.missingIds : ['streamline', 'mfg']
      await installRuntimeIds(toInstall)
      if (isNvidiaGpu()) {
        applyBestPreset()
      }
      break
    }
    case 'reload-settings':
      await refreshSettings(true)
      break
    case 'reload-bindings':
      capturingBind = null
      await refreshBindings(true)
      break
    case 'refresh-pads': {
      hardware = await invoke<Hardware>('hardware_info')
      drawSettingsTabContent()
      const pads = hardware?.pads ?? []
      setNotice(
        pads.length
          ? `Controller scan: ${pads.map(pad => `${pad.name} (${pad.connection === 'bluetooth' ? 'Bluetooth' : 'USB'})`).join(', ')}.`
          : 'Controller scan: no PlayStation controller found.',
      )
      break
    }
    case 'reset-tab':
      await resetActiveSettingsTab()
      break
    case 'refresh-runtimes':
      await refreshRuntimes()
      break
    case 'copy-runtime-dir': {
      const dir = larpRootDir()
      if (!dir) break
      await navigator.clipboard.writeText(dir)
      setNotice('Copied runtime directory path.')
      break
    }
    case 'toggle-autoscroll': {
      autoScroll = !autoScroll
      if (triggerBtn) triggerBtn.setAttribute('aria-pressed', String(autoScroll))
      if (autoScroll) {
        const output = el('log-console')
        if (output) output.scrollTop = output.scrollHeight
        const jump = el('jump-latest')
        if (jump) jump.hidden = true
      }
      break
    }
    case 'jump-latest': {
      autoScroll = true
      const toggleBtn = el('toggle-autoscroll')
      if (toggleBtn) toggleBtn.setAttribute('aria-pressed', 'true')
      const output = el('log-console')
      if (output) output.scrollTop = output.scrollHeight
      const jump = el('jump-latest')
      if (jump) jump.hidden = true
      break
    }
    case 'copy-logs': {
      const visible = filteredLogs()
      if (!visible.length) break
      await navigator.clipboard.writeText(visible.map(formatPlainLog).join(''))
      if (triggerBtn) {
        const prev = triggerBtn.innerHTML
        triggerBtn.innerHTML = `${icons.check}<span>Copied</span>`
        window.setTimeout(() => {
          triggerBtn.innerHTML = prev
        }, 1400)
      }
      break
    }
    case 'clear-logs':
      logLines = []
      updateConsoleFilterCounts()
      appendConsoleLines([], true)
      setNotice()
      break
    case 'open-logs':
      await invoke<void>('open_logs')
      break
    case 'open-link':
      await invoke<void>('open_link', { name: triggerBtn?.dataset.link ?? '' })
      break
    case 'setup-recheck':
      setupResults = {}
      await refreshSetup()
      break
    case 'setup-fix': {
      const id = triggerBtn?.dataset.fix ?? ''
      if (id) {
        await applySetupFix(id)
        await refreshSetup()
      }
      break
    }
    case 'setup-apply-all':
      await applyAllSetupFixes()
      break
    case 'rec-apply': {
      const key = triggerBtn?.dataset.key ?? ''
      if (key) await applyRecommendationItem(key)
      break
    }
    case 'rec-apply-all':
      await applyAllRecommendations()
      break
    case 'saves-scan':
      await refreshSaves()
      break
    case 'saves-pick': {
      const chosen = await open({ title: 'Select a folder with LarpCeption saves', directory: true, multiple: false })
      if (typeof chosen === 'string') {
        savesExtra = chosen
        await refreshSaves()
        if (!(savesScan ?? []).some(source => source.dataDir.toLowerCase().startsWith(chosen.toLowerCase()))) {
          setNotice('No 7952987A\\saves found in that folder.', true)
        }
      }
      break
    }
    case 'saves-import-one': {
      const source = triggerBtn?.dataset.source ?? ''
      if (source) await importSaveSources([source])
      break
    }
    case 'saves-import-selected':
      await importSaveSources([...savesPicked])
      break
    case 'saves-browse': {
      const chosen = await open({ title: 'Select your LarpCity folder', directory: true, multiple: false })
      if (typeof chosen === 'string') {
        savesExtra = chosen
        await refreshSetup()
        if (!(saveSources ?? []).length) setNotice('No saves found in that folder (looked for data\\7952987A\\saves).', true)
      }
      break
    }
    case 'saves-import': {
      const source = triggerBtn?.dataset.source ?? ''
      if (source && config.paths.dataDir) {
        setupBusy = 'saves'
        renderPane()
        try {
          setupResults['saves:' + source] = await invoke<string>('import_saves', { source, dataDir: config.paths.dataDir })
        } catch (error) {
          setupResults['saves:' + source] = String(error)
        } finally {
          setupBusy = null
          renderPane()
        }
      }
      break
    }
    case 'check-update':
      await checkForUpdates(true)
      break
    case 'install-update':
      await installUpdate()
      break
    case 'install-launcher-update':
      await installLauncherUpdate()
      break
    case 'dlss5-install':
      await installDlss5()
      break
    case 'dlss5-remove':
      await removeDlss5()
      break
    case 'dismiss-launcher-update':
      launcherDismissed = true
      drawUpdateUi()
      break
    case 'dismiss-update':
      updateDismissed = true
      updateManual = false
      drawUpdateUi()
      break
  }
}

/* ============================================================================
 * Auto-Updater (GitHub Releases, git.gtahub.st mirror)
 * ============================================================================ */

function drawUpdateUi(): void {
  const version = boot?.appVersion || '0.2.0'
  const railBtn = el<HTMLButtonElement>('rail-update-btn')
  const launcherAdvance = Boolean(launcherUpdate?.updateAvailable) && !launcherDismissed
  if (railBtn) {
    railBtn.disabled = updateChecking || updateInstalling || launcherInstalling
    railBtn.classList.toggle('has-update', launcherAdvance || (Boolean(updateInfo?.updateAvailable) && updateManual))
    if (updateInstalling || launcherInstalling) {
      railBtn.innerHTML = `<span class="dot live"></span><span class="rail-update-label">Installing…</span>`
    } else if (updateChecking) {
      railBtn.innerHTML = `<span class="rail-update-ver">v${esc(version)}</span><span class="rail-update-label">Checking…</span>`
    } else if (launcherAdvance) {
      railBtn.innerHTML = `<span class="dot live"></span><span class="rail-update-label">Launcher v${esc(launcherUpdate!.latestVersion)}</span>`
      railBtn.title = `LarpCeption Launcher v${launcherUpdate!.latestVersion} is available (you have v${esc(version)}) — click to check, then install`
    } else if (updateInfo?.updateAvailable && updateManual) {
      railBtn.innerHTML = `<span class="dot live"></span><span class="rail-update-label">Install LarpCeption v${esc(updateInfo.latestVersion)}</span>`
      railBtn.title = t(
        'LarpCeption v{0} ({1}) is available — click to install',
        updateInfo.latestVersion,
        t(updateInfo.buildLabel),
      )
    } else {
      railBtn.innerHTML = `<span class="rail-update-ver">v${esc(version)}</span><span class="rail-update-label">Check updates</span>`
      railBtn.title = `Launcher v${version} — check for a new launcher and LarpCeption release (GitHub)`
    }
  }

  const banner = el('update-banner')
  if (!banner) return
  const showLauncher = launcherInstalling || (launcherAdvance && Boolean(launcherUpdate?.assetUrl))
  // The guide on the Play page offers and follows the same install.
  const showGame =
    !(tab === 'Play' && guideActive()) &&
    (updateInstalling || (Boolean(updateInfo?.updateAvailable) && !updateDismissed && (!ready || updateManual)))
  banner.hidden = !showLauncher && !showGame
  if (banner.hidden) return

  const blocks: string[] = []

  if (showLauncher && launcherUpdate) {
    const p = launcherProgress
    const pct =
      p?.total != null && p.total > 0 ? Math.min(100, Math.round((p.bytes / p.total) * 100)) : null
    const sizeText = launcherUpdate.assetSize ? ` · ${formatBytes(launcherUpdate.assetSize)}` : ''
    const shortHash = launcherUpdate.assetSha256
      ? ` · SHA-256 ${launcherUpdate.assetSha256.slice(0, 12)}…`
      : ''
    blocks.push(`
      <div class="update-banner-head">
        <div class="update-banner-copy">
          <strong>${
            launcherInstalling
              ? esc(p?.message || 'Updating the launcher…')
              : `Launcher v${esc(launcherUpdate.latestVersion)} is available`
          }</strong>
          <small>${
            launcherInstalling
              ? `The new launcher restarts itself. You are on v${esc(launcherUpdate.currentVersion)}.`
              : `Launcher update${esc(sizeText)}${esc(shortHash)} · you have v${esc(launcherUpdate.currentVersion)}`
          }</small>
        </div>
        <div class="update-banner-actions">
          ${
            launcherInstalling
              ? ''
              : `<button type="button" class="btn sm ghost" data-action="dismiss-launcher-update">Later</button>
                 <button type="button" class="btn sm primary" data-action="install-launcher-update"><span>Install and restart</span></button>`
          }
        </div>
      </div>
      ${
        launcherInstalling
          ? `<div class="update-banner-track${pct == null ? ' indeterminate' : ''}">
               <div class="update-banner-fill" style="width:${pct ?? 35}%"></div>
             </div>`
          : ''
      }`)
  }

  if (showGame) {
    if (updateInstalling) {
      const p = updateProgress
      const msg = p?.message || 'Preparing update…'
      const hasTotal = p?.total != null && p.total > 0
      const pct = hasTotal ? Math.min(100, Math.round((p!.bytes / p!.total!) * 100)) : null
      const detail =
        p?.stage === 'downloading' && hasTotal
          ? `${formatBytes(p.bytes)} / ${formatBytes(p.total!)} (${pct}%)`
          : p?.stage === 'downloading' && p.bytes > 0
            ? formatBytes(p.bytes)
            : ''
      blocks.push(`
        <div class="update-banner-head">
          <div class="update-banner-copy">
            <strong>${esc(msg)}</strong>
            ${detail ? `<small>${esc(detail)}</small>` : ''}
          </div>
        </div>
        <div class="update-banner-track${pct == null ? ' indeterminate' : ''}">
          <div class="update-banner-fill" style="width:${pct ?? 35}%"></div>
        </div>`)
    } else if (updateInfo?.updateAvailable) {
      const sizeText = updateInfo.assetSize ? ` · ${formatBytes(updateInfo.assetSize)}` : ''
      const busy = isBusyProcess() || runtimeBusy
      const shortHash = updateInfo.assetSha256
        ? ` · SHA-256 ${updateInfo.assetSha256.slice(0, 12)}…`
        : ''
      blocks.push(`
        <div class="update-banner-head">
          <div class="update-banner-copy">
            <strong>LarpCeption v${esc(updateInfo.latestVersion)} is available</strong>
            <small>${esc(t(updateInfo.buildLabel))}${esc(sizeText)}${esc(shortHash)} · for ${esc(updateInfo.cpu || 'this PC')}</small>
          </div>
          <div class="update-banner-actions">
            <button type="button" class="btn sm ghost" data-action="dismiss-update">Later</button>
            <button type="button" class="btn sm primary" data-action="install-update"${busy ? ' disabled' : ''}>
              <span>Install</span>
            </button>
          </div>
        </div>`)
    }
  }

  banner.innerHTML = blocks.join('')
}

async function checkForUpdates(manual: boolean): Promise<void> {
  if (updateChecking || updateInstalling || launcherInstalling) return
  if (manual && !launcherDismissed && !updateDismissed) {
    const g = Boolean(updateInfo?.updateAvailable)
    const l = Boolean(launcherUpdate?.updateAvailable)
    if (g || l) {
      // Reopen whatever was dismissed instead of asking GitHub again.
      updateDismissed = false
      launcherDismissed = false
      updateManual = true
      drawUpdateUi()
      return
    }
  }
  if (manual) updateManual = true
  updateChecking = true
  drawUpdateUi()

  const [game, self] = await Promise.allSettled([
    invoke<UpdateInfo>('check_update'),
    invoke<LauncherUpdate>('check_launcher_update'),
  ])

  if (game.status === 'fulfilled') {
    updateInfo = game.value
    if (!game.value.updateAvailable) updateDismissed = false
  }
  if (self.status === 'fulfilled') {
    launcherUpdate = self.value
    if (!self.value.updateAvailable) launcherDismissed = false
  }

  const gameNew = game.status === 'fulfilled' && game.value.updateAvailable
  const launcherNew = self.status === 'fulfilled' && self.value.updateAvailable
  if (gameNew) updateDismissed = false
  if (launcherNew) launcherDismissed = false

  if (manual) {
    const parts: string[] = []
    if (launcherNew) {
      parts.push(
        t(
          'LarpCeption Launcher v{0} is available (you have v{1})',
          self.value.latestVersion,
          self.value.currentVersion,
        ),
      )
    }
    if (gameNew) {
      parts.push(t('LarpCeption v{0} is available', game.value.latestVersion))
    }
    if (parts.length) {
      setNotice(`${parts.join('. ')}.`)
    } else if (game.status === 'rejected' && self.status === 'rejected') {
      setNotice(game.reason, true)
    } else {
      const version = boot?.appVersion || '?'
      const gamePart =
        game.status === 'fulfilled'
          ? game.value.installedVersion
            ? `LarpCeption ${game.value.installedVersion} (${t(game.value.buildLabel)})`
            : 'no LarpCeption release for this PC'
          : 'LarpCeption could not be checked'
      setNotice(t('Everything is up to date: Launcher v{0}, {1}.', version, gamePart))
    }
  }

  if (!gameNew) updateManual = false
  updateChecking = false
  drawUpdateUi()
}

async function installLauncherUpdate(): Promise<void> {
  if (launcherInstalling || updateInstalling) return
  if (isBusyProcess()) {
    setNotice('Stop LarpCeption before updating the launcher.', true)
    return
  }
  launcherInstalling = true
  launcherDismissed = false
  launcherProgress = { stage: 'downloading', message: 'Downloading the new launcher…', bytes: 0, total: null }
  drawUpdateUi()
  try {
    await invoke<void>('install_launcher_update')
    // Success replaces the executable and restarts it: this process is gone.
    setNotice('The launcher restarted on the new version.')
  } catch (error) {
    setNotice(error, true)
  } finally {
    launcherInstalling = false
    launcherProgress = undefined
    drawUpdateUi()
  }
}

/** A failed connection said plainly; any other error as it came. */
function downloadError(error: unknown): unknown {
  return /client error \(Connect\)|dns error|operation timed out|connection (?:closed|reset)/i.test(String(error))
    ? t('The download server could not be reached. Check your Internet connection, then try again.')
    : error
}

async function installUpdate(): Promise<void> {
  if (updateInstalling) return
  if (isBusyProcess()) {
    setNotice('Stop LarpCeption before installing it.', true)
    return
  }
  if (runtimeBusy) {
    setNotice('Wait for runtime installation to finish before installing LarpCeption.', true)
    return
  }
  updateInstalling = true
  updateDismissed = false
  updateProgress = { stage: 'checking', message: 'Starting install…', bytes: 0, total: null }
  updateChrome()
  try {
    const info = await invoke<UpdateInfo>('install_larpception', { installDir: null })
    // The install saved the path of the new larp.exe: read it back.
    boot = await invoke<Bootstrap>('bootstrap')
    config = boot.config
    // A new larp.exe may read other options: look again.
    engineEnvFor = ''
    void refreshEngineEnv()
    // This release is now on disk: the banner must not keep offering it, even
    // when the check was started by hand.
    updateInfo = { ...info, updateAvailable: false }
    updateManual = false
    updateDismissed = false
    updateInstalling = false
    updateProgress = undefined
    setNotice(`LarpCeption v${info.latestVersion} installed (${t(info.buildLabel)}).`)
    void refreshReady()
    void refreshSettings()
    if (config.paths.larpExe) void refreshRuntimes(false)
    drawUpdateUi()
  } catch (error) {
    updateInstalling = false
    updateProgress = undefined
    setNotice(downloadError(error), true)
    updateChrome()
  }
}

async function refreshDlss5(): Promise<void> {
  if (dlss5Loading) return
  dlss5Loading = true
  dlss5Checked = true
  drawSettingsTabContent()
  try {
    dlss5Info = await invoke<Dlss5Info>('check_dlss5')
  } catch (error) {
    dlss5Info = undefined
    setNotice(error, true)
  } finally {
    dlss5Loading = false
    drawSettingsTabContent()
  }
}

async function installDlss5(): Promise<void> {
  if (dlss5Busy) return
  dlss5Busy = true
  drawSettingsTabContent()
  try {
    dlss5Info = await invoke<Dlss5Info>('install_dlss5')
    setNotice(t('DLSS 5 installed in the game folder.'))
    dlss5Checked = false
    await refreshDlss5()
  } catch (error) {
    setNotice(error, true)
  } finally {
    dlss5Busy = false
    drawSettingsTabContent()
  }
}

async function removeDlss5(): Promise<void> {
  if (dlss5Busy) return
  dlss5Busy = true
  drawSettingsTabContent()
  try {
    await invoke<string>('remove_dlss5')
    setNotice(t('DLSS 5 removed from the game folder.'))
    dlss5Checked = false
    await refreshDlss5()
  } catch (error) {
    setNotice(error, true)
  } finally {
    dlss5Busy = false
    drawSettingsTabContent()
  }
}

/* ============================================================================
 * Event Delegation & Keyboard Navigation
 * ============================================================================ */

function wireEvents(): void {
  app.addEventListener('click', async event => {
    const target = event.target as HTMLElement

    if (target.id === 'drawer-backdrop') {
      setPaletteOpen(false)
      return
    }

    const button = target.closest<HTMLButtonElement>('button')
    if (!button) return

    try {
      if (button.dataset.uiScale) {
        writeUiScale(button.dataset.uiScale)
        for (const b of document.querySelectorAll<HTMLButtonElement>('[data-ui-scale]')) {
          b.setAttribute('aria-pressed', String(b.dataset.uiScale === button.dataset.uiScale))
        }
        await applyUiScale()
        return
      } else if (button.dataset.kbCancel) {
        capturingBind = null
        drawSettingsTabContent()
        return
      } else if (button.dataset.kbBindEsc) {
        commitCapturedKey('Esc')
        return
      } else if (button.dataset.kbCapture) {
        const action = button.dataset.kbCapture
        const index = button.dataset.kbIndex !== undefined ? Number.parseInt(button.dataset.kbIndex, 10) : null
        capturingBind = { action, index: Number.isNaN(index as number) ? null : index }
        drawSettingsTabContent()
        return
      } else if (button.dataset.kbRemove && button.dataset.kbIndex !== undefined && bindingsState) {
        const action = button.dataset.kbRemove
        const idx = Number.parseInt(button.dataset.kbIndex, 10)
        const list = [...(bindingsState.keys[action] ?? [])]
        if (idx >= 0 && idx < list.length) {
          list.splice(idx, 1)
          bindingsState.keys[action] = list
          drawSettingsTabContent()
          void persistBindings('Keybind removed')
        }
        return
      } else if (button.dataset.kbProfile && bindingsState) {
        bindingsState.profile = button.dataset.kbProfile as Bindings['profile']
        drawSettingsTabContent()
        void persistBindings('Controls profile saved')
        return
      } else if (button.dataset.jumpSettings) {
        capturingBind = null
        settingsTab = button.dataset.jumpSettings as SettingsTab
        selectTab('Settings')
      } else if (button.dataset.tab) {
        capturingBind = null
        selectTab(button.dataset.tab as Tab)
      } else if (button.dataset.settingsTab) {
        capturingBind = null
        settingsTab = button.dataset.settingsTab as SettingsTab
        drawSettingsTabContent()
        const canvas = el('canvas')
        if (canvas) canvas.scrollTop = 0
      } else if (button.dataset.optimize) {
        await applyOptimization(button.dataset.optimize)
        return
      } else if (button.dataset.action) {
        await runAction(button.dataset.action, button)
      } else if (button.dataset.pick) {
        await pickPath(button.dataset.pick as AnyPathKey)
      } else if (button.dataset.clearPath) {
        await changePath(button.dataset.clearPath as AnyPathKey, '')
      } else if (button.dataset.process) {
        await launchProcess(button.dataset.process as ProcessKind)
      } else if (button.dataset.runtime) {
        await runRuntimeAction(button.dataset.runtime, button.dataset.package)
      } else if (button.dataset.openRuntimeFolder !== undefined) {
        await openRuntimeFolderDialog(button.dataset.openRuntimeFolder)
      } else if (button.dataset.segKind && button.dataset.segKey && button.dataset.segValue !== undefined) {
        const kind = button.dataset.segKind
        const key = button.dataset.segKey
        const val = button.dataset.segValue
        if (kind === 'setting') {
          saveTitleSetting(key, val)
          refreshSettingsViewPreservingFocus()
        } else {
          setLaunchOptionValue(key as keyof LaunchOptions, val)
        }
      } else if (button.dataset.revertKind && button.dataset.revertKey) {
        const kind = button.dataset.revertKind
        const key = button.dataset.revertKey
        if (kind === 'setting') {
          saveTitleSetting(key, 'default')
          refreshSettingsViewPreservingFocus()
        } else if (key === 'mfgUnlocker' || key === 'modMenuExe') {
          await changePath(key, '')
        } else {
          const defVal = boot.defaultLaunch[key as keyof LaunchOptions]
          setLaunchOptionValue(key as keyof LaunchOptions, defVal)
        }
      } else if (button.dataset.logFilter) {
        logFilter = button.dataset.logFilter as LogFilter
        for (const b of document.querySelectorAll<HTMLButtonElement>('[data-log-filter]')) {
          b.setAttribute('aria-pressed', String(b.dataset.logFilter === logFilter))
        }
        appendConsoleLines(logLines, true)
      } else if (button.dataset.preset) {
        const nextPreset = button.dataset.preset as PresetId
        config.theme = buildThemeForPreset(nextPreset)
        applyThemeToDocument(config.theme)
        drawPaletteDrawer()
        updatePaletteTrigger()
        await saveConfig()
      }
    } catch (error) {
      setNotice(error, true)
    }
  })

  app.addEventListener('change', event => {
    const target = event.target as HTMLInputElement | HTMLSelectElement
    if (target.dataset.launcherLanguage) {
      const nextLang = setLanguage(target.value) as Language
      config.language = nextLang
      syncShellTranslations()
      relocalizeDocument()
      renderPane()
      updateChrome()
      void saveConfig(t('Launcher Language')).catch(() => undefined)
    } else if (target.dataset.path) {
      void changePath(target.dataset.path as AnyPathKey, target.value.trim())
    } else if (target.dataset.setting) {
      saveTitleSetting(target.dataset.setting, target.value)
      refreshSettingsViewPreservingFocus()
    } else if (target.dataset.option) {
      handleLaunchInput(target, target.dataset.option as keyof LaunchOptions)
    } else if (target.dataset.kbBool && bindingsState) {
      const key = target.dataset.kbBool as BindingToggle
      bindingsState[key] = (target as HTMLInputElement).checked
      void persistBindings('Saved')
    } else if (target.dataset.kbNum && bindingsState) {
      const key = target.dataset.kbNum as BindingNumber
      const parsed = Number.parseFloat(target.value)
      const range = BINDING_NUMBER_RANGES[key]
      if (Number.isFinite(parsed) && parsed >= range[0] && parsed <= range[1]) {
        bindingsState[key] = parsed
        drawSettingsTabContent()
        void persistBindings('Saved')
      } else {
        target.value = String(bindingsState[key])
      }
    } else if (target.dataset.saveAll !== undefined) {
      const found = savesScan ?? []
      savesPicked = (target as HTMLInputElement).checked
        ? new Set(found.map(source => source.dataDir))
        : new Set()
      if (tab === 'Saves') renderPane()
    } else if (target.dataset.savePick !== undefined) {
      const dir = target.dataset.savePick ?? ''
      if ((target as HTMLInputElement).checked) savesPicked.add(dir)
      else savesPicked.delete(dir)
      if (tab === 'Saves') renderPane()
    } else if (target.dataset.swatchHex) {
      const token = target.dataset.swatchHex
      if (!isValidHex(target.value)) {
        const resolved = resolveEffectiveTokens(config.theme)
        target.value = resolved[token]
        target.removeAttribute('aria-invalid')
      }
    }
  })

  app.addEventListener('input', event => {
    const target = event.target as HTMLInputElement

    if (target.id === 'setting-search') {
      if (!search.trim()) untestedOpen = !!el<HTMLDetailsElement>('advanced-disclosure')?.open
      search = target.value
      const caret = target.selectionStart
      drawSettingsTabContent()
      const nextInp = el<HTMLInputElement>('setting-search')
      if (nextInp) {
        nextInp.focus()
        if (caret != null) nextInp.setSelectionRange(caret, caret)
      }
    } else if (target.dataset.slider) {
      const key = target.dataset.slider
      const idx = Number.parseInt(target.value, 10)
      if (key === 'upscaler_sharpening') {
        const steps = ['off', '0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9', '1']
        saveTitleSetting(key, steps[idx] ?? 'default', undefined, 180)
        syncSliderInPlace(key)
      } else if (key === 'gamma') {
        saveTitleSetting(key, String(idx), undefined, 180)
        syncSliderInPlace(key)
      }
    } else if (target.dataset.kbRange && bindingsState) {
      const key = target.dataset.kbRange as BindingNumber
      const parsed = Number.parseFloat(target.value)
      const range = BINDING_NUMBER_RANGES[key]
      if (Number.isFinite(parsed) && parsed >= range[0] && parsed <= range[1]) {
        bindingsState[key] = parsed
        const min = Number.parseFloat(target.min)
        const max = Number.parseFloat(target.max)
        const pct = Math.max(0, Math.min(100, ((parsed - min) / (max - min)) * 100))
        target.style.setProperty('--fill', `${pct}%`)
        const numInput = document.querySelector<HTMLInputElement>(`input[data-kb-num="${key}"]`)
        if (numInput) numInput.value = String(parsed)
        scheduleBindingsSave('Saved')
      }
    } else if (target.dataset.swatchPicker) {
      const key = target.dataset.swatchPicker
      const isCore = CORE_TOKEN_KEYS.includes(key as (typeof CORE_TOKEN_KEYS)[number])
      applyTokenColorChange(key, target.value, isCore)
    } else if (target.dataset.kbBool && bindingsState) {
      const key = target.dataset.kbBool as BindingToggle
      bindingsState[key] = (target as HTMLInputElement).checked
      void persistBindings('Saved')
    } else if (target.dataset.kbNum && bindingsState) {
      const key = target.dataset.kbNum as BindingNumber
      const parsed = Number.parseFloat(target.value)
      const range = BINDING_NUMBER_RANGES[key]
      if (Number.isFinite(parsed) && parsed >= range[0] && parsed <= range[1]) {
        bindingsState[key] = parsed
        drawSettingsTabContent()
        void persistBindings('Saved')
      } else {
        target.value = String(bindingsState[key])
      }
    } else if (target.dataset.swatchHex) {
      const key = target.dataset.swatchHex
      if (isValidHex(target.value)) {
        const isCore = CORE_TOKEN_KEYS.includes(key as (typeof CORE_TOKEN_KEYS)[number])
        applyTokenColorChange(key, target.value, isCore)
      } else {
        target.setAttribute('aria-invalid', 'true')
      }
    }
  })

  app.addEventListener(
    'toggle',
    event => {
      const target = event.target as HTMLElement
      if (target.id === 'palette-tokens-disclosure') {
        tokensOpen = (target as HTMLDetailsElement).open
      } else if (target.id === 'advanced-disclosure') {
        untestedOpen = (target as HTMLDetailsElement).open
      }
    },
    true,
  )

  document.addEventListener(
    'keydown',
    event => {
      if (capturingBind) {
        event.preventDefault()
        event.stopPropagation()
        if (event.key === 'Escape') {
          capturingBind = null
          drawSettingsTabContent()
          return
        }
        const token = domKeyToToken(event)
        if (token) commitCapturedKey(token)
        return
      }
      if (event.key === 'Escape' && paletteOpen) {
        event.preventDefault()
        setPaletteOpen(false)
        return
      }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      settingsTab = 'advanced'
      if (tab !== 'Settings') selectTab('Settings')
      else drawSettingsTabContent()
      el<HTMLInputElement>('setting-search')?.focus()
      return
    }

    if (!(event.target instanceof HTMLElement) || !event.target.closest('.rail-nav[role="tablist"]')) return
    const tabIds = TABS.map(t => t.id)
    const index = tabIds.indexOf(tab)
    switch (event.key) {
      case 'ArrowUp':
      case 'ArrowLeft':
        selectTab(tabIds[(index + tabIds.length - 1) % tabIds.length], true)
        break
      case 'ArrowDown':
      case 'ArrowRight':
        selectTab(tabIds[(index + 1) % tabIds.length], true)
        break
      case 'Home':
        selectTab(tabIds[0], true)
        break
      case 'End':
        selectTab(tabIds[tabIds.length - 1], true)
        break
      default:
        return
    }
    event.preventDefault()
  }, true)

  document.addEventListener(
    'mousedown',
    event => {
      if (!capturingBind) return
      const target = event.target as HTMLElement | null
      if (target?.closest('[data-kb-cancel], [data-kb-bind-esc]')) return
      event.preventDefault()
      event.stopPropagation()
      const token = mouseButtonToToken(event.button)
      if (token) commitCapturedKey(token)
    },
    true,
  )

  document.addEventListener(
    'contextmenu',
    event => {
      if (capturingBind) {
        event.preventDefault()
      }
    },
    true,
  )

  document.addEventListener(
    'wheel',
    event => {
      if (!capturingBind || event.deltaY === 0) return
      event.preventDefault()
      event.stopPropagation()
      commitCapturedKey(event.deltaY < 0 ? 'WHEELUP' : 'WHEELDOWN')
    },
    { capture: true, passive: false },
  )

  window.addEventListener('focus', () => {
    void refreshSettings()
  })

  window.setInterval(() => {
    if (!document.hidden && (tab === 'Settings' || tab === 'Play')) {
      void refreshSettings()
    }
  }, 2500)

  window.setInterval(() => {
    if (!process?.active || !telemetry.startedAt) return
    updateTopbarLiveChip()
    updateHeroLiveReadout()
    updateShaderDrawer()
    const statusText = el('rail-status-text')
    if (statusText && process.kind === 'play') {
      statusText.textContent = `Running · ${formatDuration(Date.now() - telemetry.startedAt)}`
    }
  }, 1000)
}

/* ============================================================================
 * Shell Bootstrap
 * ============================================================================ */

/* ============================================================================
 * UI Scale: the whole page zooms with the window (like a console launcher), so a
 * maximized window on a big screen gets bigger type and controls instead of empty
 * space. Design size 1040x700 = 100 %. A fixed scale can be picked in Appearance.
 * ============================================================================ */

const UI_SCALE_KEY = 'larpception.uiScale'
const UI_SCALE_CHOICES: [string, string][] = [
  ['auto', 'Auto'],
  ['0.9', '90%'],
  ['1', '100%'],
  ['1.15', '115%'],
  ['1.3', '130%'],
]
let appliedZoom = 0

function readUiScale(): string {
  try {
    const value = localStorage.getItem(UI_SCALE_KEY)
    return value && UI_SCALE_CHOICES.some(([v]) => v === value) ? value : 'auto'
  } catch {
    return 'auto'
  }
}

function writeUiScale(value: string): void {
  try {
    localStorage.setItem(UI_SCALE_KEY, value)
  } catch {
    // storage unavailable: the choice lasts for this session only
  }
}

async function autoUiZoom(): Promise<number> {
  try {
    const win = getCurrentWindow()
    const [size, factor] = await Promise.all([win.innerSize(), win.scaleFactor()])
    const fit = Math.min(size.width / factor / 1040, size.height / factor / 700)
    return Math.min(1.5, Math.max(0.85, Math.round(fit * 20) / 20))
  } catch {
    return 1
  }
}

async function applyUiScale(): Promise<void> {
  const pref = readUiScale()
  const zoom = pref === 'auto' ? await autoUiZoom() : Number(pref)
  if (!Number.isFinite(zoom) || Math.abs(zoom - appliedZoom) < 0.001) return
  appliedZoom = zoom
  try {
    await getCurrentWebview().setZoom(zoom)
  } catch {
    // outside Tauri (vite dev in a browser): CSS zoom is close enough
    document.documentElement.style.zoom = String(zoom)
  }
}

function renderUiScaleControl(): string {
  const current = readUiScale()
  return `<div class="segmented" role="radiogroup" aria-label="Interface size">${UI_SCALE_CHOICES.map(
    ([value, label]) =>
      `<button type="button" class="seg-btn" data-ui-scale="${value}" aria-pressed="${value === current}">${label}</button>`,
  ).join('')}</div>`
}

async function syncWindowMaxState(): Promise<void> {
  try {
    const maximized = await getCurrentWindow().isMaximized()
    const frame = el('app-frame')
    if (frame) frame.classList.toggle('is-maximized', maximized)
    const btn = el<HTMLButtonElement>('win-max-btn')
    if (btn) {
      btn.innerHTML = maximized ? icons.winRestore : icons.winMax
      btn.setAttribute('aria-label', maximized ? 'Restore window' : 'Maximize window')
      btn.title = maximized ? 'Restore' : 'Maximize'
    }
  } catch {
    // Ignore when running outside Tauri window context
  }
}

function syncShellTranslations(): void {
  for (const item of TABS) {
    const labelEl = document.querySelector<HTMLElement>(`#tab-${item.id} .nav-label`)
    if (labelEl) labelEl.textContent = t(item.label)
  }
  const fluxerTitle = document.querySelector<HTMLElement>('.rail-link.fluxer strong')
  if (fluxerTitle) fluxerTitle.textContent = t('Join Fluxer')
  // The two community links (the project and its releases) and the install
  // button keep the labels they were built with: they name LarpCeption, not
  // a launcher brand, and have no translations to pick from.
  const shadersSpan = document.querySelector<HTMLElement>('.actionbar [data-process="shaders"] span')
  if (shadersSpan) shadersSpan.textContent = t('Prepare Shaders')
  const drawerTitle = document.querySelector<HTMLElement>('.drawer-head-title span')
  if (drawerTitle) drawerTitle.textContent = t('Palette Studio')
}

function mountShell(): void {
  app.innerHTML = `
    <div class="app-frame" id="app-frame">
      <div class="titlebar" data-tauri-drag-region>
        <div class="win-controls" aria-label="Window controls">
          <button type="button" class="win-btn" data-action="win-min" title="Minimize" aria-label="Minimize window">${icons.winMin}</button>
          <button type="button" class="win-btn" id="win-max-btn" data-action="win-max" title="Maximize" aria-label="Maximize window">${icons.winMax}</button>
          <button type="button" class="win-btn close" data-action="win-close" title="Close" aria-label="Close window">${icons.winClose}</button>
        </div>
      </div>

      <div class="shell">
        <aside class="rail" aria-label="Launcher navigation">
          <div class="wordmark" data-tauri-drag-region aria-label="LarpCeption">
            <span class="wordmark-name" data-tauri-drag-region>LarpCeption</span>
          </div>
          <nav class="rail-nav" role="tablist" aria-orientation="vertical" aria-label="Primary views">
            ${TABS.map(
              item => `
              <button type="button" class="nav-item" id="tab-${item.id}" role="tab"
                data-tab="${item.id}" aria-controls="pane" aria-selected="${item.id === tab}">
                ${item.icon}
                <span class="nav-label">${item.label}</span>
                <span class="nav-meta">
                  ${item.id === 'Runtimes' ? '<span class="nav-pill" id="nav-badge-runtimes" hidden>0</span>' : ''}
                  ${item.id === 'Setup' ? '<span class="nav-pill" id="nav-badge-setup" hidden>0</span>' : ''}
                  ${item.id === 'Console' ? '<span class="dot live" id="nav-dot-console" hidden></span>' : ''}
                </span>
              </button>`,
            ).join('')}
          </nav>
          <div class="rail-footer">
            <div class="rail-links">
              <button type="button" class="rail-link fluxer" data-action="open-link" data-link="github" title="Open the LarpCeption project on GitHub">
                <span class="rail-link-icon">${icons.chat}</span>
                <span class="rail-link-text"><strong>GitHub</strong><small>LarpCeption project</small></span>
              </button>
              <button type="button" class="rail-link kofi" data-action="open-link" data-link="releases" title="Open the LarpCeption releases on GitHub">
                <span class="rail-link-icon">${icons.kofi}</span>
                <span class="rail-link-text"><strong>Releases</strong><small>LarpCeption builds</small></span>
              </button>
            </div>
            <button type="button" class="rail-update-btn" id="rail-update-btn" data-action="check-update" title="Check for updates (GitHub, mirror git.gtahub.st)">
              <span class="rail-update-ver">v0.2.0</span>
              <span class="rail-update-label">Check updates</span>
            </button>
          </div>
        </aside>

        <div class="workspace">
          <main class="canvas" id="canvas">
            <div class="canvas-inner">
              <header class="page-head">
                <h1 class="page-title" id="topbar-title">Play</h1>
                <p class="page-meta" id="topbar-meta"></p>
                ${renderHeadArt()}
              </header>
              <div class="update-banner" id="update-banner" role="region" aria-label="LarpCeption install" hidden></div>
              <div class="notice" id="notice" role="status" hidden></div>
              <div id="pane" role="tabpanel"></div>
            </div>
          </main>
        </div>
      </div>

      <footer class="actionbar">
        <button type="button" class="foot-status" data-action="rail-status" title="Show details">
          <span class="dot" id="rail-status-dot"></span>
          <span class="rail-status-text" id="rail-status-text" aria-live="polite">Initializing…</span>
          <span class="live-chip" id="topbar-live-chip" hidden>
            <span class="dot live"></span>
            <span class="live-chip-label" id="topbar-live-label"></span>
          </span>
        </button>
        <button type="button" class="btn text" data-process="shaders" title="After a driver or LarpCeption update: makes the game's shaders ahead, so the next start is short">
          ${icons.shaders}<span>Prepare Shaders</span>
        </button>
        <button type="button" class="btn primary btn-launch" id="topbar-launch" data-action="topbar-launch">
          ${icons.play}<span>Play</span>
        </button>
      </footer>
    </div>

    <div class="drawer-backdrop" id="drawer-backdrop"></div>
    <aside class="palette-drawer" id="palette-drawer" role="dialog" aria-label="Palette Studio" aria-hidden="true">
      <div class="drawer-head">
        <span class="drawer-head-title">${icons.palette}<span>Palette Studio</span></span>
        <button type="button" class="btn sm icon-only ghost" data-action="close-palette" aria-label="Close Palette Studio">${icons.close}</button>
      </div>
      <div class="drawer-body" id="palette-drawer-body"></div>
      <div class="drawer-foot">
        <button type="button" class="btn sm" id="palette-reset-btn" data-action="palette-reset">Reset</button>
        <button type="button" class="btn sm primary" data-action="palette-copy">${icons.copy}<span>Copy CSS Tokens</span></button>
      </div>
    </aside>`
}

async function main(): Promise<void> {
  mountShell()
  boot = await invoke<Bootstrap>('bootstrap')
  config = boot.config
  setLanguage(config.language)
  syncShellTranslations()
  // Everything rendered from here on is translated as it appears, including the
  // labels and descriptions that arrive from Rust already in English.
  localizeDocument(app)
  definitions = new Map(boot.definitions.map(def => [def.key, def]))

  await Promise.all([
    listen<ProcessStatus>('process-status', ({ payload }) => {
      const wasActive = !!process?.active
      process = payload
      if (process.active && !wasActive) resetLiveMetrics(process.kind)
      if (!process.active) {
        stopping = false
        telemetry.startedAt = null
        if (process.failed && process.message) {
          const refined = refineFailureNotice(process.message)
          setNotice(refined.text, true, refined.actions)
        } else {
          setNotice(process.message, process.failed)
        }
        if (process.kind === 'play') {
          void refreshSettings()
          void refreshLastRun()
        }
      }
      updateChrome()
    }),
    listen<LogLine[]>('process-log', ({ payload }) => {
      const ts = formatTimestamp()
      const currentKind = process?.kind
      const stamped: StoredLogLine[] = payload.map(line => {
        ingestLogMetrics(line)
        const looksShader =
          currentKind === 'shaders' ||
          /^(?:PROGRESS |programs\s+\d+|containers\s+\d+|DXIL\s+|replaced\s+\d+)/i.test(line.text.trim())
        return {
          ...line,
          category: looksShader ? 'shaders' : 'game',
          timestamp: ts,
        }
      })
      logLines.push(...stamped)
      if (logLines.length > MAX_LOG_LINES) {
        logLines.splice(0, logLines.length - MAX_LOG_LINES)
      }
      updateConsoleFilterCounts()
      if (tab === 'Console') appendConsoleLines(stamped)
    }),
    listen<RuntimeProgress>('runtime-progress', ({ payload }) => {
      runtimeProgress = payload
      updateTopbarLiveChip()
      updateGuide()
      if (tab === 'Runtimes') drawRuntimeProgress()
    }),
    listen<UpdateProgress>('update-progress', ({ payload }) => {
      updateProgress = payload
      drawUpdateUi()
      updateGuide()
    }),
    listen<UpdateProgress>('launcher-update-progress', ({ payload }) => {
      launcherProgress = payload
      drawUpdateUi()
    }),
    listen<UpdateProgress>('dlss5-progress', ({ payload }) => {
      const line = document.querySelector<HTMLElement>('[data-dlss5-stage]')
      if (line) line.textContent = translateText(payload.message)
    }),
  ])

  applyThemeToDocument(config.theme)
  wireEvents()
  renderPane()
  void syncWindowMaxState()
  void applyUiScale()
  window.addEventListener('resize', () => {
    void syncWindowMaxState()
    void applyUiScale()
  })

  if (boot.notice) {
    setNotice(boot.notice + '\n' + boot.configPath, true)
  }

  try {
    guideStarted = localStorage.getItem(GUIDE_KEY) === '1'
  } catch {
    // No storage: the guide shows while something is missing.
  }
  void refreshReady()
  void refreshSettings()
  void refreshBindings()
  if (config.paths.larpExe) {
    void refreshRuntimes(false)
  }
  drawUpdateUi()
  window.setTimeout(() => {
    void checkForUpdates(false)
  }, 1200)

  // A new player starts on the Play page, where the guide leads to PC Setup.
  void refreshSetup()

  void refreshEngineEnv()
  void refreshLastRun()
  if (!bindingsState) void refreshBindings()
  void invoke<[string, string] | null>('driver_change')
    .then(change => {
      if (!change) return
      setNotice(
        t('Graphics driver updated ({0} → {1}): the shaders prepared for the old driver no longer apply. Prepare them again before playing to avoid stutter.', change[0], change[1]),
        false,
        [{ label: t('Prepare Shaders'), action: 'notice-prepare-shaders', primary: true }],
      )
    })
    .catch(() => undefined)
  void invoke<Hardware>('hardware_info')
    .then(result => {
      hardware = result
      if (tab === 'Play') {
        updateFactsBar()
        updateQuickGraphics()
      } else if (tab === 'Settings' && (settingsTab === 'upscaling' || settingsTab === 'graphics')) {
        drawSettingsTabContent()
      }
      const meta = el('topbar-meta')
      if (meta && tab === 'Play') meta.textContent = getTopbarSubtitle()
    })
    .catch(error => setNotice(error, true))
}

void main().catch(error => setNotice(error, true))
