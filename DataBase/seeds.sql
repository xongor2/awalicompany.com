-- Production-safe reference data only. No demo business records are inserted.

START TRANSACTION;

-- Preserve the system role ID and the existing permission selections.
UPDATE roles
SET name = CONCAT('Partner (Custom ', id, ')'), updated_at = updated_at
WHERE name = 'Partner' AND id <> 'role-agency' AND type = 'Custom';

UPDATE roles
SET name = 'Partner', updated_at = updated_at
WHERE id = 'role-agency' AND name = 'Agency';

UPDATE roles
SET description = CASE description
  WHEN 'Partner agency account access for agency services and profile management.'
    THEN 'Partner account access for services and profile management.'
  WHEN 'Operational access for property, service, agency, and content work.'
    THEN 'Operational access for property, service, partner, and content work.'
  ELSE description END,
  updated_at = updated_at
WHERE id IN ('role-agency', 'role-agent');

UPDATE roles
SET page_access = CASE
  WHEN JSON_CONTAINS(page_access, JSON_QUOTE('partners'))
    THEN JSON_REMOVE(page_access, JSON_UNQUOTE(JSON_SEARCH(page_access, 'one', 'agencies')))
  ELSE JSON_REPLACE(page_access, JSON_UNQUOTE(JSON_SEARCH(page_access, 'one', 'agencies')), 'partners')
  END,
  updated_at = updated_at
WHERE JSON_CONTAINS(page_access, JSON_QUOTE('agencies'));

UPDATE users SET role = 'Partner', updated_at = updated_at WHERE role = 'Agency';
UPDATE inquiries SET type = 'Partner' WHERE type = 'Agency';

INSERT IGNORE INTO blog_categories (name) VALUES
  ('Real Estate'), ('Investment'), ('Business'), ('Education'), ('Lifestyle');

INSERT IGNORE INTO roles (id, name, description, type, page_access) VALUES
  ('role-admin', 'Admin', 'Full access to every management page and configuration area.', 'System',
   '["dashboard","invitation","health","health-record","education","properties","services","consulting-record","partners","payments","settings","blogs","users","roles","profile","shopping-billing","payment-api"]'),
  ('role-agent', 'Agent', 'Operational access for property, service, partner, and content work.', 'System',
   '["dashboard","properties","services","partners","blogs","profile"]'),
  ('role-agency', 'Partner', 'Partner account access for services and profile management.', 'System',
   '["dashboard","partners","payments","profile"]'),
  ('role-client', 'Client', 'Limited portal access for authorized clients.', 'System',
   '["dashboard","properties","services","profile"]'),
  ('role-customer', 'Customer', 'Default role for customers who sign up to shop.', 'Custom',
   '["dashboard","shopping","shopping-my-orders","profile"]');

COMMIT;
