
-- Friend requests table
CREATE TABLE IF NOT EXISTS friend_requests (
  id TEXT PRIMARY KEY,
  from_user_id TEXT NOT NULL REFERENCES users(id),
  to_user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(from_user_id, to_user_id)
);

-- User online status
CREATE TABLE IF NOT EXISTS user_status (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  is_online BOOLEAN DEFAULT FALSE NOT NULL,
  last_seen TEXT NOT NULL
);

-- Update contacts table to include friend status
ALTER TABLE contacts ADD COLUMN status TEXT DEFAULT 'accepted' NOT NULL;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_friend_requests_to_user_id ON friend_requests(to_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_from_user_id ON friend_requests(from_user_id);
CREATE INDEX IF NOT EXISTS idx_friend_requests_status ON friend_requests(status);
