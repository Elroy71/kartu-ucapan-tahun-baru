# PRD Kartu Tahun Baru 2027

Elia · 31 Desember 2026 · Versi 1.0

## Ringkasan

Kartu ucapan digital untuk dibuka di HP lewat link WhatsApp. Penerima tidak hanya membaca ucapan, tetapi ikut menyalakan pergantian tahun. Satu pengalaman selesai dalam sekitar 30 detik.

## Tujuan dan ukuran berhasil

- Penerima paham cara memakainya tanpa petunjuk panjang.
- Kartu tampil dalam waktu di bawah 3 detik pada jaringan 4G.
- Animasi tetap lancar di HP kelas menengah.
- Pengirim bisa membuat link untuk penerima baru dalam kurang dari 1 menit.

## Alur pengguna

1. **Pembuka.** Nama penerima muncul. Tahan tombol untuk menyalakan.
2. **Portal waktu.** Angka 2026 pecah menjadi partikel dan tersusun ulang menjadi 2027.
3. **Kartu hologram.** Pesan pribadi tampil di kartu yang miring mengikuti jari.
4. **Roket harapan.** Penerima menulis satu harapan, menggeser ke atas, lalu harapan meledak menjadi kembang api.
5. **Penutup.** Tombol ulangi dan tombol buat kartu untuk orang lain.

## Fitur versi 1

| Fitur | Kriteria selesai |
| --- | --- |
| Nama dari link | Nama penerima, pengirim, dan pesan terbaca dari parameter URL, dengan teks cadangan bila kosong |
| Petasan sentuh | Ledakan muncul di titik yang diketuk |
| Portal waktu | Berdurasi maksimal 5 detik dan bisa dilewati |
| Suara | Aktif setelah sentuhan pertama, bisa dibisukan |
| Bagikan WA | Membuka WhatsApp berisi link kartu |

## Arah desain

Futuristik, tetapi terasa dirancang orang, bukan template.

- **Warna:** biru malam sebagai dasar, cyan sebagai aksen, emas hanya untuk kembang api. Hindari gradasi ungu di semua tempat.
- **Huruf:** satu huruf berkarakter untuk judul, satu huruf yang mudah dibaca untuk pesan.
- **Tata letak:** banyak ruang kosong, garis tipis, satu aksi utama per layar.
- **Gerak:** setiap animasi menjawab sentuhan pengguna. Tidak ada hiasan yang bergerak terus tanpa alasan.
- **Bahasa:** hangat seperti pesan ke teman. Tanpa slogan berlebihan dan deretan emoji.

## Teknis

Satu halaman statis: HTML, CSS, dan JavaScript. Canvas untuk partikel, Web Audio untuk suara. Tanpa database dan tanpa login. Harapan penerima tidak disimpan. Nama dan pesan ada di dalam link, jadi jangan diisi hal yang bersifat rahasia. Deploy ke hosting statis seperti Netlify atau Vercel.

## Aksesibilitas

Tombol besar di area jempol, teks kontras, tanpa kedipan cepat, dan versi animasi ringan bila HP mengaktifkan pengurangan gerak.

## Di luar versi 1

Drone show, rasi bintang nama, kota neon, galeri template, dan statistik pembukaan kartu.

## Rencana hari ini

1. Buat alur lima layar tanpa animasi.
2. Tambahkan petasan, portal waktu, dan suara.
3. Uji di Android dan iPhone.
4. Deploy, lalu bagikan.
