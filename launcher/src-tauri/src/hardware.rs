use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Display {
    pub width: u32,
    pub height: u32,
    pub refresh: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Hardware {
    pub gpu: Option<String>,
    pub vram_bytes: Option<usize>,
    pub ram_bytes: Option<u64>,
    pub logical_cores: usize,
    pub os: String,
    pub display: Option<Display>,
    /// The PlayStation pads the engine can drive, as Windows lists them.
    pub pads: Vec<Pad>,
}

/// A PlayStation pad on this PC: what the engine reads from HID and what it can
/// do with it. The DualShock 4 has no adaptive triggers (`0x21`/`0x26` are
/// DualSense firmware commands), so only the DualSense rows mention them.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pad {
    /// `dualsense`, `dualsense-edge` or `dualshock4`.
    pub kind: &'static str,
    pub name: &'static str,
    /// `usb` or `bluetooth`.
    pub connection: &'static str,
}

#[cfg(windows)]
pub fn detect() -> Hardware {
    use windows::{
        Wdk::System::SystemServices::RtlGetVersion,
        Win32::{
            Graphics::Dxgi::{
                CreateDXGIFactory1, DXGI_ADAPTER_FLAG_SOFTWARE,
                DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE, IDXGIAdapter1, IDXGIFactory1, IDXGIFactory6,
            },
            System::SystemInformation::OSVERSIONINFOW,
        },
        core::Interface,
    };

    let mut version = OSVERSIONINFOW {
        dwOSVersionInfoSize: std::mem::size_of::<OSVERSIONINFOW>() as u32,
        ..Default::default()
    };
    // DXGI fills the adapter descriptor and ntdll fills the sized version structure.
    let adapter = unsafe {
        CreateDXGIFactory1::<IDXGIFactory1>()
            .ok()
            .and_then(|factory| {
                let preferred = factory.cast::<IDXGIFactory6>().ok();
                (0..)
                    .map_while(|index| {
                        preferred
                            .as_ref()
                            .map_or_else(
                                || factory.EnumAdapters1(index),
                                |factory| {
                                    factory.EnumAdapterByGpuPreference::<IDXGIAdapter1>(
                                        index,
                                        DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,
                                    )
                                },
                            )
                            .ok()
                    })
                    .filter_map(|adapter| adapter.GetDesc1().ok())
                    .find(|desc| desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 == 0)
            })
    };
    let os = if unsafe { RtlGetVersion(&mut version) }.is_ok() {
        let name = if version.dwBuildNumber >= 22000 {
            "Windows 11"
        } else {
            "Windows"
        };
        format!(
            "{name} · {}.{}.{}",
            version.dwMajorVersion, version.dwMinorVersion, version.dwBuildNumber
        )
    } else {
        "Windows".into()
    };
    Hardware {
        gpu: adapter.as_ref().map(|desc| {
            String::from_utf16_lossy(&desc.Description)
                .trim_end_matches('\0')
                .to_owned()
        }),
        vram_bytes: adapter.map(|desc| desc.DedicatedVideoMemory),
        ram_bytes: total_ram_bytes(),
        logical_cores: std::thread::available_parallelism().map_or(1, usize::from),
        os,
        display: display(),
        pads: pads(),
    }
}

/// The primary monitor's current mode. The launcher recommends settings for
/// what the player actually sees, not for an assumed 1080p.
#[cfg(windows)]
pub fn display() -> Option<Display> {
    use windows::{
        Win32::Graphics::Gdi::{DEVMODEW, ENUM_CURRENT_SETTINGS, EnumDisplaySettingsW},
        core::PCWSTR,
    };

    let mut mode = DEVMODEW {
        dmSize: std::mem::size_of::<DEVMODEW>() as u16,
        ..Default::default()
    };
    let ok = unsafe { EnumDisplaySettingsW(PCWSTR::null(), ENUM_CURRENT_SETTINGS, &mut mode) };
    if !ok.as_bool() || mode.dmPelsWidth == 0 || mode.dmPelsHeight == 0 {
        return None;
    }
    Some(Display {
        width: mode.dmPelsWidth,
        height: mode.dmPelsHeight,
        refresh: mode.dmDisplayFrequency.max(1),
    })
}

#[cfg(not(windows))]
pub fn display() -> Option<Display> {
    None
}

