import { getSupabaseClient } from '@/lib/supabase';
import type {
  AdminPlatformMetrics,
  AuditLog,
  PlatformSetting,
} from '@/types/database';

export async function fetchAdminDashboardData(): Promise<{
  metrics: AdminPlatformMetrics;
  settings: PlatformSetting[];
  auditLogs: AuditLog[];
}> {
  const client = getSupabaseClient();

  const [metricsRes, settingsRes, logsRes] = await Promise.all([
    client.rpc('get_admin_platform_metrics'),
    client.from('platform_settings').select('*').order('key', { ascending: true }),
    client
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (metricsRes.error) throw metricsRes.error;
  if (settingsRes.error) throw settingsRes.error;
  if (logsRes.error) throw logsRes.error;

  return {
    metrics: metricsRes.data as AdminPlatformMetrics,
    settings: (settingsRes.data ?? []) as PlatformSetting[],
    auditLogs: (logsRes.data ?? []) as AuditLog[],
  };
}

export async function updatePlatformSetting(
  key: string,
  value: unknown,
): Promise<void> {
  const client = getSupabaseClient();
  const { error } = await client.rpc('update_platform_setting', {
    p_key: key,
    p_value: value,
  });
  if (error) throw error;
}
