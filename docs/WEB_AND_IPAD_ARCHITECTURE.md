# TaskMatrix WBT — Dual Desktop (Electron) & Web / iPadOS PWA Architecture

This repository supports both the **Windows/Linux Electron desktop app** (`electron-vite` + `electron-builder`) and a **browser-accessible Web App & iPadOS Safari PWA** sharing the exact same React + Redux Toolkit + Tailwind CSS frontend, REST APIs, and Socket.IO client.

---

## 1. Shared vs. Platform-Specific Architecture

### Core Runtime Abstraction (`src/renderer/src/platform/`)
Runtime detection in [`src/renderer/src/platform/index.js`](../src/renderer/src/platform/index.js) checks `Boolean(window.api || window.electronAPI || window.electron)` once at startup and selects either:
* **`electronAdapter.js`** — Delegates directly to Electron preload bridges (`window.api`, `window.electronAPI`).
* **`webAdapter.js`** — Provides browser & iPadOS Safari-safe implementations with zero Node.js or Electron imports.

| Capability | Electron Desktop (`electronAdapter`) | Web / iPadOS PWA (`webAdapter`) |
| :--- | :--- | :--- |
| **Platform Flags** | `isElectron: true`, `isWeb: false` | `isElectron: false`, `isWeb: true`, `isIOS` runtime detection |
| **Notifications** | Native OS notifications via `show-notification` IPC (+ toast on Linux) | Web `Notification` API (when granted & supported) + in-app Toastify fallback |
| **File Preview (`files.open`)** | Opens Blob URL in external/new window | Pre-opens a blank tab synchronously (`preOpenWindow()`) before async `fetch` so iPadOS Safari does not block popups; revokes Blob URLs after `60s` |
| **File Download (`files.save`)** | `<a download>` Blob anchor with `60s` deferred revoke | `<a download>` Blob anchor with `60s` deferred revoke for iPadOS Safari compatibility |
| **Invoice PDF Export** | Hidden Electron `BrowserWindow.printToPDF` (`export-invoice-pdf` IPC) | Client-side `jsPDF` + `html2canvas` Blob save (`platform.files.save`) |
| **Floating Task Timer** | Frameless always-on-top child window (`src/main/timerWidget.js`) | Draggable/collapsible in-app floating pill (`WebFloatingTimer.jsx`) |
| **System Lock Auto-Pause** | Electron `powerMonitor` (`lock-screen` / `suspend`) IPC | Graceful no-op |
| **Auto-Updater (`AppUpdateCenter`)** | `electron-updater` IPC (`updates:*`) | Hidden (`null`) in browser mode |
| **OS Username Autofill** | `get-os-user` IPC | Returns `""` (no-op) |
| **Auth Session Storage** | `sessionStorage` only | `sessionStorage` mirrored to `localStorage` via `authSession.js` and hydrated on startup so iPadOS PWAs survive background suspension |

---

## 2. Build, Dev, & Preview Commands

### Desktop (Electron — unchanged)
* **Dev:** `npm run dev`
* **Build:** `npm run build` (outputs to `out/`)
* **Package Unpacked:** `npm run build:unpack`
* **Windows Installer:** `npm run build:win`
* **Linux `.deb` / `AppImage`:** `npm run build:linux`

### Web & iPadOS PWA
* **Dev Server:** `npm run dev:web` (runs Vite on `0.0.0.0` using `vite.web.config.js` with `/v1` and `/socket.io` dev proxies)
* **Production Build:** `npm run build:web` (outputs static bundle to `dist-web/`, excluded from `electron-builder.yml`)
* **Local Production Preview:** `npm run preview:web` (serves `dist-web/` on `http://0.0.0.0:4173`)

### Environment Variables (`.env` at repository root)
* `VITE_BASE_URL` — Backend REST base URL ending in `/v1/` (e.g., `https://project-station.whiteboardtec.com:5160/v1/`).
* `VITE_SOCKET_URL` — Backend Socket.IO origin (e.g., `https://project-station.whiteboardtec.com:5160`).

---

## 3. Backend CORS, HTTPS, & Reverse-Proxy Deployment Requirements

In Electron, [src/main/index.js](../src/main/index.js) injects permissive CORS headers locally for desktop requests. In browser/iPadOS mode, requests originate directly from the web host origin and require backend/proxy support:

1. **HTTPS Required for iPadOS PWA:**
   * Safari requires HTTPS to register the Service Worker (`sw.js`) and enable Web Notifications in standalone mode.
2. **Backend CORS & Socket.IO Origins:**
   * Allow your web origin (e.g., `https://app.whiteboardtec.com`) in Express/NestJS CORS and Socket.IO `cors.origin`.
   * Allow `Authorization` and `Content-Type` headers, plus `GET, POST, PUT, PATCH, DELETE, OPTIONS` methods.
3. **Sample Nginx Reverse-Proxy Config:**
   ```nginx
   server {
       listen 443 ssl http2;
       server_name app.whiteboardtec.com;

       root /var/www/taskmatrix-web; # contents of dist-web/
       index index.html;

       # Static web shell & PWA assets
       location / {
           try_files $uri $uri/ /index.html;
       }

       # Never cache the Service Worker script or manifest aggressively
       location = /sw.js {
           add_header Cache-Control "no-cache, no-store, must-revalidate";
       }

       # Optional same-origin API & Socket.IO proxy (eliminates cross-origin CORS)
       location /v1/ {
           proxy_pass https://project-station.whiteboardtec.com:5160/v1/;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }

       location /socket.io/ {
           proxy_pass https://project-station.whiteboardtec.com:5160/socket.io/;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "upgrade";
           proxy_set_header Host $host;
       }
   }
   ```
   *(Routing uses `createHashRouter`, so `/#/dashboard` and `/#/public/proposals/:token` also work on plain static hosts without special rewrite rules.)*

---

## 4. iPadOS Safari PWA Installation & Responsive Behavior

1. **Install on iPadOS ("Add to Home Screen"):**
   * Open the HTTPS web deployment URL in **Safari on iPadOS**.
   * Tap the **Share** button in the toolbar and choose **Add to Home Screen**.
   * Confirm the app name (**TaskMatrix WBT**) and tap **Add**. Launching from the Home Screen opens in `standalone` mode using `manifest.webmanifest` and `apple-touch-icon-180.png`.
2. **iPadOS Safeguards Built Into CSS & Layout:**
   * `viewport-fit=cover` + `100dvh` (`h-dvh`) prevents Safari's dynamic address bar from clipping modals and footers.
   * Safe-area padding (`env(safe-area-inset-*)`) keeps content clear of rounded corners and home indicators.
   * Form inputs enforce `16px` font size on `@media (pointer: coarse)` so tapping inputs never triggers Safari auto-zoom.
   * `.laptop-fit` CSS `zoom: 0.8` is disabled on `< 1280px` and coarse touch pointers (`zoom: 1`) so touch coordinates remain accurate.
   * Sidebar switches to a touch slide-over drawer below `1024px` (`lg:`) and data tables use horizontal touch scrolling (`touch-pan-x`) with `44×44px` minimum action targets.
   * **Service Worker (`src/renderer/public/sw.js`):** Caches only static shell assets (HTML/JS/CSS/icons) and keeps all `/v1/*`, `/api/*`, and `/socket.io/*` traffic strictly `NetworkOnly`.
