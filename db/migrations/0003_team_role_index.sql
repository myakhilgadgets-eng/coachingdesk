-- Team roles are managed per institute. No cross-institute user access is granted.
CREATE INDEX IF NOT EXISTS institute_members_institute_role_idx
  ON institute_members(institute_id, role);
