-- Apply to an existing DMap database before deploying the planning form.
ALTER TABLE work_requests
  ADD COLUMN IF NOT EXISTS requested_delivery_date DATE NULL AFTER requested_at;
