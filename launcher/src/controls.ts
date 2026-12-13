import type { Definition, LaunchOptions, Paths, SettingsTab } from './types'

export interface PathFieldMeta {
  key: keyof Paths
  label: string
  shortLabel: string
  optional?: boolean
  advanced?: boolean
  ext?: string
  help: string
}

export const pathFields: PathFieldMeta[] = [
  {
    key: 'gameDir',
    label: 'Game Folder',
    shortLabel: 'Game',
    help: 'Folder containing game_scarlett_master.exe',
  },
  {
    key: 'larpExe',
    label: 'LarpCeption Core (larp.exe)',
    shortLabel: 'larp.exe',
    ext: 'exe',
    help: 'Path to larp.exe',
  },
  {
    key: 'dataDir',
    label: 'Data Directory',
    shortLabel: 'Data',
    help: 'Saves and settings.ini',
  },
  {
    key: 'cacheDir',
    label: 'Shader Cache Directory',
    shortLabel: 'Cache',
    help: 'Compiled shaders and pipeline cache',
  },
  {
    key: 'bindings',
    label: 'Controls Layout (controls.ini)',
    shortLabel: 'Controls',
    optional: true,
    ext: 'ini',
    help: 'Leave blank: the launcher writes controls.ini beside larp.exe',
  },
  {
    key: 'shaderReplace',
    label: 'Shader Replacements Folder',
    shortLabel: 'Shaders',
    optional: true,
    advanced: true,
    help: 'Leave blank to use bundled shader-replace/',
  },
]

export type LaunchControlType = 'segmented' | 'select' | 'toggle' | 'integer' | 'decimal' | 'dll' | 'exe'

export interface LaunchFieldMeta {
  key: keyof LaunchOptions
  label: string
  description: string
  control: LaunchControlType
  choices?: [string, string][]
  placeholder?: string
  unit?: string
  min?: number
  max?: number
}

const pairChoices = (...values: string[]): [string, string][] => values.map(v => [v, v])

