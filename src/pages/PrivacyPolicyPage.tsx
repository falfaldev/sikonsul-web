import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AmbientBackground } from '@/components/shared/AmbientBackground';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-headline text-headline-sm text-on-surface">{title}</h2>
      <div className="font-body text-body-md text-on-surface-variant leading-relaxed space-y-2">
        {children}
      </div>
    </section>
  );
}

/**
 * Privacy Policy page for SiKonsul.
 */
export function PrivacyPolicyPage() {
  return (
    <div className="relative min-h-screen py-gutter-lg px-gutter-md sm:px-gutter-lg">
      <AmbientBackground />

      <div className="max-w-3xl mx-auto flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between">
          <BrandMark to="/" />
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Kembali
            </Link>
          </Button>
        </header>

        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary-container text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">Kebijakan Privasi</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Terakhir diperbarui: Desember 2026
            </p>
          </div>
        </div>

        <Card className="glass-surface-strong">
          <CardContent className="pt-gutter-lg flex flex-col gap-gutter-lg">
            <Section title="1. Tentang SiKonsul">
              <p>
                SiKonsul adalah platform kolaborasi klinis antarprofesional kesehatan yang
                memfasilitasi konsultasi medis terstruktur, jejaring dokter terverifikasi, dan
                diskusi ilmiah antar-dokter umum dan spesialis di Indonesia.
              </p>
              <p>
                Platform ini hanya terbuka untuk dokter dengan Surat Tanda Registrasi (STR) dan
                Surat Izin Praktik (SIP) aktif yang telah diverifikasi oleh tim Admin SiKonsul.
              </p>
            </Section>

            <Section title="2. Data yang Kami Kumpulkan">
              <p>Kami mengumpulkan dan memproses data berikut:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong>Data identitas profesional:</strong> Nama lengkap, gelar, spesialisasi,
                  dan fasilitas kesehatan tempat praktik.
                </li>
                <li>
                  <strong>Dokumen kredensial:</strong> Salinan STR dan SIP yang diunggah untuk
                  keperluan verifikasi. Dokumen disimpan dalam ruang penyimpanan terenkripsi dan
                  tidak dapat diakses publik.
                </li>
                <li>
                  <strong>Data akun:</strong> Alamat email profesional dan kata sandi (disimpan
                  dalam bentuk terenkripsi oleh Supabase Auth).
                </li>
                <li>
                  <strong>Konten platform:</strong> Unggahan feed, komentar, pesan privat, dan
                  catatan konsultasi klinis.
                </li>
                <li>
                  <strong>Data teknis:</strong> Log aktivitas, waktu akses, dan alamat IP untuk
                  keperluan keamanan platform.
                </li>
              </ul>
            </Section>

            <Section title="3. Privasi Klinis & Isolasi Ruang Konsultasi">
              <p>
                SiKonsul menerapkan isolasi ketat antara ruang konsultasi klinis dan linimasa
                publik:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Konten kasus konsultasi — termasuk ringkasan klinis, pesan, rekomendasi, dan
                  lampiran — hanya dapat diakses oleh dokter yang menjadi partisipan kasus
                  tersebut.
                </li>
                <li>
                  Admin SiKonsul hanya dapat melihat metrik agregat non-klinis dan tidak memiliki
                  akses ke isi kasus klinis, rekomendasi dokter, maupun percakapan privat.
                </li>
                <li>
                  Unggahan di linimasa publik (feed) harus bersifat edukatif dan anonim — dilarang
                  memuat identitas atau data yang memungkinkan pasien dikenali.
                </li>
              </ul>
            </Section>

            <Section title="4. Penggunaan Data">
              <p>Data yang dikumpulkan digunakan untuk:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Memverifikasi kredensial dokter dan mengelola akses platform.</li>
                <li>Menyediakan fitur konsultasi klinis, pesan privat, dan direktori dokter.</li>
                <li>Menjaga keamanan platform dan mendeteksi aktivitas mencurigakan.</li>
                <li>Meningkatkan kualitas layanan platform secara berkala.</li>
              </ul>
              <p>
                Kami tidak menjual, menyewakan, atau membagikan data pribadi dokter kepada pihak
                ketiga untuk keperluan komersial.
              </p>
            </Section>

            <Section title="5. Keamanan Data">
              <p>
                Seluruh data disimpan menggunakan infrastruktur Supabase dengan enkripsi standar
                industri. Dokumen STR dan SIP disimpan dalam bucket penyimpanan privat dengan akses
                berbasis token bertanda waktu.
              </p>
              <p>
                Meskipun demikian, tidak ada sistem yang sepenuhnya bebas risiko. Kami mendorong
                pengguna untuk menggunakan kata sandi yang kuat dan tidak berbagi kredensial akun.
              </p>
            </Section>

            <Section title="6. Hak Pengguna">
              <p>Sebagai pengguna terdaftar, Anda berhak untuk:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Mengakses dan memperbarui data profil profesional Anda kapan saja.</li>
                <li>Meminta penghapusan akun dan data terkait melalui Admin SiKonsul.</li>
                <li>Mengajukan keberatan atas pemrosesan data yang tidak sesuai.</li>
              </ul>
            </Section>

            <Section title="7. Perubahan Kebijakan">
              <p>
                Kebijakan Privasi ini dapat diperbarui sewaktu-waktu. Perubahan signifikan akan
                diberitahukan melalui notifikasi platform atau email terdaftar.
              </p>
            </Section>

            <Section title="8. Hubungi Kami">
              <p>
                Untuk pertanyaan terkait kebijakan privasi atau data Anda, silakan hubungi tim
                Admin SiKonsul melalui halaman platform.
              </p>
            </Section>
          </CardContent>
        </Card>

        <footer className="text-center font-label text-label-sm text-on-surface-variant pb-4">
          SiKonsul · Kolaborasi Klinis Antarprofesional Kesehatan
        </footer>
      </div>
    </div>
  );
}
