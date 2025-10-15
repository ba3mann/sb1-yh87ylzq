/*
  # Fix User Creation Trigger

  1. Changes
    - Drop existing handle_new_user trigger if it exists
    - Create new handle_new_user trigger function
    - Add trigger to auth.users table
    
  2. Details
    - Trigger automatically creates a record in public.users table
    - Adds proper error handling
    - Ensures foreign key constraints are satisfied
*/

-- First, safely drop existing trigger if it exists
DO $$ 
BEGIN
  IF EXISTS (
    SELECT 1 
    FROM pg_trigger 
    WHERE tgname = 'handle_new_user'
  ) THEN
    DROP TRIGGER IF EXISTS handle_new_user ON auth.users;
  END IF;
END $$;

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS handle_new_user();

-- Create new trigger function
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert into public.users table
  INSERT INTO public.users (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  -- Create default settings for the user
  INSERT INTO public.settings (user_id, beginning_balance)
  VALUES (NEW.id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
CREATE TRIGGER handle_new_user
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- Ensure RLS is enabled
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;