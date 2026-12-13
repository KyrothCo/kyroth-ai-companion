use std::env;
use std::fs;
use std::path::{Component, Path, PathBuf};

use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudioLayout {
    pub root: String,
    pub model_file: String,
    pub model_files: Vec<String>,
    pub animation_files: Vec<String>,
}

pub fn find_studio_root(start: &Path) -> Option<PathBuf> {
    if let Ok(from_env) = env::var("SYLVIA_ROOT") {
        let path = PathBuf::from(from_env);
        if is_studio_root(&path) {
            return Some(path);
        }
    }
    let mut current = Some(start);
    while let Some(dir) = current {
        if is_studio_root(dir) {
            return Some(dir.to_path_buf());
        }
        current = dir.parent();
    }
    None
}

pub fn is_studio_root(dir: &Path) -> bool {
    dir.join("wardrobe.json").is_file() && dir.join("model").join("Sylvia.vrm").is_file()
}

pub fn list_animation_files(root: &Path) -> Vec<String> {
    let dir = root.join("animations");
    let mut names = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return names;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.to_ascii_lowercase().ends_with(".vrma") {
            names.push(name);
        }
    }
    names.sort();
    names
}

pub fn list_model_files(root: &Path) -> Vec<String> {
    let dir = root.join("model");
    let mut names = Vec::new();
    let Ok(entries) = fs::read_dir(dir) else {
        return names;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file()
            && path
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("vrm"))
        {
            if let Some(name) = path.file_name() {
                names.push(name.to_string_lossy().to_string());
            }
        }
    }
    names.sort();
    names
}

pub fn layout_for(root: &Path) -> StudioLayout {
    StudioLayout {
        root: root.to_string_lossy().to_string(),
        model_file: "Sylvia.vrm".into(),
        model_files: list_model_files(root),
        animation_files: list_animation_files(root),
    }
}

pub fn resolve_asset(root: &Path, rel: &str) -> Result<PathBuf, String> {
    let rel = rel.trim_start_matches(['/', '\\']);
    if rel.is_empty() {
        return Err("empty path".into());
    }
    let mut clean = PathBuf::new();
    for part in Path::new(rel).components() {
        match part {
            Component::Normal(seg) => clean.push(seg),
            Component::CurDir => {}
            _ => return Err("path escapes studio root".into()),
        }
    }
    let full = root.join(&clean);
    if !full.starts_with(root) {
        return Err("path escapes studio root".into());
    }
    if !full.is_file() {
        return Err(format!("missing {}", clean.display()));
    }
    Ok(full)
}

pub fn content_type(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|ext| ext.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "json" => "application/json",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "vrm" | "vrma" | "glb" => "model/gltf-binary",
        _ => "application/octet-stream",
    }
}
