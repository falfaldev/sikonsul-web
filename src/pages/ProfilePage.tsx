import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  FilePlus2,
  Lock,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { ProfileAboutTab } from '@/components/shared/ProfileAboutTab';
import { ProfileConnectionsTab } from '@/components/shared/ProfileConnectionsTab';
import { ProfileHeader } from '@/components/shared/ProfileHeader';
import { ProfilePostsTab } from '@/components/shared/ProfilePostsTab';
import { ProfileTabBar, type ProfileTab } from '@/components/shared/ProfileTabBar';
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
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/features/auth/auth-context';
import { formatAuthError } from '@/features/auth/verificationService';
import {
  fetchDoctorConnectionCount,
  fetchDoctorPostCount,
} from '@/features/feed/feedService';
import {
  addDoctorFacility,
  fetchActiveFacilitiesAndSpecialties,
  fetchDoctorFacilities,
  fetchOwnCredentialChangeRequests,
  removeSecondaryDoctorFacility,
  setPrimaryDoctorFacility,
  submitCredentialChangeRequest,
  updateDoctorFacilityNotes,
  updateOwnProfessionalProfile,
  uploadDoctorAvatar,
} from '@/features/profile/profileService';
import { useTranslation } from '@/i18n/context';
import type {
  AccountRole,
  CredentialChangeRequest,
  DoctorFacility,
  Facility,
  Specialty,
} from '@/types/database';

/**
 * Own profile page — Facebook-style layout with tabs:
 * Tentang (editable) / Postingan / Diskusi / Koneksi
 */
