-- Crypto payment is out of Verter Commons (decided 26 November 2026): a marketplace
-- sale is paid by card. The check written in 0001 still names 'crypto', and a check
-- can't be changed without rebuilding the table and everything that points at a sale.
-- Two triggers do the same job with nothing rebuilt: the database refuses a sale paid
-- any other way, when it is written and when it is changed. No sale was ever recorded
-- as paid in crypto: nothing in the system could write one.
CREATE TRIGGER sale_card_only_insert BEFORE INSERT ON sale
WHEN NEW.payment_method <> 'card'
BEGIN
  SELECT RAISE(ABORT, 'a marketplace sale is paid by card');
END;

CREATE TRIGGER sale_card_only_update BEFORE UPDATE OF payment_method ON sale
WHEN NEW.payment_method <> 'card'
BEGIN
  SELECT RAISE(ABORT, 'a marketplace sale is paid by card');
END;
