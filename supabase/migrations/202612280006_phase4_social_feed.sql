-- ============================================================================
-- SiKonsul Phase 4: Public Professional Social Feed & Medical Discussions
-- Strictly isolated from private clinical consultation spaces.
-- Zero identifiable patient information allowed in public posts.
-- ============================================================================

-- 1. Post category enum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'post_category') THEN
    CREATE TYPE public.post_category AS ENUM (
      'INSIGHT',
      'GUIDELINE',
      'DISCUSSION'
    );
  END IF;
END
$$;

-- 2. Posts table
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category public.post_category NOT NULL DEFAULT 'INSIGHT',
  specialty_id uuid REFERENCES public.specialties(id) ON DELETE SET NULL,
  title text,
  content text NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 5000),
  media_paths text[] NOT NULL DEFAULT '{}'::text[],
  anonymization_confirmed boolean NOT NULL DEFAULT true CHECK (anonymization_confirmed = true),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS posts_created_at_idx ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS posts_category_created_idx ON public.posts (category, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_specialty_created_idx ON public.posts (specialty_id, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_author_idx ON public.posts (author_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_posts_updated_at ON public.posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON public.posts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Post comments
CREATE TABLE IF NOT EXISTS public.post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.post_comments(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(trim(content)) > 0 AND char_length(content) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS post_comments_post_created_idx
  ON public.post_comments (post_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_post_comments_updated_at ON public.post_comments;
CREATE TRIGGER trg_post_comments_updated_at
  BEFORE UPDATE ON public.post_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 4. Post reactions (Helpful / Like)
CREATE TABLE IF NOT EXISTS public.post_reactions (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reaction_type text NOT NULL DEFAULT 'HELPFUL' CHECK (reaction_type IN ('HELPFUL')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS post_reactions_user_idx ON public.post_reactions (user_id);

-- 5. Post bookmarks (private per doctor)
CREATE TABLE IF NOT EXISTS public.post_bookmarks (
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS post_bookmarks_user_created_idx
  ON public.post_bookmarks (user_id, created_at DESC);

-- ============================================================================
-- 6. RLS Policies & Explicit Grants
-- ============================================================================

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_bookmarks ENABLE ROW LEVEL SECURITY;

-- Posts: readable by verified doctors & Admin (monitoring); writable only by verified doctors for self
DROP POLICY IF EXISTS "posts_select_verified_or_admin" ON public.posts;
CREATE POLICY "posts_select_verified_or_admin"
  ON public.posts
  FOR SELECT
  TO authenticated
  USING (public.is_verified_doctor() OR public.is_admin());

DROP POLICY IF EXISTS "posts_insert_own_verified" ON public.posts;
CREATE POLICY "posts_insert_own_verified"
  ON public.posts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.is_verified_doctor()
    AND anonymization_confirmed = true
  );

DROP POLICY IF EXISTS "posts_update_own_verified" ON public.posts;
CREATE POLICY "posts_update_own_verified"
  ON public.posts
  FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid() AND public.is_verified_doctor())
  WITH CHECK (author_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "posts_delete_own_or_admin" ON public.posts;
CREATE POLICY "posts_delete_own_or_admin"
  ON public.posts
  FOR DELETE
  TO authenticated
  USING (
    (author_id = auth.uid() AND public.is_verified_doctor())
    OR public.is_admin()
  );

-- Comments: readable by verified doctors & Admin; writable only by verified doctors for self
DROP POLICY IF EXISTS "post_comments_select_verified_or_admin" ON public.post_comments;
CREATE POLICY "post_comments_select_verified_or_admin"
  ON public.post_comments
  FOR SELECT
  TO authenticated
  USING (public.is_verified_doctor() OR public.is_admin());

DROP POLICY IF EXISTS "post_comments_insert_own_verified" ON public.post_comments;
CREATE POLICY "post_comments_insert_own_verified"
  ON public.post_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "post_comments_update_own_verified" ON public.post_comments;
CREATE POLICY "post_comments_update_own_verified"
  ON public.post_comments
  FOR UPDATE
  TO authenticated
  USING (author_id = auth.uid() AND public.is_verified_doctor())
  WITH CHECK (author_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "post_comments_delete_own_or_admin" ON public.post_comments;
CREATE POLICY "post_comments_delete_own_or_admin"
  ON public.post_comments
  FOR DELETE
  TO authenticated
  USING (
    (author_id = auth.uid() AND public.is_verified_doctor())
    OR public.is_admin()
  );

-- Reactions: readable by verified doctors; insert/delete own only
DROP POLICY IF EXISTS "post_reactions_select_verified" ON public.post_reactions;
CREATE POLICY "post_reactions_select_verified"
  ON public.post_reactions
  FOR SELECT
  TO authenticated
  USING (public.is_verified_doctor() OR public.is_admin());

DROP POLICY IF EXISTS "post_reactions_insert_own_verified" ON public.post_reactions;
CREATE POLICY "post_reactions_insert_own_verified"
  ON public.post_reactions
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "post_reactions_delete_own_verified" ON public.post_reactions;
CREATE POLICY "post_reactions_delete_own_verified"
  ON public.post_reactions
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_verified_doctor());

-- Bookmarks: strictly private to the owner doctor
DROP POLICY IF EXISTS "post_bookmarks_select_own" ON public.post_bookmarks;
CREATE POLICY "post_bookmarks_select_own"
  ON public.post_bookmarks
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "post_bookmarks_insert_own" ON public.post_bookmarks;
CREATE POLICY "post_bookmarks_insert_own"
  ON public.post_bookmarks
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.is_verified_doctor());

DROP POLICY IF EXISTS "post_bookmarks_delete_own" ON public.post_bookmarks;
CREATE POLICY "post_bookmarks_delete_own"
  ON public.post_bookmarks
  FOR DELETE
  TO authenticated
  USING (user_id = auth.uid() AND public.is_verified_doctor());

-- Grants (no anon access to social feed tables)
REVOKE ALL ON public.posts FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;

REVOKE ALL ON public.post_comments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_comments TO authenticated;

REVOKE ALL ON public.post_reactions FROM anon;
GRANT SELECT, INSERT, DELETE ON public.post_reactions TO authenticated;

REVOKE ALL ON public.post_bookmarks FROM anon;
GRANT SELECT, INSERT, DELETE ON public.post_bookmarks TO authenticated;

-- ============================================================================
-- 7. Private Storage Bucket for Educational Post Media (Verified Doctors Only)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'post-media',
  'post-media',
  false,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "post_media_select_verified" ON storage.objects;
CREATE POLICY "post_media_select_verified"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'post-media'
    AND (public.is_verified_doctor() OR public.is_admin())
  );

DROP POLICY IF EXISTS "post_media_insert_own_verified" ON storage.objects;
CREATE POLICY "post_media_insert_own_verified"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'post-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.is_verified_doctor()
  );

DROP POLICY IF EXISTS "post_media_delete_own_or_admin" ON storage.objects;
CREATE POLICY "post_media_delete_own_or_admin"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'post-media'
    AND (
      ((storage.foldername(name))[1] = auth.uid()::text AND public.is_verified_doctor())
      OR public.is_admin()
    )
  );
