-- Create table for overtime notification settings
CREATE TABLE IF NOT EXISTS public.notification_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  overtime_threshold_hours integer NOT NULL DEFAULT 24,
  notification_message text NOT NULL DEFAULT 'Truck has exceeded parking time limit',
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can manage notification settings
CREATE POLICY "Admins can manage notification settings"
ON public.notification_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Staff can view notification settings
CREATE POLICY "Staff can view notification settings"
ON public.notification_settings
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'staff'::app_role));

-- Insert default notification settings
INSERT INTO public.notification_settings (overtime_threshold_hours, notification_message)
VALUES (24, 'Truck has exceeded parking time limit')
ON CONFLICT DO NOTHING;

-- Add trigger for updated_at
CREATE TRIGGER update_notification_settings_updated_at
BEFORE UPDATE ON public.notification_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();