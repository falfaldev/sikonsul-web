import { ArrowLeft, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { AppShell } from '@/components/layout/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export interface PhasePlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
  useAppShell?: boolean;
}

/**
 * Honest placeholder for upcoming phases so navigation routes resolve cleanly without fabricating backend data.
 */
export function PhasePlaceholderPage({
  title,
  phase,
  description,
  useAppShell = true,
}: PhasePlaceholderPageProps) {
  const content = (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardHeader className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Badge variant="lavender">{phase}</Badge>
            <span className="font-mono text-mono-sm text-on-surface-variant">
              Dijadwalkan
            </span>
          </div>
          <CardTitle className="font-headline text-headline-md">{title}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-gutter-md">
          <div className="glass-subtle rounded-xl p-gutter-md flex items-start gap-3">
            <Layers className="w-5 h-5 text-primary shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
            <p className="font-body text-body-md text-on-surface-variant">{description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Button asChild variant="primary">
              <Link to="/">
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Kembali ke Beranda
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  if (!useAppShell) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-gutter-md">
        <AmbientBackground />
        <div className="w-full">{content}</div>
      </div>
    );
  }

  return <AppShell mobileTitle={title}>{content}</AppShell>;
}
