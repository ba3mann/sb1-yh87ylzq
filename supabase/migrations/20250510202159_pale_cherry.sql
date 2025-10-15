/*
  # Add permanent escrow categories

  1. Changes
    - Add trigger function to create permanent categories for new users
    - Add trigger to automatically create permanent categories
    - Prevent deletion of permanent categories
    - Add permanent categories for existing users

  2. Security
    - Maintain RLS policies
    - Ensure categories are created with proper user_id
*/

-- Create function to prevent deletion of permanent categories
CREATE OR REPLACE FUNCTION prevent_permanent_category_deletion()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.name IN ('Income From Escrow', 'Expensed to Escrow') THEN
    RAISE EXCEPTION 'Cannot delete permanent category %', OLD.name;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Create or replace the handle_new_user function
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert permanent categories for the new user
  INSERT INTO categories (user_id, name, budget, fixed_monthly_expense, escrow)
  VALUES 
    (NEW.id, 'Income From Escrow', 0, 'No', 'Yes'),
    (NEW.id, 'Expensed to Escrow', 0, 'No', 'Yes');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for new users if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'on_auth_user_created'
  ) THEN
    CREATE TRIGGER on_auth_user_created
      AFTER INSERT ON auth.users
      FOR EACH ROW
      EXECUTE FUNCTION handle_new_user();
  END IF;
END $$;

-- Create trigger to prevent deletion of permanent categories if it doesn't exist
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
  'Yes'
FROM auth.users u
CROSS JOIN (
  VALUES 
    ('Income From Escrow'),
    ('Expensed to Escrow')
) AS c(name)
WHERE NOT EXISTS (
  SELECT 1 
  FROM categories 
  WHERE user_id = u.id AND name = c.name
);