export function ProfilePage() {
  const { messages } = useTranslation();
  const { user, profile, refreshAuthState } = useAuth();

  // ── Data ──────────────────────────────────────────────────────────────
  const [doctorFacilities, setDoctorFacilities] = useState<DoctorFacility[]>([]);
  const [allFacilities, setAllFacilities] = useState<Facility[]>([]);
  const [allSpecialties, setAllSpecialties] = useState<Specialty[]>([]);
  const [changeRequests, setChangeRequests] = useState<CredentialChangeRequest[]>([]);
  const [connectionCount, setConnectionCount] = useState(0);
  const [postCount, setPostCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // ── Tab ───────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<ProfileTab>('about');
  const [showEditForm, setShowEditForm] = useState(false);

  // ── Edit profile fields ───────────────────────────────────────────────
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [professionalPhone, setProfessionalPhone] = useState(profile?.professional_phone ?? '');
  const [educationSummary, setEducationSummary] = useState(profile?.education_summary ?? '');
  const [practiceYears, setPracticeYears] = useState(
    profile?.practice_years != null ? String(profile.practice_years) : '',
  );
  const [isAvailable, setIsAvailable] = useState(profile?.is_available_for_consult ?? true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // ── Facility management ───────────────────────────────────────────────
  const [showAddFacility, setShowAddFacility] = useState(false);
  const [newFacilityId, setNewFacilityId] = useState('');
  const [newFacilityUnit, setNewFacilityUnit] = useState('');
  const [newFacilitySchedule, setNewFacilitySchedule] = useState('');
  const [newFacilityPrimary, setNewFacilityPrimary] = useState(false);
  const [facilityActionId, setFacilityActionId] = useState<string | null>(null);
  const [editingFacilityRowId, setEditingFacilityRowId] = useState<string | null>(null);
  const [editUnit, setEditUnit] = useState('');
  const [editSchedule, setEditSchedule] = useState('');
  const [pendingRemoveFacilityId, setPendingRemoveFacilityId] = useState<string | null>(null);

  // ── Credential change ─────────────────────────────────────────────────
  const [showCredForm, setShowCredForm] = useState(false);
  const [reqRole, setReqRole] = useState<Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'>>(
    profile?.role === 'SPECIALIST' ? 'SPECIALIST' : 'GENERAL_PRACTITIONER',
  );
  const [reqSpecialtyId, setReqSpecialtyId] = useState(profile?.specialty_id ?? '');
  const [reqTitleSuffix, setReqTitleSuffix] = useState(profile?.title_suffix ?? '');
  const [reqStrNumber, setReqStrNumber] = useState('');
  const [reqSipNumber, setReqSipNumber] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqFile, setReqFile] = useState<File | null>(null);
  const [submittingCred, setSubmittingCred] = useState(false);

  // Sync form fields when profile loads
  useEffect(() => {
    if (!profile) return;
    setBio(profile.bio ?? '');
    setProfessionalPhone(profile.professional_phone ?? '');
    setEducationSummary(profile.education_summary ?? '');
    setPracticeYears(profile.practice_years != null ? String(profile.practice_years) : '');
    setIsAvailable(profile.is_available_for_consult);
    setReqRole(profile.role === 'SPECIALIST' ? 'SPECIALIST' : 'GENERAL_PRACTITIONER');
    setReqSpecialtyId(profile.specialty_id ?? '');
    setReqTitleSuffix(profile.title_suffix ?? '');
  }, [profile]);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [facRows, refData, credReqs, connCount, pCount] = await Promise.all([
        fetchDoctorFacilities(user.id),
        fetchActiveFacilitiesAndSpecialties(),
        fetchOwnCredentialChangeRequests(user.id),
        fetchDoctorConnectionCount(user.id),
        fetchDoctorPostCount(user.id),
      ]);
      setDoctorFacilities(facRows);
      setAllFacilities(refData.facilities);
      setAllSpecialties(refData.specialties);
      setChangeRequests(credReqs);
      setConnectionCount(connCount);
      setPostCount(pCount);

      const attachedIds = new Set(facRows.map((r) => r.facility_id));
      const firstAvailable = refData.facilities.find((f) => !attachedIds.has(f.id));
      setNewFacilityId(firstAvailable?.id ?? refData.facilities[0]?.id ?? '');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user || !profile) {
    return (
      <AppShell mobileTitle={messages.profile.pageTitle}>
        <LoadingState message="Memuat profil dokter..." />
      </AppShell>
    );
  }

  const availableFacilitiesToAdd = allFacilities.filter(
    (f) => !doctorFacilities.some((df) => df.facility_id === f.id),
  );
  const hasPendingCredRequest = changeRequests.some((r) => r.status === 'PENDING');

  // ── Handlers ──────────────────────────────────────────────────────────

  async function handleAvatarUpload(file: File) {
    if (!user) return;
    setUploadingAvatar(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await uploadDoctorAvatar(user.id, file);
      await refreshAuthState();
      setSuccessMsg('Foto profil berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    const parsedYears = practiceYears.trim() === '' ? null : Number(practiceYears);
    if (parsedYears !== null && (!Number.isInteger(parsedYears) || parsedYears < 0 || parsedYears > 80)) {
      setErrorMsg('Lama pengalaman praktik harus antara 0–80 tahun.');
      setSavingProfile(false);
      return;
    }
    try {
      await updateOwnProfessionalProfile({
        userId: user.id,
        bio,
        professionalPhone,
        educationSummary,
        practiceYears: parsedYears,
        isAvailableForConsult: isAvailable,
      });
      await refreshAuthState();
      setSuccessMsg(messages.profile.saveProfileSuccess);
      setShowEditForm(false);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddFacility(e: FormEvent) {
    e.preventDefault();
    if (!newFacilityId) return;
    setFacilityActionId('new');
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await addDoctorFacility({
        facilityId: newFacilityId,
        isPrimary: newFacilityPrimary || doctorFacilities.length === 0,
        departmentOrUnit: newFacilityUnit,
        scheduleNote: newFacilitySchedule,
      });
      setShowAddFacility(false);
      setNewFacilityUnit('');
      setNewFacilitySchedule('');
      setNewFacilityPrimary(false);
      await Promise.all([loadData(), refreshAuthState()]);
      setSuccessMsg('Fasilitas praktik berhasil ditambahkan.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setFacilityActionId(null);
    }
  }

  async function handleSetPrimary(rowId: string) {
    setFacilityActionId(rowId);
    try {
      await setPrimaryDoctorFacility(rowId);
      await Promise.all([loadData(), refreshAuthState()]);
      setSuccessMsg('Fasilitas utama berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setFacilityActionId(null);
    }
  }

  async function handleSaveFacilityNotes(rowId: string) {
    setFacilityActionId(rowId);
    try {
      await updateDoctorFacilityNotes({
        doctorFacilityId: rowId,
        departmentOrUnit: editUnit,
        scheduleNote: editSchedule,
      });
      setEditingFacilityRowId(null);
      await loadData();
      setSuccessMsg('Catatan fasilitas berhasil disimpan.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setFacilityActionId(null);
    }
  }

  async function handleRemoveFacility(rowId: string) {
    setFacilityActionId(rowId);
    try {
      await removeSecondaryDoctorFacility(rowId);
      setPendingRemoveFacilityId(null);
      await loadData();
      setSuccessMsg('Fasilitas tambahan berhasil dihapus.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setFacilityActionId(null);
    }
  }

  async function handleSubmitCredChange(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmittingCred(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await submitCredentialChangeRequest({
        userId: user.id,
        requestedRole: reqRole,
        requestedSpecialtyId: reqSpecialtyId || null,
        requestedTitleSuffix: reqTitleSuffix,
        strNumber: reqStrNumber,
        sipNumber: reqSipNumber,
        supportingFile: reqFile,
        reason: reqReason,
      });
      setShowCredForm(false);
      setReqStrNumber('');
      setReqSipNumber('');
      setReqReason('');
      setReqFile(null);
      await loadData();
      setSuccessMsg('Pengajuan perubahan kredensial berhasil dikirim.');
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSubmittingCred(false);
    }
  }

  // ── Tab definitions ───────────────────────────────────────────────────
  const tabs = [
    { id: 'about' as ProfileTab, label: 'Tentang' },
    { id: 'posts' as ProfileTab, label: 'Postingan', count: postCount },
    { id: 'discussions' as ProfileTab, label: 'Diskusi' },
    { id: 'connections' as ProfileTab, label: 'Koneksi', count: connectionCount },
  ];

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <AppShell
      mobileTitle={messages.profile.pageTitle}
      rightSidebar={
        <div className="flex flex-col gap-gutter-lg">
          <section className="glass-subtle rounded-2xl p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="font-title text-title-md text-on-surface">Perlindungan Kredensial</h2>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              {messages.profile.credentialsLockNotice}
            </p>
          </section>

          <section className="bg-mint-container/90 border border-mint/40 text-on-mint-container rounded-2xl p-gutter-md flex flex-col gap-1.5">
            <p className="font-label text-label-lg">Status Kolaborasi</p>
            <p className="font-body text-body-md">
              {profile.is_available_for_consult
                ? 'Profil Anda tampil sebagai siap menerima permintaan konsultasi dari dokter lain.'
                : 'Profil Anda sedang ditandai tidak menerima konsultasi baru sementara.'}
            </p>
          </section>
        </div>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">

        {/* ── Profile Header ── */}
        <ProfileHeader
          doctorId={user.id}
          avatarUrl={profile.avatar_url}
          fullName={profile.full_name}
          titlePrefix={profile.title_prefix}
          titleSuffix={profile.title_suffix}
          role={profile.role}
          verificationStatus={profile.verification_status}
          specialtyName={profile.specialty?.name ?? null}
          specialtyAccent={profile.specialty?.accent_color ?? null}
          facilityName={profile.facility?.name ?? null}
          facilityCity={profile.facility?.city ?? null}
          practiceYears={profile.practice_years}
          isAvailableForConsult={profile.is_available_for_consult}
          connectionCount={connectionCount}
          postCount={postCount}
          isOwnProfile
          onAvatarUpload={(f) => void handleAvatarUpload(f)}
          avatarUploading={uploadingAvatar}
        />

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {/* ── Tab Bar ── */}
        <ProfileTabBar active={activeTab} tabs={tabs} onChange={setActiveTab} />

        {/* ── Tab: Tentang ── */}
        {activeTab === 'about' && (
          <div className="flex flex-col gap-gutter-lg">

            {/* ── Informasi Profesional — tampil dulu, edit kalau perlu ── */}
            <ProfileAboutTab
              bio={bio}
              educationSummary={educationSummary}
              practiceYears={profile.practice_years}
              professionalPhone={professionalPhone}
              facilities={doctorFacilities}
              isAvailableForConsult={profile.is_available_for_consult}
              isOwnProfile
              onEditClick={() => setShowEditForm((p) => !p)}
            />

            {/* Form edit — muncul hanya kalau tombol Edit diklik */}
            {showEditForm && (
              <div className="glass-surface rounded-2xl p-5 flex flex-col gap-4 border border-primary/20">
                <div className="flex items-center justify-between">
                  <p className="font-label text-label-lg text-on-surface">Edit Informasi Profesional</p>
                  <button
                    type="button"
                    onClick={() => setShowEditForm(false)}
                    className="font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                  >
                    Tutup
                  </button>
                </div>

                <form onSubmit={(e) => void handleSaveProfile(e)} className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profile-bio" className="font-label text-label-sm text-on-surface-variant">Bio & Fokus Klinis</label>
                    <Textarea
                      id="profile-bio"
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Ceritakan pengalaman klinis, bidang minat, atau cara kamu berkolaborasi..."
                      className="resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-edu" className="font-label text-label-sm text-on-surface-variant">Pendidikan</label>
                      <Input id="profile-edu" value={educationSummary} onChange={(e) => setEducationSummary(e.target.value)} placeholder="FK UI · Fellowship..." />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-years" className="font-label text-label-sm text-on-surface-variant">Tahun Praktik</label>
                      <Input id="profile-years" type="number" min={0} max={80} value={practiceYears} onChange={(e) => setPracticeYears(e.target.value)} placeholder="8" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-phone" className="font-label text-label-sm text-on-surface-variant">Kontak</label>
                      <Input id="profile-phone" type="tel" value={professionalPhone} onChange={(e) => setProfessionalPhone(e.target.value)} placeholder="+62 812-xxxx" />
                    </div>
                  </div>

                  <div className="glass-subtle rounded-xl p-3.5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-label text-label-lg text-on-surface">Tersedia untuk konsultasi</p>
                      <p className="font-body text-body-md text-on-surface-variant">Dokter lain bisa mengirim permintaan konsultasi kepada kamu.</p>
                    </div>
                    <input type="checkbox" checked={isAvailable} onChange={(e) => setIsAvailable(e.target.checked)} className="h-5 w-5 rounded border-outline-strong text-primary focus:ring-primary/40" />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setShowEditForm(false)}>Batal</Button>
                    <Button type="submit" variant="primary" size="sm" disabled={savingProfile}>
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      {savingProfile ? 'Menyimpan...' : 'Simpan'}
                    </Button>
                  </div>
                </form>
              </div>
            )}

            {/* ── Facility management ── */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-headline text-headline-sm">
                    {messages.profile.facilitiesSectionTitle}
                  </CardTitle>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Wajib 1 fasilitas utama. Dapat ditambah fasilitas praktik lain.
                  </p>
                </div>
                {availableFacilitiesToAdd.length > 0 && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setShowAddFacility((p) => !p)}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tambah Faskes
                  </Button>
                )}
              </CardHeader>
              <CardContent className="flex flex-col gap-gutter-md">
                {showAddFacility && (
                  <form
                    onSubmit={handleAddFacility}
                    className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-gutter-sm"
                  >
                    <p className="font-label text-label-lg text-on-surface">Tambahkan Fasilitas Praktik</p>
                    <Select value={newFacilityId} onChange={(e) => setNewFacilityId(e.target.value)}>
                      {availableFacilitiesToAdd.map((f) => (
                        <option key={f.id} value={f.id}>{f.name} — {f.city}</option>
                      ))}
                    </Select>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      <Input value={newFacilityUnit} onChange={(e) => setNewFacilityUnit(e.target.value)} placeholder="Unit / Poli" />
                      <Input value={newFacilitySchedule} onChange={(e) => setNewFacilitySchedule(e.target.value)} placeholder="Jadwal (mis. Senin–Rabu)" />
                    </div>
                    <label className="inline-flex items-center gap-2 font-label text-label-sm text-on-surface">
                      <input
                        type="checkbox"
                        checked={newFacilityPrimary}
                        onChange={(e) => setNewFacilityPrimary(e.target.checked)}
                        className="h-4 w-4 rounded border-outline-strong text-primary"
                      />
                      Jadikan fasilitas utama
                    </label>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setShowAddFacility(false)}>Batal</Button>
                      <Button type="submit" variant="primary" size="sm" disabled={facilityActionId === 'new'}>
                        {facilityActionId === 'new' ? 'Menambahkan...' : 'Simpan Faskes'}
                      </Button>
                    </div>
                  </form>
                )}

                {loading ? (
                  <LoadingState message="Memuat fasilitas..." />
                ) : doctorFacilities.length === 0 ? (
                  <EmptyState title="Belum ada fasilitas" description="Tambahkan minimal satu fasilitas utama." />
                ) : (
                  <ul className="flex flex-col gap-gutter-sm">
                    {doctorFacilities.map((df) => {
                      const fac = df.facility;
                      const isEditing = editingFacilityRowId === df.id;
                      return (
                        <li key={df.id} className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-2">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <Building2 className="w-4 h-4 text-primary shrink-0 mt-1" aria-hidden="true" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-title text-title-md text-on-surface">{fac?.name ?? df.facility_id}</p>
                                  {df.is_primary && <Badge variant="mint">Fasilitas Utama</Badge>}
                                  {fac?.is_sample_data && <Badge variant="neutral">Data Contoh</Badge>}
                                </div>
                                {fac && (
                                  <p className="font-body text-body-md text-on-surface-variant">
                                    {messages.facilityTypes[fac.facility_type]} · {fac.city}, {fac.province}
                                    {fac.address ? ` — ${fac.address}` : ''}
                                  </p>
                                )}
                                {(df.department_or_unit || df.schedule_note) && !isEditing && (
                                  <p className="font-label text-label-sm text-on-surface-variant pt-1">
                                    {[df.department_or_unit, df.schedule_note].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {!df.is_primary && (
                                <Button type="button" variant="secondary" size="sm" disabled={facilityActionId === df.id} onClick={() => void handleSetPrimary(df.id)}>
                                  <Star className="w-3.5 h-3.5" aria-hidden="true" />
                                  Jadikan Utama
                                </Button>
                              )}
                              <Button type="button" variant="ghost" size="sm" onClick={() => {
                                if (isEditing) { setEditingFacilityRowId(null); }
                                else { setEditingFacilityRowId(df.id); setEditUnit(df.department_or_unit ?? ''); setEditSchedule(df.schedule_note ?? ''); }
                              }}>
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Edit
                              </Button>
                              {!df.is_primary && (
                                <Button type="button" variant="ghost" size="sm" disabled={facilityActionId === df.id} onClick={() => setPendingRemoveFacilityId(df.id)}>
                                  <Trash2 className="w-3.5 h-3.5 text-error" strokeWidth={1.75} aria-hidden="true" />
                                  Hapus
                                </Button>
                              )}
                            </div>
                          </div>
                          {isEditing && (
                            <div className="pt-2 border-t border-outline flex flex-col sm:flex-row gap-2">
                              <Input value={editUnit} onChange={(e) => setEditUnit(e.target.value)} placeholder="Unit / Departemen" />
                              <Input value={editSchedule} onChange={(e) => setEditSchedule(e.target.value)} placeholder="Catatan jadwal" />
                              <Button type="button" variant="primary" size="sm" disabled={facilityActionId === df.id} onClick={() => void handleSaveFacilityNotes(df.id)}>Simpan</Button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            {/* ── Credential management ── */}
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-headline text-headline-sm">
                    {messages.profile.credentialsSectionTitle}
                  </CardTitle>
                  <p className="font-body text-body-md text-on-surface-variant">
                    {messages.profile.credentialsLockNotice}
                  </p>
                </div>
                {!hasPendingCredRequest && (
                  <Button type="button" variant="secondary" size="sm" onClick={() => setShowCredForm((p) => !p)}>
                    <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                    Ajukan Perubahan Kredensial
                  </Button>
                )}
              </CardHeader>
              <CardContent className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm glass-subtle rounded-xl p-gutter-md">
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Peran Terverifikasi</p>
                    <p className="font-title text-title-md text-on-surface">{messages.roles[profile.role]}</p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Kompetensi / Spesialisasi</p>
                    <p className="font-title text-title-md text-on-surface">{profile.specialty?.name ?? '-'}</p>
                  </div>
                  <div>
                    <p className="font-label text-label-sm text-on-surface-variant">Gelar Belakang</p>
                    <p className="font-title text-title-md text-on-surface">{profile.title_suffix || '-'}</p>
                  </div>
                </div>

                {showCredForm && (
                  <form onSubmit={handleSubmitCredChange} className="glass-subtle rounded-xl p-gutter-md flex flex-col gap-gutter-sm">
                    <h3 className="font-title text-title-md text-on-surface">Formulir Pengajuan Perubahan Kredensial</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="cred-role" className="font-label text-label-sm">Peran Diajukan</label>
                        <Select id="cred-role" value={reqRole} onChange={(e) => setReqRole(e.target.value as Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'>)}>
                          <option value="GENERAL_PRACTITIONER">Dokter Umum</option>
                          <option value="SPECIALIST">Dokter Spesialis / Subspesialis</option>
                        </Select>
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="cred-spec" className="font-label text-label-sm">Spesialisasi Baru</label>
                        <Select id="cred-spec" value={reqSpecialtyId} onChange={(e) => setReqSpecialtyId(e.target.value)}>
                          {allSpecialties.map((s) => (
                            <option key={s.id} value={s.id}>{s.name} ({messages.specialtyCategories[s.category]})</option>
                          ))}
                        </Select>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <label htmlFor="cred-suffix" className="font-label text-label-sm">Gelar Baru</label>
                        <Input id="cred-suffix" value={reqTitleSuffix} onChange={(e) => setReqTitleSuffix(e.target.value)} placeholder="mis. Sp.JP(K)" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="cred-str" className="font-label text-label-sm">Nomor STR Terbaru</label>
                        <Input id="cred-str" required value={reqStrNumber} onChange={(e) => setReqStrNumber(e.target.value)} placeholder="Nomor STR" />
                      </div>
                      <div className="flex flex-col gap-1">
                        <label htmlFor="cred-sip" className="font-label text-label-sm">Nomor SIP Terbaru</label>
                        <Input id="cred-sip" required value={reqSipNumber} onChange={(e) => setReqSipNumber(e.target.value)} placeholder="Nomor SIP" />
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="cred-doc" className="font-label text-label-sm">Dokumen Pendukung (PDF/JPG/PNG, maks. 5 MB)</label>
                      <label htmlFor="cred-doc" className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-outline-strong glass-subtle hover:bg-white cursor-pointer font-body text-body-md text-on-surface-variant">
                        <Upload className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                        <span className="truncate">{reqFile ? reqFile.name : 'Pilih file dokumen...'}</span>
                      </label>
                      <input id="cred-doc" type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => setReqFile(e.target.files?.[0] ?? null)} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor="cred-reason" className="font-label text-label-sm">Alasan Pengajuan</label>
                      <Textarea id="cred-reason" rows={2} required value={reqReason} onChange={(e) => setReqReason(e.target.value)} placeholder="Contoh: Pembaruan sertifikat kompetensi subspesialis..." />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setShowCredForm(false)}>Batal</Button>
                      <Button type="submit" variant="primary" size="sm" disabled={submittingCred}>
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        {submittingCred ? 'Mengirim...' : 'Kirim Pengajuan'}
                      </Button>
                    </div>
                  </form>
                )}

                {changeRequests.length > 0 && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-outline">
                    <p className="font-label text-label-sm text-on-surface-variant">Riwayat Pengajuan</p>
                    {changeRequests.map((req) => (
                      <div key={req.id} className="glass-subtle rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-label text-label-lg text-on-surface">
                            {req.requested_specialty?.name ?? 'Perubahan Kredensial'}
                            {req.requested_title_suffix ? ` (${req.requested_title_suffix})` : ''}
                          </p>
                          <p className="font-body text-body-md text-on-surface-variant">
                            {req.reason}
                            {req.review_notes ? ` · Catatan Admin: ${req.review_notes}` : ''}
                          </p>
                        </div>
                        <Badge variant={req.status === 'APPROVED' ? 'mint' : req.status === 'REJECTED' ? 'coral' : 'lavender'}>
                          {messages.verificationStatus[req.status]}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* ── Tab: Postingan ── */}
        {activeTab === 'posts' && (
          <ProfilePostsTab
            doctorId={user.id}
            currentUserId={user.id}
            emptyTitle="Belum ada postingan"
            emptyDescription="Anda belum membagikan wawasan klinis atau panduan di linimasa publik."
          />
        )}

        {/* ── Tab: Diskusi ── */}
        {activeTab === 'discussions' && (
          <ProfilePostsTab
            doctorId={user.id}
            currentUserId={user.id}
            categoryFilter="DISCUSSION"
            emptyTitle="Belum ada diskusi ilmiah"
            emptyDescription="Anda belum memulai diskusi ilmiah di platform SiKonsul."
          />
        )}

        {/* ── Tab: Koneksi ── */}
        {activeTab === 'connections' && (
          <ProfileConnectionsTab doctorId={user.id} currentUserId={user.id} />
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingRemoveFacilityId)}
        title="Hapus Fasilitas Tambahan?"
        description="Fasilitas praktik tambahan ini akan dihapus. Anda dapat menambahkannya kembali kapan saja."
        confirmLabel="Hapus Faskes"
        destructive
        loading={Boolean(pendingRemoveFacilityId && facilityActionId === pendingRemoveFacilityId)}
        onCancel={() => setPendingRemoveFacilityId(null)}
        onConfirm={() => {
          if (pendingRemoveFacilityId) void handleRemoveFacility(pendingRemoveFacilityId);
        }}
      />
    </AppShell>
  );
}