/// Every PlayStation pad Windows' raw input device list knows about.
///
/// The list is the same one `gameinput`'s HID scan sees, so what this reports
/// is what the engine can drive: a DualSense or DualShock 4, over USB or
/// Bluetooth. Each pad shows up once per HID collection, so the result is
/// de-duplicated by model and bus.
#[cfg(windows)]
pub fn pads() -> Vec<Pad> {
    use windows::Win32::UI::Input::{
        GetRawInputDeviceInfoW, GetRawInputDeviceList, RAWINPUTDEVICELIST, RIDI_DEVICENAME,
        RIM_TYPEHID,
    };

    let entry = std::mem::size_of::<RAWINPUTDEVICELIST>() as u32;
    let mut count = 0u32;
    // A null list only fills in the device count.
    if unsafe { GetRawInputDeviceList(None, &mut count, entry) } == u32::MAX || count == 0 {
        return Vec::new();
    }
    let mut list = vec![RAWINPUTDEVICELIST::default(); count as usize];
    if unsafe { GetRawInputDeviceList(Some(list.as_mut_ptr()), &mut count, entry) } == u32::MAX {
        return Vec::new();
    }
    list.truncate(count as usize);

    let mut found: Vec<Pad> = Vec::new();
    for device in list.iter().filter(|device| device.dwType == RIM_TYPEHID) {
        let mut chars = 0u32;
        // The device name is UTF-16; a null buffer asks for its length in
        // characters.
        unsafe {
            GetRawInputDeviceInfoW(Some(device.hDevice), RIDI_DEVICENAME, None, &mut chars);
        }
        if chars == 0 {
            continue;
        }
        let mut name = vec![0u16; chars as usize];
        let read = unsafe {
            GetRawInputDeviceInfoW(
                Some(device.hDevice),
                RIDI_DEVICENAME,
                Some(name.as_mut_ptr().cast()),
                &mut chars,
            )
        };
        if read == u32::MAX {
            continue;
        }
        let path = String::from_utf16_lossy(&name[..read as usize]);
        if let Some(pad) = pad_from_path(&path) {
            if !found.contains(&pad) {
                found.push(pad);
            }
        }
    }
    found
}

#[cfg(not(windows))]
pub fn pads() -> Vec<Pad> {
    Vec::new()
}

/// Sony's vendor id.
const SONY: u32 = 0x054C;

/// The PlayStation pad a raw input device path names, if it is one.
///
/// Windows spells the same pad three ways depending on the bus and the driver:
/// USB as `VID_054C&PID_0CE6#…`, Bluetooth as
/// `VID&0002054c_PID&0ce6#…`, and the DualShock 4's wireless adapter under its
/// own product id even while no pad is paired.
fn pad_from_path(path: &str) -> Option<Pad> {
    let upper = path.to_ascii_uppercase();
    if id_of(&upper, "VID")? != SONY {
        return None;
    }
    let (kind, name) = match id_of(&upper, "PID")? {
        0x0CE6 => ("dualsense", "DualSense"),
        0x0DF2 => ("dualsense-edge", "DualSense Edge"),
        0x05C4 | 0x09CC | 0x0BA0 => ("dualshock4", "DualShock 4"),
        _ => return None,
    };
    // Every Bluetooth form of a HID path carries `BTH` (`BTHENUM`, `BTHLE`);
    // the USB forms start at `HID#` or `USB#` and carry no bus name.
    let connection = if upper.contains("BTH") {
        "bluetooth"
    } else {
        "usb"
    };
    Some(Pad {
        kind,
        name,
        connection,
    })
}

/// The identifier a `VID`/`PID` tag in an upper-cased device path carries.
///
/// USB writes four digits after an underscore (`PID_0CE6`), Bluetooth eight
/// after an ampersand (`PID&00020CE6`); both end in the same four.
fn id_of(path: &str, tag: &str) -> Option<u32> {
    let mut rest = path;
    while let Some(at) = rest.find(tag) {
        let after = &rest[at + tag.len()..];
        let digits: String = after
            .trim_start_matches(['_', '&'])
            .chars()
            .take_while(char::is_ascii_hexdigit)
            .collect();
        let tail = if digits.len() >= 8 {
            &digits[digits.len() - 4..]
        } else {
            &digits[..]
        };
        if let Some(value) = u32::from_str_radix(tail, 16).ok().filter(|_| tail.len() == 4) {
            return Some(value);
        }
        rest = after;
    }
    None
}

#[cfg(windows)]
fn total_ram_bytes() -> Option<u64> {
    use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};

    let mut status = MEMORYSTATUSEX {
        dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };
    unsafe { GlobalMemoryStatusEx(&mut status) }
        .ok()
        .map(|_| status.ullTotalPhys)
}

#[cfg(not(windows))]
fn total_ram_bytes() -> Option<u64> {
    None
}

#[cfg(not(windows))]
pub fn detect() -> Hardware {
    Hardware {
        gpu: None,
        vram_bytes: None,
        ram_bytes: total_ram_bytes(),
        logical_cores: std::thread::available_parallelism().map_or(1, usize::from),
        os: std::env::consts::OS.to_owned(),
        display: display(),
        pads: Vec::new(),
    }
}

