CREATE TABLE cases (
  id SERIAL PRIMARY KEY,
  reference_no VARCHAR(30) UNIQUE,
  reporter_id INT NOT NULL REFERENCES users(id),
  org_id INT REFERENCES organizations(id),
  assigned_officer_id INT REFERENCES users(id),
  full_name VARCHAR(150) NOT NULL,
  gender VARCHAR(20),
  age INT CHECK (age >= 0 AND age <= 120),
  height_cm INT,
  hair_color VARCHAR(40),
  eye_color VARCHAR(40),
  marks TEXT,
  clothing TEXT,
  last_seen_at TIMESTAMP NOT NULL,
  last_seen_city VARCHAR(80) NOT NULL,
  last_seen_area VARCHAR(120),
  lat NUMERIC(9,6),
  lng NUMERIC(9,6),
  description TEXT,
  privacy_level VARCHAR(20) NOT NULL DEFAULT 'limited'
    CHECK (privacy_level IN ('public','limited','restricted')),
  status VARCHAR(30) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','pending_verification','rejected','verified',
                      'active','located','reunification_pending','closed')),
  personal_data_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  closed_at TIMESTAMP,
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_photos (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by INT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_contacts (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  relationship VARCHAR(50),
  phone VARCHAR(30),
  email VARCHAR(150),
  is_guardian BOOLEAN NOT NULL DEFAULT FALSE,
  consent_given BOOLEAN NOT NULL DEFAULT FALSE,
  consent_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_status_history (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  from_status VARCHAR(30),
  to_status VARCHAR(30) NOT NULL,
  changed_by INT REFERENCES users(id),
  remarks TEXT,
  changed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_updates (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  author_id INT NOT NULL REFERENCES users(id),
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_notes (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  author_id INT NOT NULL REFERENCES users(id),
  note TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE case_attachments (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  file_type VARCHAR(50),
  access_level VARCHAR(20) NOT NULL DEFAULT 'staff'
    CHECK (access_level IN ('staff','reporter','public')),
  uploaded_by INT REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cases_status ON cases(status);
CREATE INDEX idx_cases_city_age ON cases(last_seen_city, age);
CREATE INDEX idx_cases_reporter ON cases(reporter_id);
CREATE INDEX idx_cases_officer ON cases(assigned_officer_id);
CREATE INDEX idx_cases_name_trgm ON cases USING gin (full_name gin_trgm_ops);
CREATE INDEX idx_history_case ON case_status_history(case_id);
CREATE INDEX idx_photos_case ON case_photos(case_id);