export const launchFields: LaunchFieldMeta[] = [
  {
    key: 'console',
    label: 'Console Profile',
    description: 'Series S uses less VRAM and hits 60 FPS more easily; Series X uses higher console presets.',
    control: 'segmented',
    choices: [
      ['series-s', 'Series S'],
      ['series-x', 'Series X'],
    ],
  },
  {
    key: 'modMenu',
    label: 'Mod Menu (Yasmani)',
    description: 'Starts Yasmani.exe with the game so the trainer injects itself; F4 opens it in game. Turn it off to launch a clean game.',
    control: 'toggle',
  },
  {
    key: 'modMenuExe',
    label: 'Yasmani Executable',
    description: 'Path to Yasmani.exe. Leave it blank to keep the mod menu off.',
    control: 'exe',
    placeholder: 'Path to Yasmani.exe',
  },
  {
    key: 'useMfgUnlocker',
    label: 'Built-in MFG-Unlocker',
    description: 'Unlocks DLSS Frame Generation beyond 2x. RTX 50: native, nothing needed. RTX 40: built into LarpCeption. RTX 20/30: needs Streamline and the MFG-Unlocker from Runtimes (PC Setup says what is missing).',
    control: 'toggle',
  },
  {
    key: 'perfOverlay',
    label: 'Performance Overlay',
    description: 'Shows frame time, FPS, and VRAM usage on screen (toggle anytime with F9).',
    control: 'toggle',
  },
  {
    key: 'hidePipelineBanner',
    label: 'Hide Compiling Pipelines Banner',
    description: 'Hides the top-of-screen "Compiling pipelines" progress bar while keeping background pipeline compilation active.',
    control: 'toggle',
  },
  {
    key: 'dsTriggers',
    label: 'DualSense Adaptive Triggers',
    description: 'Forwards the game\'s own PS5 trigger effects to L2/R2 (gun resistance, the throttle notch in cars), with the PS5 rumble curve and the light bar. On by itself as soon as a DualSense connects. DualSense only: the DualShock 4 has no adaptive trigger motors. The throttle notch is a physical stop at about 70 % of R2 that the game asks for: turn this off if a car feels blocked halfway and never accelerates fully.',
    control: 'toggle',
  },
  {
    key: 'dsTriggerRumble',
    label: 'Trigger Feedback',
    description: 'How the game\'s trigger rumble reaches a DualSense. Vibration is the PS5 behaviour; Rigid Wall swaps the vibration for a hard stop, which some players prefer with weapons.',
    control: 'select',
    choices: [
      ['vibration', 'Vibration (PS5)'],
      ['wall', 'Rigid Wall'],
    ],
  },
  {
    key: 'dsLightbar',
    label: 'Light Bar',
    description: 'Dynamic follows the game (police lights flash red and blue, as on PS5).',
    control: 'select',
    choices: [
      ['dynamic', 'Dynamic (game)'],
      ['off', 'Off'],
      ['blue', 'Blue'],
      ['red', 'Red'],
      ['amber', 'Amber'],
      ['magenta', 'Magenta'],
      ['white', 'White'],
    ],
  },
  {
    key: 'dsHaptics',
    label: 'DualSense Haptics (USB)',
    description: 'Plays the game\'s PS5 haptic effects on the controller\'s actuators. DualSense over a USB cable only; the controller speaker stays silent. Disabled on the DualShock 4.',
    control: 'toggle',
  },
  {
    key: 'controls',
    label: 'Input Mode',
    description: 'Which devices the engine answers. Keyboard & Mouse is the default: the controls.ini layout and raw mouse look stay live even with a pad plugged in. Auto used to hand everything to whichever device moved last - any pad press mutes the keyboard for 300 ms, so the keys look dead with a controller connected. Gamepad switches the whole keyboard/mouse layer off, bindings included.',
    control: 'segmented',
    choices: [
      ['mnk', 'Keyboard & Mouse'],
      ['pad', 'Gamepad'],
    ],
  },
  {
    key: 'padSource',
    label: 'Controller Reader',
    description: 'Which layer reads the pads. Auto loads SDL3.dll when it sits beside larp.exe, which reads any pad — but SDL drops the DualShock 4 / DualSense touchpad click, and the adaptive triggers and light bar need the engine\'s own reader. PlayStation (HID) keeps SDL out of the way, so the touchpad opens the map and the trigger effects work on a PlayStation pad.',
    control: 'segmented',
    choices: [
      ['native', 'PlayStation (HID)'],
      ['auto', 'Auto (SDL3)'],
    ],
  },
  {
    key: 'prompts',
    label: 'Button Prompts',
    description: 'The glyphs on screen. Auto follows what is connected: PlayStation symbols on a DualSense or DualShock 4, Xbox letters on an XInput pad, keyboard keys with no pad at all.',
    control: 'select',
    choices: [
      ['auto', 'Auto'],
      ['playstation', 'PlayStation'],
      ['xbox', 'Xbox'],
      ['keys', 'Keyboard'],
    ],
  },
  {
    key: 'ultrawide',
    label: 'Ultrawide',
    description: 'Fills a screen that is not 16:9 (21:9, 32:9, 16:10…). With VI-Ultrawide installed (Runtimes) and Resolution on Native, any size works, with the field of view and the HUD scaled to it, as in VODKA. Without it, only 3440×1440 and 5120×1440, LarpCeption\'s own output sizes (pair them with HUD placement = screen edges).',
    control: 'toggle',
  },
  {
    key: 'allowTearing',
    label: 'Allow Tearing (VRR / Low Latency)',
    description: 'Uses DXGI tearing presents for lowest latency and G-SYNC/FreeSync. Turn Off if you see a horizontal tear line on non-VRR or hybrid laptop displays.',
    control: 'toggle',
  },
  {
    key: 'vsync',
    label: 'VSync',
    description: 'Locks presents to your display refresh (sync interval 1) to eliminate screen tearing, including with DLSS Frame Generation when supported by your driver.',
    control: 'toggle',
  },
  {
    key: 'gameLanguage',
    label: 'Game Language',
    description: 'Overrides the in-game text and subtitle language (LARP_GAME_LANGUAGE). Leave on System Default to match Windows.',
    control: 'select',
    choices: [
      ['auto', 'System Default'],
      ['en-US', 'English'],
      ['fr-FR', 'Français'],
      ['de-DE', 'Deutsch'],
      ['it-IT', 'Italiano'],
      ['es-ES', 'Español (España)'],
      ['es-MX', 'Español (Latinoamérica)'],
      ['pt-BR', 'Português (Brasil)'],
      ['pt-PT', 'Português (Portugal)'],
      ['ru-RU', 'Русский'],
      ['pl-PL', 'Polski'],
      ['ko-KR', '한국어'],
      ['zh-CN', '简体中文'],
      ['zh-TW', '繁體中文'],
    ],
  },
  {
    key: 'autoMinimize',
    label: 'Minimize Launcher While Playing',
    description: 'Minimizes the launcher window when the game starts and restores it on exit. Also prevents the launcher window from interfering with NVIDIA Instant Replay.',
    control: 'toggle',
  },
  {
    key: 'skipIntro',
    label: 'Skip Intro Movies',
    description: 'Jumps straight past startup logos to the title screen.',
    control: 'toggle',
  },
  {
    key: 'weatherFix',
    label: 'Dynamic Weather Fix (Experimental)',
    description: 'Fixes stuck weather locks, seasonal schedule progression, and day-0 forecast wraparound (ported from sov87/larp-weather-fix). Off by default.',
    control: 'toggle',
  },
  {
    key: 'asyncCompute',
    label: 'Async Compute Queue',
    description: 'Runs compute workloads on a dedicated D3D12 compute queue for higher 1% lows. Turn Off if you experience GPU device-removed crashes on older drivers.',
    control: 'toggle',
  },
  {
    key: 'lazyPipelines',
    label: 'Lazy Pipeline Compilation',
    description: 'Developer/benchmark shortcut — keep Off for normal gameplay to avoid 2–8s single-threaded compile freezes.',
    control: 'toggle',
  },
  {
    key: 'subrenderWorkers',
    label: 'Subrender Workers',
    description: 'Command recording threads (valid range: 5–8; runtime clamps outside this range).',
    control: 'select',
    choices: pairChoices('5', '6', '7', '8'),
  },
  {
    key: 'dlssPreset',
    label: 'DLSS Render Preset',
    description: 'Transformer / CNN render preset for DLSS. Layer defaults to Preset K.',
    control: 'select',
    choices: [['default', 'Default (K)'], ...pairChoices('M', 'L', 'K', 'J', 'E', 'D', 'C', 'B', 'A')],
  },
  {
    key: 'dlssInt8',
    label: 'DLSS INT8 Acceleration (RTX 20/30)',
    description: 'Hardware INT8 Tensor Core kernels for DLSS SR & Ray Reconstruction on RTX 20/30 GPUs (dlssg_sm86). Auto accelerates RR (all modes) & SR Performance/Ultra Perf; Preset M/L forces INT8 on all quality modes including Quality. With the MFG Unlocker on, the INT8 package does DLSS frame generation itself and the Unlocker is not loaded (the two crash together).',
    control: 'select',
    choices: [
      ['off', 'Off (Stock FP16)'],
      ['auto-precision', 'Auto · Precision (INT8)'],
      ['auto-performance', 'Auto · Performance (INT8 2:4)'],
      ['m-int8', 'Preset M · Precision (INT8)'],
      ['m-perf', 'Preset M · Performance (INT8 2:4)'],
      ['l-int8', 'Preset L · Precision (INT8)'],
      ['l-perf', 'Preset L · Performance (INT8 2:4)'],
    ],
  },
  {
    key: 'mipBias',
    label: 'Texture Mip Bias',
    description: 'Overrides layer texture mip bias. Negative values make textures sharper.',
    control: 'decimal',
    placeholder: 'Auto',
  },
  {
    key: 'streamBudget',
    label: 'Stream Budget',
    description: 'Caps texture and geometry streaming memory requested by the title. Empty: the game\'s own, except 5000 MB for a 12 to 15 GB card on Series X, which the full pool fills. Series S never goes under 3977 MB (lower crashes the title).',
    control: 'integer',
    min: 1,
    placeholder: 'Default',
    unit: 'MB',
  },
  {
    key: 'cardBudget',
    label: 'Card VRAM Budget',
    description: 'Caps the VRAM allocation budget used by the compatibility layer. Empty: 8900 MB, as LarpCeption\'s own launch scripts use.',
    control: 'integer',
    min: 1,
    placeholder: 'Default',
    unit: 'MB',
  },
  {
    key: 'keptMipsMb',
    label: 'Texture Retention Cache Budget',
    description: 'Optional MiB cap (LARP_KEPT_MIPS_MB) for keeping streamed texture mips resident in VRAM. Leave blank for Auto (128–512 MiB); 16–32 GB GPUs can raise this (e.g. 1024–2048) to reduce re-uploads.',
    control: 'integer',
    min: 1,
    placeholder: 'Auto',
    unit: 'MiB',
  },
  {
    key: 'dstorageCacheGb',
    label: 'DirectStorage Cache Cap',
    description: 'Maximum decoded data kept in the DirectStorage disk cache.',
    control: 'integer',
    min: 0,
    placeholder: '256',
    unit: 'GB',
  },
  {
    key: 'mfgUnlocker',
    label: 'Custom MFG-Unlocker DLL',
    description: 'Optional override DLL path. Leave blank to use the built-in verified mfg/MFGUnlocker.dll.',
    control: 'dll',
    placeholder: 'Auto · uses built-in mfg/MFGUnlocker.dll',
  },
  {
    key: 'ultimateEdition',
    label: 'Ultimate Edition',
    description: 'Owned add-on entitlement · 9PN4LLBR8RCH',
    control: 'toggle',
  },
  {
    key: 'viceCityPack',
    label: 'Vice City Pack',
    description: 'Owned add-on entitlement · 9PLVSSH8849X',
    control: 'toggle',
  },
]

