-- Create enum for product categories
CREATE TYPE product_category AS ENUM (
  'LPG',
  'Propylene',
  'Bitumen Bulk',
  'ATF',
  'Container',
  'Chemical',
  'Sulphur'
);

-- Create parking_config table to store capacity limits
CREATE TABLE parking_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product product_category UNIQUE NOT NULL,
  max_capacity integer NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Insert initial capacity configuration
INSERT INTO parking_config (product, max_capacity) VALUES
  ('LPG', 100),
  ('Propylene', 77),
  ('Bitumen Bulk', 25),
  ('ATF', 40),
  ('Container', 30),
  ('Chemical', 20),
  ('Sulphur', 12);

-- Create parking_entries table to track all truck entries
CREATE TABLE parking_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_number serial UNIQUE NOT NULL,
  truck_number text NOT NULL,
  product product_category NOT NULL,
  time_in timestamptz NOT NULL DEFAULT now(),
  time_out timestamptz,
  parking_duration interval,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE parking_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE parking_entries ENABLE ROW LEVEL SECURITY;

-- Public read access for parking config
CREATE POLICY "Anyone can view parking config"
  ON parking_config
  FOR SELECT
  USING (true);

-- Public CRUD for parking entries (since this is an internal system)
CREATE POLICY "Anyone can view parking entries"
  ON parking_entries
  FOR SELECT
  USING (true);

CREATE POLICY "Anyone can insert parking entries"
  ON parking_entries
  FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Anyone can update parking entries"
  ON parking_entries
  FOR UPDATE
  USING (true);

-- Function to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for automatic timestamp updates
CREATE TRIGGER update_parking_entries_updated_at
  BEFORE UPDATE ON parking_entries
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Function to calculate parking duration on exit
CREATE OR REPLACE FUNCTION calculate_parking_duration()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.time_out IS NOT NULL AND OLD.time_out IS NULL THEN
    NEW.parking_duration = NEW.time_out - NEW.time_in;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-calculate duration
CREATE TRIGGER calculate_duration_on_exit
  BEFORE UPDATE ON parking_entries
  FOR EACH ROW
  EXECUTE FUNCTION calculate_parking_duration();

-- Create index for faster queries
CREATE INDEX idx_parking_entries_product ON parking_entries(product);
CREATE INDEX idx_parking_entries_time_out ON parking_entries(time_out) WHERE time_out IS NULL;