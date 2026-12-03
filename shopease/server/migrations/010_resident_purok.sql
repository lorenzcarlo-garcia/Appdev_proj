-- Apply once after migrations 001-009. Additive only; existing rows are unchanged.
-- Approved by the owner on 2026-12-03. Resident puroks reuse the report_areas list.
-- The existing residents.address column now holds the house/lot/block and street;
-- existing free-text addresses are preserved, and purok_id stays NULL ("not set")
-- until each resident completes it. MySQL DDL commits implicitly; back up first.
ALTER TABLE residents
  ADD COLUMN purok_id INT UNSIGNED NULL AFTER address,
  ADD KEY idx_residents_purok (purok_id),
  ADD CONSTRAINT fk_residents_purok FOREIGN KEY (purok_id) REFERENCES report_areas(id) ON DELETE RESTRICT;