export const settingsTabs: { id: SettingsTab; label: string }[] = [
  { id: 'graphics', label: 'Graphics' },
  { id: 'upscaling', label: 'Upscaling & Frame Gen' },
  { id: 'keybinds', label: 'Keybinds' },
  { id: 'game', label: 'Game & Paths' },
  { id: 'advanced', label: 'Advanced' },
]

export interface KeybindActionMeta {
  key: string
  label: string
  pad: string
  description: string
}

export interface KeybindGroupMeta {
  title: string
  subtitle?: string
  collapsible?: boolean
  actions: KeybindActionMeta[]
}

export const keybindProfileOptions: SegmentedOption[] = [
  { value: 'modern', label: 'Modern PC' },
  { value: 'classic', label: 'Classic PC' },
  { value: 'azerty', label: 'AZERTY (ZQSD)' },
  { value: 'custom', label: 'Custom' },
]

/**
 * Every action `larp.exe` binds, in the order the editor shows them. The keys
 * are the engine's own `controls.ini` names — nothing here is invented.
 */
export const keybindGroups: KeybindGroupMeta[] = [
  {
    title: 'Movement',
    subtitle: 'Walk, run and drive with the same four keys — on AZERTY they sit on Z Q S D',
    actions: [
      { key: 'move_up', label: 'Forward / Accelerate / Climb', pad: 'LS Up', description: 'Walk forward, run, accelerate a car or boat, or climb in an aircraft.' },
      { key: 'move_down', label: 'Back / Brake / Descend', pad: 'LS Down', description: 'Walk backward, brake and reverse, or descend in an aircraft.' },
      { key: 'move_left', label: 'Left / Steer Left', pad: 'LS Left', description: 'Strafe on foot, steer left at the wheel or in the air.' },
      { key: 'move_right', label: 'Right / Steer Right', pad: 'LS Right', description: 'Strafe on foot, steer right at the wheel or in the air.' },
    ],
  },
  {
    title: 'On Foot',
    subtitle: 'The ini names follow the pad buttons (A, X, B, L3), not the action ÔÇö each row below says what its button really does in this game',
    actions: [
      { key: 'sprint', label: 'Jump / Climb / Boat Jump (A)', pad: 'A', description: 'The game\'s jump, on Xbox A: jumps and climbs on foot, hops waves in a boat. The ini calls it `sprint` because the name follows the button, not the effect ÔÇö Space in the Classic PC layout.' },
      { key: 'confirm', label: 'Confirm / Accept (A)', pad: 'A', description: 'Validates a prompt or a menu entry. Shares the A button with Jump.' },
      { key: 'jump', label: 'Melee / Switch Weapon (X)', pad: 'X', description: 'Xbox X in this title: punches unarmed and switches weapon in a car. The ini name follows the button ÔÇö Mouse3 / B in the Classic PC layout.' },
      { key: 'melee', label: 'Extra Melee Key (X)', pad: 'X', description: 'A second key that also sends the X button (melee). Unbound by default.' },
      { key: 'reload', label: 'Crouch / Reload / Back (B)', pad: 'B', description: 'Xbox B in this title: crouches and sneaks on foot, reloads a weapon, backs out of a menu. Ctrl in the Classic PC layout.' },
      { key: 'cancel', label: 'Cancel / Back (B)', pad: 'B', description: 'Backs out of a menu or cancels the current action. Shares the B button.' },
      { key: 'enter_vehicle', label: 'Interact / EnterÔÇôExit Vehicle (Y)', pad: 'Y', description: 'Xbox Y: gets in, hijacks or gets out of a car or boat, and takes the context action. F in the Classic PC layout.' },
      { key: 'interact', label: 'Context Interact (D-pad Right)', pad: 'D-Pad Right', description: 'The D-pad Right context action: pick up, talk, open, use. `enter_vehicle` already covers it in the Classic PC layout.' },
      { key: 'weapon_wheel', label: 'Weapon Wheel (LB)', pad: 'LB', description: 'Opens the weapon wheel; the mouse picks the item and the wheel scrolls through it.' },
      { key: 'cover', label: 'Cover / Vehicle Fire (RB)', pad: 'RB', description: 'Takes cover on foot, fires from a car or a boat.' },
      { key: 'crouch', label: 'Sprint / Run (L3)', pad: 'L3', description: 'Left stick click in this title: holds the run on foot, sounds the horn at the wheel, works the landing gear in an aircraft. The ini calls it `crouch` ÔÇö Shift in the Classic PC layout.' },
      { key: 'look_behind', label: 'Look Behind (RS)', pad: 'RS', description: 'Looks over the shoulder on foot and at the wheel.' },
      { key: 'focus', label: 'Focus / Special Ability (LS+RS)', pad: 'LS+RS', description: 'Triggers the characters special ability with one key.' },
      { key: 'walk', label: 'Slow Walk (hold)', pad: 'ÔÇö', description: 'Shrinks the left stick to Walk Scale while held. Unbound by default.' },
    ],
  },
  {
    title: 'Camera & Menus',
    actions: [
      { key: 'view', label: 'Change Camera', pad: 'View', description: 'Cycles the camera distance and the first-person view.' },
      { key: 'menu', label: 'Pause Menu', pad: 'Menu', description: 'Opens the pause menu and the map.' },
      { key: 'pause', label: 'Pause', pad: 'Menu', description: 'A second, dedicated pause key for players who keep Esc for menus.' },
      { key: 'map', label: 'Map', pad: 'View', description: 'Opens the world map directly.' },
      { key: 'right_stick_mouse', label: 'Mouse → Right Stick (hold)', pad: 'RS', description: 'Hold under Mouse Camera = direct: the mouse steers the 360-degree right stick, for minigames. Alt by default.' },
    ],
  },
  {
    title: 'Triggers',
    subtitle: 'Left mouse is the right trigger, right mouse the left trigger',
    actions: [
      { key: 'aim_key', label: 'Aim / Brake / Reverse', pad: 'LT', description: 'Aims on foot, brakes and reverses at the wheel. Right mouse in the stock layout.' },
      { key: 'shoot_key', label: 'Fire / Accelerate (Gas)', pad: 'RT', description: 'Fires on foot, accelerates in a car or a boat. Left mouse in the stock layout.' },
    ],
  },
  {
    title: 'D-Pad',
    actions: [
      { key: 'dpad_up', label: 'Phone / D-Pad Up', pad: 'D-Up', description: 'Opens the phone on foot.' },
      { key: 'dpad_down', label: 'Character Wheel / Zoom', pad: 'D-Down', description: 'Character wheel on foot, radar zoom in a vehicle.' },
      { key: 'dpad_left', label: 'Radio / Vehicle Menu', pad: 'D-Left', description: 'Radio station on foot, indicator or vehicle menu at the wheel.' },
      { key: 'dpad_right', label: 'Interact / Partner Menu', pad: 'D-Right', description: 'Context interact and the partner menu.' },
    ],
  },
  {
    title: 'Vehicles & Boats',
    subtitle: 'Needs Keyboard Driving on; the on-foot action of the key is replaced at the wheel',
    actions: [
      { key: 'horn', label: 'Horn (hold)', pad: 'LS', description: 'Sounds the horn in cars, boats and bikes while Keyboard Driving is on. Unbound by default.' },
      { key: 'radio_wheel', label: 'Radio / Vehicle Menu (hold)', pad: 'D-Pad Left', description: 'Opens the radio at the wheel. Unbound by default.' },
      { key: 'headlights', label: 'Headlights', pad: 'B', description: 'Toggles headlights without ducking at the wheel. Unbound by default.' },
      { key: 'handbrake', label: 'Handbrake (A, Keyboard Driving)', pad: 'A', description: 'The handbrake at the wheel under Keyboard Driving, on the same A button as Jump. Space in the Classic PC layout.' },
    ],
  },
  {
    title: 'Puzzle Drag',
    subtitle: 'Hold the key and move the mouse; the stick stays where you leave it',
    actions: [
      { key: 'left_stick_drag', label: 'Left Stick Drag', pad: 'LS drag', description: 'Slides, drags, turns and dials with the mouse. The camera pauses while held. Unbound in Modern, MB4 in Classic.' },
      { key: 'right_stick_drag', label: 'Right Stick Drag', pad: 'RS drag', description: 'Same for puzzles that ask for the right stick. Unbound in Modern, MB5 in Classic.' },
    ],
  },
  {
    title: 'Aircraft (Pilot Seat)',
    subtitle: 'Planes and helicopters; NumLock on for the numpad keys',
    actions: [
      { key: 'flight_throttle_up', label: 'Throttle Up / Climb', pad: 'RT', description: 'Increases throttle and climbs. Num + in the Classic layout.' },
      { key: 'flight_throttle_down', label: 'Throttle Down / Descend', pad: 'LT', description: 'Cuts throttle and descends. Num - in the Classic layout.' },
      { key: 'flight_yaw_left', label: 'Yaw Left', pad: 'X', description: 'Rudder left.' },
      { key: 'flight_yaw_right', label: 'Yaw Right', pad: 'B', description: 'Rudder right.' },
      { key: 'flight_pitch_down', label: 'Nose Down', pad: 'LS Up', description: 'Pushes the nose down.' },
      { key: 'flight_pitch_up', label: 'Nose Up', pad: 'LS Down', description: 'Pulls the nose up.' },
      { key: 'flight_roll_left', label: 'Roll Left', pad: 'LS Left', description: 'Banks left.' },
      { key: 'flight_roll_right', label: 'Roll Right', pad: 'LS Right', description: 'Banks right.' },
      { key: 'flight_fire', label: 'Fire Aircraft Weapons', pad: 'RB', description: 'Fires whatever the aircraft carries.' },
      { key: 'flight_gear', label: 'Landing Gear', pad: 'LS', description: 'Retracts and lowers the landing gear.' },
    ],
  },
]

