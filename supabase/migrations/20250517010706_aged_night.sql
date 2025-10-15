/*
  # Add Deposit as permanent category

  1. Changes
    - Update handle_new_user function to include Deposit category
    - Add Deposit category for existing users
    - Update prevent_permanent_category_deletion function
    
  2. Security
    - Maintain existing RLS policies
    - Ensure proper user_id association
*/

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

-- Update the handle_new_user function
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

  -- Insert permanent categories for the new user
  INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
  VALUES 
    (NEW.id, 'Income From Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Expensed to Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Deposit', 0, 'No', 'No');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add Deposit category for existing users
INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
SELECT 
  u.id,
  'Deposit',
  0,
  'No',
  'No'
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 
  FROM categories 
  WHERE user_id = u.id AND name = 'Deposit'
);