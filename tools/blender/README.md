# Integrasi Blender + Blender MCP (Gratis & Open-Source)

Frontend `apps/web` sudah mendukung pemuatan model 3D langsung hasil ekspor **Blender** (`apps/web/public/models/virtual_office.glb`) secara otomatis melalui `BlenderOfficeModel.tsx`, lengkap dengan raycasting klik interaktif (`QA_Computer`, `Room_Planning`..`Room_Distribution`) dan sinkronisasi 12 agen live via WebSocket.

---

## Langkah 1 — Install Blender (Gratis / Open-Source)

Jalankan di PowerShell:
```powershell
winget install BlenderFoundation.Blender
```
*(atau unduh dari https://www.blender.org/download/)*

---

## Langkah 2 — Hubungkan Blender ke Antigravity via MCP (`ahujasid/mcp-for-blender`)

1. Unduh addon `addon.py` dari repositori resmi:
   https://github.com/ahujasid/blender-mcp *(lisensi GPLv3, gratis, 100% lokal di port `9876`)*.
2. Buka **Blender -> Edit -> Preferences -> Add-ons -> Install from Disk**, pilih `addon.py`, lalu aktifkan **Interface: Blender MCP**.
3. Di sidebar viewport Blender (tekan `N` -> tab **BlenderMCP**), klik **Connect to MCP server** (port `9876`).
4. Salin isi [mcp_config.blender.json](./mcp_config.blender.json) ke file konfigurasi MCP Antigravity global:
   ```text
   C:\Users\ASUS\.gemini\config\mcp_config.json
   ```
5. Reload / buka sesi Antigravity — tool MCP Blender akan langsung aktif dan agent bisa memodelkan, mengedit pencahayaan, furniture, dan mengekspor kantor 3D langsung di dalam Blender!

---

## Langkah 3 — Generate & Export Model 3D Kantor ke Web

- **Cara A (Otomatis 1-Klik via CLI Blender)**:
  Jalankan:
  ```powershell
  tools\blender\EXPORT_BLENDER_OFFICE.bat
  ```
- **Cara B (Via Blender MCP langsung di sesi chat)**:
  Minta agent menjalankan `tools/blender/generate_virtual_office.py` lewat Blender MCP atau mengedit scene secara interaktif, lalu ekspor GLB ke:
  ```text
  apps/web/public/models/virtual_office.glb
  ```
- Refresh `http://127.0.0.1:5173/` — frontend otomatis mendeteksi `virtual_office.glb` dan menggunakannya menggantikan scene prosedural bawaan!
