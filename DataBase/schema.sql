-- AW Ali Company production schema. The database itself is created in hPanel.
-- This script creates application tables inside the configured DB_NAME.

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  password_salt VARCHAR(128) NOT NULL,
  role ENUM('Admin', 'Agent', 'Agency', 'Client', 'Customer', 'Partner') NOT NULL DEFAULT 'Client',
  status ENUM('Active', 'Pending', 'Inactive') NOT NULL DEFAULT 'Active',
  profile_image MEDIUMTEXT NULL,
  phone VARCHAR(50) NULL,
  protected_account BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_users_role (role), INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep existing production databases aligned when a new account role is introduced.
ALTER TABLE users
  MODIFY COLUMN role ENUM('Admin', 'Agent', 'Agency', 'Client', 'Customer', 'Partner') NOT NULL DEFAULT 'Client';

CREATE TABLE IF NOT EXISTS sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_sessions_user (user_id), INDEX idx_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS properties (
  id VARCHAR(64) PRIMARY KEY, title VARCHAR(255) NOT NULL, description TEXT NOT NULL,
  property_type ENUM('Residential', 'Commercial', 'Apartment', 'Villa', 'Plot') NOT NULL,
  location VARCHAR(191) NOT NULL, price DECIMAL(14,2) NOT NULL DEFAULT 0, image MEDIUMTEXT NOT NULL,
  status ENUM('Active', 'Pending', 'Sold') NOT NULL DEFAULT 'Active', address VARCHAR(255) NULL,
  buy_rent ENUM('Sale', 'Rent') NULL, bedrooms VARCHAR(100) NULL, bathrooms INT UNSIGNED NULL,
  balcony ENUM('Yes', 'No') NULL, sqm DECIMAL(10,2) NULL, area_sqft DECIMAL(10,2) NULL,
  street VARCHAR(100) NULL, furnishing_status ENUM('Furnished', 'Semi-Furnished', 'Unfurnished') NULL,
  shopping VARCHAR(100) NULL, masjid ENUM('Near', 'Far') NULL, payment VARCHAR(100) NULL, gallery JSON NULL,
  created_by_user_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_properties_status (status), INDEX idx_properties_type (property_type),
  INDEX idx_properties_location (location), INDEX idx_properties_price (price),
  INDEX idx_properties_created_by (created_by_user_id),
  CONSTRAINT fk_properties_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Bedrooms can contain descriptive text such as "3+1" or "Studio".
ALTER TABLE properties
  MODIFY COLUMN bedrooms VARCHAR(100) NULL;

SET @property_created_by_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'properties' AND COLUMN_NAME = 'created_by_user_id'
);
SET @property_created_by_sql = IF(
  @property_created_by_exists = 0,
  'ALTER TABLE properties ADD COLUMN created_by_user_id VARCHAR(64) NULL AFTER gallery',
  'SELECT 1'
);
PREPARE property_created_by_statement FROM @property_created_by_sql;
EXECUTE property_created_by_statement;
DEALLOCATE PREPARE property_created_by_statement;

SET @property_created_by_index_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'properties' AND INDEX_NAME = 'idx_properties_created_by'
);
SET @property_created_by_index_sql = IF(
  @property_created_by_index_exists = 0,
  'ALTER TABLE properties ADD INDEX idx_properties_created_by (created_by_user_id)',
  'SELECT 1'
);
PREPARE property_created_by_index_statement FROM @property_created_by_index_sql;
EXECUTE property_created_by_index_statement;
DEALLOCATE PREPARE property_created_by_index_statement;

