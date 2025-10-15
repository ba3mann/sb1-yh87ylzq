/*
  # Create monthly notes table

  1. New Tables
    - `monthly_notes`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `month` (text, month name)
      - `year` (integer)
      - `notes` (text, user notes)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `monthly_notes` table
    - Add policy for authenticated users to manage their own notes
*/

CREATE TABLE IF NOT EXISTS monthly_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month text NOT NULL,
  year integer NOT NULL,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, month, year)
);

ALTER TABLE monthly_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own notes"
  ON monthly_notes
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_monthly_notes_updated_at
  BEFORE UPDATE ON monthly_notes
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();