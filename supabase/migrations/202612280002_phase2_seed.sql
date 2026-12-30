-- ============================================================================
-- SiKonsul Phase 2: Initial Seed Data (Specialties & Dummy Test Facilities)
-- ============================================================================

-- 1. Medical Specialties (General Practitioner, Core Specialists, Subspecialty-ready)
INSERT INTO public.specialties (name, slug, category, accent_color, is_active)
VALUES
  ('Dokter Umum', 'dokter-umum', 'GENERAL', 'neutral', true),
  ('Penyakit Dalam', 'penyakit-dalam', 'SPECIALIST', 'coral', true),
  ('Kardiologi', 'kardiologi', 'SPECIALIST', 'primary', true),
  ('Neurologi', 'neurologi', 'SPECIALIST', 'lavender', true),
  ('Ilmu Kesehatan Anak', 'ilmu-kesehatan-anak', 'SPECIALIST', 'mint', true),
  ('Bedah Umum', 'bedah-umum', 'SPECIALIST', 'primary', true),
  ('Obstetri dan Ginekologi', 'obstetri-ginekologi', 'SPECIALIST', 'coral', true),
  ('Anestesiologi', 'anestesiologi', 'SPECIALIST', 'lavender', true),
  ('Radiologi', 'radiologi', 'SPECIALIST', 'neutral', true),
  ('Patologi Klinik', 'patologi-klinik', 'SPECIALIST', 'neutral', true),
  ('Dermatologi dan Venereologi', 'dermatologi-venereologi', 'SPECIALIST', 'mint', true),
  ('Oftalmologi', 'oftalmologi', 'SPECIALIST', 'primary', true),
  ('THT-KL', 'tht-kl', 'SPECIALIST', 'lavender', true),
  ('Psikiatri', 'psikiatri', 'SPECIALIST', 'mint', true),
  ('Pulmonologi', 'pulmonologi', 'SPECIALIST', 'primary', true),
  ('Rehabilitasi Medik', 'rehabilitasi-medik', 'SPECIALIST', 'mint', true),
  ('Urologi', 'urologi', 'SPECIALIST', 'primary', true),
  ('Ortopedi dan Traumatologi', 'ortopedi-traumatologi', 'SPECIALIST', 'coral', true),
  ('Kedokteran Keluarga Layanan Primer', 'kedokteran-keluarga-layanan-primer', 'SPECIALIST', 'mint', true),
  ('Kedokteran Emergensi', 'kedokteran-emergensi', 'SPECIALIST', 'coral', true),
  ('Gizi Klinik', 'gizi-klinik', 'SPECIALIST', 'mint', true)
ON CONFLICT (slug) DO NOTHING;

-- 2. Dummy / Sample Healthcare Facilities for Testing Only
-- NOTE: These entries have is_sample_data = true and explicitly state they are
-- synthetic test data, NOT official SiKonsul partner institutions.
INSERT INTO public.facilities (name, facility_type, city, province, address, is_sample_data, is_active)
VALUES
  (
    'RS Contoh Nusantara (Data Dummy)',
    'RSUP',
    'Jakarta Pusat',
    'DKI Jakarta',
    'Jl. Simulasi Medis No. 10 (Data Contoh Pengujian)',
    true,
    true
  ),
  (
    'RSUD Contoh Harapan Daerah (Data Dummy)',
    'RSUD',
    'Surabaya',
    'Jawa Timur',
    'Jl. Uji Coba Klinis No. 25 (Data Contoh Pengujian)',
    true,
    true
  ),
  (
    'RS Contoh Bina Sehat (Data Dummy)',
    'RS_SWASTA',
    'Bandung',
    'Jawa Barat',
    'Jl. Sampel Kolaborasi No. 8 (Data Contoh Pengujian)',
    true,
    true
  ),
  (
    'Puskesmas Contoh Melati (Data Dummy)',
    'PUSKESMAS',
    'Yogyakarta',
    'DI Yogyakarta',
    'Jl. Layanan Primer No. 4 (Data Contoh Pengujian)',
    true,
    true
  ),
  (
    'Puskesmas Contoh Kenanga (Data Dummy)',
    'PUSKESMAS',
    'Semarang',
    'Jawa Tengah',
    'Jl. Kesehatan Masyarakat No. 12 (Data Contoh Pengujian)',
    true,
    true
  ),
  (
    'Klinik Pratama Contoh Sentosa (Data Dummy)',
    'KLINIK',
    'Medan',
    'Sumatera Utara',
    'Jl. Praktik Simulasi No. 3 (Data Contoh Pengujian)',
    true,
    true
  )
ON CONFLICT DO NOTHING;
