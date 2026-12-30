import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  RefreshCw,
  Save,
  Search,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import {
  ErrorState,
  LoadingState,
  SuccessBanner,
} from '@/components/shared/StateFeedback';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  fetchAdminDashboardData,
  updatePlatformSetting,
} from '@/features/admin/adminMonitoringService';
import { formatAuthError } from '@/features/auth/verificationService';
import type {
  AdminPlatformMetrics,
  AuditLog,
  PlatformSetting,
} from '@/types/database';

/**
 * Admin Platform Monitoring, Settings & Audit Log Dashboard (/admin).
 * Strictly non-clinical: displays aggregate statistics, settings, and security audit trail only.
 */
export function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<AdminPlatformMetrics | null>(null);
  const [settings, setSettings] = useState<PlatformSetting[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [logSearch, setLogSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminDashboardData();
      setMetrics(data.metrics);
      setSettings(data.settings);
      setAuditLogs(data.auditLogs);

      const initialDrafts: Record<string, string> = {};
      for (const s of data.settings) {
        initialDrafts[s.key] =
          typeof s.value === 'string' ? s.value : JSON.stringify(s.value);
      }
      setDraftValues(initialDrafts);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveSetting(setting: PlatformSetting) {
    setSavingKey(setting.key);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const raw = draftValues[setting.key] ?? '';
      let parsed: unknown = raw;
      if (typeof setting.value === 'boolean') {
        parsed = raw.trim().toLowerCase() === 'true';
      } else if (typeof setting.value === 'number') {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          throw new Error('Nilai pengaturan harus berupa angka yang valid.');
        }
        parsed = num;
      } else {
        parsed = raw.trim();
      }

      await updatePlatformSetting(setting.key, parsed);
      setSuccessMsg(`Pengaturan "${setting.key}" berhasil disimpan.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setSavingKey(null);
    }
  }

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.resource_type.toLowerCase().includes(q) ||
        JSON.stringify(l.metadata).toLowerCase().includes(q),
    );
  }, [auditLogs, logSearch]);

  return (
    <AppShell mobileTitle="Monitoring & Audit Admin">
      <div className="max-w-5xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-on-surface">
              Monitoring Platform &amp; Audit Log
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Pantau statistik platform non-klinis, kelola pengaturan sistem, dan tinjau jejak
              audit keamanan.
            </p>
          </div>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadAll()}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Muat Ulang
          </Button>
        </header>

        <div className="bg-primary-container/90 border border-primary/20 text-on-primary-container rounded-2xl px-gutter-md py-3 flex items-center gap-2.5 backdrop-blur-md">
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <p className="font-label text-label-sm">
            Isolasi Privasi Klinis: Admin hanya melihat metrik agregat dan log kejadian tanpa
            akses ke isi kasus klinis, rekomendasi dokter, maupun pesan privat.
          </p>
        </div>

        {successMsg && <SuccessBanner message={successMsg} />}
        {errorMsg && <ErrorState message={errorMsg} />}

        {loading || !metrics ? (
          <LoadingState message="Memuat data monitoring platform..." />
        ) : (
          <>
            {/* Aggregate Metrics Grid */}
            <section
              aria-label="Statistik platform"
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-gutter-md"
            >
              <Card className="p-gutter-md hover:shadow-glass-lg">
                <p className="font-label text-label-sm text-on-surface-variant">
                  Dokter Terverifikasi
                </p>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">
                  {metrics.approved_doctors}
                </p>
                <p className="font-label text-label-sm text-on-surface-variant">
                  GP: {metrics.approved_gp} · Sp: {metrics.approved_specialists}
                </p>
              </Card>

              <Card className="p-gutter-md hover:shadow-glass-lg">
                <p className="font-label text-label-sm text-on-surface-variant">
                  Antrean Verifikasi
                </p>
                <p className="font-headline text-headline-md text-primary tabular-nums">
                  {metrics.pending_verifications + metrics.pending_credential_changes}
                </p>
                <Link
                  to="/admin/verifications"
                  className="font-label text-label-sm text-primary hover:underline"
                >
                  Tinjau antrean →
                </Link>
              </Card>

              <Card className="p-gutter-md hover:shadow-glass-lg">
                <p className="font-label text-label-sm text-on-surface-variant">
                  Total Konsultasi (Agregat)
                </p>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">
                  {metrics.total_consultations}
                </p>
                <p className="font-label text-label-sm text-success">
                  Selesai: {metrics.completed_consultations}
                </p>
              </Card>

              <Card className="p-gutter-md hover:shadow-glass-lg">
                <p className="font-label text-label-sm text-on-surface-variant">
                  Postingan &amp; Video Meeting
                </p>
                <p className="font-headline text-headline-md text-on-surface tabular-nums">
                  {metrics.total_public_posts} / {metrics.total_video_meetings}
                </p>
                <p className="font-label text-label-sm text-on-surface-variant">
                  Faskes: {metrics.active_facilities} · Spesialis: {metrics.active_specialties}
                </p>
              </Card>
            </section>

            {/* Platform Settings */}
            <Card>
              <CardHeader className="flex flex-row items-center gap-2">
                <Settings className="w-4 h-4 text-primary" aria-hidden="true" />
                <CardTitle className="font-headline text-headline-sm">
                  Pengaturan Platform
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-gutter-sm">
                {settings.map((setting) => (
                  <div
                    key={setting.key}
                    className="glass-subtle rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-mono-sm text-primary">{setting.key}</p>
                      <p className="font-body text-body-md text-on-surface-variant">
                        {setting.description || '-'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Input
                        value={draftValues[setting.key] ?? ''}
                        onChange={(e) =>
                          setDraftValues((prev) => ({
                            ...prev,
                            [setting.key]: e.target.value,
                          }))
                        }
                        className="w-56"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        disabled={savingKey === setting.key}
                        onClick={() => void handleSaveSetting(setting)}
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        Simpan
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Audit Log Explorer */}
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" aria-hidden="true" />
                  <CardTitle className="font-headline text-headline-sm">
                    Audit Log Aktivitas ({filteredLogs.length})
                  </CardTitle>
                </div>
                <div className="relative flex items-center w-full sm:w-72">
                  <Search
                    className="w-4 h-4 absolute left-3 text-on-surface-variant pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    type="search"
                    className="pl-9"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Filter aksi atau resource..."
                  />
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-xl border border-outline">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-white/75 sticky top-0 backdrop-blur-md border-b border-outline">
                      <tr>
                        <th className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-variant">
                          Aksi
                        </th>
                        <th className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-variant">
                          Resource
                        </th>
                        <th className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-variant">
                          Metadata
                        </th>
                        <th className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-variant text-right">
                          Waktu
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline">
                      {filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-white/55 transition-colors">
                          <td className="px-3.5 py-2.5 whitespace-nowrap">
                            <Badge variant="primary">{log.action}</Badge>
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-mono-sm text-on-surface whitespace-nowrap">
                            {log.resource_type}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono text-mono-sm text-on-surface-variant break-all max-w-xs">
                            {JSON.stringify(log.metadata)}
                          </td>
                          <td className="px-3.5 py-2.5 font-label text-label-sm text-on-surface-variant whitespace-nowrap text-right">
                            {new Date(log.created_at).toLocaleString('id-ID')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
