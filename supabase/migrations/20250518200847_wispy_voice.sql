/*
  # Fix user creation trigger to add permanent categories

  1. Changes
    - Update handle_new_user function to create permanent categories
    - Ensure proper error handling
    - Maintain existing functionality
*/

-- Drop existing trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- Create new trigger function with permanent categories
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

  -- Create permanent categories for the new user
  INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
  VALUES 
    (NEW.id, 'Income From Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Expensed to Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Deposit', 0, 'No', 'No');

  RETURN NEW;
EXCEPTION
  WHEN unique_violation THEN
    RETURN NEW;
  WHEN OTHERS THEN
    RAISE WARNING 'Error in handle_new_user trigger: %', SQLERRM;
    RETURN NEW;
END;
$$;

-- Create trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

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