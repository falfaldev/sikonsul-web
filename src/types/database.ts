export type AccountRole = 'ADMIN' | 'GENERAL_PRACTITIONER' | 'SPECIALIST';

export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type SpecialtyCategory = 'GENERAL' | 'SPECIALIST' | 'SUBSPECIALIST';

export type FacilityType =
  | 'RSUP'
  | 'RSUD'
  | 'RS_SWASTA'
  | 'KLINIK'
  | 'PUSKESMAS'
  | 'PRAKTIK_MANDIRI';

export type AccentColor = 'primary' | 'mint' | 'lavender' | 'coral' | 'neutral';

export interface Specialty {
  id: string;
  name: string;
  slug: string;
  category: SpecialtyCategory;
  parent_specialty_id: string | null;
  accent_color: AccentColor;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Facility {
  id: string;
  name: string;
  facility_type: FacilityType;
  city: string;
  province: string;
  address: string | null;
  is_sample_data: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  title_prefix: string;
  title_suffix: string | null;
  role: AccountRole;
  verification_status: VerificationStatus;
  specialty_id: string | null;
  primary_facility_id: string | null;
  bio: string | null;
  professional_phone: string | null;
  education_summary: string | null;
  practice_years: number | null;
  is_available_for_consult: boolean;
  avatar_url: string | null;
  verified_at: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
  specialty?: Pick<Specialty, 'id' | 'name' | 'slug' | 'category' | 'accent_color'> | null;
  facility?: Pick<
    Facility,
    'id' | 'name' | 'facility_type' | 'city' | 'province' | 'address' | 'is_sample_data' | 'is_active'
  > | null;
}

export interface DoctorFacility {
  id: string;
  doctor_id: string;
  facility_id: string;
  is_primary: boolean;
  department_or_unit: string | null;
  schedule_note: string | null;
  created_at: string;
  updated_at: string;
  facility?: Facility | null;
}

export interface VerifiedDoctorDirectoryItem {
  id: string;
  full_name: string;
  title_prefix: string;
  title_suffix: string | null;
  role: Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'>;
  verification_status: Extract<VerificationStatus, 'APPROVED'>;
  specialty_id: string | null;
  specialty_name: string | null;
  specialty_category: SpecialtyCategory | null;
  specialty_accent: AccentColor | null;
  primary_facility_id: string | null;
  facility_name: string | null;
  facility_type: FacilityType | null;
  facility_city: string | null;
  facility_province: string | null;
  facility_is_sample_data: boolean | null;
  bio: string | null;
  education_summary: string | null;
  practice_years: number | null;
  professional_phone: string | null;
  is_available_for_consult: boolean;
  avatar_url: string | null;
  verified_at: string | null;
}

export interface DoctorVerification {
  id: string;
  doctor_id: string;
  str_number: string;
  sip_number: string;
  str_doc_path: string;
  sip_doc_path: string;
  additional_notes: string | null;
  status: Extract<VerificationStatus, 'PENDING' | 'APPROVED' | 'REJECTED'>;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  submitted_at: string;
  updated_at: string;
  doctor?: Pick<
    Profile,
    'id' | 'full_name' | 'title_prefix' | 'title_suffix' | 'role' | 'specialty' | 'facility'
  > | null;
}

export interface CredentialChangeRequest {
  id: string;
  doctor_id: string;
  requested_role: Extract<AccountRole, 'GENERAL_PRACTITIONER' | 'SPECIALIST'> | null;
  requested_specialty_id: string | null;
  requested_title_suffix: string | null;
  str_number: string;
  sip_number: string;
  supporting_doc_path: string;
  reason: string;
  status: Extract<VerificationStatus, 'PENDING' | 'APPROVED' | 'REJECTED'>;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
  requested_specialty?: Pick<Specialty, 'id' | 'name' | 'category' | 'accent_color'> | null;
  doctor?: Pick<
    Profile,
    'id' | 'full_name' | 'title_prefix' | 'title_suffix' | 'role' | 'specialty'
  > | null;
}

export type PostCategory = 'INSIGHT' | 'GUIDELINE' | 'DISCUSSION';

export interface PostAuthorSummary {
  id: string;
  full_name: string;
  title_prefix: string;
  title_suffix: string | null;
  role: AccountRole;
  avatar_url: string | null;
  facility?: {
    id: string;
    name: string;
    city: string;
  } | null;
}

export interface PostCommentItem {
  id: string;
  post_id: string;
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  updated_at: string;
  author?: PostAuthorSummary | null;
}

export interface FeedPostItem {
  id: string;
  author_id: string;
  category: PostCategory;
  specialty_id: string | null;
  title: string | null;
  content: string;
  media_paths: string[];
  signed_media_urls: string[];
  anonymization_confirmed: boolean;
  created_at: string;
  updated_at: string;
  author?: PostAuthorSummary | null;
  specialty?: Pick<Specialty, 'id' | 'name' | 'slug' | 'category' | 'accent_color'> | null;
  reaction_count: number;
  has_reacted: boolean;
  is_bookmarked: boolean;
  comments: PostCommentItem[];
}

export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export interface DoctorConnection {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: ConnectionStatus;
  created_at: string;
  updated_at: string;
}

export type ConsultationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'RETURNED';

export type ParticipantRole = 'INITIATOR' | 'PRIMARY_RECIPIENT' | 'INVITED_SPECIALIST';

export type ParticipantStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export interface SyntheticVitals {
  demographics?: string;
  blood_pressure?: string;
  heart_rate?: string;
  renal_egfr?: string;
}

export interface ConsultationParticipant {
  id: string;
  consultation_id: string;
  doctor_id: string;
  participant_role: ParticipantRole;
  participation_status: ParticipantStatus;
  contribution_completed: boolean;
  invited_by: string | null;
  response_note: string | null;
  responded_at: string | null;
  created_at: string;
  doctor?: PostAuthorSummary | null;
}

export interface ConsultationRecommendation {
  id: string;
  consultation_id: string;
  author_id: string;
  specialty_label: string;
  recommendation_text: string;
  supersedes_id: string | null;
  created_at: string;
  author?: PostAuthorSummary | null;
}

export interface ConsultationEvent {
  id: string;
  consultation_id: string;
  actor_id: string | null;
  event_type: string;
  from_status: ConsultationStatus | null;
  to_status: ConsultationStatus | null;
  note: string | null;
  created_at: string;
  actor?: Pick<PostAuthorSummary, 'id' | 'full_name' | 'title_prefix' | 'title_suffix'> | null;
}

export interface ConsultationCase {
  id: string;
  case_code: string;
  initiator_id: string;
  title: string;
  clinical_summary: string;
  consultation_question: string;
  synthetic_vitals: SyntheticVitals;
  status: ConsultationStatus;
  return_reason: string | null;
  cancel_reason: string | null;
  is_multidisciplinary: boolean;
  submitted_at: string | null;
  accepted_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  initiator?: PostAuthorSummary | null;
  participants?: ConsultationParticipant[];
  recommendations?: ConsultationRecommendation[];
  events?: ConsultationEvent[];
}

export interface ConsultationMessage {
  id: string;
  consultation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: PostAuthorSummary | null;
}

export interface ConsultationAttachment {
  id: string;
  consultation_id: string;
  uploaded_by: string;
  file_name: string;
  file_path: string;
  mime_type: string;
  file_size: number;
  description: string | null;
  created_at: string;
  uploader?: Pick<PostAuthorSummary, 'id' | 'full_name' | 'title_prefix' | 'title_suffix'> | null;
}

export interface DirectConversationSummary {
  id: string;
  pair_key: string;
  last_message_at: string;
  created_at: string;
  peer: PostAuthorSummary;
  last_message_preview?: string | null;
}

export interface DirectMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}

export type MeetingStatus = 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'CANCELLED';

export interface VideoMeeting {
  id: string;
  consultation_id: string | null;
  host_id: string;
  title: string;
  scheduled_at: string;
  duration_minutes: number;
  room_slug: string;
  provider: string;
  status: MeetingStatus;
  notes: string | null;
  created_at: string;
  host?: PostAuthorSummary | null;
  participants?: Array<{
    doctor_id: string;
    doctor?: PostAuthorSummary | null;
  }>;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  type: string;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface PlatformSetting {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string;
}

export interface AdminPlatformMetrics {
  approved_doctors: number;
  approved_gp: number;
  approved_specialists: number;
  pending_verifications: number;
  pending_credential_changes: number;
  active_facilities: number;
  active_specialties: number;
  total_public_posts: number;
  total_consultations: number;
  completed_consultations: number;
  total_video_meetings: number;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
