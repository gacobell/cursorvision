CREATE TABLE IF NOT EXISTS action_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  step_id TEXT NOT NULL,
  target_id TEXT,
  logical_x INTEGER,
  logical_y INTEGER,
  physical_x INTEGER,
  physical_y INTEGER,
  roi_x INTEGER,
  roi_y INTEGER,
  roi_w INTEGER,
  roi_h INTEGER,
  verify_type TEXT DEFAULT 'ssim',
  retries INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_queue_status ON action_queue(status);