SET @property_created_by_fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'properties' AND CONSTRAINT_NAME = 'fk_properties_created_by'
);
SET @property_created_by_fk_sql = IF(
  @property_created_by_fk_exists = 0,
  'ALTER TABLE properties ADD CONSTRAINT fk_properties_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE property_created_by_fk_statement FROM @property_created_by_fk_sql;
EXECUTE property_created_by_fk_statement;
DEALLOCATE PREPARE property_created_by_fk_statement;

CREATE TABLE IF NOT EXISTS property_location_categories (
  id VARCHAR(64) PRIMARY KEY,
  kind ENUM('Country', 'City') NOT NULL,
  name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_property_location_kind_name (kind, name),
  INDEX idx_property_location_kind (kind),
  INDEX idx_property_location_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS services (
  id VARCHAR(64) PRIMARY KEY, name VARCHAR(255) NOT NULL,
  category ENUM('Education', 'Consulting', 'Import / Export', 'Real Estate') NOT NULL,
  description TEXT NOT NULL, image MEDIUMTEXT NOT NULL,
  status ENUM('Active', 'Pending', 'Inactive') NOT NULL DEFAULT 'Active', features JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_services_category (category), INDEX idx_services_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS education_opportunities (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  thumbnail MEDIUMTEXT NULL,
  available_degrees JSON NOT NULL,
  university_url VARCHAR(2048) NOT NULL,
  created_by_user_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_education_opportunities_title (title(100)),
  INDEX idx_education_opportunities_created_by (created_by_user_id),
  CONSTRAINT fk_education_opportunities_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add thumbnails safely when upgrading an Education table created by an earlier release.
SET @education_thumbnail_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'education_opportunities'
    AND COLUMN_NAME = 'thumbnail'
);
SET @education_thumbnail_sql = IF(
  @education_thumbnail_exists = 0,
  'ALTER TABLE education_opportunities ADD COLUMN thumbnail MEDIUMTEXT NULL AFTER description',
  'SELECT 1'
);
PREPARE education_thumbnail_statement FROM @education_thumbnail_sql;
EXECUTE education_thumbnail_statement;
DEALLOCATE PREPARE education_thumbnail_statement;

SET @education_created_by_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'education_opportunities' AND COLUMN_NAME = 'created_by_user_id'
);
SET @education_created_by_sql = IF(
  @education_created_by_exists = 0,
  'ALTER TABLE education_opportunities ADD COLUMN created_by_user_id VARCHAR(64) NULL AFTER university_url',
  'SELECT 1'
);
PREPARE education_created_by_statement FROM @education_created_by_sql;
EXECUTE education_created_by_statement;
DEALLOCATE PREPARE education_created_by_statement;

SET @education_created_by_index_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'education_opportunities' AND INDEX_NAME = 'idx_education_opportunities_created_by'
);
SET @education_created_by_index_sql = IF(
  @education_created_by_index_exists = 0,
  'ALTER TABLE education_opportunities ADD INDEX idx_education_opportunities_created_by (created_by_user_id)',
  'SELECT 1'
);
PREPARE education_created_by_index_statement FROM @education_created_by_index_sql;
EXECUTE education_created_by_index_statement;
DEALLOCATE PREPARE education_created_by_index_statement;

SET @education_created_by_fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'education_opportunities' AND CONSTRAINT_NAME = 'fk_education_opportunities_created_by'
);
SET @education_created_by_fk_sql = IF(
  @education_created_by_fk_exists = 0,
  'ALTER TABLE education_opportunities ADD CONSTRAINT fk_education_opportunities_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE education_created_by_fk_statement FROM @education_created_by_fk_sql;
EXECUTE education_created_by_fk_statement;
DEALLOCATE PREPARE education_created_by_fk_statement;

CREATE TABLE IF NOT EXISTS health_specialties (
  id VARCHAR(64) PRIMARY KEY,
  category VARCHAR(150) NOT NULL,
  name VARCHAR(255) NOT NULL,
  country VARCHAR(150) NOT NULL DEFAULT '',
  city VARCHAR(150) NOT NULL DEFAULT '',
  tagline VARCHAR(500) NOT NULL,
  description TEXT NOT NULL,
  key_procedures JSON NOT NULL,
  destinations JSON NOT NULL,
  image MEDIUMTEXT NOT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_by_user_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_health_specialties_category (category),
  INDEX idx_health_specialties_status (status),
  INDEX idx_health_specialties_name (name(100)),
  INDEX idx_health_specialties_created_by (created_by_user_id),
  CONSTRAINT fk_health_specialties_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add hospital location safely when upgrading an earlier Health table.
SET @health_country_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'health_specialties' AND COLUMN_NAME = 'country'
);
SET @health_country_sql = IF(
  @health_country_exists = 0,
  'ALTER TABLE health_specialties ADD COLUMN country VARCHAR(150) NOT NULL DEFAULT '''' AFTER name',
  'SELECT 1'
);
PREPARE health_country_statement FROM @health_country_sql;
EXECUTE health_country_statement;
DEALLOCATE PREPARE health_country_statement;

SET @health_city_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'health_specialties' AND COLUMN_NAME = 'city'
);
SET @health_city_sql = IF(
  @health_city_exists = 0,
  'ALTER TABLE health_specialties ADD COLUMN city VARCHAR(150) NOT NULL DEFAULT '''' AFTER country',
  'SELECT 1'
);
PREPARE health_city_statement FROM @health_city_sql;
EXECUTE health_city_statement;
DEALLOCATE PREPARE health_city_statement;

SET @health_created_by_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'health_specialties' AND COLUMN_NAME = 'created_by_user_id'
);
SET @health_created_by_sql = IF(
  @health_created_by_exists = 0,
  'ALTER TABLE health_specialties ADD COLUMN created_by_user_id VARCHAR(64) NULL AFTER status',
  'SELECT 1'
);
PREPARE health_created_by_statement FROM @health_created_by_sql;
EXECUTE health_created_by_statement;
DEALLOCATE PREPARE health_created_by_statement;

