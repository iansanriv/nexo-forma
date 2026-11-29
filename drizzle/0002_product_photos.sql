CREATE TABLE product_photos (
  id TEXT PRIMARY KEY NOT NULL,
  mime TEXT NOT NULL,
  bytes BLOB NOT NULL
);
-- Reject concurrent deductions that would otherwise take stock below zero.
CREATE TRIGGER product_stock_nonnegative
BEFORE UPDATE OF stock ON product_variants
WHEN NEW.stock < 0
BEGIN
  SELECT RAISE(ABORT, 'Available stock cannot be negative');
END;
