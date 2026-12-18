export interface ReleaseNoteItem {
  type: 'feature' | 'improvement' | 'database';
  text: string;
}

export interface AppRelease {
  version: string;
  date: string;
  codename: string;
  schemaVersion: number;
  isCurrent?: boolean;
  summary: string;
  changes: ReleaseNoteItem[];
}

export const APP_VERSION = '1.0.10';
export const APP_NAME = 'PCS-ERP';

export const APP_RELEASES: AppRelease[] = [
  {
    version: '1.0.10',
    date: '18 Desember 2026',
    codename: 'Perbaikan Input Satuan Master Barang',
    schemaVersion: 16,
    isCurrent: true,
    summary:
      'Perbaikan bug pada form Tambah/Edit Master Barang agar kolom Satuan dapat dihapus dan diubah bebas tanpa langsung terisi otomatis saat mengetik.',
    changes: [
      {
        type: 'improvement',
        text: 'Perbaikan Input Satuan Master Barang: Kolom Satuan pada form Tambah/Edit Barang kini dapat dikosongkan dan diedit bebas (nilai default PCS hanya diterapkan saat disimpan jika tetap kosong).',
      },
    ],
  },
  {
    version: '1.0.9',
    date: '18 Desember 2026',
    codename: 'Satuan Detail Surat Jalan & Tarik Invoice',
    schemaVersion: 16,
    isCurrent: false,
    summary:
      'Penambahan kolom satuan per baris item pada Surat Jalan (beserta cetak PDF/Dot Matrix) dan penerusan otomatis satuan Surat Jalan saat ditarik ke Invoice.',
    changes: [
      {
        type: 'feature',
        text: 'Input Satuan di Surat Jalan: Setiap baris barang pada Surat Jalan kini memiliki kolom Satuan yang otomatis terisi dari PO/SO atau master barang dan dapat disesuaikan per dokumen.',
      },
      {
        type: 'improvement',
        text: 'Cetak PDF/Dot Matrix & Tarik ke Invoice: Template cetak SJ dan SJ_DOT kini menampilkan satuan dari detail Surat Jalan, dan penarikan Surat Jalan ke Invoice otomatis menggunakan satuan dari Surat Jalan.',
      },
      {
        type: 'database',
        text: 'Migrasi skema database lokal SQLite v16 (penambahan kolom satuan pada tabel delivery_note_details).',
      },
    ],
  },
  {
    version: '1.0.8',
    date: '8 Desember 2026',
    codename: 'Modul Tanda Terima (TT) & Keterangan Detail Item',
    schemaVersion: 15,
    isCurrent: false,
    summary:
      'Penambahan modul standalone Tanda Terima (TT) tanpa memengaruhi stok barang serta dukungan keterangan per baris detail item pada PO/SO, Surat Jalan, dan Invoice.',
    changes: [
      {
        type: 'feature',
        text: 'Modul Tanda Terima (TT): Halaman baru pada mode Gudang & Semua untuk mencatat dokumen serah-terima atau konfirmasi khusus (servis/reset, pengembalian unit, terbitan internal, dll.) dengan nomor otomatis format 001/PCS-TT/XII/2026, detail item opsional (0 atau >= 1 baris), pratinjau/cetak PDF, serta dukungan export ke Excel (.xlsx) & CSV.',
      },
      {
        type: 'feature',
        text: 'Keterangan Detail Item (PO/SO, Surat Jalan, Invoice): Setiap baris barang kini mendukung input keterangan opsional yang otomatis diteruskan dari PO/SO -> Surat Jalan -> Invoice (termasuk transfer JSON) dan tampil pada template cetak PDF & Dot Matrix.',
      },
      {
        type: 'database',
        text: 'Migrasi skema database lokal SQLite v14 (tabel tanda_terima, tanda_terima_details, serta template cetak TT) dan v15 (penambahan kolom keterangan pada order_details, delivery_note_details, dan invoice_details).',
      },
    ],
  },
  {
    version: '1.0.7',
    date: '7 Desember 2026',
    codename: 'Keterangan Surat Jalan pada Template Cetak',
    schemaVersion: 13,
    isCurrent: false,
    summary:
      'Penambahan tampilan Keterangan / Ekspedisi Surat Jalan secara keseluruhan pada template cetak Surat Jalan PDF & Dot Matrix.',
    changes: [
      {
        type: 'improvement',
        text: 'Keterangan Surat Jalan di Cetak PDF & Dot Matrix: Menampilkan informasi Keterangan / Ekspedisi Surat Jalan secara keseluruhan pada template cetak SJ dan SJ_DOT (kolom keterangan per item pada tabel tetap dipertahankan).',
      },
      {
        type: 'database',
        text: 'Migrasi skema database lokal SQLite v13 untuk memperbarui template cetak SJ dan SJ_DOT.',
      },
    ],
  },
  {
    version: '1.0.6',
    date: '4 Desember 2026',
    codename: 'Pencarian Global & Filter Dinamis Transaksi',
    schemaVersion: 11,
    isCurrent: false,
    summary:
      'Penambahan fitur pencarian global dan filter dinamis di seluruh halaman transaksi utama (Orders, Surat Jalan, Invoices, dan Pelunasan) dengan tata letak responsif.',
    changes: [
      {
        type: 'feature',
        text: 'Pencarian Global di Semua Modul Transaksi: Kini tersedia kolom pencarian cepat pada halaman Orders (PO/SO), Surat Jalan, Invoices, dan Pelunasan untuk mencari nomor dokumen, tanggal, referensi PO/SO/SJ, nama Customer/Supplier, alamat tujuan, maupun keterangan.',
      },
      {
        type: 'feature',
        text: 'Filter Partner & Referensi Tambahan: Penambahan filter Customer/Supplier pada halaman Orders (PO/SO) serta filter status referensi PO/SO pada halaman Surat Jalan.',
      },
      {
        type: 'improvement',
        text: 'Tata Letak Filter Responsif & Dinamis: Penyeragaman bar pencarian dan filter menggunakan layout flex-wrap yang adaptif di berbagai ukuran layar serta penyederhanaan kontrol filter status/referensi agar tetap sejajar rapi.',
      },
    ],
  },
  {
    version: '1.0.5',
    date: '30 November 2026',
    codename: 'Penyederhanaan Tabel & Menu Aksi Terpadu',
    schemaVersion: 11,
    isCurrent: false,
    summary:
      'Pembaruan antarmuka tabel transaksi (Invoice, Orders, dan Surat Jalan) agar lebih ringkas dan lega, dengan menyatukan seluruh tombol aksi per baris ke dalam menu titik tiga (â‹®) berbasis React Portal.',
    changes: [
      {
        type: 'improvement',
        text: 'Menu Aksi Titik Tiga (â‹®) Terpadu: Seluruh aksi baris (Terima Pelunasan/Bayar Hutang, Cetak Faktur, Cetak Faktur Ongkir, Edit, Transfer JSON ke Finance, dan Hapus) kini terpusat pada satu tombol menu titik tiga yang melayang di layer teratas tanpa terpotong atau tertimpa baris lain.',
      },
      {
        type: 'improvement',
        text: 'Tata Letak Kolom Tabel Lebih Lega & Rapi: Penggabungan badge status di bawah Sisa Tagihan pada halaman Invoice, ringkasan jenis dokumen (PO/SO & Masuk/Keluar) pada kolom nomor dokumen, pemotongan otomatis teks panjang dengan tooltip, serta perataan angka tabular (tabular-nums).',
      },
    ],
  },
  {
    version: '1.0.4',
    date: '27 November 2026',
    codename: 'PPN Dinamis pada Cetak Invoice Dot Matrix',
    schemaVersion: 11,
    isCurrent: false,
    summary:
      'Perbaikan minor pada template cetak Faktur Penjualan Dot Matrix (INVOICE_DOT) untuk menampilkan baris PPN dengan persentase dinamis sesuai masing-masing invoice.',
    changes: [
      {
        type: 'improvement',
        text: 'Menambahkan baris PPN {{ppn}}% beserta nominal pajaknya pada format cetak Invoice Dot Matrix agar mengikuti tarif PPN tiap dokumen invoice.',
      },
      {
        type: 'database',
        text: 'Migrasi skema database lokal SQLite v11 untuk memperbarui template bawaan INVOICE_DOT secara otomatis.',
      },
    ],
  },
  {
    version: '1.0.3',
    date: '26 November 2026',
    codename: 'Penyesuaian Template Print Dot Matrix',
    schemaVersion: 10,
    isCurrent: false,
    summary:
      'Penyesuaian template dan orientasi cetak untuk dokumen Dot Matrix (Surat Jalan & Faktur Penjualan) agar presisi di kertas continuous form.',
    changes: [
      {
        type: 'improvement',
        text: 'Penyesuaian: memperbaiki template hasil print untuk dot matrix.',
      },
    ],
  },
  {
    version: '1.0.2',
    date: '25 November 2026',
    codename: 'Rebuild Stok, Mutasi Kronologis & Dual-Backup',
    schemaVersion: 7,
    isCurrent: false,
    summary:
      'Penambahan fitur Rebuild Stok & Mutasi otomatis dari dokumen, penyempurnaan perhitungan saldo berjalan kronologis pada Buku Besar Mutasi Barang, serta sistem Dual-Backup database SQLite.',
    changes: [
      {
        type: 'feature',
        text: 'Rebuild Stok & Mutasi dari Dokumen: Utilitas sinkronisasi ulang buku besar stok secara kronologis dari seluruh Surat Jalan (SJ) dan Tanda Terima Sampel (SP), mendukung mode Rombak Total (reset stok awal ke 0) maupun Mulai Tanggal Tertentu s/d Sekarang dengan opsi mempertahankan mutasi manual.',
      },
      {
        type: 'feature',
        text: 'Mutasi Stok Manual & Saldo Berjalan Kronologis: Dukungan penuh CRUD mutasi manual (Stock Opname, Retur/Kerusakan, Penyesuaian Gudang, Produksi/Repack) dengan kalkulasi ulang otomatis stok sebelum & sesudah secara kronologis saat mutasi disisipkan pada tanggal lampau.',
      },
      {
        type: 'feature',
        text: 'Sistem Dual-Backup & Folder Salinan Otomatis: Auto-backup database (.db) sebelum proses rebuild serta dukungan konfigurasi folder salinan eksternal (misal folder cloud sync) untuk backup manual maupun otomatis.',
      },
      {
        type: 'database',
        text: 'Skema database lokal SQLite v7 dengan tabel Sample Barang (samples, sample_barangs) dan relasi sample_id pada mutasi_barang.',
      },
    ],
  },
  {
    version: '1.0.1',
    date: '24 November 2026',
    codename: 'fitur sample, dan update patch',
    schemaVersion: 7,
    isCurrent: false,
    summary:
      'Pembaruan modul manajemen Sample Barang, pencatatan Mutasi Stok manual, sistem OTA Auto-Update langsung dari dalam aplikasi, serta perbaikan stabilitas dan tampilan.',
    changes: [
      {
        type: 'feature',
        text: 'Modul Sample Barang: Pencatatan transaksi pengiriman dan penerimaan sampel barang ke Customer maupun dari Supplier lengkap dengan status pelacakan, cetak dokumen tanda terima sampel, serta filter pencarian.',
      },
      {
        type: 'feature',
        text: 'Mutasi Stok Manual & Kartu Stok: Penambahan fitur input penyesuaian stok manual (Stok Masuk/Keluar non-PO/SO seperti stock opname, barang rusak, atau koreksi gudang) yang langsung tercatat pada riwayat kartu stok.',
      },
      {
        type: 'feature',
        text: 'Sistem OTA (Over-The-Air) Auto-Update: Pengecekan versi terbaru otomatis dari GitHub dengan verifikasi integritas SHA-256 dan tombol Update & Restart satu klik tanpa perlu menjalankan ulang file installer.',
      },
      {
        type: 'improvement',
        text: 'Perbaikan bug tampilan karakter simbol (encoding UTF-8) pada header, sidebar, dan halaman dokumentasi, serta penyempurnaan validasi form dan sinkronisasi status dokumen.',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '23 November 2026',
    codename: 'Initial Production Release',
    schemaVersion: 6,
    isCurrent: false,
    summary:
      'Rilis perdana PCS-ERP offline untuk operasional administrasi Order, Gudang, Surat Jalan, Invoice, Pelunasan FIFO, dan cetak dokumen PDF perusahaan.',
    changes: [
      {
        type: 'feature',
        text: 'Manajemen Master Data (Barang, Customer, Supplier) lengkap dengan fitur Bulk Import CSV/Excel, pencarian cepat, pengurutan kolom (sorting), dan pagination.',
      },
      {
        type: 'feature',
        text: 'Modul Purchase Order (PO) & Sales Order (SO) dengan dukungan Deldate, Perihal/Jenis Spesifikasi PO, perhitungan otomatis DPP, Diskon, PPN, Ongkir, dan terbilang Rupiah.',
      },
      {
        type: 'feature',
        text: 'Modul Surat Jalan (Masuk & Keluar) yang terhubung ke PO/SO dan otomatis memperbarui kartu stok serta riwayat Mutasi Stok Barang secara real-time.',
      },
      {
        type: 'feature',
        text: 'Modul Invoice (Hutang & Piutang) dari Surat Jalan maupun input manual, serta Pelunasan dengan alokasi otomatis metode FIFO dan dukungan cicilan.',
      },
      {
        type: 'feature',
        text: 'Kustomisasi Template PDF & Kop Surat (Logo Perusahaan Base64, Kota Kop Surat, Nama & Jabatan Penandatangan PO) serta dukungan cetak A4 maupun Dot Matrix.',
      },
      {
        type: 'feature',
        text: 'Mode Operasi Divisi (Semua Modul, Mode 1 Gudang, Mode 2 Finance) beserta fitur Transfer Dokumen JSON antardivisi dan Backup/Restore database SQLite (.db) maupun Excel.',
      },
      {
        type: 'database',
        text: 'Skema database lokal SQLite v6 dengan sistem migrasi otomatis (PRAGMA user_version) dan atomic file write agar data tetap aman saat pembaruan aplikasi.',
      },
    ],
  },
];
