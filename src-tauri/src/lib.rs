use discord_rich_presence::{activity::{Activity, Assets, Button}, DiscordIpc, DiscordIpcClient};
use serde::Deserialize;
use std::sync::Mutex;
use tauri::State;

/// Discord client ID — create an app at https://discord.com/developers/applications
/// and replace this with your application's Client ID.
const DISCORD_CLIENT_ID: &str = "1474787859855577162";
const GITHUB_REPO_URL: &str = "https://github.com/Sigmakib2/Sakinah";

struct DiscordState {
    client: Mutex<Option<DiscordIpcClient>>,
}

#[derive(Deserialize)]
pub struct PresencePayload {
    pub surah_name: String,
    pub reciter_name: String,
    pub playing: bool,
    pub current_time: f64,
    pub duration: f64,
}

fn ensure_connected(state: &DiscordState) -> Result<(), String> {
    let mut guard = state.client.lock().map_err(|e| e.to_string())?;
    if guard.is_none() {
        let mut client = DiscordIpcClient::new(DISCORD_CLIENT_ID);
        client
            .connect()
            .map_err(|e| format!("Discord not running or connection failed: {}", e))?;
        *guard = Some(client);
    }
    Ok(())
}

#[tauri::command]
fn update_presence(
    state: State<DiscordState>,
    payload: PresencePayload,
) -> Result<(), String> {
    if DISCORD_CLIENT_ID == "YOUR_DISCORD_CLIENT_ID" {
        return Err("Discord Client ID not configured. See README.".to_string());
    }

    ensure_connected(&state)?;

    let mut guard = state.client.lock().map_err(|e| e.to_string())?;
    let client = guard.as_mut().ok_or("Discord client not initialized")?;

    let details = if payload.playing {
        format!("{} — {}", payload.surah_name, payload.reciter_name)
    } else {
        format!("{} (paused)", payload.surah_name)
    };

    let state_str = if payload.playing {
        format!(
            "{} / {}",
            format_time(payload.current_time),
            format_time(payload.duration)
        )
    } else {
        "Paused".to_string()
    };

    let mut activity = Activity::new()
        .state(&state_str)
        .details(&details)
        .activity_type(discord_rich_presence::activity::ActivityType::Listening)
        .assets(Assets::new().large_image("sakinah").large_text("Sakinah"))
        .buttons(vec![Button::new("View on GitHub", GITHUB_REPO_URL)]);

    if payload.playing && payload.duration > 0.0 {
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs() as i64;
        let elapsed = payload.current_time as i64;
        let remaining = (payload.duration - payload.current_time) as i64;
        activity = activity.timestamps(
            discord_rich_presence::activity::Timestamps::new()
                .start(now - elapsed)
                .end(now + remaining),
        );
    }

    client
        .set_activity(activity)
        .map_err(|e| format!("Failed to set activity: {}", e))?;

    Ok(())
}

#[tauri::command]
fn clear_presence(state: State<DiscordState>) -> Result<(), String> {
    let mut guard = state.client.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut client) = *guard {
        let _ = client.clear_activity();
    }
    Ok(())
}

fn format_time(seconds: f64) -> String {
    let m = (seconds / 60.0) as u32;
    let s = (seconds % 60.0) as u32;
    format!("{}:{:02}", m, s)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(DiscordState {
            client: Mutex::new(None),
        })
        .invoke_handler(tauri::generate_handler![update_presence, clear_presence])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
