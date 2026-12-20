CREATE TABLE located_verifications (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id),
  verified_by INT NOT NULL REFERENCES users(id),
  method VARCHAR(50) NOT NULL,
  location_found VARCHAR(200),
  notes TEXT,
  identity_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE reunifications (
  id SERIAL PRIMARY KEY,
  case_id INT NOT NULL REFERENCES cases(id),
  authorized_by INT NOT NULL REFERENCES users(id),
  handed_to_name VARCHAR(100) NOT NULL,
  relationship VARCHAR(50),
  guardian_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  reunited_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_located_case ON located_verifications(case_id);
CREATE INDEX idx_reunif_case ON reunifications(case_id);