/** Read-only reference: what each context does in the game itself. */
export interface ReferenceRow {
  action: string
  keys: string
}

export interface ReferenceGroup {
  title: string
  rows: ReferenceRow[]
}

export const controlsReference: ReferenceGroup[] = [
  {
    title: 'On foot',
    rows: [
      { action: 'Move / strafe', keys: 'W A S D' },
      { action: 'Run / sprint', keys: 'Shift' },
      { action: 'Jump / climb', keys: 'Space' },
      { action: 'Crouch / stealth', keys: 'Ctrl' },
      { action: 'Take cover', keys: 'Q / MB5' },
      { action: 'Aim', keys: 'Right mouse / Z' },
      { action: 'Fire', keys: 'Left mouse / X' },
      { action: 'Melee', keys: 'R / MMB' },
      { action: 'Reload', keys: 'R' },
      { action: 'Weapon wheel', keys: 'Tab / MB4' },
      { action: 'Cycle weapon', keys: 'Wheel ↑ ↓' },
      { action: 'Interact', keys: 'E' },
      { action: 'Enter / exit vehicle', keys: 'F' },
      { action: 'Look behind', keys: 'C / MMB' },
      { action: 'Focus / special', keys: 'Caps Lock' },
      { action: 'Phone', keys: '1 / Arrow Up' },
      { action: 'Character wheel', keys: '2 / Arrow Down' },
      { action: 'Camera', keys: 'V' },
      { action: 'Pause', keys: 'Esc / P' },
      { action: 'Map', keys: 'M' },
    ],
  },
  {
    title: 'Cars & bikes',
    rows: [
      { action: 'Accelerate', keys: 'W / Left mouse' },
      { action: 'Brake / reverse', keys: 'S / Right mouse' },
      { action: 'Steer', keys: 'A D' },
      { action: 'Handbrake', keys: 'Space' },
      { action: 'Horn (hold)', keys: 'Bind Horn' },
      { action: 'Headlights', keys: 'Bind Headlights' },
      { action: 'Radio / vehicle menu', keys: 'Q (context)' },
      { action: 'Drive-by aim', keys: 'Right mouse' },
      { action: 'Fire from vehicle', keys: 'Q / RB' },
      { action: 'Cinematic auto-drive', keys: 'Space (context)' },
      { action: 'Look behind', keys: 'C / MMB' },
    ],
  },
  {
    title: 'Boats',
    rows: [
      { action: 'Throttle', keys: 'W / Left mouse' },
      { action: 'Reverse', keys: 'S / Right mouse' },
      { action: 'Steer', keys: 'A D' },
      { action: 'Boat jump', keys: 'Space (X)' },
      { action: 'Horn (hold)', keys: 'Bind Horn' },
      { action: 'Headlights', keys: 'Bind Headlights' },
      { action: 'Radio / vehicle menu', keys: 'Bind Radio / Q (context)' },
      { action: 'Drive-by aim', keys: 'Right mouse' },
      { action: 'Enter / exit', keys: 'F' },
      { action: 'Look behind', keys: 'C / MMB' },
    ],
  },
  {
    title: 'Aircraft',
    rows: [
      { action: 'Throttle up / climb', keys: 'Bind Throttle Up (Num +)' },
      { action: 'Throttle down / descend', keys: 'Bind Throttle Down (Num -)' },
      { action: 'Yaw left / right', keys: 'Q E (Num 7 / 9)' },
      { action: 'Nose down / up', keys: 'W S (Num 8 / 5)' },
      { action: 'Roll left / right', keys: 'A D (Num 4 / 6)' },
      { action: 'Fire', keys: 'Space (Num 0)' },
      { action: 'Landing gear', keys: 'G' },
      { action: 'Mouse flight', keys: 'Flight mouse option' },
    ],
  },
  {
    title: 'Minigames & larp',
    rows: [
      { action: 'Puzzle drag', keys: 'Hold drag key + mouse' },
      { action: 'Larp settings', keys: 'F10' },
      { action: 'Performance overlay', keys: 'F9' },
      { action: 'Borderless toggle', keys: 'Alt + Enter' },
      { action: 'On-foot mode toggle', keys: 'F5' },
      { action: 'Cursor lock toggle', keys: 'F6' },
      { action: 'First person toggle', keys: 'F7' },
      { action: 'Camera auto-center', keys: 'F8' },
      { action: 'Aim sensitivity - / +', keys: '[ ]' },
    ],
  },
]

