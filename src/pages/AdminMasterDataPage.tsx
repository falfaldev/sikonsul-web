import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { SpecialtyTag } from '@/components/shared/SpecialtyTag';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import {
  createFacility,
  createSpecialty,
  deleteFacility,
  deleteSpecialty,
  fetchAdminMasterData,
  toggleFacilityActive,
  toggleSpecialtyActive,
  updateFacility,
  updateSpecialty,
  type FacilityWithCount,
  type SpecialtyWithCount,
} from '@/features/admin/masterDataService';
import { formatAuthError } from '@/features/auth/verificationService';
import { useTranslation } from '@/i18n/context';
import type { AccentColor, FacilityType, SpecialtyCategory } from '@/types/database';

type TabKey = 'facilities' | 'specialties';

const FACILITY_TYPES: FacilityType[] = [
  'RSUP',
  'RSUD',
  'RS_SWASTA',
  'KLINIK',
  'PUSKESMAS',
  'PRAKTIK_MANDIRI',
];

const SPECIALTY_CATEGORIES: SpecialtyCategory[] = [
  'GENERAL',
  'SPECIALIST',
  'SUBSPECIALIST',
];

const ACCENT_COLORS: AccentColor[] = ['primary', 'mint', 'lavender', 'coral', 'neutral'];

/**
 * Admin master data page for Facilities and Specialties/Subspecialties.
 */
