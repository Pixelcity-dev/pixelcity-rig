use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering as AtomicOrdering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{Emitter, Manager};

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct GpuSnapshot {
    name: String,
    driver: String,
    memory_total_mb: u64,
    memory_used_mb: u64,
    temperature_c: Option<f64>,
    utilization_pct: Option<f64>,
    power_w: Option<f64>,
    fan_pct: Option<f64>,
    pcie_gen: Option<u32>,
    pcie_width: Option<u32>,
    core_clock_mhz: Option<u32>,
    mem_clock_mhz: Option<u32>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct GpuProcess {
    pid: String,
    name: String,
    memory_mb: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct DriverStatus {
    installed: String,
    latest: Option<String>,
    arch_package: Option<String>,
    relation: String,
    update_command: String,
    download_url: String,
    checked_at: u64,
    error: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SystemInfo {
    os: String,
    kernel: String,
    session: String,
    desktop: String,
    cpu: String,
    ram: String,
    gpu_pci: String,
    iommu_groups: usize,
    secure_boot: String,
    tpm: String,
    driver: String,
    cuda: String,
    driver_package: Option<String>,
    geforce_now: bool,
    steam: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GamingStack {
    steam: bool,
    mangohud: bool,
    gamemode: bool,
    geforce_now: bool,
    wine: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
struct GamingProfile {
    overlay: bool,
    overlay_detail: String,
    fps_limit: u32,
    vsync: bool,
    gamemode: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GamingProfileState {
    profile: GamingProfile,
    config_path: String,
    launch_options: String,
    mangohud_available: bool,
    gamemode_available: bool,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LiveTelemetry {
    gpu: Option<GpuSnapshot>,
    processes: Vec<GpuProcess>,
    error: Option<String>,
    sampled_at: u64,
}

struct LiveState {
    interval_ms: AtomicU64,
    paused: AtomicBool,
}

impl Default for LiveState {
    fn default() -> Self {
        Self {
            interval_ms: AtomicU64::new(1000),
            paused: AtomicBool::new(false),
        }
    }
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct UpdateStatus {
    current: String,
    latest: Option<String>,
    available: bool,
    notes: Option<String>,
    url: String,
    checked_at: u64,
    error: Option<String>,
}

#[derive(Deserialize)]
struct UpdateFeed {
    version: String,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct SteamGame {
    appid: String,
    name: String,
    installdir: String,
    size_on_disk: Option<u64>,
    last_played: Option<u64>,
}

fn command_output(command: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new(command)
        .args(args)
        .output()
        .map_err(|error| format!("Could not run {command}: {error}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("{command} failed: {}", stderr.trim()));
    }

    Ok(String::from_utf8_lossy(&output.stdout).to_string())
}

fn number<T: std::str::FromStr>(value: &str) -> Option<T> {
    value.trim().parse().ok()
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}

#[tauri::command]
fn gpu_snapshot() -> Result<GpuSnapshot, String> {
    let output = command_output(
        "nvidia-smi",
        &[
            "--query-gpu=name,driver_version,memory.total,memory.used,temperature.gpu,utilization.gpu,power.draw,fan.speed,pcie.link.gen.current,pcie.link.width.current,clocks.current.graphics,clocks.current.memory",
            "--format=csv,noheader,nounits",
        ],
    )?;

    let line = output
        .lines()
        .find(|line| !line.trim().is_empty())
        .ok_or("nvidia-smi did not return a GPU")?;

    let fields: Vec<&str> = line.split(',').map(str::trim).collect();
    if fields.len() < 12 {
        return Err(format!("Unexpected nvidia-smi output: {line}"));
    }

    Ok(GpuSnapshot {
        name: fields[0].to_string(),
        driver: fields[1].to_string(),
        memory_total_mb: number(fields[2]).unwrap_or(0),
        memory_used_mb: number(fields[3]).unwrap_or(0),
        temperature_c: number(fields[4]),
        utilization_pct: number(fields[5]),
        power_w: number(fields[6]),
        fan_pct: number(fields[7]),
        pcie_gen: number(fields[8]),
        pcie_width: number(fields[9]),
        core_clock_mhz: number(fields[10]),
        mem_clock_mhz: number(fields[11]),
    })
}

#[tauri::command]
fn gpu_processes() -> Result<Vec<GpuProcess>, String> {
    let output = command_output(
        "nvidia-smi",
        &[
            "--query-compute-apps=pid,process_name,used_memory",
            "--format=csv,noheader,nounits",
        ],
    )?;

    Ok(output
        .lines()
        .filter_map(|line| {
            let fields: Vec<&str> = line.split(',').map(str::trim).collect();
            if fields.len() < 3 {
                return None;
            }
            Some(GpuProcess {
                pid: fields[0].to_string(),
                name: fields[1].to_string(),
                memory_mb: number(fields[2]).unwrap_or(0),
            })
        })
        .collect())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GpuControlStatus {
    name: String,
    power_limit_w: Option<f64>,
    power_default_w: Option<f64>,
    power_min_w: Option<f64>,
    power_max_w: Option<f64>,
    persistence_enabled: Option<bool>,
    fan_speed_pct: Option<f64>,
    fan_manual: Option<bool>,
    fan_target_pct: Option<u32>,
    core_offset_mhz: Option<i32>,
    memory_offset_mhz: Option<i32>,
    core_offset_min: i32,
    core_offset_max: i32,
    memory_offset_min: i32,
    memory_offset_max: i32,
    clock_lock_min_mhz: u32,
    clock_lock_max_mhz: Option<u32>,
    fan_min_pct: u32,
    fan_max_pct: u32,
    settings_available: bool,
    settings_error: Option<String>,
    admin_available: bool,
    passwordless: bool,
    display_available: bool,
}

struct ControlRead {
    name: String,
    power_limit_w: Option<f64>,
    power_default_w: Option<f64>,
    power_min_w: Option<f64>,
    power_max_w: Option<f64>,
    persistence_enabled: Option<bool>,
    fan_speed_pct: Option<f64>,
    max_graphics_clock_mhz: Option<u32>,
}

struct SettingsRead {
    core_offset: i32,
    memory_offset: i32,
    fan_manual: bool,
    fan_target_pct: u32,
}

const CORE_OFFSET_MIN: i32 = -1000;
const CORE_OFFSET_MAX: i32 = 1000;
const MEMORY_OFFSET_MIN: i32 = -2000;
const MEMORY_OFFSET_MAX: i32 = 6000;
const FAN_MIN_PCT: u32 = 30;
const FAN_MAX_PCT: u32 = 100;
const CLOCK_LOCK_MIN_MHZ: u32 = 210;
const CLOCK_LOCK_MAX_MHZ: u32 = 4500;
const UPDATE_FEED_URL: &str = "https://lab.pixelcity.dev/rig/latest.json";
const UPDATE_PAGE_URL: &str = "https://lab.pixelcity.dev/rig/";
const UPDATE_TTL_SECS: u64 = 6 * 60 * 60;
const CONTROL_HELPERS: [&str; 2] = [
    "/usr/local/libexec/pixelcity-rig-helper",
    "/usr/local/libexec/nova-control-helper",
];
const GAMING_DETAILS: [&str; 3] = ["minimal", "standard", "full"];
const FPS_LIMIT_MIN: u32 = 30;
const FPS_LIMIT_MAX: u32 = 240;

fn parse_control_csv(output: &str) -> Result<ControlRead, String> {
    let line = output
        .lines()
        .find(|line| !line.trim().is_empty())
        .ok_or("nvidia-smi did not return a GPU")?;
    let fields: Vec<&str> = line.split(',').map(str::trim).collect();
    if fields.len() < 8 {
        return Err(format!("Unexpected nvidia-smi control output: {line}"));
    }

    let persistence_enabled = match fields[5] {
        "Enabled" => Some(true),
        "Disabled" => Some(false),
        _ => None,
    };

    Ok(ControlRead {
        name: fields[0].to_string(),
        power_limit_w: number(fields[1]),
        power_default_w: number(fields[2]),
        power_min_w: number(fields[3]),
        power_max_w: number(fields[4]),
        persistence_enabled,
        fan_speed_pct: number(fields[6]),
        max_graphics_clock_mhz: number(fields[7]),
    })
}

fn read_control() -> Result<ControlRead, String> {
    let output = command_output(
        "nvidia-smi",
        &[
            "--query-gpu=name,power.limit,power.default_limit,power.min_limit,power.max_limit,persistence_mode,fan.speed,clocks.max.graphics",
            "--format=csv,noheader,nounits",
        ],
    )?;
    parse_control_csv(&output)
}

fn parse_settings_output(output: &str) -> Result<SettingsRead, String> {
    let values: Vec<&str> = output
        .lines()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .collect();
    if values.len() != 4 {
        return Err(format!("Unexpected nvidia-settings output: {output}"));
    }

    let number = |value: &str| {
        value
            .trim_end_matches('.')
            .parse::<i32>()
            .map_err(|_| format!("Unexpected nvidia-settings value: {value}"))
    };
    let core_offset = number(values[0])?;
    let memory_offset = number(values[1])?;
    let fan_state = number(values[2])?;
    let fan_target = values[3]
        .trim_end_matches('.')
        .parse::<u32>()
        .map_err(|_| format!("Unexpected nvidia-settings fan value: {}", values[3]))?;

    if fan_state != 0 && fan_state != 1 {
        return Err(format!("Unexpected fan control state: {fan_state}"));
    }

    Ok(SettingsRead {
        core_offset,
        memory_offset,
        fan_manual: fan_state == 1,
        fan_target_pct: fan_target,
    })
}

fn nvidia_settings_read() -> Result<SettingsRead, String> {
    if !has_command("nvidia-settings") {
        return Err(
            "nvidia-settings is not installed. Install nvidia-settings to enable fan and clock controls."
                .into(),
        );
    }
    if env::var("DISPLAY")
        .ok()
        .filter(|display| !display.is_empty())
        .is_none()
    {
        return Err(
            "Fan and clock controls need an X11 or XWayland display (DISPLAY is not set).".into(),
        );
    }

    let output = command_output(
        "nvidia-settings",
        &[
            "-t",
            "-q",
            "GPUGraphicsClockOffsetAllPerformanceLevels",
            "-q",
            "GPUMemoryTransferRateOffsetAllPerformanceLevels",
            "-q",
            "GPUFanControlState",
            "-q",
            "GPUTargetFanSpeed",
        ],
    )?;
    parse_settings_output(&output)
}

fn settings_env() -> Result<(String, String, String), String> {
    let display = env::var("DISPLAY")
        .ok()
        .filter(|value| !value.is_empty())
        .ok_or_else(|| "nvidia-settings needs DISPLAY to be set.".to_string())?;
    let home = env::var("HOME").map_err(|_| "HOME is not set.".to_string())?;
    let xauthority = env::var("XAUTHORITY")
        .ok()
        .filter(|path| Path::new(path).is_file())
        .or_else(|| {
            let path = format!("{home}/.Xauthority");
            Path::new(&path).is_file().then_some(path)
        })
        .ok_or_else(|| {
            "Could not find the X11 authority file needed to run nvidia-settings as administrator."
                .to_string()
        })?;

    Ok((display, xauthority, home))
}

fn is_root() -> bool {
    fs::read_to_string("/proc/self/status")
        .ok()
        .and_then(|status| {
            status
                .lines()
                .find(|line| line.starts_with("Uid:"))
                .and_then(|line| line.split_whitespace().nth(1))
                .map(|uid| uid == "0")
        })
        .unwrap_or(false)
}

fn privileged_output(program: &str, args: &[&str]) -> Result<String, String> {
    if is_root() {
        return command_output(program, args);
    }
    if !has_command("pkexec") {
        return Err(
            "Administrator authorization is unavailable. Install polkit/pkexec to change GPU settings."
                .into(),
        );
    }

    let mut all = Vec::with_capacity(args.len() + 1);
    all.push(program);
    all.extend_from_slice(args);
    command_output("pkexec", &all)
}

fn helper_lacks_operation(error: &str) -> bool {
    error.trim_end() == "GPU control failed:"
}

fn control_helper() -> Option<&'static str> {
    CONTROL_HELPERS
        .iter()
        .copied()
        .find(|helper| Path::new(helper).is_file())
}

fn control_helper_available() -> bool {
    control_helper().is_some()
}

fn run_control_helper(args: &[&str]) -> Result<(), String> {
    let helper = control_helper().ok_or(
        "The Pixelcity Rig control helper is not installed. Run the passwordless installer.",
    )?;
    let output = Command::new("sudo")
        .arg("-n")
        .arg(helper)
        .args(args)
        .output()
        .map_err(|error| format!("Could not run the Pixelcity Rig control helper: {error}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    if !output.status.success() || stdout.contains("ERROR:") || stderr.contains("ERROR:") {
        let message = if stderr.trim().is_empty() {
            stdout.trim()
        } else {
            stderr.trim()
        };
        return Err(format!("GPU control failed: {message}"));
    }
    Ok(())
}

fn config_root() -> Result<PathBuf, String> {
    let base = env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .or_else(|| env::var_os("HOME").map(|home| PathBuf::from(home).join(".config")))
        .ok_or("Could not determine the user configuration directory.")?;
    Ok(base.join("pixelcity-rig"))
}

fn gaming_config_path() -> Result<PathBuf, String> {
    Ok(config_root()?.join("graphics.json"))
}

fn mangohud_config_path() -> Result<PathBuf, String> {
    Ok(config_root()?.join("MangoHud.conf"))
}

fn default_gaming_profile() -> GamingProfile {
    GamingProfile {
        overlay: has_command("mangohud"),
        overlay_detail: "standard".into(),
        fps_limit: 0,
        vsync: false,
        gamemode: has_command("gamemoderun"),
    }
}

fn load_gaming_profile() -> GamingProfile {
    let Ok(path) = gaming_config_path() else {
        return default_gaming_profile();
    };
    let mut profile = fs::read_to_string(path)
        .ok()
        .and_then(|contents| serde_json::from_str::<GamingProfile>(&contents).ok())
        .unwrap_or_else(default_gaming_profile);

    if !GAMING_DETAILS.contains(&profile.overlay_detail.as_str()) {
        profile.overlay_detail = "standard".into();
    }
    if profile.fps_limit != 0 && !(FPS_LIMIT_MIN..=FPS_LIMIT_MAX).contains(&profile.fps_limit) {
        profile.fps_limit = 0;
    }
    profile
}

fn validate_gaming_fields(profile: &GamingProfile) -> Result<(), String> {
    if !GAMING_DETAILS.contains(&profile.overlay_detail.as_str()) {
        return Err("Overlay detail must be minimal, standard, or full.".into());
    }
    if profile.fps_limit != 0 && !(FPS_LIMIT_MIN..=FPS_LIMIT_MAX).contains(&profile.fps_limit) {
        return Err(format!(
            "Frame limit must be 0 or between {FPS_LIMIT_MIN} and {FPS_LIMIT_MAX} FPS."
        ));
    }
    if !profile.overlay && (profile.fps_limit != 0 || profile.vsync) {
        return Err("Frame limiting and VSync require the MangoHud overlay.".into());
    }
    Ok(())
}

fn render_mangohud_config(profile: &GamingProfile) -> String {
    let mut lines = vec![
        "# Managed by Pixelcity Rig. Saving the Graphics profile replaces this file.".to_string(),
        "position=top-left".to_string(),
        "font_size=14".to_string(),
        "background_alpha=0.38".to_string(),
        "round_corners=8".to_string(),
        "text_outline".to_string(),
    ];

    if profile.fps_limit > 0 {
        lines.push(format!("fps_limit={}", profile.fps_limit));
    }
    lines.push(format!("vsync={}", if profile.vsync { 1 } else { 0 }));

    lines.push("fps".into());
    lines.push("frame_timing".into());
    lines.push("gpu_stats".into());
    lines.push("cpu_stats".into());

    if profile.overlay_detail != "minimal" {
        lines.push("gpu_temp".into());
        lines.push("gpu_power".into());
        lines.push("vram".into());
        lines.push("gpu_clock".into());
    }
    if profile.overlay_detail == "full" {
        lines.push("cpu_temp".into());
        lines.push("cpu_power".into());
        lines.push("ram".into());
        lines.push("engine_version".into());
        lines.push("api".into());
        lines.push("wine".into());
        lines.push("arch".into());
    }

    lines.push(String::new());
    lines.join("\n")
}

fn render_launch_options(profile: &GamingProfile, config_path: &Path) -> String {
    let mut parts = Vec::new();
    if profile.overlay {
        parts.push(format!(
            "env MANGOHUD_CONFIGFILE=\"{}\" mangohud",
            config_path.display()
        ));
    }
    if profile.gamemode {
        parts.push("gamemoderun".into());
    }
    parts.push("%command%".into());
    parts.join(" ")
}

fn gaming_profile_state(profile: GamingProfile) -> Result<GamingProfileState, String> {
    let config_path = mangohud_config_path()?;
    let launch_options = render_launch_options(&profile, &config_path);
    Ok(GamingProfileState {
        profile,
        config_path: config_path.display().to_string(),
        launch_options,
        mangohud_available: has_command("mangohud"),
        gamemode_available: has_command("gamemoderun"),
    })
}

#[tauri::command]
fn gaming_profile() -> Result<GamingProfileState, String> {
    gaming_profile_state(load_gaming_profile())
}

#[tauri::command]
fn save_gaming_profile(profile: GamingProfile) -> Result<GamingProfileState, String> {
    validate_gaming_fields(&profile)?;
    if profile.overlay && !has_command("mangohud") {
        return Err(
            "MangoHud is not installed. Install mangohud before enabling the overlay.".into(),
        );
    }
    if profile.gamemode && !has_command("gamemoderun") {
        return Err("GameMode is not installed. Install gamemode before enabling it.".into());
    }

    let root = config_root()?;
    fs::create_dir_all(&root)
        .map_err(|error| format!("Could not create {}: {error}", root.display()))?;
    let config_path = mangohud_config_path()?;
    fs::write(&config_path, render_mangohud_config(&profile))
        .map_err(|error| format!("Could not write {}: {error}", config_path.display()))?;
    fs::write(
        gaming_config_path()?,
        serde_json::to_string_pretty(&profile)
            .map_err(|error| format!("Could not encode the graphics profile: {error}"))?,
    )
    .map_err(|error| format!("Could not save the graphics profile: {error}"))?;

    gaming_profile_state(profile)
}

fn nvidia_settings_write(assignments: &[String]) -> Result<(), String> {
    let (display, xauthority, home) = settings_env()?;
    if !has_command("nvidia-settings") {
        return Err("nvidia-settings is not installed.".into());
    }

    let mut command = if is_root() {
        let mut command = Command::new("nvidia-settings");
        command
            .env("DISPLAY", &display)
            .env("XAUTHORITY", &xauthority)
            .env("HOME", &home);
        command
    } else {
        if !has_command("pkexec") {
            return Err(
                "Administrator authorization is unavailable. Install polkit/pkexec to change GPU settings."
                    .into(),
            );
        }
        let mut command = Command::new("pkexec");
        command
            .arg("env")
            .arg(format!("DISPLAY={display}"))
            .arg(format!("XAUTHORITY={xauthority}"))
            .arg(format!("HOME={home}"))
            .arg("nvidia-settings");
        command
    };

    for assignment in assignments {
        command.arg("-a").arg(assignment);
    }

    let output = command
        .output()
        .map_err(|error| format!("Could not run nvidia-settings: {error}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    // nvidia-settings can exit 0 after printing a permission error.
    if !output.status.success() || stdout.contains("ERROR:") || stderr.contains("ERROR:") {
        let message = if stderr.trim().is_empty() {
            stdout.trim()
        } else {
            stderr.trim()
        };
        return Err(format!(
            "nvidia-settings could not apply the change: {message}"
        ));
    }
    Ok(())
}

#[tauri::command]
fn gpu_control() -> Result<GpuControlStatus, String> {
    let control = read_control()?;
    let settings = nvidia_settings_read();
    let settings_error = settings.as_ref().err().cloned();
    let settings = settings.ok();

    Ok(GpuControlStatus {
        name: control.name,
        power_limit_w: control.power_limit_w,
        power_default_w: control.power_default_w,
        power_min_w: control.power_min_w,
        power_max_w: control.power_max_w,
        persistence_enabled: control.persistence_enabled,
        fan_speed_pct: control.fan_speed_pct,
        fan_manual: settings.as_ref().map(|settings| settings.fan_manual),
        fan_target_pct: settings.as_ref().map(|settings| settings.fan_target_pct),
        core_offset_mhz: settings.as_ref().map(|settings| settings.core_offset),
        memory_offset_mhz: settings.as_ref().map(|settings| settings.memory_offset),
        core_offset_min: CORE_OFFSET_MIN,
        core_offset_max: CORE_OFFSET_MAX,
        memory_offset_min: MEMORY_OFFSET_MIN,
        memory_offset_max: MEMORY_OFFSET_MAX,
        clock_lock_min_mhz: CLOCK_LOCK_MIN_MHZ,
        clock_lock_max_mhz: control.max_graphics_clock_mhz,
        fan_min_pct: FAN_MIN_PCT,
        fan_max_pct: FAN_MAX_PCT,
        settings_available: settings.is_some(),
        settings_error,
        admin_available: is_root() || has_command("pkexec") || control_helper_available(),
        passwordless: control_helper_available(),
        display_available: env::var("DISPLAY")
            .map(|display| !display.is_empty())
            .unwrap_or(false),
    })
}

#[tauri::command]
fn set_power_limit(limit: f64) -> Result<(), String> {
    let control = read_control()?;
    let min = control
        .power_min_w
        .ok_or("This GPU does not expose a minimum power limit.")?;
    let max = control
        .power_max_w
        .ok_or("This GPU does not expose a maximum power limit.")?;

    if !limit.is_finite() || limit < min || limit > max {
        return Err(format!(
            "Power limit must be between {min:.0} W and {max:.0} W."
        ));
    }

    let value = format!("{limit:.0}");
    if control_helper_available() {
        run_control_helper(&["power", &value])?;
    } else {
        privileged_output("nvidia-smi", &["-i", "0", "-pl", &value])?;
    }
    Ok(())
}

#[tauri::command]
fn set_persistence(enabled: bool) -> Result<(), String> {
    let state = if enabled { "1" } else { "0" };
    if control_helper_available() {
        run_control_helper(&["persistence", state])?;
    } else {
        privileged_output("nvidia-smi", &["-i", "0", "-pm", state])?;
    }
    Ok(())
}

#[tauri::command]
fn set_fan_control(enabled: bool, pct: Option<u32>) -> Result<(), String> {
    if !enabled {
        if control_helper_available() {
            let (display, xauthority, home) = settings_env()?;
            return run_control_helper(&["fan-auto", &display, &xauthority, &home]);
        }
        return nvidia_settings_write(&["[gpu:0]/GPUFanControlState=0".to_string()]);
    }

    let pct = pct.ok_or("A fan target is required when manual fan control is enabled.")?;
    if !(FAN_MIN_PCT..=FAN_MAX_PCT).contains(&pct) {
        return Err(format!(
            "Fan target must be between {FAN_MIN_PCT}% and {FAN_MAX_PCT}%."
        ));
    }

    if control_helper_available() {
        let pct = pct.to_string();
        let (display, xauthority, home) = settings_env()?;
        return run_control_helper(&["fan", &pct, &display, &xauthority, &home]);
    }

    nvidia_settings_write(&[
        "[gpu:0]/GPUFanControlState=1".to_string(),
        format!("[fan:0]/GPUTargetFanSpeed={pct}"),
    ])
}

#[tauri::command]
fn set_clock_offsets(core: i32, memory: i32) -> Result<(), String> {
    if !(CORE_OFFSET_MIN..=CORE_OFFSET_MAX).contains(&core) {
        return Err(format!(
            "Core offset must be between {CORE_OFFSET_MIN} and {CORE_OFFSET_MAX} MHz."
        ));
    }
    if !(MEMORY_OFFSET_MIN..=MEMORY_OFFSET_MAX).contains(&memory) {
        return Err(format!(
            "Memory offset must be between {MEMORY_OFFSET_MIN} and {MEMORY_OFFSET_MAX} MHz."
        ));
    }

    if control_helper_available() {
        let core = core.to_string();
        let memory = memory.to_string();
        let (display, xauthority, home) = settings_env()?;
        return run_control_helper(&["offsets", &core, &memory, &display, &xauthority, &home]);
    }

    nvidia_settings_write(&[
        format!("[gpu:0]/GPUGraphicsClockOffsetAllPerformanceLevels={core}"),
        format!("[gpu:0]/GPUMemoryTransferRateOffsetAllPerformanceLevels={memory}"),
    ])
}

#[tauri::command]
fn reset_gpu_tuning() -> Result<(), String> {
    if control_helper_available() {
        if let Ok((display, xauthority, home)) = settings_env() {
            run_control_helper(&["reset", &display, &xauthority, &home])?;
        } else {
            let control = read_control()?;
            if let Some(default) = control.power_default_w {
                let value = format!("{default:.0}");
                run_control_helper(&["power", &value])?;
            }
        }

        // A 1.0 helper predates clock unlock. Ignore its unsupported-command error.
        let _ = run_control_helper(&["clock-unlock"]);
        return Ok(());
    }

    let control = read_control()?;
    if let Some(default) = control.power_default_w {
        let value = format!("{default:.0}");
        privileged_output("nvidia-smi", &["-i", "0", "-pl", &value])?;
    }

    let _ = privileged_output("nvidia-smi", &["-i", "0", "-rgc"]);

    if nvidia_settings_read().is_ok() {
        nvidia_settings_write(&[
            "[gpu:0]/GPUGraphicsClockOffsetAllPerformanceLevels=0".to_string(),
            "[gpu:0]/GPUMemoryTransferRateOffsetAllPerformanceLevels=0".to_string(),
            "[gpu:0]/GPUFanControlState=0".to_string(),
        ])?;
    }

    Ok(())
}

#[tauri::command]
fn set_clock_lock(min_mhz: u32, max_mhz: u32) -> Result<(), String> {
    if min_mhz < CLOCK_LOCK_MIN_MHZ || max_mhz > CLOCK_LOCK_MAX_MHZ || min_mhz > max_mhz {
        return Err(format!(
            "Clock lock must be between {CLOCK_LOCK_MIN_MHZ} and {CLOCK_LOCK_MAX_MHZ} MHz, with the minimum at or below the maximum."
        ));
    }

    let min = min_mhz.to_string();
    let max = max_mhz.to_string();
    let range = format!("{min_mhz},{max_mhz}");
    if control_helper_available() {
        match run_control_helper(&["clock-lock", &min, &max]) {
            Ok(()) => return Ok(()),
            Err(error) if helper_lacks_operation(&error) => {
                // The installed helper predates clock lock; use one pkexec authorization.
            }
            Err(error) => return Err(error),
        }
    }

    privileged_output("nvidia-smi", &["-i", "0", "-lgc", &range])?;
    Ok(())
}

#[tauri::command]
fn clear_clock_lock() -> Result<(), String> {
    if control_helper_available() {
        match run_control_helper(&["clock-unlock"]) {
            Ok(()) => return Ok(()),
            Err(error) if helper_lacks_operation(&error) => {}
            Err(error) => return Err(error),
        }
    }
    privileged_output("nvidia-smi", &["-i", "0", "-rgc"])?;
    Ok(())
}

#[tauri::command]
fn set_live_interval(state: tauri::State<LiveState>, milliseconds: u64) -> Result<(), String> {
    if !(500..=5000).contains(&milliseconds) {
        return Err("The live interval must be between 500 and 5000 milliseconds.".into());
    }
    state
        .interval_ms
        .store(milliseconds, AtomicOrdering::Relaxed);
    Ok(())
}

#[tauri::command]
fn set_live_paused(state: tauri::State<LiveState>, paused: bool) {
    state.paused.store(paused, AtomicOrdering::Relaxed);
}

fn update_cache_path() -> Result<PathBuf, String> {
    Ok(config_root()?.join("update-check.json"))
}

fn read_update_cache() -> Option<UpdateStatus> {
    let path = update_cache_path().ok()?;
    let status = fs::read_to_string(path)
        .ok()
        .and_then(|contents| serde_json::from_str::<UpdateStatus>(&contents).ok())?;
    let now = now_secs();
    if status.current != env!("CARGO_PKG_VERSION") || status.error.is_some() {
        return None;
    }
    if status.checked_at > now || now - status.checked_at >= UPDATE_TTL_SECS {
        return None;
    }
    Some(status)
}

fn write_update_cache(status: &UpdateStatus) -> Result<(), String> {
    let root = config_root()?;
    fs::create_dir_all(&root)
        .map_err(|error| format!("Could not create {}: {error}", root.display()))?;
    let path = update_cache_path()?;
    fs::write(
        &path,
        serde_json::to_string_pretty(status)
            .map_err(|error| format!("Could not encode the update check: {error}"))?,
    )
    .map_err(|error| format!("Could not write {}: {error}", path.display()))
}

fn fetch_update_status() -> UpdateStatus {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let page = UPDATE_PAGE_URL.to_string();
    let feed =
        command_output("curl", &["-fsSL", "--max-time", "6", UPDATE_FEED_URL]).and_then(|body| {
            serde_json::from_str::<UpdateFeed>(&body)
                .map_err(|error| format!("Could not read the update feed: {error}"))
        });

    match feed {
        Ok(feed) => {
            let available = compare_versions(&feed.version, &current) == Ordering::Greater;
            let status = UpdateStatus {
                current,
                latest: Some(feed.version),
                available,
                notes: (!feed.notes.is_empty()).then_some(feed.notes),
                url: if feed.url.starts_with("https://") {
                    feed.url
                } else {
                    page
                },
                checked_at: now_secs(),
                error: None,
            };
            let _ = write_update_cache(&status);
            status
        }
        Err(error) => UpdateStatus {
            current,
            latest: None,
            available: false,
            notes: None,
            url: page,
            checked_at: now_secs(),
            error: Some(error),
        },
    }
}

#[tauri::command]
fn update_status() -> UpdateStatus {
    read_update_cache().unwrap_or_else(fetch_update_status)
}

#[tauri::command]
fn check_update() -> UpdateStatus {
    fetch_update_status()
}

fn version_parts(version: &str) -> Vec<u64> {
    version
        .split(|character: char| !character.is_ascii_digit())
        .filter(|part| !part.is_empty())
        .filter_map(|part| part.parse().ok())
        .collect()
}

fn compare_versions(left: &str, right: &str) -> Ordering {
    let left = version_parts(left);
    let right = version_parts(right);
    for index in 0..left.len().max(right.len()) {
        let left_part = left.get(index).copied().unwrap_or(0);
        let right_part = right.get(index).copied().unwrap_or(0);
        match left_part.cmp(&right_part) {
            Ordering::Equal => continue,
            other => return other,
        }
    }
    Ordering::Equal
}

fn parse_latest_driver(output: &str) -> Result<String, String> {
    let version = output
        .trim()
        .split_whitespace()
        .next()
        .unwrap_or("")
        .trim_start_matches("NVIDIA-Linux-x86_64-")
        .trim_end_matches(".run")
        .to_string();

    if version.is_empty() {
        return Err("The NVIDIA driver feed returned an empty version".into());
    }
    Ok(version)
}

fn latest_driver() -> Result<String, String> {
    let output = command_output(
        "curl",
        &[
            "-fsSL",
            "--max-time",
            "8",
            "https://download.nvidia.com/XFree86/Linux-x86_64/latest.txt",
        ],
    )?;
    parse_latest_driver(&output)
}

#[tauri::command]
fn driver_status() -> DriverStatus {
    let installed = gpu_snapshot()
        .map(|gpu| gpu.driver)
        .unwrap_or_else(|_| "Unknown".into());
    let latest = latest_driver();
    let error = latest.as_ref().err().cloned();
    let latest = latest.ok();

    let relation = match latest.as_deref() {
        Some(latest) if installed != "Unknown" => match compare_versions(latest, &installed) {
            Ordering::Equal => "current",
            Ordering::Greater => "update",
            Ordering::Less => "newer",
        },
        _ => "unknown",
    };

    DriverStatus {
        installed,
        latest,
        arch_package: command_output("pacman", &["-Q", "nvidia-utils"])
            .ok()
            .map(|value| value.trim().to_string()),
        relation: relation.into(),
        update_command: "sudo pacman -Syu".into(),
        download_url: "https://www.nvidia.com/en-us/drivers/".into(),
        checked_at: now_secs(),
        error,
    }
}

fn os_release() -> String {
    fs::read_to_string("/etc/os-release")
        .ok()
        .and_then(|contents| {
            contents.lines().find_map(|line| {
                line.strip_prefix("PRETTY_NAME=")
                    .map(|value| value.trim_matches('"').to_string())
            })
        })
        .unwrap_or_else(|| "Linux".into())
}

fn cpu_name() -> String {
    fs::read_to_string("/proc/cpuinfo")
        .ok()
        .and_then(|contents| {
            contents.lines().find_map(|line| {
                line.strip_prefix("model name")
                    .and_then(|rest| rest.split(':').nth(1))
                    .map(|value| value.trim().to_string())
            })
        })
        .unwrap_or_else(|| "Unknown CPU".into())
}

fn memory_total() -> String {
    let kilobytes = fs::read_to_string("/proc/meminfo")
        .ok()
        .and_then(|contents| {
            contents.lines().find_map(|line| {
                line.strip_prefix("MemTotal:")
                    .and_then(|rest| rest.split_whitespace().next())
                    .and_then(|value| value.parse::<u64>().ok())
            })
        })
        .unwrap_or(0);
    format!("{:.1} GB", kilobytes as f64 / 1_048_576.0)
}

fn nvidia_pci() -> String {
    command_output("lspci", &["-nn"])
        .ok()
        .and_then(|contents| {
            contents
                .lines()
                .find(|line| {
                    line.contains("NVIDIA")
                        && (line.contains("VGA compatible controller")
                            || line.contains("3D controller"))
                })
                .map(|line| line.trim().to_string())
        })
        .unwrap_or_else(|| "Not detected".into())
}

fn cuda_version() -> String {
    command_output("nvidia-smi", &[])
        .ok()
        .and_then(|contents| {
            contents.lines().find_map(|line| {
                let marker = "CUDA Version:";
                let start = line.find(marker)? + marker.len();
                line[start..].split_whitespace().next().map(str::to_string)
            })
        })
        .unwrap_or_else(|| "Unknown".into())
}

fn secure_boot() -> String {
    if !Path::new("/sys/firmware/efi").exists() {
        return "Legacy BIOS".into();
    }

    if let Ok(output) = Command::new("mokutil").arg("--sb-state").output() {
        let text = String::from_utf8_lossy(&output.stdout).to_lowercase();
        if text.contains("enabled") {
            return "Enabled".into();
        }
        if text.contains("disabled") {
            return "Disabled".into();
        }
    }

    if let Ok(entries) = fs::read_dir("/sys/firmware/efi/efivars") {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if !name.starts_with("SecureBoot-") {
                continue;
            }
            if let Ok(bytes) = fs::read(entry.path()) {
                if let Some(value) = bytes.get(4) {
                    return if *value == 1 { "Enabled" } else { "Disabled" }.into();
                }
            }
        }
    }

    "Unknown".into()
}

fn tpm_status() -> String {
    let tpm = Path::new("/sys/class/tpm/tpm0");
    if !tpm.exists() {
        return "Not detected".into();
    }
    let version = fs::read_to_string(tpm.join("tpm_version_major"))
        .ok()
        .map(|value| value.trim().to_string());
    match version.as_deref() {
        Some("2") => "TPM 2.0".into(),
        Some(other) => format!("TPM {other}"),
        None => "TPM present".into(),
    }
}

fn iommu_groups() -> usize {
    fs::read_dir("/sys/kernel/iommu_groups")
        .map(|entries| entries.count())
        .unwrap_or(0)
}

fn has_command(name: &str) -> bool {
    env::var_os("PATH")
        .map(|paths| env::split_paths(&paths).any(|directory| directory.join(name).is_file()))
        .unwrap_or(false)
}

fn geforce_now_installed() -> bool {
    Command::new("flatpak")
        .args(["info", "com.nvidia.geforcenow"])
        .output()
        .map(|output| output.status.success())
        .unwrap_or(false)
}

#[tauri::command]
fn system_info() -> SystemInfo {
    let driver = gpu_snapshot()
        .map(|gpu| gpu.driver)
        .unwrap_or_else(|_| "Unknown".into());

    SystemInfo {
        os: os_release(),
        kernel: command_output("uname", &["-r"])
            .unwrap_or_else(|_| "Unknown".into())
            .trim()
            .to_string(),
        session: env::var("XDG_SESSION_TYPE").unwrap_or_else(|_| "Unknown".into()),
        desktop: env::var("XDG_CURRENT_DESKTOP").unwrap_or_else(|_| "Unknown".into()),
        cpu: cpu_name(),
        ram: memory_total(),
        gpu_pci: nvidia_pci(),
        iommu_groups: iommu_groups(),
        secure_boot: secure_boot(),
        tpm: tpm_status(),
        driver,
        cuda: cuda_version(),
        driver_package: command_output("pacman", &["-Q", "nvidia-utils"])
            .ok()
            .map(|value| value.trim().to_string()),
        geforce_now: geforce_now_installed(),
        steam: has_command("steam"),
    }
}

#[tauri::command]
fn gaming_stack() -> GamingStack {
    GamingStack {
        steam: has_command("steam"),
        mangohud: has_command("mangohud"),
        gamemode: has_command("gamemoderun"),
        geforce_now: geforce_now_installed(),
        wine: has_command("wine") || has_command("wine64"),
    }
}

fn acf_value(contents: &str, key: &str) -> Option<String> {
    contents.lines().find_map(|line| {
        let trimmed = line.trim();
        if !trimmed.starts_with('"') {
            return None;
        }
        let parts: Vec<&str> = trimmed.split('"').collect();
        if parts.len() >= 4 && parts[1] == key {
            Some(parts[3].to_string())
        } else {
            None
        }
    })
}

fn library_paths(root: &Path) -> Vec<PathBuf> {
    let file = root.join("steamapps").join("libraryfolders.vdf");
    let Ok(contents) = fs::read_to_string(file) else {
        return Vec::new();
    };

    contents
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if !trimmed.starts_with("\"path\"") {
                return None;
            }
            let parts: Vec<&str> = trimmed.split('"').collect();
            parts.get(3).map(PathBuf::from)
        })
        .collect()
}

#[tauri::command]
fn steam_games() -> Vec<SteamGame> {
    let Some(home) = env::var_os("HOME").map(PathBuf::from) else {
        return Vec::new();
    };

    let mut roots = vec![
        home.join(".steam").join("steam"),
        home.join(".local").join("share").join("Steam"),
    ];
    for root in roots.clone() {
        roots.extend(library_paths(&root));
    }

    let mut seen_roots = HashSet::new();
    let mut games: HashMap<String, SteamGame> = HashMap::new();

    for root in roots {
        if !seen_roots.insert(root.clone()) {
            continue;
        }
        let steamapps = root.join("steamapps");
        let Ok(entries) = fs::read_dir(&steamapps) else {
            continue;
        };

        for entry in entries.flatten() {
            let filename = entry.file_name().to_string_lossy().to_string();
            if !filename.starts_with("appmanifest_") || !filename.ends_with(".acf") {
                continue;
            }
            let Ok(contents) = fs::read_to_string(entry.path()) else {
                continue;
            };
            let Some(appid) = acf_value(&contents, "appid") else {
                continue;
            };
            let Some(name) = acf_value(&contents, "name") else {
                continue;
            };
            let installdir = acf_value(&contents, "installdir").unwrap_or_default();
            let size_on_disk =
                acf_value(&contents, "SizeOnDisk").and_then(|value| value.parse().ok());
            let last_played =
                acf_value(&contents, "LastPlayed").and_then(|value| value.parse().ok());

            games.entry(appid.clone()).or_insert(SteamGame {
                appid,
                name,
                installdir,
                size_on_disk,
                last_played,
            });
        }
    }

    let mut games: Vec<SteamGame> = games.into_values().collect();
    games.sort_by(|left, right| left.name.to_lowercase().cmp(&right.name.to_lowercase()));
    games
}

#[tauri::command]
fn launch_geforce_now() -> Result<(), String> {
    if !geforce_now_installed() {
        return Err(
            "GeForce NOW is not installed. Run: flatpak install --user GeForceNOW com.nvidia.geforcenow"
                .into(),
        );
    }

    Command::new("flatpak")
        .args(["run", "com.nvidia.geforcenow"])
        .spawn()
        .map_err(|error| format!("Could not launch GeForce NOW: {error}"))?;
    Ok(())
}

#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err("Only http(s) URLs can be opened".into());
    }
    Command::new("xdg-open")
        .arg(url)
        .spawn()
        .map_err(|error| format!("Could not open the link: {error}"))?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            app.manage(LiveState::default());
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                let mut tick: u64 = 0;
                let mut processes: Vec<GpuProcess> = Vec::new();

                loop {
                    let state = handle.state::<LiveState>();
                    let paused = state.paused.load(AtomicOrdering::Relaxed);
                    let interval = state
                        .interval_ms
                        .load(AtomicOrdering::Relaxed)
                        .clamp(500, 5000);
                    drop(state);

                    if !paused {
                        if tick % 5 == 0 || processes.is_empty() {
                            processes = gpu_processes().unwrap_or_default();
                        }

                        let payload = match gpu_snapshot() {
                            Ok(gpu) => LiveTelemetry {
                                gpu: Some(gpu),
                                processes: processes.clone(),
                                error: None,
                                sampled_at: now_secs(),
                            },
                            Err(error) => LiveTelemetry {
                                gpu: None,
                                processes: processes.clone(),
                                error: Some(error),
                                sampled_at: now_secs(),
                            },
                        };
                        let _ = handle.emit("gpu-live", payload);
                        tick = tick.wrapping_add(1);
                    }

                    std::thread::sleep(Duration::from_millis(interval));
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            gpu_snapshot,
            gpu_processes,
            gpu_control,
            set_power_limit,
            set_persistence,
            set_fan_control,
            set_clock_offsets,
            set_clock_lock,
            clear_clock_lock,
            reset_gpu_tuning,
            set_live_interval,
            set_live_paused,
            update_status,
            check_update,
            gaming_profile,
            save_gaming_profile,
            driver_status,
            system_info,
            gaming_stack,
            steam_games,
            launch_geforce_now,
            open_url
        ])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_driver_versions_numerically() {
        assert_eq!(
            compare_versions("620.73.04", "620.73.4"),
            std::cmp::Ordering::Equal
        );
        assert_eq!(
            compare_versions("621.0.0", "620.73.04"),
            std::cmp::Ordering::Greater
        );
        assert_eq!(
            compare_versions("620.73.04", "620.73.10"),
            std::cmp::Ordering::Less
        );
    }

    #[test]
    fn parses_the_latest_driver_feed() {
        assert_eq!(
            parse_latest_driver("620.73.04 620.73.04/NVIDIA-Linux-x86_64-620.73.04.run\r\n")
                .unwrap(),
            "620.73.04"
        );
        assert_eq!(
            parse_latest_driver("NVIDIA-Linux-x86_64-620.73.04.run").unwrap(),
            "620.73.04"
        );
    }

    #[test]
    fn reads_app_manifest_values() {
        let manifest = "\"AppState\"\n{\n\t\"appid\"\t\t\"730\"\n\t\"name\"\t\t\"Counter-Strike 2\"\n\t\"installdir\"\t\t\"Counter-Strike Global Offensive\"\n}\n";
        assert_eq!(acf_value(manifest, "appid").as_deref(), Some("730"));
        assert_eq!(
            acf_value(manifest, "name").as_deref(),
            Some("Counter-Strike 2")
        );
    }

    #[test]
    fn parses_gpu_control_fields() {
        let output = "NVIDIA GeForce RTX 5070, 263.00, 250.00, 175.00, 263.00, Enabled, 0, 3105\n";
        let control = parse_control_csv(output).unwrap();
        assert_eq!(control.name, "NVIDIA GeForce RTX 5070");
        assert_eq!(control.power_limit_w, Some(263.0));
        assert_eq!(control.power_default_w, Some(250.0));
        assert_eq!(control.power_min_w, Some(175.0));
        assert_eq!(control.power_max_w, Some(263.0));
        assert_eq!(control.persistence_enabled, Some(true));
        assert_eq!(control.fan_speed_pct, Some(0.0));
        assert_eq!(control.max_graphics_clock_mhz, Some(3105));
    }

    #[test]
    fn detects_a_helper_without_new_operations() {
        assert!(helper_lacks_operation("GPU control failed: "));
        assert!(!helper_lacks_operation(
            "GPU control failed: Setting applications clocks is not supported"
        ));
    }

    #[test]
    fn reads_the_update_feed() {
        let feed: UpdateFeed = serde_json::from_str(
            r#"{"version":"1.1.0","notes":"Live telemetry","url":"https://lab.pixelcity.dev/rig/"}"#,
        )
        .unwrap();
        assert_eq!(feed.version, "1.1.0");
        assert_eq!(feed.notes, "Live telemetry");
        assert_eq!(compare_versions(&feed.version, "1.0.0"), Ordering::Greater);
        assert_eq!(compare_versions(&feed.version, "1.1.0"), Ordering::Equal);
    }

    #[test]
    fn parses_nvidia_settings_fields() {
        let settings = parse_settings_output("0\n0\n0\n30\n").unwrap();
        assert_eq!(settings.core_offset, 0);
        assert_eq!(settings.memory_offset, 0);
        assert!(!settings.fan_manual);
        assert_eq!(settings.fan_target_pct, 30);
    }

    #[test]
    fn builds_graphics_profile_output() {
        let profile = GamingProfile {
            overlay: true,
            overlay_detail: "standard".into(),
            fps_limit: 144,
            vsync: true,
            gamemode: true,
        };
        validate_gaming_fields(&profile).unwrap();
        let config = render_mangohud_config(&profile);
        assert!(config.contains("fps_limit=144"));
        assert!(config.contains("vsync=1"));
        assert!(config.contains("gpu_stats"));
        assert!(!config.contains("engine_version"));

        let options = render_launch_options(
            &profile,
            Path::new("/home/jay/.config/pixelcity-rig/MangoHud.conf"),
        );
        assert!(options.contains("MANGOHUD_CONFIGFILE="));
        assert!(options.contains("mangohud gamemoderun %command%"));
    }

    #[test]
    fn rejects_limiter_without_overlay() {
        let profile = GamingProfile {
            overlay: false,
            overlay_detail: "minimal".into(),
            fps_limit: 60,
            vsync: false,
            gamemode: false,
        };
        assert!(validate_gaming_fields(&profile).is_err());
    }
}
