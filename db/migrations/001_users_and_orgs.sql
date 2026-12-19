CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(30) UNIQUE NOT NULL
);

CREATE TABLE organizations (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  registration_no VARCHAR(50) UNIQUE,
  type VARCHAR(50),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','verified','rejected')),
  contact_email VARCHAR(150),
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  role_id INT NOT NULL REFERENCES roles(id),
  org_id INT REFERENCES organizations(id),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','pending','verified','rejected')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE verification_requests (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id),
  org_id INT REFERENCES organizations(id),
  document_url TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected')),
  reviewed_by INT REFERENCES users(id),
  remarks TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users(role_id);
CREATE INDEX idx_users_org ON users(org_id);
CREATE INDEX idx_verif_status ON verification_requests(status);

INSERT INTO roles (name) VALUES
  ('family_reporter'),
  ('volunteer'),
  ('case_officer'),
  ('org_partner'),
  ('admin');