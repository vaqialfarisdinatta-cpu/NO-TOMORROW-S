# NO TOMORROW'S

Game survival zombie 3D **first-person** original terinspirasi mekanik
Project Zomboid. Kota Amerika luas (~1,6 km) dengan distrik berbeda
(pusat kota, civic, industri, perumahan, pinggiran peternakan/hutan),
low-poly dengan pencahayaan realistis, solo offline.
Online dengan server sendiri (Termux) direncanakan untuk fase berikutnya.

Sehari penuh di game = 48 menit nyata (1 jam game = 2 menit nyata).

## v1.1
- First-person tanpa tangan; senjata saja terlihat melayang rendah.
- UI dirombak: menu ilustrasi (tanpa kota 3D), HUD, tas grid, craft,
  peta jalan bisa geser/zoom.
- Performa preset Rendah jauh lebih ringan: resolusi dinamis mulai 1.0,
  tanpa anti-alias, bayangan hemat, streaming chunk 3x3, frustum
  culling render (simulasi belakang kamera tetap berjalan).
- Input sentuh Pointer Events multitouch yang responsif.

Build: GitHub Actions menjalankan `gradle assembleDebug` (Java 17, Gradle 8.7).
Game berjalan offline di WebView Android dari `app/src/main/assets/www/`.