/** Player-facing primary Graphics tab fields (in clean player priority order). */
export const graphicsTabFields: string[] = [
  'console',
  'display_mode',
  'hdr',
  'resolution',
  'ultrawide',
  'hud_placement',
  'allowTearing',
  'vsync',
  'frame_rate',
  'texture_detail',
  'gamma',
  'perfOverlay',
  'hidePipelineBanner',
]

/** Input and PlayStation controller options shown on the Controls page. */
export const controllerFields: string[] = [
  'controls',
  'padSource',
  'prompts',
  'dsTriggers',
  'dsTriggerRumble',
  'dsLightbar',
  'dsHaptics',
]

/** Post-processing & screen effect toggles shown under Graphics. */
export const postfxFields: string[] = [
  'motion_blur',
  'depth_of_field',
  'vignette',
  'aim_vignette',
  'dark_edges',
  'heat_haze',
]

/** World detail & population: lower to cut CPU load in the city (applied live). */
export const worldFields: string[] = ['draw_scale', 'crowd_density', 'traffic_density']

/** Dedicated Upscaling & Frame Gen tab fields. */
export const upscalingTabFields: string[] = [
  'upscaler',
  'upscaler_mode',
  'dlssPreset',
  'ray_reconstruction',
  'dlssInt8',
  'upscaler_sharpening',
  'upscaler_sharpener',
  'frame_generation',
  'frame_generator',
  'useMfgUnlocker',
  'reflex',
]

