# NO TOMORROW'S

Game survival zombie 3D **first-person** original terinspirasi mekanik
Project Zomboid. Kota Amerika luas (~1,6 km) dengan distrik berbeda
(pusat kota, civic, industri, perumahan, pinggiran peternakan/hutan),
low-poly dengan pencahayaan realistis, solo offline.
Online dengan server sendiri (Termux) direncanakan untuk fase berikutnya.

Sehari penuh di game = 48 menit nyata (1 jam game = 2 menit nyata).

## v1.9
- Kategori pertama katalog item: 60 makanan & bahan pangan (buah,
  sayur, bahan pokok, kaleng, susu, daging/ikan, camilan) dengan data
  berat/kelangkaan/gizi/kesegaran, loot per container, makan mentah
  berisiko sakit, makanan basi berkurang manfaatnya.
- Model Blender 29 keluarga bentuk makanan (warna per item), item
  yang dibuang tampil sebagai model 3D dan bisa diambil lagi.
- Tangan first-person diperkecil ke skala manusia dan pose kosong
  rendah santai; awan dinaikkan/dijauhkan dan dihaluskan.

## v1.8
- Posisi telapak tangan kanan diperbaiki: telapak di belakang gagang,
  jari melingkar ke depan, ibu jari di sisi seberang (kapak & pistol).
- SFX CC0 masuk game: 110 file OGG (erangan zombie posisi dekat/jauh,
  langkah per permukaan, pintu, geledah, senjata, ambience
  siang/malam/hujan, UI, mobil, detak jantung) tertanam sebagai
  sfx-data.js. Lisensi per file di assets-src/sfx/LICENSES.md
  (semua CC0 1.0 dari OpenGameArt).

## v1.5
- Zombie hidup lagi dengan model Blender bertekstur vertex-color
  (rig + animasi Walk/Attack, varian warna antar zombie), menggantikan
  model kotak lama. GLB dioptimasi 420 KB -> 226 KB dan tertanam
  sebagai zombie-data.js agar aman dimuat di WebView offline.
- Perbaikan instalasi: resources.arsc kini disimpan tanpa kompresi
  (v1.4 terkompresi sehingga ditolak Android 11+).

## v1.4
- Awan low-poly dua lapisan (cerah + mendung) yang bergerak tertiup
  angin, berganti warna mengikuti waktu dan cuaca, sangat ringan
  (2 draw call, tanpa bayangan awan).

## v1.3
- Peta dipegang seperti map kertas di tangan (bawah-tengah layar,
  perspektif ringan): pemain tetap bisa berjalan dan menoleh, penanda
  bergerak live, zoom +/- di tepi kertas. Minimap lingkaran dihilangkan
  agar tidak dobel.
- Tas dirombak jadi ransel field-kit: kantong berjahitan, kategori
  Semua/Makanan/Medis/Alat/Senjata/Bahan, beban terbaca, status badan.
- Menu craft dihilangkan (didesain ulang nanti). Jam HUD cukup HH:MM.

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
