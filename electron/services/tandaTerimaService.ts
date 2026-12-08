import { execute, queryAll, queryOne, runTransaction } from '../db/database';
import { TandaTerima, TandaTerimaDetail } from '../../shared/types';

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

function parseYearMonth(dateStr?: string): { year: number; month1To12: number } {
  const m = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return {
      year: parseInt(m[1], 10),
      month1To12: parseInt(m[2], 10),
    };
  }
  const d = dateStr ? new Date(dateStr) : new Date();
  const valid = Number.isNaN(d.getTime()) ? new Date() : d;
  return {
    year: valid.getFullYear(),
    month1To12: valid.getMonth() + 1,
  };
}

export function getNextTandaTerimaNo(dateStr?: string): string {
  const { year, month1To12 } = parseYearMonth(dateStr);
  const romanMonth = ROMAN_MONTHS[month1To12 - 1] || 'I';
  const suffix = `/PCS-TT/${romanMonth}/${year}`;
  const targetYm = `${year}-${String(month1To12).padStart(2, '0')}`;

  const rows = queryAll<{ no_tt: string; tgl: string }>('SELECT no_tt, tgl FROM tanda_terima');

  let maxSeq = 0;
  let countInMonth = 0;

  for (const row of rows) {
    const no = String(row.no_tt || '').trim();
    const tgl = String(row.tgl || '').trim();

    if (tgl.startsWith(targetYm)) {
      countInMonth += 1;
    }

    if (no.endsWith(suffix)) {
      const seqPart = no.slice(0, no.length - suffix.length);
      const parsed = parseInt(seqPart, 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
      if (!tgl) {
        countInMonth += 1;
      }
    }
  }

  const nextSeq = String(Math.max(maxSeq, countInMonth) + 1).padStart(3, '0');
  return `${nextSeq}${suffix}`;
}

function fetchDetailsByTtId(ttId: number): TandaTerimaDetail[] {
  return queryAll<TandaTerimaDetail>(
    `SELECT d.*,
            b.kode AS barang_kode,
            b.nama AS barang_nama,
            b.part_number AS part_number
     FROM tanda_terima_details d
     LEFT JOIN barang b ON b.id = d.barang_id
     WHERE d.tanda_terima_id = ?
     ORDER BY d.id ASC`,
    [ttId]
  );
}

export function listTandaTerima(): TandaTerima[] {
  const headers = queryAll<TandaTerima>(
    `SELECT tt.*,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.nama
              WHEN tt.partner_type = 'supplier' THEN s.nama
              ELSE NULL
            END AS partner_master_nama,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.alamat
              WHEN tt.partner_type = 'supplier' THEN s.alamat
              ELSE NULL
            END AS partner_master_alamat,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.telepon
              WHEN tt.partner_type = 'supplier' THEN s.telepon
              ELSE NULL
            END AS partner_master_telepon
     FROM tanda_terima tt
     LEFT JOIN customer c ON tt.partner_type = 'customer' AND c.id = tt.partner_id
     LEFT JOIN supplier s ON tt.partner_type = 'supplier' AND s.id = tt.partner_id
     ORDER BY tt.tgl DESC, tt.id DESC`
  );

  const allDetails = queryAll<TandaTerimaDetail>(
    `SELECT d.*,
            b.kode AS barang_kode,
            b.nama AS barang_nama,
            b.part_number AS part_number
     FROM tanda_terima_details d
     LEFT JOIN barang b ON b.id = d.barang_id
     ORDER BY d.id ASC`
  );

  const detailsMap = new Map<number, TandaTerimaDetail[]>();
  for (const d of allDetails) {
    const key = Number(d.tanda_terima_id);
    const list = detailsMap.get(key) || [];
    list.push(d);
    detailsMap.set(key, list);
  }

  return headers.map((h) => ({
    ...h,
    details: detailsMap.get(Number(h.id)) || [],
  }));
}

export function getTandaTerimaById(id: number): TandaTerima | null {
  const header = queryOne<TandaTerima>(
    `SELECT tt.*,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.nama
              WHEN tt.partner_type = 'supplier' THEN s.nama
              ELSE NULL
            END AS partner_master_nama,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.alamat
              WHEN tt.partner_type = 'supplier' THEN s.alamat
              ELSE NULL
            END AS partner_master_alamat,
            CASE
              WHEN tt.partner_type = 'customer' THEN c.telepon
              WHEN tt.partner_type = 'supplier' THEN s.telepon
              ELSE NULL
            END AS partner_master_telepon
     FROM tanda_terima tt
     LEFT JOIN customer c ON tt.partner_type = 'customer' AND c.id = tt.partner_id
     LEFT JOIN supplier s ON tt.partner_type = 'supplier' AND s.id = tt.partner_id
     WHERE tt.id = ?`,
    [id]
  );

  if (!header) return null;
  header.details = fetchDetailsByTtId(id);
  return header;
}

function validateAndNormalizeInput(data: TandaTerima, excludeId?: number) {
  const noTt = String(data.no_tt || '').trim();
  const tgl = String(data.tgl || '').trim();
  const noRef = String(data.no_referensi || '').trim();
  const keterangan = String(data.keterangan || '').trim();
  const details = Array.isArray(data.details) ? data.details : [];

  if (!noTt) {
    throw new Error('Nomor Tanda Terima (no_tt) wajib diisi.');
  }
  if (!tgl) {
    throw new Error('Tanggal Tanda Terima wajib diisi.');
  }

  const dup = excludeId
    ? queryOne<{ id: number }>('SELECT id FROM tanda_terima WHERE no_tt = ? AND id != ?', [noTt, excludeId])
    : queryOne<{ id: number }>('SELECT id FROM tanda_terima WHERE no_tt = ?', [noTt]);
  if (dup) {
    throw new Error(`Nomor Tanda Terima "${noTt}" sudah digunakan.`);
  }

  const normalizedDetails = details.map((d, idx) => {
    const namaItem = String(d.nama_item || '').trim();
    const qty = Number(d.qty);
    const satuan = String(d.satuan || '').trim() || 'Unit';
    if (!namaItem) {
      throw new Error(`Nama item pada baris ke-${idx + 1} wajib diisi.`);
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error(`Qty pada baris ke-${idx + 1} harus lebih besar dari 0.`);
    }
    return {
      barang_id: d.barang_id ? Number(d.barang_id) : null,
      nama_item: namaItem,
      qty,
      satuan,
      catatan_item: String(d.catatan_item || '').trim() || null,
    };
  });

  if (!keterangan && !noRef && normalizedDetails.length === 0) {
    throw new Error(
      'Minimal salah satu dari Keterangan utama, No. Referensi, atau minimal 1 baris detail item harus diisi.'
    );
  }

  const partnerType = data.partner_type || 'none';
  const partnerId = partnerType === 'none' || !data.partner_id ? null : Number(data.partner_id);
  let partnerNama = String(data.partner_nama || '').trim() || null;

  // Isi fallback nama partner dari master jika dipilih dari master tapi partner_nama kosong
  if (partnerId && !partnerNama) {
    if (partnerType === 'customer') {
      const c = queryOne<{ nama: string }>('SELECT nama FROM customer WHERE id = ?', [partnerId]);
      if (c?.nama) partnerNama = c.nama;
    } else if (partnerType === 'supplier') {
      const s = queryOne<{ nama: string }>('SELECT nama FROM supplier WHERE id = ?', [partnerId]);
      if (s?.nama) partnerNama = s.nama;
    }
  }

  return {
    no_tt: noTt,
    tgl,
    kategori: data.kategori || 'konfirmasi_terima',
    sifat_dokumen: data.sifat_dokumen || 'standar',
    partner_type: partnerType,
    partner_id: partnerId,
    partner_nama: partnerNama,
    no_referensi: noRef || null,
    keterangan: keterangan || null,
    penerima_nama: String(data.penerima_nama || '').trim() || null,
    penyerah_nama: String(data.penyerah_nama || '').trim() || null,
    details: normalizedDetails,
  };
}

export function createTandaTerima(data: TandaTerima): TandaTerima {
  return runTransaction(() => {
    const clean = validateAndNormalizeInput(data);
    const now = new Date().toISOString();

    const res = execute(
      `INSERT INTO tanda_terima (
        no_tt, tgl, kategori, sifat_dokumen, partner_type, partner_id, partner_nama,
        no_referensi, keterangan, penerima_nama, penyerah_nama, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clean.no_tt,
        clean.tgl,
        clean.kategori,
        clean.sifat_dokumen,
        clean.partner_type,
        clean.partner_id,
        clean.partner_nama,
        clean.no_referensi,
        clean.keterangan,
        clean.penerima_nama,
        clean.penyerah_nama,
        now,
        now,
      ],
      false
    );

    const ttId = res.lastInsertRowid;
    for (const d of clean.details) {
      execute(
        `INSERT INTO tanda_terima_details (
          tanda_terima_id, barang_id, nama_item, qty, satuan, catatan_item
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [ttId, d.barang_id, d.nama_item, d.qty, d.satuan, d.catatan_item],
        false
      );
    }

    return getTandaTerimaById(ttId)!;
  });
}

export function updateTandaTerima(id: number, data: TandaTerima): TandaTerima {
  return runTransaction(() => {
    const existing = queryOne<{ id: number }>('SELECT id FROM tanda_terima WHERE id = ?', [id]);
    if (!existing) {
      throw new Error('Dokumen Tanda Terima tidak ditemukan.');
    }

    const clean = validateAndNormalizeInput(data, id);
    const now = new Date().toISOString();

    execute(
      `UPDATE tanda_terima
       SET no_tt = ?,
           tgl = ?,
           kategori = ?,
           sifat_dokumen = ?,
           partner_type = ?,
           partner_id = ?,
           partner_nama = ?,
           no_referensi = ?,
           keterangan = ?,
           penerima_nama = ?,
           penyerah_nama = ?,
           updated_at = ?
       WHERE id = ?`,
      [
        clean.no_tt,
        clean.tgl,
        clean.kategori,
        clean.sifat_dokumen,
        clean.partner_type,
        clean.partner_id,
        clean.partner_nama,
        clean.no_referensi,
        clean.keterangan,
        clean.penerima_nama,
        clean.penyerah_nama,
        now,
        id,
      ],
      false
    );

    execute('DELETE FROM tanda_terima_details WHERE tanda_terima_id = ?', [id], false);
    for (const d of clean.details) {
      execute(
        `INSERT INTO tanda_terima_details (
          tanda_terima_id, barang_id, nama_item, qty, satuan, catatan_item
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [id, d.barang_id, d.nama_item, d.qty, d.satuan, d.catatan_item],
        false
      );
    }

    return getTandaTerimaById(id)!;
  });
}

export function deleteTandaTerima(id: number): { deleted: boolean } {
  return runTransaction(() => {
    execute('DELETE FROM tanda_terima_details WHERE tanda_terima_id = ?', [id], false);
    execute('DELETE FROM tanda_terima WHERE id = ?', [id], false);
    return { deleted: true };
  });
}