/** Game & everyday paths tab (launch preference + core user directories). */
export const gameTabLaunchFields: string[] = ['modMenu', 'modMenuExe', 'gameLanguage', 'autoMinimize', 'skipIntro', 'weatherFix']
export const gameTabPathKeys: (keyof Paths)[] = ['gameDir', 'larpExe', 'dataDir', 'cacheDir', 'bindings']

/** Advanced tuning fields moved cleanly out of everyday tabs. */
export const advancedEngineFields: string[] = [
  'asyncCompute',
  'lazyPipelines',
  'subrenderWorkers',
  'mipBias',
  'streamBudget',
  'cardBudget',
  'keptMipsMb',
  'dstorageCacheGb',
  'scaling_mode',
  'taa',
  'motion_blur_limit',
  'motion_blur_scale',
  'sync_interval',
]

export const advancedOverrideFields: string[] = ['mfgUnlocker', 'ultimateEdition', 'viceCityPack']

/** Friendly player-facing description overrides for common settings.ini fields. */
export const friendlyDescriptions: Record<string, string> = {
  display_mode: 'Borderless fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed uses a standard movable frame. Alt+Enter toggles anytime.',
  hdr: 'HDR10 output (BT.2020 PQ). Requires Windows HDR enabled on an HDR display; falls back cleanly to SDR otherwise (applies on next launch).',
  resolution: 'Output display resolution. 3440×1440 and 5120×1440 are presented with LarpCeption\'s own ultrawide output mode; any other size is scaled to the monitor. HUD placement in Picture decides whether the HUD stays centred or reaches the screen edges.',
  frame_rate: 'Target frame-rate cap. Leave Auto or pick 60 for smooth pacing.',
  upscaler: 'Render at a lower internal resolution and reconstruct cleanly with DLSS, FSR, or XeSS.',
  upscaler_mode: 'Higher quality renders more native pixels; Performance gives more FPS. Native / DLAA renders at full resolution for the best image (Series X only, needs the most VRAM).',
  ray_reconstruction: 'Replaces built-in spatial RT denoisers with NVIDIA DLSS Ray Reconstruction (Preset F). Requires nvngx_dlssd.dll in Runtimes.',
  upscaler_sharpening: 'Post-upscale sharpening strength (HDR-safe AMD RCAS/CAS for DLSS, built-in RCAS for FSR).',
  upscaler_sharpener: 'DLSS sharpening filter: RCAS prevents halos and damps RT grain (default); CAS adds extra micro-contrast pop.',
  frame_generation: 'Inserts generated frames between rendered frames for smoother motion (FSR is 2×; XeSS is 2× on NVIDIA/AMD and up to 4× on Intel Arc).',
  frame_generator: 'DLSS: NVIDIA (2×–6×, beyond 2× needs RTX 50 or the MFG Unlocker). Skodar: DLSS through Streamline\'s own swap chain (LarpCeption v2), worth a try when DLSS stays off. FSR and DittoSR: any GPU, 2×. MVFG: the layer\'s own, any GPU, up to 6×.',
  reflex: 'Reduces input latency, especially helpful with DLSS Frame Generation.',
  texture_detail: 'Lowering texture detail saves VRAM on 8 GB GPUs.',
  motion_blur: 'Camera and object motion blur.',
  depth_of_field: 'Experimental. Off keeps distant scenes and backgrounds sharp (applies on next launch).',
  vignette: 'Experimental. Off removes corner darkening; uses translated composite shader on next launch.',
  aim_vignette: 'Experimental (build 1.0.2.1). Off removes extra dark vignette when aiming or driving fast.',
  dark_edges: 'Experimental (partial). Off removes dark top/bottom/side screen gradients; re-enable if blocky artifacts appear.',
  heat_haze: 'Experimental. Off skips heat shimmer distortion in early composite & scattering while keeping sky/atmosphere intact.',
  draw_scale: 'How far objects and grass are drawn. Below 100% cuts CPU draw calls in the city; changes apply live.',
  crowd_density: 'How many pedestrians spawn. Lower cuts CPU AI and draw load; changes apply live.',
  traffic_density: 'How many road and parked vehicles spawn. Lower cuts CPU simulation and draw load; changes apply live.',
  gamma: 'Display brightness curve. Auto matches the console default (2.40).',
}

