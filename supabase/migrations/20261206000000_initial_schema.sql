BEGIN;

-- Stop when Module 03/04 data exists in this database. Account migration
-- requires an explicit mapping to verified Supabase Auth identities.
DO $$
DECLARE legacy_table regclass;
DECLARE has_rows boolean;
BEGIN
  FOR legacy_table IN
    SELECT relation FROM unnest(ARRAY[to_regclass('codomax_blog.users'), to_regclass('codomax_blog.blogs')]) AS names(relation)
    WHERE relation IS NOT NULL
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s)', legacy_table) INTO has_rows;
    IF has_rows THEN
      RAISE EXCEPTION 'Existing Codomax data requires an explicit migration plan.';
    END IF;
  END LOOP;
END
$$;

CREATE SCHEMA codomax_internal;
REVOKE ALL ON SCHEMA codomax_internal FROM PUBLIC, anon, authenticated;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 100),
  biography text NOT NULL DEFAULT '' CHECK (char_length(biography) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.blogs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_name text NOT NULL CHECK (char_length(btrim(author_name)) BETWEEN 2 AND 100),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 5 AND 120),
  category text NOT NULL CHECK (category IN ('Frontend', 'Backend', 'Full Stack', 'DevOps', 'Database', 'AI & ML', 'Career', 'General')),
  excerpt text NOT NULL DEFAULT '' CHECK (char_length(excerpt) <= 200),
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 50 AND 12000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX blogs_author_created_idx ON public.blogs (author_id, created_at DESC, id DESC);
CREATE INDEX blogs_created_idx ON public.blogs (created_at DESC, id DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.profiles, public.blogs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, biography) ON public.profiles TO authenticated;
GRANT SELECT ON public.blogs TO anon, authenticated;
GRANT INSERT (author_id, title, category, excerpt, content),
      UPDATE (title, category, excerpt, content), DELETE ON public.blogs TO authenticated;

CREATE POLICY profile_read_own ON public.profiles FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
CREATE POLICY profile_update_own ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
CREATE POLICY blog_read_public ON public.blogs FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY blog_create_own ON public.blogs FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = author_id);
CREATE POLICY blog_update_own ON public.blogs FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = author_id) WITH CHECK ((SELECT auth.uid()) = author_id);
CREATE POLICY blog_delete_own ON public.blogs FOR DELETE TO authenticated USING ((SELECT auth.uid()) = author_id);

CREATE FUNCTION codomax_internal.create_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE label text := btrim(coalesce(NEW.raw_user_meta_data ->> 'full_name', ''));
BEGIN
  IF char_length(label) NOT BETWEEN 2 AND 100 THEN label := 'Codomax Author'; END IF;
  INSERT INTO public.profiles (id, full_name) VALUES (NEW.id, label);
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION codomax_internal.create_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER codomax_profile_on_signup AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION codomax_internal.create_profile();

CREATE FUNCTION codomax_internal.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION codomax_internal.set_updated_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION codomax_internal.set_updated_at();
CREATE TRIGGER blogs_updated_at BEFORE UPDATE ON public.blogs
  FOR EACH ROW EXECUTE FUNCTION codomax_internal.set_updated_at();

CREATE FUNCTION codomax_internal.set_blog_author() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  SELECT full_name INTO NEW.author_name FROM public.profiles WHERE id = NEW.author_id;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION codomax_internal.set_blog_author() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER blogs_author_before_insert BEFORE INSERT ON public.blogs
  FOR EACH ROW EXECUTE FUNCTION codomax_internal.set_blog_author();

CREATE FUNCTION public.search_blog_posts(search_text text, category_filter text)
RETURNS SETOF public.blogs
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT b.* FROM public.blogs AS b
  WHERE char_length(search_text) <= 100
    AND (category_filter IS NULL OR b.category = category_filter)
    AND (search_text = '' OR strpos(lower(b.title), lower(search_text)) > 0
      OR strpos(lower(b.excerpt), lower(search_text)) > 0)
$$;
REVOKE ALL ON FUNCTION public.search_blog_posts(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_blog_posts(text, text) TO anon, authenticated;

COMMIT;
