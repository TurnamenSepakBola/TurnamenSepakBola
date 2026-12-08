# Tournament Management System (TMS) v2

Aplikasi starter administrasi turnamen sepak bola: multi-event, multi-kategori, tiga format kompetisi, dan microsite publik.

## Fitur pada versi ini
- Banyak turnamen dalam satu workspace (buat event, pilih event aktif).
- Kategori bebas: kelompok usia, senior, putri, atau kategori buatan panitia.
- Format per kategori: grup + gugur, setengah kompetisi (round robin), atau sistem gugur.
- Data tim per kategori, official, kontak internal, status pembayaran.
- Struktur grup dan undian acak per kategori.
- Generator fixture round robin per grup/kategori dan penjadwalan lapangan.
- Input skor dan status pertandingan.
- Klasemen otomatis per grup dengan poin, gol, dan selisih gol.
- Laporan ringkas peserta, pembayaran, dan hasil; siap cetak / Save as PDF.
- Halaman publik dengan URL `?public=slug`, menampilkan jadwal/hasil, klasemen, dan daftar tim tanpa login.
- Mode Demo menyimpan data pada localStorage browser.

## Struktur
- `index.html`: aplikasi admin dan public microsite
- `styles.css`: antarmuka responsif
- `app.js`: logika frontend
- `supabase/schema.sql`: skema Supabase v2
- `README.md`: panduan

## Menjalankan
1. Ekstrak ZIP.
2. Buka folder di VS Code dan jalankan `index.html` melalui Live Server.
3. Mode Demo langsung aktif. Data tersimpan di browser yang sama.

## GitHub Pages
1. Buat repository baru di GitHub.
2. Upload seluruh isi folder, pastikan `index.html` berada di root.
3. Settings → Pages → Deploy from a branch → `main` → `/ (root)`.
4. Simpan dan tunggu URL Pages aktif.

## Supabase
1. Buat project di https://supabase.com.
2. SQL Editor → jalankan seluruh `supabase/schema.sql`.
3. Project Settings → API, salin Project URL dan anon/publishable key.
4. Konfigurasi Project URL dan publishable key sudah diisi pada `app.js` sesuai kredensial yang diberikan.
5. Jalankan ulang seluruh `supabase/schema.sql` di SQL Editor (termasuk tabel `tms_workspaces` dan `tms_public_pages`).
6. Deploy ulang GitHub Pages.
7. Buat akun admin melalui tombol **Koneksi Supabase** → **Daftar akun**, lalu masuk. Jika konfirmasi email Supabase aktif, verifikasi email terlebih dahulu.
8. Setelah login, workspace tersimpan ke tabel `tms_workspaces`. Halaman publik mengambil proyeksi data aman dari `tms_public_pages` berdasarkan slug.

**Penting:** jangan pernah memasukkan `service_role` key ke browser atau repository. Gunakan anon/publishable key dan RLS.

## Keamanan halaman publik
SQL mengizinkan pengunjung anonim membaca turnamen yang `is_public=true`, kategori, grup, nama tim, dan pertandingan. Data pemain pribadi dan pembayaran tidak diberi akses baca anonim. Jangan letakkan nomor telepon, tanggal lahir, nomor identitas, atau dokumen pribadi di tampilan publik.

## Status integrasi cloud
- Login/registrasi menggunakan Supabase Auth.
- Setelah login, data workspace admin dimuat dari/ disimpan ke `tms_workspaces` (satu workspace per akun).
- Halaman publik `?public=slug` mengambil data dari `tms_public_pages`.
- `tms_public_pages` hanya menyimpan proyeksi publik: nama turnamen, kategori, nama tim, grup, jadwal dan hasil. Kontak official, data pemain, dan pembayaran tidak dimasukkan ke proyeksi.
- Mode Demo tetap menggunakan localStorage jika belum login.
- RLS membatasi workspace ke pemilik akun dan mengizinkan pengunjung membaca halaman yang dipublikasikan.
- Simpan cloud berlangsung setelah tindakan perubahan data saat sesi admin sudah login. Saat login pertama, data demo lokal akan diunggah jika workspace cloud akun tersebut belum ada; jika sudah ada, data cloud menjadi sumber utama.

## Catatan generator
- Round robin menghasilkan setiap pasangan satu kali.
- Sistem gugur membuat pasangan babak pertama dari daftar tim sesuai urutan input. Penempatan bye/bracket seimbang dan advancing otomatis belum termasuk.
- Grup + gugur menghasilkan jadwal penyisihan; semifinal/final perlu dibuat setelah klasemen final tersedia.
- Penjadwalan dasar membagi slot ke lapangan secara bergiliran. Belum ada engine untuk menghindari benturan tim jika satu tim bermain berurutan pada waktu bersamaan di lapangan berbeda. Panitia wajib memeriksa jadwal sebelum dipublikasikan.

## Checklist sebelum turnamen resmi
- Hubungkan CRUD semua modul ke Supabase.
- Buat proses registrasi online tim/pemain dan verifikasi dokumen.
- Tambahkan role admin, operator skor, bendahara, dan viewer.
- Tambahkan pembayaran dan unggah bukti dengan Supabase Storage.
- Implementasikan bracket dinamis dan validasi benturan jadwal.
- Tambahkan ekspor Excel/PDF, audit log, backup, dan uji RLS.


## Perbaikan v3.1 — Formulir Data Tim
- Tambah/Edit tim menggunakan formulir modal, bukan prompt browser.
- Kategori dipilih berdasarkan nama pada dropdown.
- ID kategori dihubungkan otomatis saat menyimpan.
- Jika belum ada kategori, formulir memberi arahan untuk membuat kategori terlebih dahulu.
- Menu **Kategori Peserta** ditampilkan di navigasi agar panitia dapat membuat kategori sebelum mendaftarkan tim.\n
## Perbaikan v3.2 — Formulir Tim di Halaman
- Formulir tambah/edit tim sekarang tampil langsung di halaman Data Tim.
- Tidak menggunakan popup/modal untuk input data tim.
- Tombol Edit mengisi formulir pada halaman yang sama.
- Tombol Formulir tim baru mengarahkan panitia ke formulir.

## Perbaikan v3.3 — Semua input kategori di halaman
- Tambah dan edit kategori menggunakan formulir inline pada halaman Kategori Peserta.
- Nama kategori, keterangan usia/kelas, batas jumlah tim, dan format kompetisi diisi dalam satu formulir.
- Tidak ada prompt browser untuk tambah/edit kategori.


## Perbaikan antarmuka v3.4
- Mencegah overflow horizontal pada halaman dan panel klasemen.
- Form pembuatan turnamen, pertandingan manual, dan input skor ditampilkan langsung di halaman.
- Mengganti konfirmasi hapus dengan konfirmasi inline.
- Menghapus pemanggilan JavaScript `prompt()`, `confirm()`, dan `alert()`.


## Pembaruan fitur
- Tombol **Hapus** tersedia pada setiap kartu turnamen, dengan konfirmasi sebelum seluruh data turnamen terkait dihapus.
- Logo header dapat diunggah dari bagian kanan header (PNG/JPG, maksimal 2 MB), diganti, atau dihapus. Logo tersimpan pada browser dan ikut disinkronkan ke workspace Supabase serta halaman publik.
