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
- Halaman publik menjadi halaman utama (URL root), menampilkan informasi turnamen, jadwal/hasil, klasemen, dan daftar tim tanpa login.
- Panel administrator dipisahkan pada URL `?admin=1` dan wajib login Supabase; tidak ada lagi akses Mode Demo tanpa autentikasi.
- Data kerja sementara disimpan pada localStorage browser; panel administrator tetap membutuhkan autentikasi Supabase.

## Struktur
- `index.html`: aplikasi admin dan public microsite
- `styles.css`: antarmuka responsif
- `app.js`: logika frontend
- `supabase/schema.sql`: skema Supabase v2
- `README.md`: panduan

## Menjalankan
1. Ekstrak ZIP.
2. Deploy melalui hosting web/Live Server dengan koneksi Supabase aktif.
3. Pengunjung membuka URL utama untuk melihat informasi publik. Administrator membuka URL dengan `?admin=1` lalu login.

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
7. Buat akun administrator melalui Supabase Dashboard → Authentication → Users (invite/add user). Registrasi mandiri tidak ditampilkan pada halaman publik.
8. Administrator masuk melalui URL aplikasi ditambah `?admin=1`.
9. Setelah login, workspace tersimpan ke tabel `tms_workspaces`. Halaman publik mengambil proyeksi data aman dari `tms_public_pages`.

**Penting:** jangan pernah memasukkan `service_role` key ke browser atau repository. Gunakan anon/publishable key dan RLS.

## Keamanan halaman publik
SQL mengizinkan pengunjung anonim membaca turnamen yang `is_public=true`, kategori, grup, nama tim, dan pertandingan. Data pemain pribadi dan pembayaran tidak diberi akses baca anonim. Jangan letakkan nomor telepon, tanggal lahir, nomor identitas, atau dokumen pribadi di tampilan publik.

## Status integrasi cloud
- Login/registrasi menggunakan Supabase Auth.
- Setelah login, data workspace admin dimuat dari/ disimpan ke `tms_workspaces` (satu workspace per akun).
- Halaman publik utama mengambil seluruh turnamen terpublikasi dari `tms_public_pages`; tautan `?public=slug` tetap didukung.
- Panel admin hanya terbuka setelah autentikasi Supabase pada `?admin=1`.
- `tms_public_pages` hanya menyimpan proyeksi publik: nama turnamen, kategori, nama tim, grup, jadwal dan hasil. Kontak official, data pemain, dan pembayaran tidak dimasukkan ke proyeksi.
- Panel administrator tanpa login dinonaktifkan agar pengunjung tidak dapat masuk ke panel administrasi.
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


## Status pembayaran tim
Pada menu **Data Tim**, admin dapat menandai pembayaran biaya pendaftaran sebagai **Lunas** atau mengembalikannya menjadi **Belum Lunas**. Waktu penandaan lunas disimpan pada `paid_at`. Ringkasan total tim, lunas, dan belum lunas ditampilkan di atas daftar tim. Perubahan disimpan melalui mekanisme penyimpanan workspace yang sudah tersedia.
\n\n## Turnamen multi-hari\nForm turnamen dan pengaturan sekarang mendukung tanggal mulai dan tanggal selesai. Generator menjadwalkan pertandingan per hari sesuai jam mulai, batas akhir harian, durasi, jeda, jumlah lapangan, dan mengembalikan peringatan bila jadwal melampaui tanggal selesai.\n

## Perbaikan keamanan dan stabilitas
- Akses anonim langsung ke tabel `teams` dicabut karena tabel tersebut memuat nama manager dan nomor telepon. Halaman publik wajib membaca proyeksi tersanitasi `tms_public_pages`.
- Generator jadwal kini menghitung seluruh slot sebelum mengubah data. Jika rentang tanggal, jam operasional, atau jumlah lapangan tidak mencukupi, proses dibatalkan dan jadwal lama dipertahankan.
- Perhitungan slot memperhitungkan durasi pertandingan sehingga pertandingan terakhir tidak melewati batas jam operasional.
- Perubahan status/hasil pertandingan sistem gugur kini menyinkronkan ulang peserta di babak berikutnya. Hasil babak turunan yang tidak lagi valid akan direset agar peserta yang salah tidak tetap lolos.

### Catatan penerapan database
Jalankan `supabase/patch_security_public_access.sql` di Supabase SQL Editor untuk mencabut akses anonim langsung ke tabel operasional. Alternatifnya, jalankan ulang `supabase/schema.sql`. Perubahan SQL tidak dapat diterapkan otomatis dari file frontend.


## Statistik pertandingan
Pada menu **Jadwal & Hasil**, buka tombol **Skor & Statistik** untuk mencatat hasil dan kejadian pertandingan. Statistik mendukung gol, gol bunuh diri, kartu kuning, kartu merah, serta pergantian pemain. Setiap kejadian mencatat tim, nama pemain, nomor punggung, menit kejadian, dan keterangan. Data tersimpan pada data pertandingan di penyimpanan lokal dan workspace Supabase.


## Modul Keuangan Turnamen

- Setiap turnamen memiliki buku kas tersendiri; transaksi tidak tercampur antar-event.
- Atur biaya pendaftaran per tim. Saat status tim ditandai **Lunas**, sistem membuat pemasukan biaya pendaftaran dan jurnal debit-kredit otomatis. Jika status dikembalikan menjadi **Belum Lunas**, transaksi pendaftaran terkait dibatalkan.
- Catat pemasukan dan pengeluaran dengan tanggal, kategori, nominal, pihak terkait, serta keterangan. Bukti transaksi dapat dicetak.
- Pembayaran honor wasit yang ditandai lunas dari menu Manajemen Wasit dicatat sebagai pengeluaran.
- Tersedia ringkasan saldo kas, buku kas dengan pencarian/filter, jurnal umum, neraca saldo, laporan arus kas, rincian pemasukan/pengeluaran, dan surplus/defisit berdasarkan periode.
- Data keuangan disimpan pada data workspace turnamen yang sama dengan event dan otomatis mengikuti mekanisme penyimpanan lokal/Supabase yang sudah ada. Data keuangan tidak dimasukkan ke proyeksi halaman publik.
- Untuk turnamen lama, nominal biaya pendaftaran awal adalah Rp0. Atur nominal pada menu Keuangan sebelum menandai pembayaran tim agar pemasukan tercatat dengan nilai yang benar.