export interface SegmentedOption {
  value: string
  label: string
  matches?: string[]
  disabled?: boolean
  title?: string
}

export const segmentedTitleControls: Record<string, SegmentedOption[]> = {
  display_mode: [
    { value: 'default', label: 'Borderless', matches: ['default', 'borderless'] },
    { value: 'windowed', label: 'Windowed' },
  ],
  hdr: [
    { value: 'default', label: 'Off', matches: ['default', 'off'] },
    { value: 'on', label: 'On' },
  ],
  frame_rate: [
    { value: 'default', label: 'Auto' },
    { value: '20', label: '20' },
    { value: '30', label: '30' },
    { value: '40', label: '40' },
    { value: '60', label: '60' },
  ],
  upscaler: [
    { value: 'default', label: 'Auto' },
    { value: 'off', label: 'Off' },
    { value: 'dlss', label: 'DLSS' },
    { value: 'fsr', label: 'FSR' },
    { value: 'xess', label: 'XeSS' },
  ],
  ray_reconstruction: [
    { value: 'off', label: 'Off', matches: ['default', 'off'] },
    { value: 'on', label: 'On' },
  ],
  upscaler_sharpener: [
    { value: 'default', label: 'RCAS', matches: ['default', 'rcas'] },
    { value: 'cas', label: 'CAS' },
  ],
  frame_generation: [
    { value: 'default', label: 'Off', matches: ['default', 'off'] },
    { value: '2x', label: '2×' },
    { value: '3x', label: '3×' },
    { value: '4x', label: '4×' },
    { value: '5x', label: '5×' },
    { value: '6x', label: '6×' },
  ],
  // The engine's own list (`frame_generator` in settings.ini): a value outside
  // it made every save fail with "Invalid value for Frame generator".
  frame_generator: [
    { value: 'default', label: 'Auto' },
    { value: 'dlss', label: 'DLSS' },
    { value: 'skodar', label: 'Skodar' },
    { value: 'fsr', label: 'FSR' },
    { value: 'mvfg', label: 'MVFG' },
    { value: 'ditto', label: 'DittoSR' },
  ],
  reflex: [
    { value: 'default', label: 'Auto' },
    { value: 'off', label: 'Off' },
    { value: 'on', label: 'On' },
    { value: 'boost', label: 'Boost' },
  ],
  texture_detail: [
    { value: 'default', label: 'Full', matches: ['default', 'full'] },
    { value: '1 level down', label: '−1 Level' },
    { value: '2 levels down', label: '−2 Levels' },
  ],
  taa: [
    { value: 'default', label: 'Auto' },
    { value: '0', label: 'Off (0)' },
    { value: '1', label: '1' },
    { value: '2', label: '2' },
  ],
  motion_blur: [
    { value: 'default', label: 'Auto' },
    { value: 'off', label: 'Off' },
    { value: 'on', label: 'On' },
  ],
}

export function isBinarySwitchDef(def: Definition): boolean {
  return def.choices.length === 2 && def.choices[0] === 'off' && def.choices[1] === 'on'
}

export function advancedGroup({ key }: Definition): string {
  if (key.includes('shadow') || key.startsWith('rt_') || key === 'bvh_quality') return 'Shadows & Ray Tracing'
  if (
    /(lighting|illumination|transmission|subsurface|volumetrics|lens_flares|timecycle)/.test(key) &&
    !key.startsWith('water_')
  ) {
    return 'Lighting & Global Illumination'
  }
  if (/(water|mirror|reflection|ssro)/.test(key)) return 'Water & Reflections'
  if (key.startsWith('vehicle_') || key.startsWith('ped_')) return 'World, Vehicles & Peds'
  if (/(lod|texture|tex_|mip|cull|imposter)/.test(key) && !key.startsWith('weapon_')) return 'LOD & Streaming'
  return 'World, Vehicles & Peds'
}

export const advancedGroups = [
  'Shadows & Ray Tracing',
  'Lighting & Global Illumination',
  'Water & Reflections',
  'LOD & Streaming',
  'World, Vehicles & Peds',
]

export const runtimeHighlights: Record<string, string> = {
  agility: 'Core D3D12',
  sdl: 'Window & Input',
  dlss: 'RTX Upscaling',
  'dlss-rr': 'RTX Ray Reconstruction',
  'dlss-int8': 'RTX 20/30 INT8 Acceleration',
  fsr: 'Universal FSR',
  xess: 'Intel XeSS SR + FG',
  streamline: 'DLSS Frame Gen + Reflex',
  mfg: 'RTX 20/30/40 DLSS FG Unlocker',
}