SET @health_created_by_index_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'health_specialties' AND INDEX_NAME = 'idx_health_specialties_created_by'
);
SET @health_created_by_index_sql = IF(
  @health_created_by_index_exists = 0,
  'ALTER TABLE health_specialties ADD INDEX idx_health_specialties_created_by (created_by_user_id)',
  'SELECT 1'
);
PREPARE health_created_by_index_statement FROM @health_created_by_index_sql;
EXECUTE health_created_by_index_statement;
DEALLOCATE PREPARE health_created_by_index_statement;

SET @health_created_by_fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'health_specialties' AND CONSTRAINT_NAME = 'fk_health_specialties_created_by'
);
SET @health_created_by_fk_sql = IF(
  @health_created_by_fk_exists = 0,
  'ALTER TABLE health_specialties ADD CONSTRAINT fk_health_specialties_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE health_created_by_fk_statement FROM @health_created_by_fk_sql;
EXECUTE health_created_by_fk_statement;
DEALLOCATE PREPARE health_created_by_fk_statement;

CREATE TABLE IF NOT EXISTS quotations (
  id VARCHAR(64) PRIMARY KEY,
  quotation_number VARCHAR(100) NOT NULL UNIQUE,
  customer_name VARCHAR(180) NOT NULL,
  customer_email VARCHAR(191) NOT NULL DEFAULT '',
  customer_phone VARCHAR(50) NOT NULL DEFAULT '',
  quotation_date DATE NOT NULL,
  validity_days SMALLINT UNSIGNED NOT NULL DEFAULT 15,
  currency ENUM('USD', 'EUR', 'GBP', 'TRY') NOT NULL DEFAULT 'USD',
  status ENUM('Draft', 'Sent', 'Accepted', 'Expired') NOT NULL DEFAULT 'Draft',
  items JSON NOT NULL,
  terms TEXT NOT NULL,
  notes TEXT NOT NULL,
  prepared_by VARCHAR(180) NOT NULL DEFAULT 'AW ALI COMPANY',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_quotations_customer (customer_name),
  INDEX idx_quotations_status (status),
  INDEX idx_quotations_date (quotation_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  letter_date DATE NOT NULL,
  recipient_somali VARCHAR(240) NOT NULL,
  recipient_english VARCHAR(240) NOT NULL,
  guests JSON NOT NULL,
  signed_by VARCHAR(150) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  deleted_at DATETIME(3) NULL,
  INDEX idx_invitations_date (letter_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS invitation_branding (
  id TINYINT UNSIGNED PRIMARY KEY,
  signature MEDIUMBLOB NOT NULL,
  stamp MEDIUMBLOB NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quick_popups (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(180) NOT NULL,
  popup_type ENUM('Right Sidebar', 'Screen Modal') NOT NULL DEFAULT 'Right Sidebar',
  design_type ENUM('Image', 'Custom Content') NOT NULL DEFAULT 'Custom Content',
  image MEDIUMTEXT NULL,
  destination_link VARCHAR(2048) NULL,
  title VARCHAR(220) NULL,
  body TEXT NULL,
  footer VARCHAR(500) NULL,
  display_page ENUM('Home', 'Academic', 'Courses', 'Admissions', 'News', 'About Us', 'Contact') NOT NULL DEFAULT 'Home',
  show_after_value INT UNSIGNED NULL,
  show_after_unit ENUM('Seconds', 'Minutes') NULL,
  show_after_scroll TINYINT UNSIGNED NULL,
  maximum_displays SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  repeat_every_value SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  repeat_every_unit ENUM('Hours', 'Days') NOT NULL DEFAULT 'Days',
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Inactive',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_quick_popups_page_status_updated (display_page, status, updated_at),
  INDEX idx_quick_popups_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blogs (
  id VARCHAR(64) PRIMARY KEY, title VARCHAR(255) NOT NULL, content LONGTEXT NOT NULL,
  thumbnail MEDIUMTEXT NOT NULL, categories JSON NOT NULL,
  status ENUM('Published', 'Draft') NOT NULL DEFAULT 'Draft', published_date VARCHAR(50) NOT NULL DEFAULT '',
  author VARCHAR(150) NOT NULL DEFAULT 'AW Ali Editorial', views INT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_blogs_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS blog_categories (
  name VARCHAR(100) PRIMARY KEY, created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agencies (
  id VARCHAR(64) PRIMARY KEY, user_id VARCHAR(64) NULL, name VARCHAR(255) NOT NULL, logo MEDIUMTEXT NULL,
  country VARCHAR(100) NOT NULL, city VARCHAR(100) NOT NULL, contact_name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL, phone VARCHAR(50) NOT NULL, website VARCHAR(255) NOT NULL DEFAULT '',
  address VARCHAR(255) NOT NULL DEFAULT '', verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_agencies_user (user_id), INDEX idx_agencies_country (country), INDEX idx_agencies_city (city), INDEX idx_agencies_verified (verified),
  CONSTRAINT fk_agencies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Link a partner profile to exactly one partner user when upgrading an existing database.
SET @agency_user_id_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'agencies' AND COLUMN_NAME = 'user_id'
);
SET @agency_user_id_sql = IF(
  @agency_user_id_exists = 0,
  'ALTER TABLE agencies ADD COLUMN user_id VARCHAR(64) NULL AFTER id',
  'SELECT 1'
);
PREPARE agency_user_id_statement FROM @agency_user_id_sql;
EXECUTE agency_user_id_statement;
DEALLOCATE PREPARE agency_user_id_statement;

SET @agency_user_index_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'agencies' AND INDEX_NAME = 'uq_agencies_user'
);
SET @agency_user_index_sql = IF(
  @agency_user_index_exists = 0,
  'ALTER TABLE agencies ADD UNIQUE INDEX uq_agencies_user (user_id)',
  'SELECT 1'
);
PREPARE agency_user_index_statement FROM @agency_user_index_sql;
EXECUTE agency_user_index_statement;
DEALLOCATE PREPARE agency_user_index_statement;

SET @agency_user_fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'agencies' AND CONSTRAINT_NAME = 'fk_agencies_user'
);
SET @agency_user_fk_sql = IF(
  @agency_user_fk_exists = 0,
  'ALTER TABLE agencies ADD CONSTRAINT fk_agencies_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE agency_user_fk_statement FROM @agency_user_fk_sql;
EXECUTE agency_user_fk_statement;
DEALLOCATE PREPARE agency_user_fk_statement;

CREATE TABLE IF NOT EXISTS customers (
  id VARCHAR(64) PRIMARY KEY,
  full_name VARCHAR(180) NOT NULL,
  email VARCHAR(191) NOT NULL DEFAULT '',
  phone VARCHAR(50) NOT NULL,
  country VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(100) NOT NULL DEFAULT '',
  service ENUM('Health', 'Education', 'Real Estate', 'Consulting') NOT NULL,
  service_info TEXT NOT NULL,
  amount DECIMAL(15, 2) NULL,
  receipt MEDIUMTEXT NULL,
  created_by_user_id VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_customers_name (full_name),
  INDEX idx_customers_service (service),
  INDEX idx_customers_created (created_at),
  INDEX idx_customers_created_by (created_by_user_id),
  CONSTRAINT fk_customers_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Preserve the logged-in user who created each customer when upgrading an existing database.
SET @customer_created_by_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'customers' AND COLUMN_NAME = 'created_by_user_id'
);
SET @customer_created_by_sql = IF(
  @customer_created_by_exists = 0,
  'ALTER TABLE customers ADD COLUMN created_by_user_id VARCHAR(64) NULL AFTER receipt',
  'SELECT 1'
);
PREPARE customer_created_by_statement FROM @customer_created_by_sql;
EXECUTE customer_created_by_statement;
DEALLOCATE PREPARE customer_created_by_statement;

SET @customer_created_by_index_exists = (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'customers' AND INDEX_NAME = 'idx_customers_created_by'
);
SET @customer_created_by_index_sql = IF(
  @customer_created_by_index_exists = 0,
  'ALTER TABLE customers ADD INDEX idx_customers_created_by (created_by_user_id)',
  'SELECT 1'
);
PREPARE customer_created_by_index_statement FROM @customer_created_by_index_sql;
EXECUTE customer_created_by_index_statement;
DEALLOCATE PREPARE customer_created_by_index_statement;

SET @customer_created_by_fk_exists = (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'customers' AND CONSTRAINT_NAME = 'fk_customers_created_by'
);
SET @customer_created_by_fk_sql = IF(
  @customer_created_by_fk_exists = 0,
  'ALTER TABLE customers ADD CONSTRAINT fk_customers_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE customer_created_by_fk_statement FROM @customer_created_by_fk_sql;
EXECUTE customer_created_by_fk_statement;
DEALLOCATE PREPARE customer_created_by_fk_statement;

CREATE TABLE IF NOT EXISTS commissions (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  service ENUM('Health', 'Education', 'Real Estate', 'Consulting') NOT NULL,
  percentage DECIMAL(5, 2) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_commissions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_commissions_user_service (user_id, service),
  INDEX idx_commissions_user (user_id),
  INDEX idx_commissions_service (service),
  INDEX idx_commissions_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS roles (
  id VARCHAR(64) PRIMARY KEY, name VARCHAR(100) NOT NULL UNIQUE, description TEXT NOT NULL,
  type ENUM('System', 'Custom') NOT NULL DEFAULT 'Custom', page_access JSON NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inquiries (
  id VARCHAR(64) PRIMARY KEY,
  type ENUM('Property', 'Consulting', 'Health', 'Education', 'Agency', 'General', 'Partner') NOT NULL DEFAULT 'General',
  name VARCHAR(150) NOT NULL, email VARCHAR(191) NOT NULL, phone VARCHAR(50) NULL,
  subject VARCHAR(255) NULL, details TEXT NOT NULL,
  status ENUM('New', 'In Progress', 'Resolved', 'Archived') NOT NULL DEFAULT 'New',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_inquiries_status (status), INDEX idx_inquiries_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE inquiries
  MODIFY COLUMN type ENUM('Property', 'Consulting', 'Health', 'Education', 'Agency', 'General', 'Partner') NOT NULL DEFAULT 'General';

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id VARCHAR(64) PRIMARY KEY, email VARCHAR(191) NOT NULL UNIQUE,
  subscribed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS health_records (
  id VARCHAR(36) PRIMARY KEY,
  patient_name VARCHAR(150) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  specialty VARCHAR(255) NOT NULL,
  preferred_destination VARCHAR(100) NOT NULL,
  urgency VARCHAR(100) NOT NULL,
  medical_notes TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_health_records_created (created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS consulting_records (
  id VARCHAR(36) PRIMARY KEY,
  service_id VARCHAR(64) NOT NULL,
  service_name VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(191) NOT NULL DEFAULT '',
  notes TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_consulting_records_created (created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS property_records (
  id VARCHAR(36) PRIMARY KEY,
  property_id VARCHAR(64) NOT NULL,
  property_title VARCHAR(255) NOT NULL,
  property_location VARCHAR(191) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(50) NOT NULL,
  email VARCHAR(191) NOT NULL DEFAULT '',
  tour_date DATE NULL,
  notes TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_property_records_created (created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_migrations (
  migration_key VARCHAR(191) PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shopping_product_categories (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shopping_products (
  id VARCHAR(64) PRIMARY KEY,
  category_id VARCHAR(64) NOT NULL,
  name VARCHAR(191) NOT NULL,
  description TEXT NOT NULL,
  price DECIMAL(12, 2) UNSIGNED NOT NULL,
  original_price DECIMAL(12, 2) UNSIGNED NULL,
  stock_quantity INT UNSIGNED NOT NULL DEFAULT 0,
  thumbnail MEDIUMTEXT NULL,
  gallery JSON NULL,
  deleted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_shopping_product_category FOREIGN KEY (category_id)
    REFERENCES shopping_product_categories (id),
  INDEX idx_shopping_products_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Preserve products created before product photos were added.
SET @shopping_thumbnail_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_products' AND COLUMN_NAME = 'thumbnail'
), 'SELECT 1', 'ALTER TABLE shopping_products ADD COLUMN thumbnail MEDIUMTEXT NULL');
PREPARE shopping_thumbnail_statement FROM @shopping_thumbnail_sql;
EXECUTE shopping_thumbnail_statement;
DEALLOCATE PREPARE shopping_thumbnail_statement;

SET @shopping_gallery_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_products' AND COLUMN_NAME = 'gallery'
), 'SELECT 1', 'ALTER TABLE shopping_products ADD COLUMN gallery JSON NULL');
PREPARE shopping_gallery_statement FROM @shopping_gallery_sql;
EXECUTE shopping_gallery_statement;
DEALLOCATE PREPARE shopping_gallery_statement;

SET @shopping_deleted_at_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_products' AND COLUMN_NAME = 'deleted_at'
), 'SELECT 1', 'ALTER TABLE shopping_products ADD COLUMN deleted_at DATETIME(3) NULL');
PREPARE shopping_deleted_at_statement FROM @shopping_deleted_at_sql;
EXECUTE shopping_deleted_at_statement;
DEALLOCATE PREPARE shopping_deleted_at_statement;

SET @shopping_original_price_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_products' AND COLUMN_NAME = 'original_price'
), 'SELECT 1', 'ALTER TABLE shopping_products ADD COLUMN original_price DECIMAL(12, 2) UNSIGNED NULL');
PREPARE shopping_original_price_statement FROM @shopping_original_price_sql;
EXECUTE shopping_original_price_statement;
DEALLOCATE PREPARE shopping_original_price_statement;

CREATE TABLE IF NOT EXISTS shopping_orders (
  id VARCHAR(64) PRIMARY KEY,
  created_by_user_id VARCHAR(64) NULL,
  customer_name VARCHAR(191) NOT NULL,
  customer_email VARCHAR(191) NULL,
  checkout_details JSON NULL,
  status ENUM('Pending', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Pending',
  payment_status ENUM('Paid', 'Pending', 'Rejected') NULL,
  paid_at DATETIME(3) NULL,
  total DECIMAL(12, 2) UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_shopping_order_creator FOREIGN KEY (created_by_user_id) REFERENCES users (id) ON DELETE SET NULL,
  INDEX idx_shopping_orders_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @shopping_order_email_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_orders' AND COLUMN_NAME = 'customer_email'
), 'SELECT 1', 'ALTER TABLE shopping_orders ADD COLUMN customer_email VARCHAR(191) NULL');
PREPARE shopping_order_email_statement FROM @shopping_order_email_sql;
EXECUTE shopping_order_email_statement;
DEALLOCATE PREPARE shopping_order_email_statement;

SET @shopping_checkout_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_orders' AND COLUMN_NAME = 'checkout_details'
), 'SELECT 1', 'ALTER TABLE shopping_orders ADD COLUMN checkout_details JSON NULL');
PREPARE shopping_checkout_statement FROM @shopping_checkout_sql;
EXECUTE shopping_checkout_statement;
DEALLOCATE PREPARE shopping_checkout_statement;

SET @shopping_payment_status_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_orders' AND COLUMN_NAME = 'payment_status'
), 'SELECT 1', 'ALTER TABLE shopping_orders ADD COLUMN payment_status ENUM(''Paid'', ''Pending'', ''Rejected'') NULL');
PREPARE shopping_payment_status_statement FROM @shopping_payment_status_sql;
EXECUTE shopping_payment_status_statement;
DEALLOCATE PREPARE shopping_payment_status_statement;

SET @shopping_paid_at_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_orders' AND COLUMN_NAME = 'paid_at'
), 'SELECT 1', 'ALTER TABLE shopping_orders ADD COLUMN paid_at DATETIME(3) NULL');
PREPARE shopping_paid_at_statement FROM @shopping_paid_at_sql;
EXECUTE shopping_paid_at_statement;
DEALLOCATE PREPARE shopping_paid_at_statement;

CREATE TABLE IF NOT EXISTS shopping_order_emails (
  order_id VARCHAR(64) NOT NULL,
  order_status ENUM('Pending', 'Completed', 'Paid') NOT NULL,
  available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  sent_at DATETIME(3) NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  lease_token CHAR(36) NULL,
  PRIMARY KEY (order_id, order_status),
  INDEX idx_shopping_order_emails_available (sent_at, available_at),
  CONSTRAINT fk_shopping_order_email_order FOREIGN KEY (order_id) REFERENCES shopping_orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @shopping_receipt_email_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_order_emails' AND COLUMN_NAME = 'order_status'
    AND COLUMN_TYPE = 'enum(''Pending'',''Completed'',''Paid'')'
), 'SELECT 1', 'ALTER TABLE shopping_order_emails MODIFY COLUMN order_status ENUM(''Pending'', ''Completed'', ''Paid'') NOT NULL');
PREPARE shopping_receipt_email_statement FROM @shopping_receipt_email_sql;
EXECUTE shopping_receipt_email_statement;
DEALLOCATE PREPARE shopping_receipt_email_statement;

CREATE TABLE IF NOT EXISTS shopping_order_items (
  order_id VARCHAR(64) NOT NULL,
  product_id VARCHAR(64) NOT NULL,
  product_name VARCHAR(191) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12, 2) UNSIGNED NOT NULL,
  PRIMARY KEY (order_id, product_id),
  CONSTRAINT fk_shopping_item_order FOREIGN KEY (order_id) REFERENCES shopping_orders (id),
  CONSTRAINT fk_shopping_item_product FOREIGN KEY (product_id) REFERENCES shopping_products (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shopping_order_notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  event_type ENUM('OrderPlaced', 'OrderCompleted') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  read_at DATETIME(3) NULL,
  UNIQUE KEY uq_shopping_notice_event (order_id, user_id, event_type),
  INDEX idx_shopping_notice_inbox (user_id, id),
  INDEX idx_shopping_notice_unread (user_id, read_at),
  CONSTRAINT fk_shopping_notice_order FOREIGN KEY (order_id) REFERENCES shopping_orders (id) ON DELETE CASCADE,
  CONSTRAINT fk_shopping_notice_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_gateways (
  business_id VARCHAR(64) NOT NULL,
  provider ENUM('hormuud') NOT NULL,
  merchant_uid VARCHAR(15) NOT NULL,
  api_user_id VARCHAR(15) NOT NULL,
  encrypted_api_key VARCHAR(512) NOT NULL,
  api_key_tail VARCHAR(4) NOT NULL,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  verified_at DATETIME(3) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (business_id, provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shopping_wallet_payments (
  order_id VARCHAR(64) PRIMARY KEY,
  active_customer_id VARCHAR(64) NULL,
  merchant_uid VARCHAR(15) NOT NULL,
  state ENUM('Processing', 'Unknown', 'Paid', 'Rejected') NOT NULL DEFAULT 'Processing',
  provider_transaction_id VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_wallet_active_customer (active_customer_id),
  UNIQUE KEY uq_wallet_provider_transaction (merchant_uid, provider_transaction_id),
  CONSTRAINT fk_wallet_order FOREIGN KEY (order_id) REFERENCES shopping_orders (id),
  CONSTRAINT fk_wallet_customer FOREIGN KEY (active_customer_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @wallet_customer_index_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_wallet_payments' AND INDEX_NAME = 'idx_wallet_active_customer'
), 'SELECT 1', 'ALTER TABLE shopping_wallet_payments ADD INDEX idx_wallet_active_customer (active_customer_id)');
PREPARE wallet_customer_index_statement FROM @wallet_customer_index_sql;
EXECUTE wallet_customer_index_statement;
DEALLOCATE PREPARE wallet_customer_index_statement;

SET @wallet_customer_unique_sql = IF(EXISTS(
  SELECT 1 FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'shopping_wallet_payments' AND INDEX_NAME = 'uq_wallet_active_customer'
), 'ALTER TABLE shopping_wallet_payments DROP INDEX uq_wallet_active_customer', 'SELECT 1');
PREPARE wallet_customer_unique_statement FROM @wallet_customer_unique_sql;
EXECUTE wallet_customer_unique_statement;
DEALLOCATE PREPARE wallet_customer_unique_statement;
