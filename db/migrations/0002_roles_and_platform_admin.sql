CREATE TABLE IF NOT EXISTS platform_admins (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE institute_members DROP CONSTRAINT IF EXISTS institute_members_role_check;
ALTER TABLE institute_members ADD CONSTRAINT institute_members_role_check
  CHECK (role = ANY (ARRAY['owner','admin','receptionist','teacher','student']::text[]));

ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id text REFERENCES "user"(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS students_user_id_unique
  ON students(user_id) WHERE user_id IS NOT NULL;
