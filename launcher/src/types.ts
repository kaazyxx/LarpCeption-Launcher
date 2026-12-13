export type Values = Record<string, string>
export type Language =
  | 'en'
  | 'zh-CN'
  | 'zh-TW'
  | 'es'
  | 'pt-BR'
  | 'fr'
  | 'de'
  | 'ru'
  | 'it'
  | 'pl'
  | 'tr'
  | 'ko'
export type Tab = 'Play' | 'Setup' | 'Settings' | 'Runtimes' | 'Saves' | 'Console'
export type ProcessKind = 'play' | 'shaders' | 'profile'
export type SettingsTab = 'graphics' | 'upscaling' | 'keybinds' | 'game' | 'advanced'
export type LogFilter = 'all' | 'game' | 'shaders'
export type PresetId = 'ember' | 'obsidian' | 'paper' | 'zinc' | 'chalk' | 'ink'
export type BackendPresetId = 'ember' | 'obsidian' | 'paper' | 'zinc' | 'chalk'

export interface Paths {
  gameDir: string
  larpExe: string
  dataDir: string
  cacheDir: string
  bindings: string
  shaderReplace: string
}

export interface LaunchOptions {
  console: string
  resolution: string
  skipIntro: boolean
  streamBudget: number | null
  cardBudget: number | null
  keptMipsMb: number | null
  ultimateEdition: boolean
  viceCityPack: boolean
  dlssPreset: string
  dlssInt8: string
  rt: string
  mipBias: number | null
  subrenderWorkers: number
  lazyPipelines: boolean
  perfOverlay: boolean
  hidePipelineBanner: boolean
  autoMinimize: boolean
  gameLanguage: string
  ultrawide: boolean
  allowTearing: boolean
  vsync: boolean
  asyncCompute: boolean
  weatherFix: boolean
  controls: string
  prompts: string
  padSource: string
  dsTriggers: boolean
  dsTriggerRumble: string
  dsLightbar: string
  dsHaptics: boolean
  dstorageCacheGb: number | null
  useMfgUnlocker: boolean
  mfgUnlocker: string
  modMenu: boolean
  modMenuExe: string
}

export interface Theme {
  preset: string
  colors: Values
}

export interface Config {
  paths: Paths
  launch: LaunchOptions
  theme: Theme
  language: Language
}

export interface Definition {
  key: string
  label: string
  description: string
  choices: string[]
  defaultDetail: string | null
  advanced: boolean
  launchOnly: boolean
}

export interface Bootstrap {
  appVersion: string
  config: Config
  configPath: string
  defaultLaunch: LaunchOptions
  definitions: Definition[]
  notice: string | null
}

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  updateAvailable: boolean
  releaseName: string
  releaseUrl: string
  notes: string
  assetUrl: string | null
  assetSize: number | null
  assetSha256: string | null
  build: 'intel' | 'amdZen3' | 'amdZen4' | 'avx2'
  buildLabel: string
  cpu: string
  installedVersion: string | null
}

export interface LauncherUpdate {
  currentVersion: string
  latestVersion: string
  updateAvailable: boolean
  releaseName: string
  releaseUrl: string
  notes: string
  assetUrl: string | null
  assetSize: number | null
  assetSha256: string | null
  problem: string | null
}

export interface Dlss5Info {
  exe: string | null
  installed: boolean
  feederVersion: string | null
  reshadeVersion: string | null
  renodxVersion: string | null
  installedAt: number | null
  files: string[]
  missing: string[]
  problem: string | null
}

export interface CpuInfo {
  brand: string
  avx512: boolean
  avx2: boolean
}

export interface UpdateProgress {
  stage: string
  message: string
  bytes: number
  total: number | null
}

export interface Hardware {
  gpu: string | null
  vramBytes: number | null
  ramBytes: number | null
  logicalCores: number
  os: string
  display: { width: number; height: number; refresh: number } | null
  pads: Pad[]
}

/** A PlayStation controller Windows lists, and the bus it is on. */
export interface Pad {
  kind: 'dualsense' | 'dualsense-edge' | 'dualshock4'
  name: string
  connection: 'usb' | 'bluetooth'
}

export interface HardwareProfile {
  gpu: string
  vendor: string
  tier: number
  tierLabel: string
  vramGb: number
  ramGb: number
  cores: number
  width: number
  height: number
  refresh: number
  resolutionLabel: string
  demand: number
  capacity: number
}

export interface AdviceItem {
  key: string
  label: string
  current: string
  recommended: string
  reason: string
  confidence: 'high' | 'medium'
  weight: number
}

export interface Recommendation {
  profile: HardwareProfile
  score: number
  headline: string
  items: AdviceItem[]
}

export interface ProcessStatus {
  kind: ProcessKind
  active: boolean
  message: string
  done: number | null
  total: number | null
  failed: boolean
}

export interface LogLine {
  source: string
  text: string
}

export interface StoredLogLine extends LogLine {
  category: 'game' | 'shaders'
  timestamp: string
}

export interface Package {
  id: string
  title: string
  detail: string
  folder: string
  status: 'Verified' | 'Installed' | 'Missing'
  missing: string[]
  mismatched: string[]
}

export interface RuntimeProgress {
  id: string
  message: string
  bytes: number
  total: number | null
}

export interface PathCheckState {
  state: 'ok' | 'missing' | 'optional' | 'error'
  detail: string
}

export interface ShaderStats {
  translated: number | null
  total: number | null
  cached: number | null
  pipelines: number | null
}

export interface LiveTelemetry {
  startedAt: number | null
  fps: number | null
  frameMs: number | null
}

export interface Bindings {
  profile: 'modern' | 'classic' | 'custom'
  sensitivity: number
  invertY: boolean
  wheelInvert: boolean
  vehicleAutoCenter: boolean
  keyboardDriving: boolean
  walkScale: number
  adsSensitivity: number
  stickDragRange: number
  flightMouse: boolean
  lmbMelee: boolean
  keys: Record<string, string[]>
}

export interface BindingsPayload {
  path: string
  exists: boolean
  bindings: Bindings
}

export interface SetupCheck {
  id: string
  title: string
  status: 'ok' | 'warn' | 'bad' | 'info'
  detail: string
  fix?: string | null
  admin: boolean
  reboot: boolean
}

export interface SaveSource {
  dataDir: string
  label: string
  origin: string
  slots: number
  profiles: number
  sizeMb: number
  newest: number
}

/** The last game run's video memory peak and outcome (`last_run`). */
export interface LastRun {
  usedMb: number
  budgetMb: number
  crashed: boolean
  /** The title's own median frame rate, before frame generation; null for a short run. */
  baseFps: number | null
}
