use std::path::PathBuf;
use std::process::Stdio;
use std::sync::Arc;
use tauri::State;
use tokio::io::AsyncWriteExt;
use tokio::process::{Child, Command};
use tokio::sync::Mutex;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct DevServerState {
    child: Arc<Mutex<Option<Child>>>,
}

fn resolve_scribe_bin() -> Result<PathBuf, String> {
    let exe_name = if cfg!(windows) { "scribe.exe" } else { "scribe" };

    if let Ok(env_bin) = std::env::var("SCRIBE_BIN") {
        let p = PathBuf::from(env_bin);
        if p.exists() {
            return Ok(p);
        }
    }

    if let Ok(cur) = std::env::current_exe() {
        if let Some(dir) = cur.parent() {
            let candidates = [
                dir.join(exe_name),
                dir.join("bin").join(exe_name),
                dir.join("resources").join("bin").join(exe_name),
                dir.join("..").join("Resources").join("bin").join(exe_name),
                dir.join("..").join("lib").join("Scribe").join("bin").join(exe_name),
                dir.join("..").join("..").join("..").join("..").join("bin").join(exe_name),
                dir.join("..").join("..").join("..").join("..").join("..").join("bin").join(exe_name),
            ];
            for c in candidates {
                if c.exists() {
                    return Ok(c);
                }
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        let candidates = [
            cwd.join("bin").join(exe_name),
            cwd.join("..").join("..").join("bin").join(exe_name),
            cwd.join("..").join("..").join("..").join("bin").join(exe_name),
        ];
        for c in candidates {
            if c.exists() {
                return Ok(c);
            }
        }
    }

    Ok(PathBuf::from(exe_name))
}

fn resolve_profiles_dir() -> Option<PathBuf> {
    if let Ok(cur) = std::env::current_exe() {
        if let Some(dir) = cur.parent() {
            let candidates = [
                dir.join("profiles"),
                dir.join("resources").join("profiles"),
                dir.join("..").join("Resources").join("profiles"),
                dir.join("..").join("..").join("..").join("..").join("profiles"),
            ];
            for c in candidates {
                if c.is_dir() {
                    return Some(c);
                }
            }
        }
    }
    if let Ok(cwd) = std::env::current_dir() {
        let candidates = [
            cwd.join("profiles"),
            cwd.join("..").join("..").join("profiles"),
            cwd.join("..").join("..").join("..").join("profiles"),
        ];
        for c in candidates {
            if c.is_dir() {
                return Some(c);
            }
        }
    }
    None
}

async fn run_cli(args: &[String], stdin_data: Option<&str>) -> Result<String, String> {
    let bin = resolve_scribe_bin()?;
    let mut cmd = Command::new(&bin);
    cmd.args(args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());

    if stdin_data.is_some() {
        cmd.stdin(Stdio::piped());
    } else {
        cmd.stdin(Stdio::null());
    }

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Failed to launch scribe ({}): {}", bin.display(), e))?;

    if let Some(input) = stdin_data {
        if let Some(mut stdin) = child.stdin.take() {
            stdin
                .write_all(input.as_bytes())
                .await
                .map_err(|e| format!("Failed writing stdin to scribe: {}", e))?;
        }
    }

    let output = child
        .wait_with_output()
        .await
        .map_err(|e| format!("Failed waiting on scribe: {}", e))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        let detail = if !stderr.is_empty() { stderr } else { stdout };
        return Err(format!("scribe failed: {}", detail));
    }

    String::from_utf8(output.stdout).map_err(|e| format!("Invalid UTF-8 from scribe: {}", e))
}

async fn run_cli_json(args: &[String], stdin_data: Option<&str>) -> Result<serde_json::Value, String> {
    let out = run_cli(args, stdin_data).await?;
    serde_json::from_str(&out).map_err(|e| format!("Invalid JSON from scribe: {} (raw: {})", e, out))
}

#[tauri::command]
async fn setup_check_tools() -> Result<serde_json::Value, String> {
    run_cli_json(&["doctor".into(), "--json".into()], None).await
}

#[tauri::command]
async fn setup_get_tool_path(cmd: String) -> Result<String, String> {
    let val = run_cli_json(&["tool-path".into(), cmd, "--json".into()], None).await?;
    Ok(val
        .get("path")
        .and_then(|v| v.as_str())
        .unwrap_or("Not found in PATH")
        .to_string())
}

#[tauri::command]
async fn setup_install_tool(id: String) -> Result<serde_json::Value, String> {
    run_cli_json(&["install-tool".into(), id, "--json".into()], None).await
}

#[tauri::command]
async fn setup_sample_repo() -> Result<String, String> {
    let val = run_cli_json(&["sample".into(), "--json".into()], None).await?;
    val.get("path")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| "Sample path missing".to_string())
}

