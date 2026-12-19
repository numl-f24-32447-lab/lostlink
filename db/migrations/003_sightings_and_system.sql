CREATE TABLE sightings (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id),
  reporter_id INT REFERENCES users(id),
  reporter_name VARCHAR(100),
  reporter_contact VARCHAR(150),
  seen_at TIMESTAMP NOT NULL,
  city VARCHAR(80) NOT NULL,
  area VARCHAR(120),
  lat NUMERIC(9,6),
  lng NUMERIC(9,6),
  notes TEXT,
  photo_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'new'
    CHECK (status IN ('new','under_review','needs_info','credible','rejected','escalated')),
  reviewed_by INT REFERENCES users(id),
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE sighting_status_history (
  id SERIAL PRIMARY KEY,
  sighting_id INT NOT NULL REFERENCES sightings(id) ON DELETE CASCADE,
  from_status VARCHAR(20),
  to_status VARCHAR(20) NOT NULL,
  changed_by INT REFERENCES users(id),
  remarks TEXT,
  changed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE info_requests (
  id SERIAL PRIMARY KEY,
  sighting_id INT NOT NULL REFERENCES sightings(id) ON DELETE CASCADE,
  requested_by INT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  response TEXT,
  responded_at TIMESTAMP,
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','answered','closed')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_watchers (
  user_id INT NOT NULL REFERENCES users(id),
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, case_id)
);

CREATE TABLE referrals (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id),
  from_org_id INT NOT NULL REFERENCES organizations(id),
  to_org_id INT NOT NULL REFERENCES organizations(id),
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','declined')),
  responded_by INT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMP
);

CREATE TABLE volunteer_tasks (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id),
  org_id INT NOT NULL REFERENCES organizations(id),
  assigned_to INT REFERENCES users(id),
  created_by INT REFERENCES users(id),
  title VARCHAR(150) NOT NULL,
  description TEXT,
  area VARCHAR(120),
  due_date DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned','in_progress','done')),
  completed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE flags (
  id SERIAL PRIMARY KEY,
  target_type VARCHAR(20) NOT NULL
    CHECK (target_type IN ('case','sighting','user')),
  target_id INT NOT NULL,
  reason TEXT NOT NULL,
  flagged_by INT REFERENCES users(id),
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','upheld','dismissed')),
  moderated_by INT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  title VARCHAR(150) NOT NULL,
  message TEXT,
  link VARCHAR(255),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id INT,
  old_value JSONB,
  new_value JSONB,
  ip VARCHAR(60),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE data_access_logs (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id),
  case_id INT REFERENCES cases(id),
  field_group VARCHAR(50),
  access_type VARCHAR(20) NOT NULL
    CHECK (access_type IN ('view','update','export')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sightings_case_status ON sightings(case_id, status);
CREATE INDEX idx_sightings_reporter ON sightings(reporter_id);
CREATE INDEX idx_sight_hist ON sighting_status_history(sighting_id);
CREATE INDEX idx_info_sighting ON info_requests(sighting_id);
CREATE INDEX idx_tasks_assigned ON volunteer_tasks(assigned_to, status);
CREATE INDEX idx_referrals_to ON referrals(to_org_id, status);
CREATE INDEX idx_flags_target ON flags(target_type, target_id);
CREATE INDEX idx_notif_user ON notifications(user_id, is_read);
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_access_case ON data_access_logs(case_id);