/// The processor, as far as choosing a LarpCeption build needs it.
#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Cpu {
    /// The brand string as the processor reports it (`AMD Ryzen 7 7800X3D…`).
    pub brand: String,
    /// AVX-512 foundation: only AMD Zen 4 / Zen 5 and Intel server parts have it.
    pub avx512: bool,
    /// AVX2, which every LarpCeption build needs.
    pub avx2: bool,
    /// VAES (256-bit AES), which AMD has from Zen 3 on: the Zen 3 build is
    /// compiled for it, so Zen 1 / Zen 2 must take the plain AVX2 build.
    pub vaes: bool,
}

#[cfg(target_arch = "x86_64")]
pub fn cpu() -> Cpu {
    use std::arch::x86_64::{__cpuid, __cpuid_count, _xgetbv};

    // The brand string: three leaves of four bytes each, at 0x8000_0002..4.
    let mut brand = String::new();
    let max_extended = __cpuid(0x8000_0000).eax;
    if max_extended >= 0x8000_0004 {
        for leaf in 0x8000_0002u32..=0x8000_0004 {
            let regs = __cpuid(leaf);
            for word in [regs.eax, regs.ebx, regs.ecx, regs.edx] {
                brand.push_str(&String::from_utf8_lossy(&word.to_le_bytes()));
            }
        }
    }
    let brand = brand.trim_end_matches(' ').trim().to_owned();

    // AVX-512 is only usable when the OS saves the wide registers: the XCR0
    // bits 5..7 (opmask, ZMM hi256, hi16 ZMM) must be set.
    let leaf1 = __cpuid(1);
    let osxsave = leaf1.ecx & (1 << 27) != 0;
    let avx = leaf1.ecx & (1 << 28) != 0;
    let xcr0 = if osxsave && avx { unsafe { _xgetbv(0) } } else { 0 };
    let wide_registers = xcr0 & 0b1110_0000 == 0b1110_0000;

    let max = __cpuid(0).eax;
    let leaf7 = if max >= 7 { __cpuid_count(7, 0) } else { __cpuid(0) };
    let avx512 = wide_registers && leaf7.ebx & (1 << 16) != 0;
    let avx2 = wide_registers && leaf7.ebx & (1 << 5) != 0;
    let vaes = avx2 && leaf7.ecx & (1 << 9) != 0;

    Cpu { brand, avx512, avx2, vaes }
}

#[cfg(not(target_arch = "x86_64"))]
pub fn cpu() -> Cpu {
    Cpu { brand: String::new(), avx512: false, avx2: false, vaes: false }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn usb_dualsense_is_named_and_placed_on_usb() {
        let path = r"\\?\HID#VID_054C&PID_0CE6&MI_03&Col02#8&1c2b3d4e&0&0001#{4d1e55b2-f16f-11cf-88cb-001111000030}";
        assert_eq!(
            pad_from_path(path),
            Some(Pad { kind: "dualsense", name: "DualSense", connection: "usb" })
        );
    }

    #[test]
    fn bluetooth_paths_carry_eight_digit_ids_and_bluetooth_bus() {
        let path = r"\\?\BTHENUM\{00001124-0000-1000-8000-00805f9b34fb}_VID&0002054c_PID&0ce6#9&2a3b4c5d&0&0000";
        assert_eq!(
            pad_from_path(path),
            Some(Pad { kind: "dualsense", name: "DualSense", connection: "bluetooth" })
        );
    }

    #[test]
    fn dualshock4_and_its_dongle_are_both_dualshock4() {
        for product in ["05C4", "09CC"] {
            let path = format!(r"\\?\USB#VID_054C&PID_{product}#6&2f3d&0&1");
            assert_eq!(
                pad_from_path(&path).map(|pad| pad.kind),
                Some("dualshock4"),
                "{product}"
            );
        }
        let dongle = r"\\?\USB#VID_054C&PID_0BA0#7&3a4b&0&1";
        assert_eq!(pad_from_path(dongle).map(|pad| pad.name), Some("DualShock 4"));
    }

    #[test]
    fn xbox_pads_and_junk_paths_are_not_playstation_pads() {
        // An Xbox pad reports Microsoft's vendor id, not Sony's.
        let xbox = r"\\?\HID#VID_045E&PID_0B13&MI_03&Col02#8&abcd&0&0001";
        assert_eq!(pad_from_path(xbox), None);
        assert_eq!(pad_from_path(r"\\?\HID#VID_054C#8&abcd&0&0001"), None);
        assert_eq!(pad_from_path(""), None);
    }

    #[test]
    fn ids_read_the_last_four_digits_of_a_long_field() {
        assert_eq!(id_of("VID&0002054C", "VID"), Some(0x054C));
        assert_eq!(id_of("VID_054C&PID_0CE6", "VID"), Some(0x054C));
        assert_eq!(id_of("VID_054C&PID_0CE6", "PID"), Some(0x0CE6));
        assert_eq!(id_of("notag", "VID"), None);
    }
}
