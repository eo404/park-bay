-- Create app_role enum for role-based access control
CREATE TYPE public.app_role AS ENUM ('admin', 'staff');

-- Create user_roles table to store user roles separately
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Enable RLS on user_roles
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Create security definer function to check if a user has a specific role
-- This prevents recursive RLS issues
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Allow users to view their own roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Only admins can manage roles
CREATE POLICY "Admins can manage all roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Drop existing public policies on parking_entries
DROP POLICY IF EXISTS "Anyone can insert parking entries" ON public.parking_entries;
DROP POLICY IF EXISTS "Anyone can update parking entries" ON public.parking_entries;
DROP POLICY IF EXISTS "Anyone can view parking entries" ON public.parking_entries;

-- Create new authenticated-only policies for parking_entries
-- Admins and staff can view all entries
CREATE POLICY "Authenticated staff can view parking entries"
ON public.parking_entries
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'staff')
);

-- Admins and staff can insert entries
CREATE POLICY "Authenticated staff can insert parking entries"
ON public.parking_entries
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'staff')
);

-- Admins and staff can update entries
CREATE POLICY "Authenticated staff can update parking entries"
ON public.parking_entries
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'staff')
);

-- Drop existing public policy on parking_config
DROP POLICY IF EXISTS "Anyone can view parking config" ON public.parking_config;

-- Create new authenticated-only policy for parking_config
CREATE POLICY "Authenticated staff can view parking config"
ON public.parking_config
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'staff')
);

-- Only admins can modify parking config
CREATE POLICY "Admins can manage parking config"
ON public.parking_config
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));