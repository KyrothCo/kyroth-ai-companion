# MCP server

`viewer/mcp/sylvia-mcp.mjs` exposes the running renderer to an MCP client over stdio.
It launches headless Chrome, opens the Vite app and calls the dev-only `window.sylvia`
handle (`viewer/src/debugHandle.ts`). No new dependencies: `puppeteer-core` is already a
dev dependency.

## Prerequisites

- `cd viewer && npm run dev` (default `http://127.0.0.1:3000/`)
- Chrome or Edge installed, or `CHROME_PATH` set

`SYLVIA_APP` overrides the URL; `SYLVIA_TIMEOUT` overrides the 300 s tool timeout.

## Register

OpenCode (`opencode.json`):

```json
{
  "mcp": {
    "sylvia": {
      "type": "local",
      "command": ["node", "E:/kyroth/sylvia/viewer/mcp/sylvia-mcp.mjs"],
      "enabled": true
    }
  }
}
```

Claude Desktop / generic stdio config:

```json
{
  "mcpServers": {
    "sylvia": {
      "command": "node",
      "args": ["E:/kyroth/sylvia/viewer/mcp/sylvia-mcp.mjs"]
    }
  }
}
```

Manual run: `cd viewer && npm run mcp`.

## Tools

| Tool | Arguments | Returns |
| --- | --- | --- |
| `sylvia_status` | — | ready, paused, clip, material count, hidden count, outfit |
| `sylvia_screenshot` | `width?`, `height?` | PNG image content + size note |
| `sylvia_list_materials` | — | `[{ name, material, visible, imageIndex }]` |
| `sylvia_set_visible` | `materials`, `visible` | which bases were changed |
| `sylvia_list_animations` | — | clip file names |
| `sylvia_play_animation` | `clip` | `{ playing }` |
| `sylvia_pause` | `paused` | paused state |
| `sylvia_ascii` | `enabled?`, `cell?`, `color?`, `edges?`, `edge?`, `exposure?`, `ramp?`, `invert?`, `tall?`, `dither?`, `crt?`, `vignette?` | ASCII state + controls |
| `sylvia_look` | `preset?` (`anime`/`neutral`/`film`/`flat`) | grade state |
| `sylvia_camera` | `preset?` (`full`/`front`/`three-quarter`/`bust`/`face`) | camera position/target |
| `sylvia_output` | `mode?` (`off`/`ascii`/`halftone`/`palette`/`glyph`) | which pass is active |
| `sylvia_light` | `rig?`, `target?`, `azimuth?`, `elevation?`, `key?`, `fill?`, `rim?`, `warmth?` | rig + aimed light angles |
| `sylvia_expression` | `name?`, `weight?` (0–1), `durationMs?`, `release?` | expression state; omit `name` to list all with weights |

`http(s)`/`data:` URL. `sylvia_set_visible` takes material names (with or without
`(Instance)`) or texture image indexes.

## Notes

- One browser page per server; calls are serialized because they share it.
- The first call boots the model (tens of seconds in headless SwiftShader).
- `window.sylvia` exists only in a dev build, so the server cannot drive `dist/`.
- The server writes JSON-RPC on stdout and nothing else; logs belong on stderr.
