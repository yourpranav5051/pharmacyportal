CREATE TABLE pharmacy (
  id                BIGSERIAL PRIMARY KEY,
  name              VARCHAR(150) NOT NULL,
  near_expiry_days  INT NOT NULL DEFAULT 60 CHECK (near_expiry_days BETWEEN 1 AND 365)
);

CREATE TABLE app_user (
  id             BIGSERIAL PRIMARY KEY,
  pharmacy_id    BIGINT NOT NULL REFERENCES pharmacy(id),
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'PHARMACIST'
);

CREATE TABLE medicine (
  id                   BIGSERIAL PRIMARY KEY,
  pharmacy_id          BIGINT NOT NULL REFERENCES pharmacy(id),
  name                 VARCHAR(150) NOT NULL,
  strength             VARCHAR(50),
  form                 VARCHAR(50),
  unit                 VARCHAR(30),
  low_stock_threshold  INT NOT NULL DEFAULT 0 CHECK (low_stock_threshold >= 0),
  UNIQUE (pharmacy_id, id),
  UNIQUE (pharmacy_id, name, strength, form)
);

CREATE TABLE batch (
  id            BIGSERIAL PRIMARY KEY,
  pharmacy_id   BIGINT NOT NULL,
  medicine_id   BIGINT NOT NULL,
  batch_number  VARCHAR(60) NOT NULL,
  quantity      INT  NOT NULL CHECK (quantity >= 0),
  expiry_date   DATE NOT NULL,
  UNIQUE (medicine_id, batch_number),
  FOREIGN KEY (pharmacy_id, medicine_id) REFERENCES medicine (pharmacy_id, id)
);

CREATE INDEX idx_batch_pharmacy_expiry  ON batch (pharmacy_id, expiry_date);
CREATE INDEX idx_medicine_pharmacy_name ON medicine (pharmacy_id, lower(name));
