import { ArrowLeft, FileText } from 'lucide-react';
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
 * Terms of Service page for SiKonsul.
 */
export function TermsOfServicePage() {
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
            <FileText className="w-6 h-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">Syarat & Ketentuan</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Terakhir diperbarui: Desember 2026
            </p>
          </div>
        </div>

        <Card className="glass-surface-strong">
          <CardContent className="pt-gutter-lg flex flex-col gap-gutter-lg">
            <Section title="1. Penerimaan Syarat">
              <p>
                Dengan mendaftar dan menggunakan SiKonsul, Anda menyatakan telah membaca, memahami,
                dan menyetujui Syarat &amp; Ketentuan ini. Jika Anda tidak menyetujui, harap tidak
                menggunakan platform ini.
              </p>
            </Section>

            <Section title="2. Kelayakan Pengguna">
              <p>SiKonsul hanya dapat digunakan oleh:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Dokter umum atau spesialis dengan STR dan SIP aktif yang dikeluarkan oleh
                  otoritas resmi Indonesia.
                </li>
                <li>
                  Pengguna yang telah menyelesaikan proses verifikasi kredensial dan mendapat
                  persetujuan Admin SiKonsul.
                </li>
              </ul>
              <p>
                Pembuatan akun dengan data palsu atau penyalahgunaan dokumen kredensial merupakan
                pelanggaran serius dan dapat mengakibatkan penghapusan akun serta pelaporan ke
                pihak berwenang.
              </p>
            </Section>

            <Section title="3. Tanggung Jawab Pengguna">
              <p>Sebagai pengguna, Anda bertanggung jawab untuk:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Memastikan seluruh informasi yang diberikan adalah akurat, terkini, dan sesuai
                  dengan kredensial profesional Anda.
                </li>
                <li>
                  Menjaga kerahasiaan kata sandi akun dan segera melaporkan akses tidak sah.
                </li>
                <li>
                  Menggunakan platform hanya untuk komunikasi profesional antar-dokter yang sah.
                </li>
                <li>
                  Tidak membagikan informasi yang dapat mengidentifikasi pasien di linimasa publik
                  atau ruang komunitas.
                </li>
                <li>
                  Mematuhi kode etik kedokteran, hukum yang berlaku, dan standar praktik medis
                  Indonesia.
                </li>
              </ul>
            </Section>

            <Section title="4. Konten Platform">
              <p>
                <strong>Linimasa Publik (Feed &amp; Diskusi):</strong> Hanya untuk konten
                edukatif, anonim, dan tidak memuat identitas pasien. Anda bertanggung jawab penuh
                atas konten yang Anda unggah.
              </p>
              <p>
                <strong>Ruang Konsultasi Klinis:</strong> Data kasus harus menggunakan informasi
                sintetis atau anonim sesuai ketentuan platform. SiKonsul bukan rekam medis resmi
                dan tidak menggantikan sistem informasi rumah sakit.
              </p>
              <p>
                SiKonsul berhak menghapus konten yang melanggar ketentuan tanpa pemberitahuan
                sebelumnya.
              </p>
            </Section>

            <Section title="5. Bukan Layanan Medis Langsung">
              <p>
                SiKonsul adalah platform kolaborasi profesional antar-dokter, bukan layanan
                kesehatan langsung kepada pasien. Seluruh diskusi dan rekomendasi di platform ini
                merupakan pertukaran pendapat profesional dan tidak menggantikan keputusan klinis
                dokter yang bertanggung jawab langsung terhadap pasien.
              </p>
              <p>
                SiKonsul tidak bertanggung jawab atas keputusan klinis yang diambil berdasarkan
                diskusi di platform ini.
              </p>
            </Section>

            <Section title="6. Pembatasan & Penangguhan Akun">
              <p>SiKonsul berhak menangguhkan atau menghapus akun yang:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Menyalahgunakan fitur platform untuk tujuan di luar kolaborasi klinis.</li>
                <li>Membagikan informasi pasien yang dapat mengidentifikasi individu.</li>
                <li>STR atau SIP-nya telah habis masa berlaku atau dicabut.</li>
                <li>Melakukan tindakan yang dapat merugikan pengguna lain atau platform.</li>
              </ul>
            </Section>

            <Section title="7. Perubahan Layanan">
              <p>
                SiKonsul berhak mengubah, menambah, atau menghentikan fitur platform kapan saja.
                Perubahan signifikan akan dikomunikasikan melalui notifikasi platform.
              </p>
            </Section>

            <Section title="8. Hukum yang Berlaku">
              <p>
                Syarat &amp; Ketentuan ini diatur dan ditafsirkan sesuai dengan hukum Republik
                Indonesia. Segala sengketa diselesaikan melalui musyawarah atau jalur hukum yang
                berlaku di Indonesia.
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