#[tauri::command]
async fn repo_list_profiles() -> Result<serde_json::Value, String> {
    let mut args = vec!["profiles".to_string()];
    if let Some(dir) = resolve_profiles_dir() {
        args.push("--dir".to_string());
        args.push(dir.to_string_lossy().to_string());
    }
    args.push("--json".to_string());
    run_cli_json(&args, None).await
}

#[tauri::command]
async fn repo_parse(url: String) -> Result<serde_json::Value, String> {
    run_cli_json(&["parse-url".into(), url, "--json".into()], None).await
}

#[tauri::command]
async fn repo_clone(url: String, dir: Option<String>) -> Result<serde_json::Value, String> {
    let mut args = vec!["clone".to_string(), url];
    if let Some(into_dir) = dir {
        if !into_dir.trim().is_empty() {
            args.push("--into".to_string());
            args.push(into_dir);
        }
    }
    args.push("--json".to_string());
    run_cli_json(&args, None).await
}

#[tauri::command]
async fn repo_status(dir: String) -> Result<serde_json::Value, String> {
    run_cli_json(&["status".into(), dir, "--json".into()], None).await
}

#[tauri::command]
async fn repo_publish(dir: String, message: String) -> Result<serde_json::Value, String> {
    run_cli_json(
        &[
            "publish".into(),
            dir,
            "--message".into(),
            message,
            "--json".into(),
        ],
        None,
    )
    .await
}

#[tauri::command]
async fn repo_check_auth(provider_id: String) -> Result<serde_json::Value, String> {
    run_cli_json(&["auth".into(), "check".into(), provider_id, "--json".into()], None).await
}

#[tauri::command]
async fn repo_logout(provider_id: String) -> Result<bool, String> {
    let val = run_cli_json(&["auth".into(), "logout".into(), provider_id, "--json".into()], None).await?;
    Ok(val.get("success").and_then(|v| v.as_bool()).unwrap_or(false))
}

#[tauri::command]
async fn setup_auth_login(provider_id: String) -> Result<bool, String> {
    let val = run_cli_json(&["auth".into(), "login".into(), provider_id, "--json".into()], None).await?;
    Ok(val.get("started").and_then(|v| v.as_bool()).unwrap_or(false))
}

#[tauri::command]
async fn ssg_detect(dir: String) -> Result<serde_json::Value, String> {
    run_cli_json(&["detect".into(), dir, "--json".into()], None).await
}

#[tauri::command]
async fn fs_tree(dir: String, roots: Vec<String>) -> Result<serde_json::Value, String> {
    let mut args = vec!["tree".to_string(), dir];
    if !roots.is_empty() {
        args.push("--roots".to_string());
        args.push(roots.join(","));
    }
    args.push("--json".to_string());
    run_cli_json(&args, None).await
}

#[tauri::command]
async fn fs_read_file(dir: String, rel_path: String) -> Result<String, String> {
    let val = run_cli_json(&["read".into(), dir, rel_path, "--json".into()], None).await?;
    val.get("content")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| "Missing file content".to_string())
}

#[tauri::command]
async fn fs_write_file(dir: String, rel_path: String, content: String) -> Result<bool, String> {
    let val = run_cli_json(&["write".into(), dir, rel_path, "--json".into()], Some(&content)).await?;
    Ok(val.get("success").and_then(|v| v.as_bool()).unwrap_or(false))
}

#[tauri::command]
async fn preview_render(
    content: String,
    format: String,
    theme: String,
) -> Result<serde_json::Value, String> {
    run_cli_json(
        &[
            "preview".into(),
            "--stdin".into(),
            "--format".into(),
            format,
            "--theme".into(),
            theme,
            "--json".into(),
        ],
        Some(&content),
    )
    .await
}

