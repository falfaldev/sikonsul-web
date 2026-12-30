import { ArrowLeft, Compass } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

/**
 * Custom 404 Not Found page — provides helpful navigation instead of silent redirect.
 */
export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-gutter-md">
      <AmbientBackground />

      <div className="max-w-md w-full flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between">
          <BrandMark to="/" />
        </header>

        <Card className="glass-surface-strong text-center">
          <CardContent className="pt-gutter-lg flex flex-col items-center gap-gutter-md">
            <div className="w-16 h-16 rounded-2xl bg-primary-container text-primary flex items-center justify-center mx-auto">
              <Compass className="w-8 h-8" strokeWidth={1.5} aria-hidden="true" />
            </div>

            <div className="flex flex-col gap-2">
              <p className="font-mono text-mono-sm text-on-surface-variant">Error 404</p>
              <h1 className="font-headline text-headline-md text-on-surface">
                Halaman Tidak Ditemukan
              </h1>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Halaman yang Anda cari tidak tersedia atau tautan mungkin sudah tidak aktif.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Kembali
              </Button>
              <Button asChild variant="primary">
                <Link to="/">Ke Beranda</Link>
              </Button>
            </div>

            <div className="pt-gutter-sm border-t border-outline w-full grid grid-cols-2 gap-2 text-left">
              <Link
                to="/feed"
                className="glass-subtle rounded-xl p-3 hover:bg-white transition-colors"
              >
                <p className="font-label text-label-lg text-on-surface">Linimasa Medis</p>
                <p className="font-body text-body-md text-on-surface-variant">Feed &amp; Diskusi</p>
              </Link>
              <Link
                to="/discover"
                className="glass-subtle rounded-xl p-3 hover:bg-white transition-colors"
              >
                <p className="font-label text-label-lg text-on-surface">Cari Dokter</p>
                <p className="font-body text-body-md text-on-surface-variant">Direktori Terverifikasi</p>
              </Link>
              <Link
                to="/consultations"
                className="glass-subtle rounded-xl p-3 hover:bg-white transition-colors"
              >
                <p className="font-label text-label-lg text-on-surface">Konsultasi</p>
                <p className="font-body text-body-md text-on-surface-variant">Ruang Klinis Privat</p>
              </Link>
              <Link
                to="/messages"
                className="glass-subtle rounded-xl p-3 hover:bg-white transition-colors"
              >
                <p className="font-label text-label-lg text-on-surface">Pesan</p>
                <p className="font-body text-body-md text-on-surface-variant">Chat Antar-Dokter</p>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
