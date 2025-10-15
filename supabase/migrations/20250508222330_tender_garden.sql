/*
  # Add permanent escrow categories
  
  1. Changes
    - Add permanent escrow categories that cannot be deleted
    - Add trigger to prevent deletion of these categories
  
  2. New Categories
    - Income From Escrow
    - Expensed to Escrow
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

-- Create trigger to prevent deletion
CREATE TRIGGER prevent_permanent_category_deletion
  BEFORE DELETE ON categories
  FOR EACH ROW
  EXECUTE FUNCTION prevent_permanent_category_deletion();

-- Insert permanent categories if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Income From Escrow') THEN
    INSERT INTO categories (name, budget, fixed_monthly_expense, multiple_payments, escrow)
    VALUES ('Income From Escrow', 0, 'No', 'Yes', 'Yes');
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM categories WHERE name = 'Expensed to Escrow') THEN
    INSERT INTO categories (name, budget, fixed_monthly_expense, multiple_payments, escrow)
    VALUES ('Expensed to Escrow', 0, 'No', 'Yes', 'Yes');
  END IF;
END $$;