/*
  # Set up permanent categories

  1. Changes
    - Update prevent_permanent_category_deletion function to protect all three categories
    - Update handle_new_user function to create all three categories for new users
    - Add permanent categories for existing users
    - Set proper type designations for each category

  2. Security
    - Maintain existing RLS policies
    - Ensure categories cannot be deleted
*/

-- First, safely drop existing trigger and function with CASCADE
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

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

  -- Insert permanent categories for the new user with proper type designations
  INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
  VALUES 
    (NEW.id, 'Income From Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Expensed to Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Deposit', 0, 'No', 'No')
  ON CONFLICT (user_id, name) DO NOTHING;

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

-- Update the prevent_permanent_category_deletion function
CREATE OR REPLACE FUNCTION prevent_permanent_category_deletion()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.name IN ('Income From Escrow', 'Expensed to Escrow', 'Deposit') THEN
    RAISE EXCEPTION 'Cannot delete permanent category %', OLD.name;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to prevent deletion if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'prevent_permanent_category_deletion'
  ) THEN
    CREATE TRIGGER prevent_permanent_category_deletion
      BEFORE DELETE ON categories
      FOR EACH ROW
      EXECUTE FUNCTION prevent_permanent_category_deletion();
  END IF;
END $$;

-- Add permanent categories for existing users
INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
SELECT 
  u.id,
  c.name,
  0,
  'No',
  CASE 
    WHEN c.name IN ('Income From Escrow', 'Expensed to Escrow') THEN 'Yes'
    ELSE 'No'
  END
FROM auth.users u
CROSS JOIN (
  VALUES 
    ('Income From Escrow'),
    ('Expensed to Escrow'),
    ('Deposit')
) AS c(name)
WHERE NOT EXISTS (
  SELECT 1 
  FROM categories 
  WHERE user_id = u.id AND name = c.name
)
ON CONFLICT (user_id, name) DO NOTHING;