#[tauri::command]
async fn dev_start(
    dir: String,
    ssg_type: String,
    state: State<'_, DevServerState>,
) -> Result<serde_json::Value, String> {
    // Stop any previous dev server
    {
        let mut guard = state.child.lock().await;
        if let Some(mut existing) = guard.take() {
            let _ = existing.kill().await;
        }
    }

    let (program, args, url): (&str, Vec<&str>, &str) = match ssg_type.as_str() {
        "Hugo" => ("hugo", vec!["server", "--port", "1313"], "http://localhost:1313"),
        "MkDocs" => ("mkdocs", vec!["serve", "-a", "127.0.0.1:8000"], "http://127.0.0.1:8000"),
        "Jekyll" => ("bundle", vec!["exec", "jekyll", "serve", "--port", "4000"], "http://localhost:4000"),
        "Astro" | "Starlight" => ("pnpm", vec!["dev", "--port", "4321"], "http://localhost:4321"),
        "VitePress" | "Docusaurus" | "Next.js" => ("pnpm", vec!["dev"], "http://localhost:3000"),
        _ => {
            return Ok(serde_json::json!({ "url": null, "mode": "native" }));
        }
    };

    let mut cmd = Command::new(program);
    cmd.args(args)
        .current_dir(&dir)
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(windows)]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    match cmd.spawn() {
        Ok(child) => {
            let mut guard = state.child.lock().await;
            *guard = Some(child);
            Ok(serde_json::json!({ "url": url, "mode": "devserver" }))
        }
        Err(_) => Ok(serde_json::json!({ "url": null, "mode": "native" })),
    }
}

#[tauri::command]
async fn dev_stop(state: State<'_, DevServerState>) -> Result<bool, String> {
    let mut guard = state.child.lock().await;
    if let Some(mut existing) = guard.take() {
        let _ = existing.kill().await;
    }
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let dev_state = DevServerState {
        child: Arc::new(Mutex::new(None)),
    };

    tauri::Builder::default()
        .manage(dev_state)
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            app_essentials::tauri_commands::setup_app_essentials(
                app.handle(),
                app_essentials::AppEssentialsConfig {
                    app_id: "scribe".to_string(),
                    app_name: "Scribe".to_string(),
                    version: env!("CARGO_PKG_VERSION").to_string(),
                    build_id: option_env!("SCRIBE_BUILD_ID").map(str::to_string),
                    commit_sha: option_env!("SCRIBE_COMMIT_SHA").map(str::to_string),
                    repo_slug: "Desktop-Tooling/scribe".to_string(),
                    feed_url: None,
                    toolkit: "Tauri v2 / SolidJS".to_string(),
                    winget_id: Some("DesktopTooling.Scribe".to_string()),
                    ms_store_url: None,
                    homebrew_cask: None,
                    logs_dir: None,
                    config_dir: None,
                    data_dir: None,
                    executable_path: None,
                    daemon_status_provider: None,
                    extra_fields_provider: None,
                    on_before_apply_update: None,
                    on_request_quit: None,
                    quiet_installer_args: vec![],
                    relaunch_after_install: true,
                },
            );
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            setup_check_tools,
            setup_get_tool_path,
            setup_install_tool,
            setup_sample_repo,
            setup_auth_login,
            repo_list_profiles,
            repo_parse,
            repo_clone,
            repo_status,
            repo_publish,
            repo_check_auth,
            repo_logout,
            ssg_detect,
            fs_tree,
            fs_read_file,
            fs_write_file,
            preview_render,
            dev_start,
            dev_stop,
            app_essentials::tauri_commands::app_essentials_get_snapshot,
            app_essentials::tauri_commands::app_essentials_check_for_updates,
            app_essentials::tauri_commands::app_essentials_install_update,
            app_essentials::tauri_commands::app_essentials_set_auto_check,
            app_essentials::tauri_commands::app_essentials_set_verbose_logging,
            app_essentials::tauri_commands::app_essentials_copy_debug_info,
            app_essentials::tauri_commands::app_essentials_export_debug_dump,
            app_essentials::tauri_commands::app_essentials_open_log_file,
            app_essentials::tauri_commands::app_essentials_open_logs_folder,
            app_essentials::tauri_commands::app_essentials_read_log_tail,
            app_essentials::tauri_commands::app_essentials_log_client_event
        ])
        .run(tauri::generate_context!())
        .expect("error while running Scribe desktop application");
}
