-- Migration: DallasCAD property photos storage & tracking
CREATE TABLE IF NOT EXISTS warehouse.parcel_photos (
  id bigserial PRIMARY KEY,
  parcel_id text NOT NULL REFERENCES warehouse.parcels(id) ON DELETE CASCADE,
  dcad_account_id text NOT NULL,
  photo_index integer NOT NULL DEFAULT 0,
  source_photo_url text NOT NULL,
  captured_date date,
  storage_bucket text,
  storage_path text,
  public_url text,
  image_data bytea,
  content_type text NOT NULL DEFAULT 'image/jpeg',
  byte_size integer NOT NULL,
  sha256 text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parcel_id, photo_index)
);

CREATE INDEX IF NOT EXISTS idx_parcel_photos_parcel_id
  ON warehouse.parcel_photos (parcel_id);

CREATE INDEX IF NOT EXISTS idx_parcel_photos_dcad_account_id
  ON warehouse.parcel_photos (dcad_account_id);

ALTER TABLE warehouse.parcels
  ADD COLUMN IF NOT EXISTS dcad_photo_status text,
  ADD COLUMN IF NOT EXISTS dcad_photo_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS property_photo_url text;

CREATE INDEX IF NOT EXISTS idx_parcels_dcad_photo_pending
  ON warehouse.parcels (id)
  WHERE dcad_photo_status IS NULL
    AND (record_url ILIKE '%dallascad%' OR source_links::text ILIKE '%dallascad%');
