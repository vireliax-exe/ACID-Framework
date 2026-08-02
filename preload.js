const { contextBridge, ipcRenderer } = require("electron");
const path = require("path");
const fs = require("fs");

// Liste blanche des modules autorisés
const ALLOWED_MODULES = ["default", "monstergirl", "characterbuilder", "arcaneforge"];

function safeReadJSON(basePath, file) {
  const fullPath = path.join(basePath, file);

  // Sécurité : empêche de sortir du dossier
  if (!fullPath.startsWith(basePath)) {
    throw new Error("Invalid path access");
  }

  const raw = fs.readFileSync(fullPath, "utf-8");
  return JSON.parse(raw);
}

contextBridge.exposeInMainWorld("acid", {
  loadModule: (moduleName) => {
    if (!ALLOWED_MODULES.includes(moduleName)) {
      throw new Error("Unauthorized module");
    }

    const base = path.join(__dirname, "data", "modules", moduleName);

    const themes = safeReadJSON(base, "themes.json");
    const parts = safeReadJSON(base, "parts.json");
    const morphology = safeReadJSON(base, "morphology.json");
    const skins = safeReadJSON(base, "skins.json");
    const style = safeReadJSON(base, "style.json");

    return { ...themes, ...parts, ...morphology, ...skins, ...style };
  }
});

// ---- API IPC (celle que je t’ai donnée avant) ----

contextBridge.exposeInMainWorld("acidfw", {
  pickOutputFolder: () => ipcRenderer.invoke('acidfw:pick-output-folder'),
  getOutputFolderCount: () => ipcRenderer.invoke('acidfw:get-output-folder-count'),
  clearOutputFolder: () => ipcRenderer.invoke('acidfw:clear-output-folder'),
  pickWatermarkFile: () => ipcRenderer.invoke('acidfw:pick-watermark-file'),
  setOutputFolder: (folderPath) => ipcRenderer.invoke('acidfw:set-output-folder', folderPath),

  onOutputFolderUpdate: (callback) => {
    ipcRenderer.on('acidfw:output-folder-count', (_, data) => callback(data));
  }
});
// ---- APIs Node.js pour les modules iframe (Archive Stamp, etc.) ----

contextBridge.exposeInMainWorld("nodeFs", {
  existsSync:  (p)        => { try { return fs.existsSync(p); } catch { return false; } },
  readdir:     (p)        => {
    try {
      const entries = fs.readdirSync(p, { withFileTypes: true });
      return entries.map(e => ({ name: e.name, isFile: e.isFile(), isDirectory: e.isDirectory() }));
    } catch { return []; }
  },
  mkdir:       (p)        => { try { fs.mkdirSync(p, { recursive: true }); return true; } catch { return false; } },
  readFileB64: (p)        => { try { return fs.readFileSync(p).toString('base64'); } catch { return null; } },
  writeFile:   (p, b64)   => { try { fs.writeFileSync(p, Buffer.from(b64, 'base64')); return true; } catch { return false; } },
  copyFile:    (src, dst) => { try { fs.copyFileSync(src, dst); return true; } catch { return false; } },
});

contextBridge.exposeInMainWorld("nodePath", {
  join:      (...a) => path.join(...a),
  normalize: (p)    => path.normalize(p),
  basename:  (p, e) => e ? path.basename(p, e) : path.basename(p),
  extname:   (p)    => path.extname(p),
  dirname:   (p)    => path.dirname(p),
  relative:  (f, t) => path.relative(f, t),
  resolve:   (...a) => path.resolve(...a),
  sep:       path.sep,
});

contextBridge.exposeInMainWorld("nodeChild", {
  spawnSync: (cmd, args, opts) => {
    try {
      const { spawnSync } = require('child_process');
      const result = spawnSync(cmd, args || [], opts || { encoding: 'utf8' });
      return {
        status:  result.status,
        stdout:  result.stdout  ? String(result.stdout)  : '',
        stderr:  result.stderr  ? String(result.stderr)  : '',
        error:   result.error   ? result.error.message   : null,
      };
    } catch (e) {
      return { status: -1, stdout: '', stderr: '', error: e.message };
    }
  }
});

contextBridge.exposeInMainWorld("nodeUrl", {
  pathToFileURL: (p) => {
    const { pathToFileURL } = require('url');
    return { href: pathToFileURL(p).href };
  },
  fileURLToPath: (u) => {
    const { fileURLToPath } = require('url');
    return fileURLToPath(u);
  },
});
