/*
  # Add Annual Budget Field to Categories

  1. Changes
    - Add annual_budget column to categories table
    - Set default value to 0
    - Make field nullable
*/

ALTER TABLE categories
ADD COLUMN annual_budget numeric DEFAULT 0;