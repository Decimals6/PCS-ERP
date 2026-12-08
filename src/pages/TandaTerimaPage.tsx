import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, Edit2, Trash2, X, Search, ClipboardCheck, RotateCcw } from 'lucide-react';
import {
  Barang,
  Customer,
  Supplier,
  TandaTerima,
  TandaTerimaDetail,
  TandaTerimaKategori,
  TandaTerimaPartnerType,
  TandaTerimaSifat,
} from '../../shared/types';
import { todayIso } from '../utils/format';
import { PdfPreviewModal } from '../components/PdfPreviewModal';
import { SearchableSelect } from '../components/SearchableSelect';
import { compareStringsNatural, SortableTh, SortConfig, toggleSort } from '../components/SortableTh';
import { PaginationBar } from '../components/PaginationBar';
import { RowActionMenu } from '../components/RowActionMenu';
import { useAppDialog } from '../components/AppDialogProvider';

const KATEGORI_OPTIONS: Array<{ value: TandaTerimaKategori; label: string; badgeClass: string }> = [
  { value: 'konfirmasi_terima', label: 'Konfirmasi Terima', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'servis_reset', label: 'Servis / Reset Unit', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'pengembalian_unit', label: 'Pengembalian Unit', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'terbitan_internal', label: 'Terbitan Internal', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'lainnya', label: 'Lainnya', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
];

const SIFAT_OPTIONS: Array<{ value: TandaTerimaSifat; label: string }> = [
  { value: 'standar', label: 'Standar' },
  { value: 'terbitan_internal', label: 'Terbitan Internal / Bantuan' },
];

function getKategoriMeta(kat: TandaTerimaKategori | string) {
  return KATEGORI_OPTIONS.find((k) => k.value === kat) || KATEGORI_OPTIONS[4];
}

export const TandaTerimaPage: React.FC = () => {
  const { showConfirm, showAlert } = useAppDialog();
  const [items, setItems] = useState<TandaTerima[]>([]);
  const [customerList, setCustomerList] = useState<Customer[]>([]);
  const [supplierList, setSupplierList] = useState<Supplier[]>([]);
  const [barangList, setBarangList] = useState<Barang[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKategori, setFilterKategori] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortConfig, setSortConfig] = useState<SortConfig<'no_tt' | 'tgl' | 'kategori' | 'partner'> | null>({
    key: 'tgl',
    direction: 'desc',
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [autoNoSnapshot, setAutoNoSnapshot] = useState('');
  const [form, setForm] = useState<TandaTerima>({
    no_tt: '',
    tgl: todayIso(),
    kategori: 'konfirmasi_terima',
    sifat_dokumen: 'standar',
    partner_type: 'none',
    partner_id: null,
    partner_nama: '',
    no_referensi: '',
    keterangan: '',
    penerima_nama: '',
    penyerah_nama: '',
    details: [],
  });

  const [previewId, setPreviewId] = useState<number | null>(null);

  const loadData = async () => {
    const [ttList, cust, supp, brg] = await Promise.all([
      window.api.listTandaTerima(),
      window.api.listCustomer(),
      window.api.listSupplier(),
      window.api.listBarang(),
    ]);
    setItems(ttList);
    setCustomerList(cust);
    setSupplierList(supp);
    setBarangList(brg);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = items.filter((tt) => {
      if (filterKategori !== 'all' && tt.kategori !== filterKategori) return false;
      if (startDate && String(tt.tgl || '').slice(0, 10) < startDate) return false;
      if (endDate && String(tt.tgl || '').slice(0, 10) > endDate) return false;
      if (!q) return true;

      const partner = (tt.partner_nama || tt.partner_master_nama || '').toLowerCase();
      const itemMatch = (tt.details || []).some(
        (d) =>
          (d.nama_item || '').toLowerCase().includes(q) ||
          (d.catatan_item || '').toLowerCase().includes(q) ||
          (d.barang_kode || '').toLowerCase().includes(q)
      );

      return (
        (tt.no_tt || '').toLowerCase().includes(q) ||
        (tt.no_referensi || '').toLowerCase().includes(q) ||
        (tt.keterangan || '').toLowerCase().includes(q) ||
        (tt.penerima_nama || '').toLowerCase().includes(q) ||
        (tt.penyerah_nama || '').toLowerCase().includes(q) ||
        partner.includes(q) ||
        itemMatch
      );
    });

    if (!sortConfig) return filtered;
    const factor = sortConfig.direction === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortConfig.key) {
        case 'no_tt':
          cmp = compareStringsNatural(a.no_tt, b.no_tt);
          break;
        case 'tgl':
          cmp = String(a.tgl || '').localeCompare(String(b.tgl || ''));
          break;
        case 'kategori':
          cmp = String(a.kategori || '').localeCompare(String(b.kategori || ''));
          break;
        case 'partner':
          cmp = compareStringsNatural(
            a.partner_nama || a.partner_master_nama || '',
            b.partner_nama || b.partner_master_nama || ''
          );
          break;
      }
      if (cmp === 0) {
        cmp = Number(a.id || 0) - Number(b.id || 0);
      }
      return cmp * factor;
    });
  }, [items, searchQuery, filterKategori, startDate, endDate, sortConfig]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterKategori, startDate, endDate, sortConfig]);

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, page, pageSize]);

  const openCreate = async () => {
    const today = todayIso();
    const nextNo = await window.api.getNextTandaTerimaNo(today);
    setEditingId(null);
    setAutoNoSnapshot(nextNo);
    setForm({
      no_tt: nextNo,
      tgl: today,
      kategori: 'konfirmasi_terima',
      sifat_dokumen: 'standar',
      partner_type: 'none',
      partner_id: null,
      partner_nama: '',
      no_referensi: '',
      keterangan: '',
      penerima_nama: '',
      penyerah_nama: '',
      details: [],
    });
    setModalOpen(true);
  };

  const openEdit = async (id: number) => {
    const full = await window.api.getTandaTerimaById(id);
    if (!full) return;
    setEditingId(id);
    setAutoNoSnapshot('');
    setForm({
      ...full,
      partner_nama: full.partner_nama || full.partner_master_nama || '',
      no_referensi: full.no_referensi || '',
      keterangan: full.keterangan || '',
      penerima_nama: full.penerima_nama || '',
      penyerah_nama: full.penyerah_nama || '',
      details: (full.details || []).map((d) => ({
        barang_id: d.barang_id ?? null,
        nama_item: d.nama_item || d.barang_nama || '',
        qty: Number(d.qty || 1),
        satuan: d.satuan || 'Unit',
        catatan_item: d.catatan_item || '',
      })),
    });
    setModalOpen(true);
  };

  const handleDateChange = async (newTgl: string) => {
    setForm((prev) => ({ ...prev, tgl: newTgl }));
    if (!editingId && (!form.no_tt.trim() || form.no_tt === autoNoSnapshot)) {
      const nextNo = await window.api.getNextTandaTerimaNo(newTgl);
      setAutoNoSnapshot(nextNo);
      setForm((prev) => ({ ...prev, tgl: newTgl, no_tt: nextNo }));
    }
  };

  const handleRegenerateNo = async () => {
    const nextNo = await window.api.getNextTandaTerimaNo(form.tgl);
    setAutoNoSnapshot(nextNo);
    setForm((prev) => ({ ...prev, no_tt: nextNo }));
  };

  const handlePartnerTypeChange = (type: TandaTerimaPartnerType) => {
    setForm((prev) => ({
      ...prev,
      partner_type: type,
      partner_id: null,
      partner_nama: type === 'none' ? prev.partner_nama : '',
    }));
  };

  const handleAddDetailRow = () => {
    setForm((prev) => ({
      ...prev,
      details: [
        ...(prev.details || []),
        {
          barang_id: null,
          nama_item: '',
          qty: 1,
          satuan: 'Unit',
          catatan_item: '',
        },
      ],
    }));
  };

  const handleRemoveDetailRow = (index: number) => {
    setForm((prev) => ({
      ...prev,
      details: (prev.details || []).filter((_, i) => i !== index),
    }));
  };

  const handleUpdateDetailRow = (index: number, patch: Partial<TandaTerimaDetail>) => {
    setForm((prev) => ({
      ...prev,
      details: (prev.details || []).map((row, i) => (i === index ? { ...row, ...patch } : row)),
    }));
  };

  const handleSelectBarangForRow = (index: number, barangIdRaw: string | number | null) => {
    const barangId = barangIdRaw ? Number(barangIdRaw) : null;
    if (!barangId) {
      handleUpdateDetailRow(index, { barang_id: null });
      return;
    }
    const found = barangList.find((b) => b.id === barangId);
    if (found) {
      handleUpdateDetailRow(index, {
        barang_id: found.id,
        nama_item: found.nama,
        satuan: found.satuan || 'Unit',
      });
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const noTt = form.no_tt.trim();
    const tgl = form.tgl.trim();
    const ket = String(form.keterangan || '').trim();
    const ref = String(form.no_referensi || '').trim();
    const details = form.details || [];

    if (!noTt || !tgl) {
      await showAlert('Nomor Tanda Terima dan Tanggal wajib diisi.');
      return;
    }
    if (!ket && !ref && details.length === 0) {
      await showAlert(
        'Minimal salah satu dari Keterangan utama, No. Referensi, atau minimal 1 baris detail item harus diisi.'
      );
      return;
    }

    for (let i = 0; i < details.length; i++) {
      if (!String(details[i].nama_item || '').trim()) {
        await showAlert(`Nama item pada baris ke-${i + 1} wajib diisi.`);
        return;
      }
      if (!Number.isFinite(Number(details[i].qty)) || Number(details[i].qty) <= 0) {
        await showAlert(`Qty pada baris ke-${i + 1} harus lebih besar dari 0.`);
        return;
      }
    }

    setSaving(true);
    try {
      if (editingId) {
        await window.api.updateTandaTerima(editingId, form);
      } else {
        await window.api.createTandaTerima(form);
      }
      setModalOpen(false);
      await loadData();
    } catch (err: any) {
      await showAlert('Gagal menyimpan Tanda Terima: ' + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tt: TandaTerima) => {
    if (!tt.id) return;
    const confirmed = await showConfirm(
      `Hapus dokumen Tanda Terima "${tt.no_tt}"? Operasi ini tidak memengaruhi stok barang.`
    );
    if (!confirmed) return;
    try {
      await window.api.deleteTandaTerima(tt.id);
      await loadData();
    } catch (err: any) {
      await showAlert('Gagal menghapus Tanda Terima: ' + (err?.message || err));
    }
  };

  const partnerSelectOptions = useMemo(() => {
    if (form.partner_type === 'customer') {
      return customerList.map((c) => ({
        value: c.id,
        label: c.nama,
        subLabel: [c.kode, c.telepon].filter(Boolean).join(' • '),
      }));
    }
    if (form.partner_type === 'supplier') {
      return supplierList.map((s) => ({
        value: s.id,
        label: s.nama,
        subLabel: [s.kode, s.telepon].filter(Boolean).join(' • '),
      }));
    }
    return [];
  }, [form.partner_type, customerList, supplierList]);

  const barangOptions = useMemo(
    () =>
      barangList.map((b) => ({
        value: b.id,
        label: b.nama,
        subLabel: [b.kode, b.part_number, `Satuan: ${b.satuan}`].filter(Boolean).join(' • '),
      })),
    [barangList]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <ClipboardCheck className="h-6 w-6 text-blue-600" />
            Tanda Terima (TT)
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Dokumen serah-terima &amp; konfirmasi khusus standalone (tidak memengaruhi stok maupun mutasi barang).
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Buat Tanda Terima
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-xs font-medium text-slate-600">Cari Dokumen</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="No. TT, referensi, pihak terkait, keterangan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="w-48">
          <label className="mb-1 block text-xs font-medium text-slate-600">Kategori</label>
          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {KATEGORI_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="w-40">
          <label className="mb-1 block text-xs font-medium text-slate-600">Dari Tanggal</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="w-40">
          <label className="mb-1 block text-xs font-medium text-slate-600">Sampai Tanggal</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        {(searchQuery || filterKategori !== 'all' || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterKategori('all');
              setStartDate('');
              setEndDate('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
              <tr>
                <SortableTh
                  label="No. TT & Sifat"
                  sortKey="no_tt"
                  sortConfig={sortConfig}
                  onSort={(k) => setSortConfig((prev) => toggleSort(prev, k))}
                />
                <SortableTh
                  label="Tanggal"
                  sortKey="tgl"
                  sortConfig={sortConfig}
                  onSort={(k) => setSortConfig((prev) => toggleSort(prev, k))}
                />
                <SortableTh
                  label="Kategori"
                  sortKey="kategori"
                  sortConfig={sortConfig}
                  onSort={(k) => setSortConfig((prev) => toggleSort(prev, k))}
                />
                <SortableTh
                  label="Pihak Terkait"
                  sortKey="partner"
                  sortConfig={sortConfig}
                  onSort={(k) => setSortConfig((prev) => toggleSort(prev, k))}
                />
                <th className="px-4 py-3">Referensi &amp; Keterangan</th>
                <th className="px-4 py-3 text-center">Item</th>
                <th className="sticky right-0 w-12 bg-slate-50 px-3 py-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada dokumen Tanda Terima yang sesuai.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((tt) => {
                  const kat = getKategoriMeta(tt.kategori);
                  const partnerLabel = tt.partner_nama || tt.partner_master_nama || '-';
                  const detailCount = tt.details?.length || 0;

                  return (
                    <tr key={tt.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 align-top">
                        <div className="font-semibold text-slate-900">{tt.no_tt}</div>
                        {tt.sifat_dokumen === 'terbitan_internal' && (
                          <span className="mt-1 inline-block rounded border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-semibold text-purple-700">
                            Terbitan Internal
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top text-slate-700">{tt.tgl}</td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${kat.badgeClass}`}
                        >
                          {kat.label}
                        </span>
                      </td>
                      <td className="max-w-[200px] px-4 py-3 align-top">
                        <div className="truncate font-medium text-slate-800" title={partnerLabel}>
                          {partnerLabel}
                        </div>
                        {(tt.penyerah_nama || tt.penerima_nama) && (
                          <div className="mt-0.5 truncate text-xs text-slate-500">
                            {tt.penyerah_nama ? `Dari: ${tt.penyerah_nama}` : ''}
                            {tt.penyerah_nama && tt.penerima_nama ? ' • ' : ''}
                            {tt.penerima_nama ? `Ke: ${tt.penerima_nama}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[280px] px-4 py-3 align-top">
                        {tt.no_referensi && (
                          <div className="truncate text-xs font-semibold text-slate-700" title={tt.no_referensi}>
                            Ref: {tt.no_referensi}
                          </div>
                        )}
                        <div className="line-clamp-2 text-xs text-slate-600" title={tt.keterangan || ''}>
                          {tt.keterangan || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center align-top">
                        {detailCount > 0 ? (
                          <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {detailCount} item
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">Tanpa item</span>
                        )}
                      </td>
                      <td className="sticky right-0 bg-white px-3 py-3 text-center align-top">
                        <RowActionMenu
                          items={[
                            {
                              label: 'Preview & Cetak PDF',
                              icon: <Printer className="h-4 w-4" />,
                              onClick: () => tt.id && setPreviewId(tt.id),
                            },
                            {
                              label: 'Edit Dokumen',
                              icon: <Edit2 className="h-4 w-4" />,
                              onClick: () => tt.id && openEdit(tt.id),
                            },
                            {
                              label: 'Hapus',
                              icon: <Trash2 className="h-4 w-4" />,
                              variant: 'danger',
                              onClick: () => handleDelete(tt),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          totalItems={filteredAndSorted.length}
          currentPage={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
        />
      </div>

      {/* Modal Create / Edit */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <h2 className="text-lg font-bold text-slate-900">
                {editingId ? `Edit Tanda Terima (${form.no_tt})` : 'Buat Tanda Terima Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Row 1: No TT, Tgl, Kategori, Sifat */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    No. Tanda Terima <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required
                      value={form.no_tt}
                      onChange={(e) => setForm((prev) => ({ ...prev, no_tt: e.target.value }))}
                      placeholder="001/PCS-TT/XII/2026"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleRegenerateNo}
                      title="Generate nomor otomatis sesuai tanggal"
                      className="whitespace-nowrap rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Auto
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={form.tgl}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Sifat Dokumen</label>
                  <select
                    value={form.sifat_dokumen}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, sifat_dokumen: e.target.value as TandaTerimaSifat }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    {SIFAT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Kategori & No Referensi */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Kategori</label>
                  <select
                    value={form.kategori}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, kategori: e.target.value as TandaTerimaKategori }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  >
                    {KATEGORI_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    No. Referensi (Opsional)
                  </label>
                  <input
                    type="text"
                    value={form.no_referensi || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, no_referensi: e.target.value }))}
                    placeholder="Contoh: No. SJ / No. Retur / No. Tiket / Serial"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 3: Pihak Terkait */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Jenis Pihak Terkait</label>
                    <select
                      value={form.partner_type}
                      onChange={(e) => handlePartnerTypeChange(e.target.value as TandaTerimaPartnerType)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    >
                      <option value="none">Manual / Umum (Non-Master)</option>
                      <option value="customer">Customer (Master)</option>
                      <option value="supplier">Supplier (Master)</option>
                    </select>
                  </div>

                  {form.partner_type !== 'none' && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Pilih {form.partner_type === 'customer' ? 'Customer' : 'Supplier'}
                      </label>
                      <SearchableSelect
                        options={partnerSelectOptions}
                        value={form.partner_id ?? ''}
                        onChange={(val) => {
                          const id = val ? Number(val) : null;
                          const matched = partnerSelectOptions.find((o) => Number(o.value) === id);
                          setForm((prev) => ({
                            ...prev,
                            partner_id: id,
                            partner_nama: matched ? matched.label : prev.partner_nama,
                          }));
                        }}
                        placeholder={`Cari ${form.partner_type}...`}
                      />
                    </div>
                  )}

                  <div className={form.partner_type === 'none' ? 'md:col-span-2' : ''}>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Nama Pihak Terkait (Tampil di Dokumen)
                    </label>
                    <input
                      type="text"
                      value={form.partner_nama || ''}
                      onChange={(e) => setForm((prev) => ({ ...prev, partner_nama: e.target.value }))}
                      placeholder="Nama customer / supplier / penerima eksternal..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Penyerah & Penerima */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Penyerah</label>
                  <input
                    type="text"
                    value={form.penyerah_nama || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, penyerah_nama: e.target.value }))}
                    placeholder="Opsional (petugas / pihak yang menyerahkan)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Nama Penerima</label>
                  <input
                    type="text"
                    value={form.penerima_nama || ''}
                    onChange={(e) => setForm((prev) => ({ ...prev, penerima_nama: e.target.value }))}
                    placeholder="Opsional (pihak yang menerima)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Row 5: Keterangan utama */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Keterangan Utama / Status Pekerjaan
                </label>
                <textarea
                  rows={3}
                  value={form.keterangan || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, keterangan: e.target.value }))}
                  placeholder="Contoh: Unit sudah selesai di-reset dan dicek fungsi normal, dikembalikan ke customer..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              {/* Row 6: Optional Details */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Rincian Item / Perangkat (Opsional)</h3>
                    <p className="text-xs text-slate-500">
                      Boleh 0 baris jika cukup dengan keterangan. Tidak memengaruhi stok barang.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddDetailRow}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Baris Item
                  </button>
                </div>

                {(form.details || []).length > 0 && (
                  <div className="space-y-3">
                    {(form.details || []).map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-12"
                      >
                        <div className="md:col-span-4">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            Master Barang (Opsional)
                          </label>
                          <SearchableSelect
                            options={barangOptions}
                            value={row.barang_id ?? ''}
                            onChange={(val) => handleSelectBarangForRow(idx, val)}
                            placeholder="Pilih barang atau ketik manual..."
                          />
                        </div>
                        <div className="md:col-span-3">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">
                            Nama Item <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={row.nama_item}
                            onChange={(e) => handleUpdateDetailRow(idx, { nama_item: e.target.value })}
                            placeholder="Nama barang / unit..."
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div className="md:col-span-1">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">Qty</label>
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            value={row.qty}
                            onChange={(e) => handleUpdateDetailRow(idx, { qty: Number(e.target.value) })}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div className="md:col-span-1">
                          <label className="mb-1 block text-[11px] font-medium text-slate-600">Satuan</label>
                          <input
                            type="text"
                            value={row.satuan}
                            onChange={(e) => handleUpdateDetailRow(idx, { satuan: e.target.value })}
                            placeholder="Unit"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>
                        <div className="flex items-end gap-1.5 md:col-span-3">
                          <div className="flex-1">
                            <label className="mb-1 block text-[11px] font-medium text-slate-600">
                              Catatan / Serial
                            </label>
                            <input
                              type="text"
                              value={row.catatan_item || ''}
                              onChange={(e) => handleUpdateDetailRow(idx, { catatan_item: e.target.value })}
                              placeholder="SN / kondisi..."
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveDetailRow(idx)}
                            className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                            title="Hapus baris"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Simpan Tanda Terima'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PDF Preview Modal */}
      {previewId !== null && (
        <PdfPreviewModal docType="TT" docId={previewId} onClose={() => setPreviewId(null)} />
      )}
    </div>
  );
};
