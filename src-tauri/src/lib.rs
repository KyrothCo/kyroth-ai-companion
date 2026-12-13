mod studio;

use std::path::PathBuf;

use tauri::Manager;

pub use studio::{
    content_type, find_studio_root, is_studio_root, layout_for, list_animation_files,
    list_model_files, resolve_asset, StudioLayout,
};

fn candidate_starts(app: &tauri::AppHandle) -> Vec<PathBuf> {
    let mut starts = Vec::new();
    if let Ok(resource) = app.path().resource_dir() {
        starts.push(resource);
    }
    if let Ok(cwd) = std::env::current_dir() {
        starts.push(cwd);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            starts.push(dir.to_path_buf());
        }
    }
    starts
}

pub fn studio_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    for start in candidate_starts(app) {
        if let Some(root) = find_studio_root(&start) {
            return Ok(root);
        }
    }
    Err("Sylvia studio root not found (wardrobe.json + model/Sylvia.vrm)".into())
}

#[tauri::command]
fn studio_layout(app: tauri::AppHandle) -> Result<StudioLayout, String> {
    let root = studio_root(&app)?;
    Ok(layout_for(&root))
}

fn scheme_response(status: u16, content_type: &str, body: Vec<u8>) -> tauri::http::Response<Vec<u8>> {
    tauri::http::Response::builder()
        .status(status)
        .header("Content-Type", content_type)
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
        .body(body)
        .unwrap_or_else(|_| {
            tauri::http::Response::builder()
                .status(500)
                .body(Vec::new())
                .expect("response")
        })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![studio_layout])
        .register_uri_scheme_protocol("sylvia", |ctx, request| {
            if request.method() == "OPTIONS" {
                return scheme_response(204, "text/plain", Vec::new());
            }
            let root = match studio_root(ctx.app_handle()) {
                Ok(root) => root,
                Err(err) => return scheme_response(404, "text/plain", err.into_bytes()),
            };
            let rel = request.uri().path();
            match resolve_asset(&root, rel) {
                Ok(path) => {
                    let kind = content_type(&path);
                    match std::fs::read(&path) {
                        Ok(bytes) => scheme_response(200, kind, bytes),
                        Err(err) => scheme_response(500, "text/plain", err.to_string().into_bytes()),
                    }
                }
                Err(err) => scheme_response(404, "text/plain", err.into_bytes()),
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Sylvia");
}