export function AdminMasterDataPage() {
  const { messages } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabKey>('facilities');

  const [facilities, setFacilities] = useState<FacilityWithCount[]>([]);
  const [specialties, setSpecialties] = useState<SpecialtyWithCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Facility form state (create/edit)
  const [showFacilityForm, setShowFacilityForm] = useState(false);
  const [editingFacilityId, setEditingFacilityId] = useState<string | null>(null);
  const [facName, setFacName] = useState('');
  const [facType, setFacType] = useState<FacilityType>('RS_SWASTA');
  const [facCity, setFacCity] = useState('');
  const [facProvince, setFacProvince] = useState('');
  const [facAddress, setFacAddress] = useState('');
  const [facIsSample, setFacIsSample] = useState(false);
  const [facIsActive, setFacIsActive] = useState(true);

  // Specialty form state (create/edit)
  const [showSpecialtyForm, setShowSpecialtyForm] = useState(false);
  const [editingSpecialtyId, setEditingSpecialtyId] = useState<string | null>(null);
  const [specName, setSpecName] = useState('');
  const [specCategory, setSpecCategory] = useState<SpecialtyCategory>('SPECIALIST');
  const [specParentId, setSpecParentId] = useState('');
  const [specAccent, setSpecAccent] = useState<AccentColor>('primary');
  const [specIsActive, setSpecIsActive] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<
    | { kind: 'facility'; item: FacilityWithCount }
    | { kind: 'specialty'; item: SpecialtyWithCount }
    | null
  >(null);

  const loadMasterData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminMasterData();
      setFacilities(data.facilities);
      setSpecialties(data.specialties);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMasterData();
  }, [loadMasterData]);

  function openCreateFacility() {
    setEditingFacilityId(null);
    setFacName('');
    setFacType('RS_SWASTA');
    setFacCity('');
    setFacProvince('');
    setFacAddress('');
    setFacIsSample(false);
    setFacIsActive(true);
    setShowFacilityForm(true);
  }

  function openEditFacility(f: FacilityWithCount) {
    setEditingFacilityId(f.id);
    setFacName(f.name);
    setFacType(f.facility_type);
    setFacCity(f.city);
    setFacProvince(f.province);
    setFacAddress(f.address ?? '');
    setFacIsSample(f.is_sample_data);
    setFacIsActive(f.is_active);
    setShowFacilityForm(true);
  }

  async function handleSaveFacility(e: FormEvent) {
    e.preventDefault();
    if (!facName.trim() || !facCity.trim() || !facProvince.trim()) {
      setErrorMsg('Nama fasilitas, kota, dan provinsi wajib diisi.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editingFacilityId) {
        await updateFacility(editingFacilityId, {
          name: facName,
          facility_type: facType,
          city: facCity,
          province: facProvince,
          address: facAddress,
          is_sample_data: facIsSample,
          is_active: facIsActive,
        });
        setSuccessMsg('Data fasilitas berhasil diperbarui.');
      } else {
        await createFacility({
          name: facName,
          facility_type: facType,
          city: facCity,
          province: facProvince,
          address: facAddress,
          is_sample_data: facIsSample,
        });
        setSuccessMsg('Fasilitas kesehatan baru berhasil ditambahkan.');
      }
      setShowFacilityForm(false);
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFacility(f: FacilityWithCount) {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await toggleFacilityActive(f.id, !f.is_active);
      setSuccessMsg(
        f.is_active ? 'Fasilitas dinonaktifkan.' : 'Fasilitas diaktifkan kembali.',
      );
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteFacility(f: FacilityWithCount) {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await deleteFacility(f.id);
      setSuccessMsg('Fasilitas berhasil dihapus.');
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  function openCreateSpecialty() {
    setEditingSpecialtyId(null);
    setSpecName('');
    setSpecCategory('SPECIALIST');
    setSpecParentId('');
    setSpecAccent('primary');
    setSpecIsActive(true);
    setShowSpecialtyForm(true);
  }

  function openEditSpecialty(s: SpecialtyWithCount) {
    setEditingSpecialtyId(s.id);
    setSpecName(s.name);
    setSpecCategory(s.category);
    setSpecParentId(s.parent_specialty_id ?? '');
    setSpecAccent(s.accent_color);
    setSpecIsActive(s.is_active);
    setShowSpecialtyForm(true);
  }

  async function handleSaveSpecialty(e: FormEvent) {
    e.preventDefault();
    if (!specName.trim()) {
      setErrorMsg('Nama spesialisasi wajib diisi.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      if (editingSpecialtyId) {
        await updateSpecialty(editingSpecialtyId, {
          name: specName,
          category: specCategory,
          parent_specialty_id: specParentId || null,
          accent_color: specAccent,
          is_active: specIsActive,
        });
        setSuccessMsg('Data spesialisasi berhasil diperbarui.');
      } else {
        await createSpecialty({
          name: specName,
          category: specCategory,
          parent_specialty_id: specParentId || null,
          accent_color: specAccent,
        });
        setSuccessMsg('Spesialisasi baru berhasil ditambahkan.');
      }
      setShowSpecialtyForm(false);
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSpecialty(s: SpecialtyWithCount) {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await toggleSpecialtyActive(s.id, !s.is_active);
      setSuccessMsg(
        s.is_active ? 'Spesialisasi dinonaktifkan.' : 'Spesialisasi diaktifkan kembali.',
      );
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSpecialty(s: SpecialtyWithCount) {
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await deleteSpecialty(s.id);
      setSuccessMsg('Spesialisasi berhasil dihapus.');
      await loadMasterData();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  const parentSpecialtyOptions = specialties.filter(
    (s) => s.category === 'SPECIALIST' && s.id !== editingSpecialtyId,
  );

  return (
    <AppShell mobileTitle={messages.masterData.pageTitle}>
      <div className="max-w-4xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              {messages.masterData.pageTitle}
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.masterData.pageSubtitle}
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadMasterData()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Muat Ulang
          </Button>
        </header>

        {/* Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('facilities')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-label text-label-sm transition-all ${
                activeTab === 'facilities'
                  ? 'btn-logo-primary'
                  : 'glass-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Building2 className="w-4 h-4" aria-hidden="true" />
              {messages.masterData.facilitiesTab} ({facilities.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('specialties')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-label text-label-sm transition-all ${
                activeTab === 'specialties'
                  ? 'btn-logo-primary'
                  : 'glass-subtle text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Stethoscope className="w-4 h-4" aria-hidden="true" />
              {messages.masterData.specialtiesTab} ({specialties.length})
            </button>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={activeTab === 'facilities' ? openCreateFacility : openCreateSpecialty}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {activeTab === 'facilities' ? 'Tambah Fasilitas' : 'Tambah Spesialisasi'}
          </Button>
        </div>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {loading ? (
          <LoadingState message="Memuat master data..." />
        ) : activeTab === 'facilities' ? (
          <div className="flex flex-col gap-gutter-md">
            {showFacilityForm && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {editingFacilityId ? 'Edit Fasilitas Kesehatan' : 'Tambah Fasilitas Kesehatan'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveFacility} className="flex flex-col gap-gutter-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      <Input
                        required
                        value={facName}
                        onChange={(e) => setFacName(e.target.value)}
                        placeholder="Nama fasilitas kesehatan"
                      />
                      <Select
                        value={facType}
                        onChange={(e) => setFacType(e.target.value as FacilityType)}
                      >
                        {FACILITY_TYPES.map((ft) => (
                          <option key={ft} value={ft}>
                            {messages.facilityTypes[ft]}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      <Input
                        required
                        value={facCity}
                        onChange={(e) => setFacCity(e.target.value)}
                        placeholder="Kota / Kabupaten"
                      />
                      <Input
                        required
                        value={facProvince}
                        onChange={(e) => setFacProvince(e.target.value)}
                        placeholder="Provinsi"
                      />
                    </div>
                    <Input
                      value={facAddress}
                      onChange={(e) => setFacAddress(e.target.value)}
                      placeholder="Alamat lengkap (opsional)"
                    />
                    <label className="inline-flex items-center gap-2 font-label text-label-sm">
                      <input
                        type="checkbox"
                        checked={facIsSample}
                        onChange={(e) => setFacIsSample(e.target.checked)}
                        className="h-4 w-4 rounded border-outline-strong text-primary"
                      />
                      Tandai sebagai Data Contoh Pengujian (bukan mitra resmi)
                    </label>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowFacilityForm(false)}
                      >
                        Batal
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={busy}>
                        Simpan
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {facilities.length === 0 ? (
              <EmptyState
                title="Belum ada fasilitas"
                description="Tambahkan fasilitas kesehatan baru menggunakan tombol di atas."
              />
            ) : (
              facilities.map((f) => (
                <Card key={f.id} className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-title text-title-md text-on-surface">{f.name}</p>
                      <Badge variant={f.is_active ? 'mint' : 'coral'}>
                        {f.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                      {f.is_sample_data && <Badge variant="neutral">Data Contoh</Badge>}
                    </div>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {messages.facilityTypes[f.facility_type]} · {f.city}, {f.province}
                      {f.address ? ` — ${f.address}` : ''}
                    </p>
                    <p className="font-label text-label-sm text-primary">
                      {f.doctorCount} dokter terhubung
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => openEditFacility(f)}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => void handleToggleFacility(f)}
                    >
                      <Power className="w-3.5 h-3.5" aria-hidden="true" />
                      {f.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy || f.doctorCount > 0}
                      title={
                        f.doctorCount > 0
                          ? 'Tidak dapat dihapus karena masih digunakan oleh dokter'
                          : 'Hapus fasilitas'
                      }
                      onClick={() => setPendingDelete({ kind: 'facility', item: f })}
                    >
                      <Trash2
                        className={`w-3.5 h-3.5 ${f.doctorCount > 0 ? 'opacity-40' : 'text-error'}`}
                        aria-hidden="true"
                      />
                      Hapus
                    </Button>
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {showSpecialtyForm && (
              <Card>
                <CardHeader>
                  <CardTitle>
                    {editingSpecialtyId
                      ? 'Edit Spesialisasi / Subspesialisasi'
                      : 'Tambah Spesialisasi / Subspesialisasi'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSaveSpecialty} className="flex flex-col gap-gutter-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      <Input
                        required
                        value={specName}
                        onChange={(e) => setSpecName(e.target.value)}
                        placeholder="Nama spesialisasi atau subspesialisasi"
                      />
                      <Select
                        value={specCategory}
                        onChange={(e) => setSpecCategory(e.target.value as SpecialtyCategory)}
                      >
                        {SPECIALTY_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {messages.specialtyCategories[c]}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      {specCategory === 'SUBSPECIALIST' && (
                        <Select
                          value={specParentId}
                          onChange={(e) => setSpecParentId(e.target.value)}
                        >
                          <option value="">-- Pilih Spesialisasi Induk --</option>
                          {parentSpecialtyOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </Select>
                      )}
                      <Select
                        value={specAccent}
                        onChange={(e) => setSpecAccent(e.target.value as AccentColor)}
                      >
                        {ACCENT_COLORS.map((a) => (
                          <option key={a} value={a}>
                            Warna Tag: {a}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowSpecialtyForm(false)}
                      >
                        Batal
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={busy}>
                        Simpan
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {specialties.map((s) => (
              <Card key={s.id} className="p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SpecialtyTag label={s.name} accent={s.accent_color} />
                    <Badge variant="neutral">{messages.specialtyCategories[s.category]}</Badge>
                    <Badge variant={s.is_active ? 'mint' : 'coral'}>
                      {s.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>
                  {s.parentName && (
                    <p className="font-body text-body-md text-on-surface-variant">
                      Induk Spesialisasi: {s.parentName}
                    </p>
                  )}
                  <p className="font-label text-label-sm text-primary">
                    {s.doctorCount} dokter terhubung
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => openEditSpecialty(s)}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => void handleToggleSpecialty(s)}
                  >
                    <Power className="w-3.5 h-3.5" aria-hidden="true" />
                    {s.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busy || s.doctorCount > 0}
                    title={
                      s.doctorCount > 0
                        ? 'Tidak dapat dihapus karena masih digunakan oleh dokter'
                        : 'Hapus spesialisasi'
                    }
                    onClick={() => setPendingDelete({ kind: 'specialty', item: s })}
                  >
                    <Trash2
                      className={`w-3.5 h-3.5 ${s.doctorCount > 0 ? 'opacity-40' : 'text-error'}`}
                      aria-hidden="true"
                    />
                    Hapus
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'facility'
            ? 'Hapus Fasilitas Kesehatan?'
            : 'Hapus Spesialisasi?'
        }
        description={
          pendingDelete
            ? `"${pendingDelete.item.name}" akan dihapus permanen. Operasi ini hanya diizinkan apabila belum ada dokter yang terhubung.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        destructive
        loading={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          const target = pendingDelete;
          setPendingDelete(null);
          if (target.kind === 'facility') {
            void handleDeleteFacility(target.item);
          } else {
            void handleDeleteSpecialty(target.item);
          }
        }}
      />
    </AppShell>
  );
}
