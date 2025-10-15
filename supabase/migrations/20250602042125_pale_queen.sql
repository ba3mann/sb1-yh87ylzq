ALTER TABLE categories
ADD COLUMN annual_budget numeric;

-- Update existing escrow categories with annual budget
UPDATE categories 
SET annual_budget = budget * 12 
WHERE escrow = 'Yes' 
AND name NOT IN ('Income From Escrow', 'Expensed to Escrow');