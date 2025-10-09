-- Fix search_path for security
ALTER FUNCTION update_updated_at_column() SET search_path = public;
ALTER FUNCTION calculate_parking_duration() SET search_path = public;