/* Crisp 1.5px stroke monochrome SVG icons (100% inline, CSP 'self' compliant) */
export const icons = {
  setup: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 1.8 13.2 4v3.6c0 3.1-2.2 5.6-5.2 6.6-3-1-5.2-3.5-5.2-6.6V4L8 1.8Z"/><path d="m5.6 8 1.7 1.7 3.2-3.4"/></svg>`,
  brand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 7.5 12 16.5l4.5-9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  play: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.2 2.8a.6.6 0 0 1 .9-.52l8.1 4.8a.6.6 0 0 1 0 1.04l-8.1 4.8a.6.6 0 0 1-.9-.52V2.8Z"/></svg>`,
  stop: `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1.2"/></svg>`,
  shaders: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 13.5 5.4v5.2L8 13.8 2.5 10.6V5.4L8 2.2Z"/><path d="M2.5 5.4 8 8.6l5.5-3.2M8 8.6v5.2"/></svg>`,
  settings: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.2h11M2.5 8h11M2.5 11.8h11"/><circle cx="5.5" cy="4.2" r="1.5" fill="var(--bg-elevated)"/><circle cx="10.5" cy="8" r="1.5" fill="var(--bg-elevated)"/><circle cx="6.8" cy="11.8" r="1.5" fill="var(--bg-elevated)"/></svg>`,
  runtimes: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 13.5 5 8 8 2.5 5 8 2Z"/><path d="M2.5 8 8 11l5.5-3"/><path d="M2.5 11 8 14l5.5-3"/></svg>`,
  console: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2.5" width="12" height="11" rx="1.8"/><path d="M4.8 6.4 7 8.4l-2.2 2M8.4 10.4h2.8"/></svg>`,
  palette: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 2.2a5.8 5.8 0 0 1 0 11.6V2.2Z" fill="currentColor"/></svg>`,
  search: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="7.2" cy="7.2" r="4.5"/><path d="m10.8 10.8 2.8 2.8"/></svg>`,
  revert: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5H10a3.5 3.5 0 1 1 0 7H6.5"/><path d="M6.2 3.2 3.8 5.5l2.4 2.3"/></svg>`,
  folder: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.2A1.2 1.2 0 0 1 3.2 3h3l1.3 1.5h5.3A1.2 1.2 0 0 1 14 5.7v6.1a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 11.8V4.2Z"/></svg>`,
  copy: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.5" y="5.5" width="8" height="8" rx="1.2"/><path d="M10.5 5.5V3.7A1.2 1.2 0 0 0 9.3 2.5H3.7a1.2 1.2 0 0 0-1.2 1.2v5.6a1.2 1.2 0 0 0 1.2 1.2h1.8"/></svg>`,
  check: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3.5 8.4 3 3 6-6.4"/></svg>`,
  shieldCheck: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2 13 4v4c0 3.1-2.1 5.1-5 6-2.9-.9-5-2.9-5-6V4l5-2Z"/><path d="m5.8 8.1 1.5 1.5 3.1-3.3"/></svg>`,
  chevron: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4.5 6.2 3.5 3.6 3.5-3.6"/></svg>`,
  close: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m4.2 4.2 7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>`,
  spark: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2v11.6M2.2 8h11.6M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"/></svg>`,
  refresh: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.3-3.4L13 6"/><path d="M13 2.8V6H9.8"/></svg>`,
  download: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v7.8M5 7.5 8 10.6l3-3.1M3 13h10"/></svg>`,
  upload: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 10.5V2.7M5 5.6 8 2.5l3 3.1M3 13h10"/></svg>`,
  info: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M8 7.3v3.5"/><circle cx="8" cy="5.1" r=".6" fill="currentColor" stroke="none"/></svg>`,
  arrowRight: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8h9M8.8 4.2 12.5 8l-3.7 3.8"/></svg>`,
  chat: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.8 3.6A1.4 1.4 0 0 1 3.2 2.2h6.2a1.4 1.4 0 0 1 1.4 1.4v3.8a1.4 1.4 0 0 1-1.4 1.4H5.6L3.2 10.6V8.8A1.4 1.4 0 0 1 1.8 7.4V3.6Z"/><path d="M12.6 5.6h.2a1.4 1.4 0 0 1 1.4 1.4v3.6a1.4 1.4 0 0 1-1.4 1.4v1.8l-2.4-1.8H7.8a1.4 1.4 0 0 1-1.3-.9"/></svg>`,
  kofi: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.2 4.4h9v5.2a3 3 0 0 1-3 3h-3a3 3 0 0 1-3-3V4.4Z"/><path d="M11.2 5.6h.9a1.9 1.9 0 0 1 0 3.8h-1"/><path d="M6.7 10.2S4.6 9 4.6 7.6a1.05 1.05 0 0 1 2.1-.4 1.05 1.05 0 0 1 2.1.4c0 1.4-2.1 2.6-2.1 2.6Z" fill="currentColor" stroke="none"/></svg>`,
  winMin: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M3.5 8.5h9"/></svg>`,
  winMax: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" rx="1"/></svg>`,
  winRestore: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><rect x="3.2" y="5" width="7.8" height="7.8" rx="1"/><path d="M5.5 5V3.8a1 1 0 0 1 1-1h5.8a1 1 0 0 1 1 1v5.8a1 1 0 0 1-1 1H11"/></svg>`,
  winClose: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>`,
}
