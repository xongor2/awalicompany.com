-- Production-safe reference data only. No demo business records are inserted.

INSERT IGNORE INTO blog_categories (name) VALUES
  ('Real Estate'), ('Investment'), ('Business'), ('Education'), ('Lifestyle');

INSERT IGNORE INTO roles (id, name, description, type, page_access) VALUES
  ('role-admin', 'Admin', 'Full access to every management page and configuration area.', 'System',
   '["dashboard","health","education","properties","services","agencies","settings","blogs","users","roles","profile"]'),
  ('role-agent', 'Agent', 'Operational access for property, service, agency, and content work.', 'System',
   '["dashboard","properties","services","agencies","blogs","profile"]'),
  ('role-agency', 'Agency', 'Partner agency account access for agency services and profile management.', 'System',
   '["dashboard","agencies","profile"]'),
  ('role-client', 'Client', 'Limited portal access for authorized clients.', 'System',
   '["dashboard","properties","services","profile"]'),
  ('role-customer', 'Customer', 'Default role for customers who sign up to shop.', 'Custom',
   '["shopping","shopping-my-orders","profile"]');

-- Keep the new Payments page available to existing Admin and Agency system roles.
UPDATE roles
SET page_access = JSON_ARRAY_APPEND(page_access, '$', 'payments')
WHERE name IN ('Admin', 'Agency')
  AND JSON_CONTAINS(page_access, JSON_QUOTE('payments')) = 0;
