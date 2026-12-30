import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Clock,
  Compass,
  Globe,
  Lock,
  Mail,
  MapPin,
  Menu,
  MessagesSquare,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';

/* ─────────────────────────────────────────────────────────────────────────────
   Images
───────────────────────────────────────────────────────────────────────────── */
const IMG = {
  /**
   * Hero — dokter wanita jas putih dengan laptop (mirip foto yang dikirim user).
   * Pexels free license.
   */
  heroPrimary:
    'https://images.pexels.com/photos/8376187/pexels-photo-8376187.jpeg?auto=compress&cs=tinysrgb&w=1920&h=1280&fit=crop',
  heroFallback:
    'https://images.pexels.com/photos/5207114/pexels-photo-5207114.jpeg?auto=compress&cs=tinysrgb&w=1920&h=1280&fit=crop',

  // Spesialis showcase — 3 dokter berbeda
  drNadia:
    'https://images.pexels.com/photos/5234519/pexels-photo-5234519.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
  drBudi:
    'https://images.pexels.com/photos/5452268/pexels-photo-5452268.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
  drSiti:
    'https://images.pexels.com/photos/5998455/pexels-photo-5998455.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',

  // Privacy banner — dokter konsultasi privat
  privacy:
    'https://images.pexels.com/photos/5327864/pexels-photo-5327864.jpeg?auto=compress&cs=tinysrgb&w=900&h=700&fit=crop',

  // Discussion cards
  cardioRoom:
    'https://images.pexels.com/photos/5452193/pexels-photo-5452193.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
  multiDisc:
    'https://images.pexels.com/photos/6129507/pexels-photo-6129507.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
  forumKlinis:
    'https://images.pexels.com/photos/8460047/pexels-photo-8460047.jpeg?auto=compress&cs=tinysrgb&w=400&h=400&fit=crop',
};

