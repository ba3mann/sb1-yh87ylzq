/*
  # Fix user registration error

  1. Changes
    - Update handle_new_user function to handle duplicate categories
    - Use ON CONFLICT DO NOTHING for category insertions
    - Maintain permanent category protection
*/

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
    (NEW.id, 'Deposit', 0, 'No', 'No')
  ON CONFLICT (user_id, name) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Ensure the prevent_permanent_category_deletion function is up to date
CREATE OR REPLACE FUNCTION prevent_permanent_category_deletion()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.name IN ('Income From Escrow', 'Expensed to Escrow', 'Deposit') THEN
    RAISE EXCEPTION 'Cannot delete permanent category %', OLD.name;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;