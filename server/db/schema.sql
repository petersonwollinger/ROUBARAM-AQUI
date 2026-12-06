-- Esquema do Roubaro Aqui. Pode ser executado várias vezes (idempotente).

CREATE TABLE IF NOT EXISTS occurrences (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type             text NOT NULL CHECK (type IN ('roubo', 'assalto', 'furto')),

  lat              double precision NOT NULL,
  lng              double precision NOT NULL,
  occurred_at      timestamptz NOT NULL,
  address          text,
  city             text NOT NULL,
  uf               char(2) NOT NULL,

  has_vehicle      boolean NOT NULL DEFAULT false,
  vehicle_type     text,
  plate            text,
  brand            text,
  model            text,
  color            text,
  year             smallint,

  photo            bytea,
  photo_mime       text,

  notes            text,
  victim_name      text,
  contact          text,
  author_name      text,

  recovered        boolean NOT NULL DEFAULT false,
  recovered_at     timestamptz,

  hidden           boolean NOT NULL DEFAULT false,
  edit_token_hash  text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_occurrences_occurred_at ON occurrences (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_occurrences_type        ON occurrences (type);
CREATE INDEX IF NOT EXISTS idx_occurrences_city        ON occurrences (city, uf);
CREATE INDEX IF NOT EXISTS idx_occurrences_plate       ON occurrences (plate);

CREATE TABLE IF NOT EXISTS reports (
  id             bigserial PRIMARY KEY,
  occurrence_id  uuid NOT NULL REFERENCES occurrences (id) ON DELETE CASCADE,
  reason         text NOT NULL CHECK (reason IN (
                   'falso', 'dados_incorretos', 'localizacao_errada',
                   'duplicado', 'ofensivo', 'spam', 'outro')),
  details        text,
  reporter_hash  text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (occurrence_id, reporter_hash)
);

CREATE INDEX IF NOT EXISTS idx_reports_occurrence ON reports (occurrence_id);