/* ─────────────────────────────────────────────────────────────────────────────
   Landing Page
───────────────────────────────────────────────────────────────────────────── */
export function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [regEmail, setRegEmail] = useState('');
  const [heroError, setHeroError] = useState(false);

  const heroSrc = heroError ? IMG.heroFallback : IMG.heroPrimary;

  return (
    <div
      className="antialiased min-h-screen flex flex-col"
      style={{
        fontFamily:
          "'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
        /* Match app background exactly */
        backgroundImage:
          'linear-gradient(135deg, #F7FCFA 0%, #EEF8F6 48%, #E1F5EE 100%)',
        backgroundAttachment: 'fixed',
        color: '#172E33',
      }}
    >
      {/* ════════════════════════════════════════════════════════════════════
          STICKY HEADER — glass morphism
      ═══════════════════════════════════════════════════════════════════════ */}
      <header className="sticky top-0 z-30 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1280px] mx-auto glass-surface-strong rounded-2xl px-5 sm:px-7 h-[68px] flex items-center justify-between gap-6">

          {/* Logo — same BrandMark used everywhere in the app */}
          <BrandMark to="/" />

          {/* Center nav */}
          <nav aria-label="Navigasi Utama" className="hidden md:flex items-center gap-7">
            {[
              { href: '#beranda', label: 'Beranda' },
              { href: '#fitur',   label: 'Fitur' },
              { href: '#spesialis', label: 'Spesialis' },
              { href: '#diskusi', label: 'Diskusi' },
              { href: '#kontak',  label: 'Kontak' },
            ].map(({ href, label }, i) => (
              <a
                key={href}
                href={href}
                className="text-[14px] font-medium transition-colors hover:text-[#008A7A]"
                style={{ color: i === 0 ? '#172E33' : '#516B70' }}
              >
                {label}
              </a>
            ))}
          </nav>

          {/* CTA row */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              to="/login"
              className="px-4 py-2 text-[14px] font-semibold rounded-xl glass-subtle text-on-surface hover:bg-white/80 transition-all"
            >
              Masuk
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-[14px] font-semibold rounded-xl btn-logo-primary"
            >
              Daftar Dokter
            </Link>
          </div>

          {/* Mobile toggle */}
          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((p) => !p)}
            className="md:hidden p-2 rounded-xl glass-subtle text-on-surface"
          >
            {mobileOpen
              ? <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              : <Menu className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile drawer */}
        {mobileOpen && (
          <div className="md:hidden max-w-[1280px] mx-auto mt-2 glass-surface-strong rounded-2xl px-5 py-4 flex flex-col gap-3">
            {['Beranda', 'Fitur', 'Spesialis', 'Diskusi', 'Kontak'].map((label, i) => (
              <a
                key={label}
                href={['#beranda','#fitur','#spesialis','#diskusi','#kontak'][i]}
                onClick={() => setMobileOpen(false)}
                className="py-2 text-[15px] font-medium"
                style={{ color: i === 0 ? '#172E33' : '#516B70' }}
              >
                {label}
              </a>
            ))}
            <div className="pt-3 border-t border-outline flex flex-col gap-2.5">
              <Link
                to="/login"
                className="text-center py-2.5 text-[14px] font-semibold rounded-xl glass-subtle text-on-surface"
                onClick={() => setMobileOpen(false)}
              >
                Masuk
              </Link>
              <Link
                to="/register"
                className="text-center py-2.5 text-[14px] font-semibold rounded-xl btn-logo-primary"
                onClick={() => setMobileOpen(false)}
              >
                Daftar Dokter
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">

        {/* ════════════════════════════════════════════════════════════════════
            HERO — split layout: teks kiri, foto kanan dengan degradasi
        ═══════════════════════════════════════════════════════════════════════ */}
        <section
          id="beranda"
          className="relative overflow-hidden"
          style={{ minHeight: '82vh' }}
        >
          {/* ── Foto kanan — absolute, hanya mengisi separuh kanan layar ── */}
          <div className="hidden lg:block absolute top-0 right-0 w-[55%] h-full z-0">
            <img
              src={heroSrc}
              alt="Dokter menggunakan laptop untuk konsultasi"
              className="w-full h-full object-cover object-left-top"
              onError={() => setHeroError(true)}
            />
            {/* Degradasi dari kiri foto ke background app */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to right, #EEF8F6 0%, rgba(238,248,246,0.92) 18%, rgba(238,248,246,0.4) 48%, transparent 100%)',
              }}
            />
            {/* Degradasi bawah halus */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to top, rgba(238,248,246,0.6) 0%, transparent 30%)',
              }}
            />
          </div>

          {/* Mobile — foto sebagai background penuh dengan overlay kuat */}
          <div className="lg:hidden absolute inset-0 z-0">
            <img
              src={heroSrc}
              alt="Dokter menggunakan laptop untuk konsultasi"
              className="w-full h-full object-cover object-center"
              onError={() => setHeroError(true)}
            />
            <div
              className="absolute inset-0"
              style={{ background: 'rgba(238,248,246,0.88)' }}
            />
          </div>

          {/* ── Konten teks ── */}
          <div className="relative z-10 max-w-[1280px] mx-auto w-full px-5 sm:px-8 flex items-center"
            style={{ minHeight: '82vh' }}
          >
            {/* Teks hanya di ~45% kiri */}
            <div className="w-full lg:w-[45%] flex flex-col gap-5 py-20 lg:py-24">

              {/* Label kecil */}
              <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full glass-subtle text-[11px] font-semibold tracking-wide uppercase"
                style={{ color: '#008A7A', letterSpacing: '0.06em' }}
              >
                <ShieldCheck className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                Platform Klinis Terverifikasi
              </span>

              {/* Headline — lebih kecil, natural */}
              <h1 className="text-[30px] sm:text-[38px] lg:text-[42px] font-bold leading-[1.18] tracking-[-0.02em] text-on-surface">
                Diskusikan kasus dengan dokter lain,{' '}
                <span
                  className="bg-clip-text text-transparent"
                  style={{
                    backgroundImage:
                      'linear-gradient(135deg, #007070 0%, #009984 60%, #20C080 100%)',
                  }}
                >
                  lebih mudah.
                </span>
              </h1>

              {/* Sub — pendek, to the point */}
              <p className="text-[14px] sm:text-[15px] leading-[1.6] text-on-surface-variant max-w-sm">
                SiKonsul membantu dokter terhubung, berbagi pandangan klinis, dan
                berkonsultasi secara terstruktur — dalam satu platform yang aman.
              </p>

              {/* Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[14px] font-semibold rounded-xl btn-logo-primary"
                >
                  Daftar sebagai Dokter
                  <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
                <Link
                  to="/login"
                  className="px-5 py-2.5 text-[14px] font-semibold rounded-xl glass-subtle text-on-surface hover:bg-white/80 transition-all"
                >
                  Sudah punya akun
                </Link>
              </div>

              {/* 3 trust pills — compact */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {[
                  { icon: ShieldCheck, label: 'STR & SIP Terverifikasi' },
                  { icon: Lock,         label: 'Kasus Privat' },
                  { icon: Users,        label: 'Multi-dokter' },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-1.5 glass-subtle px-3 py-1.5 rounded-full"
                  >
                    <Icon className="w-3 h-3 shrink-0" strokeWidth={2}
                      style={{ color: '#008A7A' }} aria-hidden="true" />
                    <span className="text-[11px] font-medium text-on-surface-variant">{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            4-COLUMN PILLARS — glass cards
        ═══════════════════════════════════════════════════════════════════════ */}
        <section id="fitur" className="py-14 lg:py-20">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col gap-10">
            <div className="text-center flex flex-col gap-2">
              <p className="text-[13px] font-semibold text-[#008A7A] uppercase tracking-wider">
                Apa yang bisa kamu lakukan
              </p>
              <h2 className="text-[26px] sm:text-[32px] font-bold leading-[1.2] tracking-[-0.015em] text-on-surface">
                Semua yang dibutuhkan dokter, dalam satu tempat
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Compass,
                  title: 'Cari Dokter',
                  desc: 'Temukan dokter lain berdasarkan spesialisasi dan rumah sakit tempat praktik.',
                  accent: 'bg-primary-container text-primary',
                },
                {
                  icon: ClipboardList,
                  title: 'Konsultasi Kasus',
                  desc: 'Kirim ringkasan kasus ke dokter lain dan dapatkan pertimbangan medis secara terstruktur.',
                  accent: 'bg-mint-container text-on-mint-container',
                },
                {
                  icon: MessagesSquare,
                  title: 'Diskusi Bersama',
                  desc: 'Libatkan beberapa dokter dari bidang berbeda dalam satu ruang diskusi kasus.',
                  accent: 'bg-lavender-container text-on-lavender-container',
                },
                {
                  icon: BookOpen,
                  title: 'Berbagi Ilmu',
                  desc: 'Bagikan pembaruan panduan klinis dan wawasan medis di komunitas dokter terverifikasi.',
                  accent: 'bg-primary-container text-primary',
                },
              ].map(({ icon: Icon, title, desc, accent }) => (
                <div key={title} className="glass-surface rounded-2xl p-6 flex flex-col gap-4 hover:shadow-glass-lg transition-shadow">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${accent}`}>
                    <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="font-bold text-[16px] text-on-surface">{title}</h3>
                  <p className="text-[13px] leading-[1.6] text-on-surface-variant">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            SPECIALISTS SHOWCASE — glass panel dengan foto bulat
        ═══════════════════════════════════════════════════════════════════════ */}
        <section id="spesialis" className="py-12 lg:py-16">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
            <div className="glass-surface rounded-3xl p-8 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-4 flex flex-col gap-4">
                <h2 className="text-[28px] sm:text-[32px] font-bold leading-[1.15] text-on-surface">
                  Dokter Terverifikasi
                </h2>
                <p className="text-[14px] leading-[1.6] text-on-surface-variant">
                  Semua dokter di SiKonsul telah melalui verifikasi STR dan SIP sebelum bisa bergabung.
                </p>
                <div className="pt-2">
                  <Link
                    to="/discover"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-[14px] font-semibold rounded-xl glass-subtle text-on-surface hover:bg-white transition-colors"
                  >
                    Lihat Semua Dokter
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
                {[
                  { src: IMG.drNadia, name: 'dr. Nadia Larasati', spec: 'Kardiologi · Sp.JP', city: 'Jakarta' },
                  { src: IMG.drBudi,  name: 'dr. Budi Santoso',   spec: 'Neurologi · Sp.N',  city: 'Surabaya' },
                  { src: IMG.drSiti,  name: 'dr. Siti Aminah',    spec: 'Pediatri · Sp.A',   city: 'Bandung' },
                ].map((doc) => (
                  <Link
                    key={doc.name}
                    to="/discover"
                    className="flex flex-col items-center text-center gap-3 group glass-subtle rounded-2xl p-5 hover:bg-white/70 transition-colors"
                  >
                    <div className="w-28 h-28 rounded-full overflow-hidden ring-4 ring-white shadow-sm">
                      <img src={doc.src} alt={doc.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <h3 className="text-[15px] font-bold text-on-surface group-hover:text-[#008A7A] transition-colors">
                        {doc.name}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant mt-0.5">{doc.spec}</p>
                      <p className="text-[12px] font-semibold text-[#008A7A] mt-1">{doc.city}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            DISCUSSION CARDS — glass cards
        ═══════════════════════════════════════════════════════════════════════ */}
        <section id="diskusi" className="pb-14 lg:pb-20">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col gap-8">
            <div className="flex items-center gap-4">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[rgba(0,144,128,0.2)]" />
              <h2 className="text-[22px] sm:text-[26px] font-bold text-on-surface text-center whitespace-nowrap">
                Ruang Diskusi &amp; Kasus
              </h2>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[rgba(0,144,128,0.2)]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  img: IMG.cardioRoom,
                  alt: 'Diskusi tim dokter di rumah sakit',
                  title: 'Diskusi Kardiologi',
                  desc: 'Pembaruan tata laksana gagal jantung akut dan diskusi praktik terkini.',
                  tag: 'Publik',
                  to: '/feed',
                },
                {
                  img: IMG.multiDisc,
                  alt: 'Tim dokter lintas spesialisasi berdiskusi',
                  title: 'Tim Multidisiplin',
                  desc: 'Koordinasi antara dokter dari bidang berbeda dalam satu ruang kasus.',
                  tag: 'Privat',
                  to: '/consultations',
                },
                {
                  img: IMG.forumKlinis,
                  alt: 'Dokter anak memeriksa pasien anak',
                  title: 'Forum Klinis',
                  desc: 'Tanya jawab kasus harian dan berbagi panduan praktik klinis.',
                  tag: 'Terverifikasi',
                  to: '/discussions',
                },
              ].map((card) => (
                <article
                  key={card.title}
                  className="glass-surface rounded-2xl p-4 flex items-center gap-4 hover:shadow-glass-lg transition-shadow"
                >
                  <img
                    src={card.img}
                    alt={card.alt}
                    className="w-24 h-24 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                    <div>
                      <h3 className="text-[16px] font-bold text-on-surface">{card.title}</h3>
                      <p className="text-[12px] leading-[1.5] text-on-surface-variant mt-0.5">{card.desc}</p>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary-container text-primary">
                        {card.tag}
                      </span>
                      <Link
                        to={card.to}
                        aria-label={`Buka ${card.title}`}
                        className="w-7 h-7 rounded-full btn-logo-primary flex items-center justify-center"
                      >
                        <Plus className="w-4 h-4 text-white" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            PRIVACY TRUST — glass split banner
        ═══════════════════════════════════════════════════════════════════════ */}
        <section className="pb-14 lg:pb-20">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
            <div className="glass-surface rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col gap-5">
                <h2 className="text-[26px] sm:text-[32px] font-bold leading-[1.2] text-on-surface text-balance">
                  Data kasus pasien tidak keluar dari ruang konsultasi
                </h2>
                <p className="text-[14px] leading-[1.65] text-on-surface-variant max-w-xl">
                  Ruang konsultasi dirancang terpisah dari feed publik. Dokter yang tidak terlibat
                  dalam kasus tidak bisa mengakses informasinya — termasuk Admin.
                </p>
                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <Link
                    to="/consultations"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-[14px] font-semibold rounded-xl btn-logo-primary"
                  >
                    Lihat Ruang Konsultasi
                    <ArrowRight className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                  <div className="flex flex-wrap items-center gap-5">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-on-surface-variant">
                      <UserCheck className="w-4 h-4 text-[#008A7A]" strokeWidth={1.75} aria-hidden="true" />
                      Akses Berbasis Peran
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-on-surface-variant">
                      <ShieldCheck className="w-4 h-4 text-[#008A7A]" strokeWidth={1.75} aria-hidden="true" />
                      Verifikasi STR/SIP
                    </span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-5">
                <img
                  src={IMG.privacy}
                  alt="Kolaborasi dokter di ruang konsultasi"
                  className="w-full h-full min-h-[260px] object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════════
            CONTACT & REGISTER — glass card
        ═══════════════════════════════════════════════════════════════════════ */}
        <section id="kontak" className="pb-16">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
            <div className="glass-surface rounded-3xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">

              {/* Contact info */}
              <div className="lg:col-span-4 flex flex-col gap-3">
                <h2 className="text-[20px] font-bold text-on-surface">Hubungi Kami</h2>
                {[
                  { icon: MapPin, text: 'Jakarta Selatan, Indonesia' },
                  { icon: Clock,  text: 'Senin – Jumat · 08:00 – 17:00 WIB' },
                  { icon: Mail,   text: 'halo@sikonsul.id' },
                ].map(({ icon: Icon, text }) => (
                  <p key={text} className="text-[13px] flex items-center gap-2 text-on-surface-variant">
                    <Icon className="w-4 h-4 shrink-0 text-[#008A7A]" strokeWidth={1.75} aria-hidden="true" />
                    {text}
                  </p>
                ))}
              </div>

              {/* Register form */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <h2 className="text-[20px] font-bold text-on-surface">Daftar sebagai Dokter</h2>
                <p className="text-[13px] text-on-surface-variant">
                  Masukkan email untuk memulai pendaftaran dan verifikasi akun dokter kamu.
                </p>
                <form
                  className="flex flex-col sm:flex-row gap-2.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (regEmail.trim()) {
                      window.location.href = '/register';
                    }
                  }}
                >
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="nama@dokter.id"
                    className="flex-1 px-4 py-2.5 rounded-full glass-input text-[14px]"
                  />
                  <button
                    type="submit"
                    className="shrink-0 px-6 py-2.5 text-[14px] font-semibold rounded-full btn-logo-primary transition-opacity"
                  >
                    Daftar Sekarang
                  </button>
                </form>
              </div>

              {/* Illustration */}
              <div className="hidden lg:flex lg:col-span-3 justify-end" aria-hidden="true">
                <svg width="140" height="100" viewBox="0 0 140 100" fill="none">
                  <rect x="20" y="20" width="100" height="64" rx="10" stroke="rgba(0,144,128,0.35)" strokeWidth="1.5" />
                  <path d="M48 52H92M70 36V68" stroke="rgba(0,144,128,0.35)" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="106" cy="20" r="8" fill="rgba(238,248,246,0.9)" stroke="rgba(0,144,128,0.35)" strokeWidth="1.5" />
                </svg>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ════════════════════════════════════════════════════════════════════
          FOOTER — glass
      ═══════════════════════════════════════════════════════════════════════ */}
      <footer className="glass-surface-strong border-t border-white/60 py-5">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-on-surface-variant">
          <div className="flex items-center gap-4">
            <BrandMark to="/" />
          </div>

          <p className="text-center">© SiKonsul, 2026 · Kolaborasi Klinis Antarprofesional</p>

          <div className="flex items-center gap-5">
            <a href="mailto:halo@sikonsul.id" aria-label="Email" className="hover:text-primary transition-colors">
              <Mail className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
            <a href="#beranda" aria-label="Website" className="hover:text-primary transition-colors">
              <Globe className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            </a>
            <Link to="/privacy-policy" className="hover:text-primary hover:underline transition-colors">
              Privasi
            </Link>
            <Link to="/terms-of-service" className="hover:text-primary hover:underline transition-colors">
              Ketentuan
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
