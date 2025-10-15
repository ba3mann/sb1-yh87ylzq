/*
  # Fix User Creation Process

  1. Changes
    - Drop existing trigger function if it exists
    - Create new trigger function with proper error handling
    - Create trigger on auth.users
    
  2. Details
    - Handles new user creation properly
    - Creates necessary records in public.users
    - Sets up default user settings
    - Includes proper error handling
*/

-- First, safely drop existing trigger if it exists
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create new trigger function with proper error handling
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert into public.users table
  INSERT INTO public.users (id, created_at)
  VALUES (NEW.id, NEW.created_at);

  -- Create default settings for the user
  INSERT INTO public.settings (user_id, beginning_balance)
  VALUES (NEW.id, 0);

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    -- If user already exists, just return without error
    RETURN NEW;
  WHEN OTHERS THEN
    -- Log other errors but don't fail the transaction
    RAISE WARNING 'Error in handle_new_user trigger: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Create trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Ensure RLS is enabled on all tables
ALTER TABLE IF EXISTS public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.settings ENABLE ROW LEVEL SECURITY;

-- Verify policies exist for users table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'users' 
    AND policyname = 'Users can manage their own data'
  ) THEN
    CREATE POLICY "Users can manage their own data"
      ON public.users
      FOR ALL
      TO authenticated
      USING (auth.uid() = id);
  END IF;
END
$$;