export const idMessages = {
  nav: {
    home: 'Beranda',
    discover: 'Cari Dokter',
    consultations: 'Konsultasi',
    messages: 'Pesan',
    schedule: 'Jadwal',
    notifications: 'Notifikasi',
    profile: 'Profil Saya',
    adminOverview: 'Monitoring & Audit',
    adminVerifications: 'Verifikasi Dokter',
    adminMasterData: 'Fasilitas & Spesialisasi',
    login: 'Masuk',
    register: 'Daftar',
    logout: 'Keluar',
    notSignedIn: 'Belum masuk akun dokter',
  },
  facilityTypes: {
    RSUP: 'RSUP',
    RSUD: 'RSUD',
    RS_SWASTA: 'RS Swasta',
    KLINIK: 'Klinik',
    PUSKESMAS: 'Puskesmas',
    PRAKTIK_MANDIRI: 'Praktik Mandiri',
  },
  specialtyCategories: {
    GENERAL: 'Dokter Umum',
    SPECIALIST: 'Spesialis',
    SUBSPECIALIST: 'Subspesialis',
  },
  profile: {
    pageTitle: 'Profil Profesional Dokter',
    pageSubtitle:
      'Kelola biodata profesional, foto profil, ketersediaan konsultasi, dan daftar fasilitas kesehatan tempat praktik.',
    editSectionTitle: 'Informasi Profesional',
    facilitiesSectionTitle: 'Fasilitas Kesehatan Praktik',
    credentialsSectionTitle: 'Kredensial & Spesialisasi Terverifikasi',
    credentialsLockNotice:
      'Peran akun dan spesialisasi yang sudah diverifikasi tidak dapat diubah langsung. Ajukan permohonan perubahan kredensial untuk diperiksa Admin.',
    availableLabel: 'Tersedia untuk Konsultasi',
    unavailableLabel: 'Sedang Tidak Menerima Konsultasi',
    saveProfileButton: 'Simpan Perubahan Profil',
    saveProfileSuccess: 'Profil profesional berhasil diperbarui.',
  },
  masterData: {
    pageTitle: 'Manajemen Fasilitas & Spesialisasi',
    pageSubtitle:
      'Kelola daftar fasilitas kesehatan, spesialisasi, serta subspesialisasi secara terpusat. Data yang masih digunakan dokter tidak dapat dihapus.',
    facilitiesTab: 'Fasilitas Kesehatan',
    specialtiesTab: 'Spesialisasi & Subspesialisasi',
  },
  feed: {
    searchPlaceholder: 'Cari diskusi medis, spesialisasi, atau panduan klinis...',
    allSpecialties: 'Semua Spesialisasi',
    savedOnly: 'Tersimpan',
    composerPlaceholder:
      'Bagikan wawasan klinis, ringkasan panduan, atau diskusi ilmiah anonim...',
    composerTitlePlaceholder: 'Judul topik diskusi atau panduan klinis...',
    anonymityReminder: 'Feed Publik · Hanya data anonim/edukasi (dilarang memuat identitas pasien)',
    anonymityCheckbox:
      'Saya memastikan unggahan ini bersifat edukatif/anonim dan tidak mengandung identitas pasien.',
    publishButton: 'Publikasikan',
    publishing: 'Memublikasikan...',
    categories: {
      INSIGHT: 'Wawasan Klinis',
      GUIDELINE: 'Panduan Klinis',
      DISCUSSION: 'Diskusi Ilmiah',
    },
  },
  discovery: {
    pageTitle: 'Cari Dokter Terverifikasi',
    pageSubtitle:
      'Temukan Dokter Umum, Spesialis, dan Subspesialis terverifikasi untuk membangun jejaring atau memulai konsultasi klinis.',
    searchPlaceholder: 'Cari nama dokter, spesialisasi, rumah sakit, atau kota...',
    allDoctors: 'Semua Dokter',
    availableOnly: 'Tersedia Konsultasi',
    myConnections: 'Koneksi Saya',
    connectButton: 'Terhubung',
    cancelRequestButton: 'Batalkan',
    acceptButton: 'Terima',
    rejectButton: 'Tolak',
    connectedBadge: 'Terhubung',
    disconnectButton: 'Putuskan',
    rejectedBadge: 'Ditolak',
    requestConsultButton: 'Ajukan Konsultasi',
    profileButton: 'Profil',
    verifiedDirectoryTitle: 'Direktori Terverifikasi',
    verifiedDirectoryDesc:
      'Hanya Dokter Umum dan Spesialis dengan STR & SIP aktif yang disetujui Admin SiKonsul yang tampil di pencarian.',
  },
  consultations: {
    pageTitle: 'Konsultasi Klinis Privat',
    pageSubtitle:
      'Ruang konsultasi kasus terisolasi sepenuhnya dari linimasa publik. Hanya partisipan berwenang yang dapat mengakses.',
    newButton: 'Ajukan Konsultasi Baru',
    isolationNotice:
      'Ruang Klinis Privat — Terisolasi dari linimasa sosial publik. Gunakan data kasus sintetis/anonim selama pengembangan.',
    statuses: {
      DRAFT: 'Draft',
      SUBMITTED: 'Menunggu Respons',
      ACCEPTED: 'Diterima',
      IN_PROGRESS: 'Sedang Berlangsung',
      COMPLETED: 'Selesai',
      REJECTED: 'Ditolak',
      CANCELLED: 'Dibatalkan',
      RETURNED: 'Dikembalikan (Perlu Dilengkapi)',
    },
    participantStatuses: {
      PENDING: 'Menunggu',
      ACCEPTED: 'Diterima',
      REJECTED: 'Ditolak',
      WITHDRAWN: 'Ditarik',
    },
  },
  messagesPage: {
    pageTitle: 'Pesan Privat Antar-Dokter',
    pageSubtitle:
      'Komunikasi langsung privat di luar ruang kasus klinis. Untuk diskusi kasus pasien terstruktur, gunakan ruang Konsultasi.',
    startNewChat: 'Mulai Percakapan',
    inputPlaceholder: 'Tulis pesan...',
  },
  roles: {
    ADMIN: 'Admin Medis',
    GENERAL_PRACTITIONER: 'Dokter Umum',
    SPECIALIST: 'Dokter Spesialis / Subspesialis',
  },
  verificationStatus: {
    PENDING: 'Menunggu Verifikasi',
    APPROVED: 'Terverifikasi',
    REJECTED: 'Ditolak',
    SUSPENDED: 'Ditangguhkan',
  },
  auth: {
    configWarningTitle: 'Konfigurasi Supabase Diperlukan',
    configWarningBody:
      'Aplikasi belum terhubung ke Supabase. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY sudah terisi di file .env.local.',
    loginTitle: 'Masuk ke SiKonsul',
    loginSubtitle:
      'Masuk menggunakan akun dokter terverifikasi atau akun yang sedang menunggu verifikasi.',
    emailLabel: 'Email Profesional',
    emailPlaceholder: 'dokter@rumah-sakit.id',
    passwordLabel: 'Kata Sandi',
    passwordPlaceholder: 'Masukkan kata sandi',
    loginButton: 'Masuk ke Akun',
    loginLoading: 'Memproses masuk...',
    noAccount: 'Belum memiliki akun dokter?',
    goToRegister: 'Daftar sebagai Dokter',
    registerTitle: 'Pendaftaran Dokter SiKonsul',
    registerSubtitle:
      'Setiap akun dokter wajib melalui verifikasi kredensial STR & SIP oleh Admin sebelum mengakses ruang konsultasi dan jejaring dokter.',
    roleLabel: 'Kategori Akun Dokter',
    fullNameLabel: 'Nama Lengkap (tanpa gelar)',
    fullNamePlaceholder: 'Contoh: Nadia Larasati',
    titlePrefixLabel: 'Gelar Depan',
    titleSuffixLabel: 'Gelar Belakang / Spesialisasi',
    titleSuffixPlaceholder: 'Contoh: Sp.JP, Sp.PD, atau kosongkan untuk Dokter Umum',
    specialtyLabel: 'Kompetensi / Spesialisasi',
    facilityLabel: 'Fasilitas Kesehatan Utama',
    facilitySampleNotice:
      'Daftar fasilitas bertanda "Data Dummy" hanya contoh pengujian dan bukan kemitraan resmi SiKonsul.',
    strNumberLabel: 'Nomor STR',
    sipNumberLabel: 'Nomor SIP',
    strDocLabel: 'Unggah Dokumen STR (PDF/JPG/PNG, maks. 5 MB)',
    sipDocLabel: 'Unggah Dokumen SIP (PDF/JPG/PNG, maks. 5 MB)',
    registerButton: 'Kirim Pendaftaran',
    registerLoading: 'Mendaftarkan akun...',
    hasAccount: 'Sudah memiliki akun?',
    goToLogin: 'Masuk di sini',
    confirmEmailTitle: 'Periksa Email Anda untuk Konfirmasi',
    confirmEmailBody:
      'Tautan konfirmasi telah dikirim ke email Anda. Akun belum dianggap masuk sebelum email dikonfirmasi. Setelah konfirmasi berhasil, silakan masuk untuk melengkapi/memantau verifikasi STR & SIP Anda.',
    resendEmailButton: 'Kirim Ulang Email Verifikasi',
    resendEmailSuccess: 'Email verifikasi telah dikirim ulang. Periksa folder kotak masuk atau spam.',
  },
  verification: {
    pageTitle: 'Status Verifikasi Dokter',
    pageSubtitle:
      'Akses penuh ke direktori dokter, linimasa profesional, dan konsultasi klinis dibuka setelah kredensial STR & SIP disetujui Admin.',
    pendingTitle: 'Dokumen Sedang Diperiksa Admin',
    pendingDesc:
      'Terima kasih telah mengirimkan dokumen STR dan SIP. Tim Admin SiKonsul sedang memverifikasi kredensial Anda.',
    needsUploadTitle: 'Lengkapi Dokumen STR & SIP',
    needsUploadDesc:
      'Unggah salinan STR dan SIP aktif Anda agar Admin dapat memproses verifikasi akun.',
    rejectedTitle: 'Pengajuan Verifikasi Ditolak',
    rejectedDesc:
      'Silakan periksa catatan peninjauan di bawah, perbaiki data atau dokumen Anda, lalu kirim ulang pengajuan verifikasi.',
    suspendedTitle: 'Akun Ditangguhkan',
    suspendedDesc:
      'Akses akun Anda sedang ditangguhkan sementara. Hubungi tim Admin SiKonsul untuk informasi lebih lanjut.',
    submitDocsButton: 'Kirim Dokumen Verifikasi',
    submitDocsLoading: 'Mengunggah dokumen...',
    submitDocsSuccess: 'Dokumen verifikasi berhasil dikirim dan masuk antrean pemeriksaan Admin.',
    adminQueueTitle: 'Antrean Verifikasi Dokter (Admin)',
    adminQueueSubtitle:
      'Tinjau kredensial STR & SIP dokter pendaftar. Admin hanya memeriksa verifikasi dan tidak dapat menerbitkan rekomendasi klinis.',
    approveButton: 'Setujui Akun',
    rejectButton: 'Tolak Pengajuan',
    viewDocument: 'Lihat Dokumen',
  },
} as const;

export type Locale = 'id';
export type Messages = typeof idMessages;
