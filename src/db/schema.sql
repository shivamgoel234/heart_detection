CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL DEFAULT 'Alex',
  last_name VARCHAR(100) NOT NULL DEFAULT 'Johnson',
  date_of_birth DATE,
  sex VARCHAR(20) CHECK (sex IN ('male', 'female', 'other', 'prefer_not_to_say')),
  height_cm DECIMAL(5,1),
  weight_kg DECIMAL(5,1),
  activity_level VARCHAR(20) CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  known_conditions TEXT[] DEFAULT '{}',
  medications TEXT[] DEFAULT '{}',
  family_history JSONB DEFAULT '{}',
  units VARCHAR(10) DEFAULT 'metric' CHECK (units IN ('metric', 'imperial')),
  notification_prefs JSONB DEFAULT '{"push": true, "email": false, "sms": false}',
  reminder_schedule JSONB DEFAULT '{"morning": true, "evening": false, "custom": []}',
  health_goals JSONB DEFAULT '{}',
  avatar_url VARCHAR(500),
  timezone VARCHAR(50) DEFAULT 'UTC',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  device_info JSONB DEFAULT '{}',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS vital_readings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vital_type VARCHAR(20) NOT NULL CHECK (vital_type IN ('heart', 'oxygen', 'stress', 'breath', 'bp')),
  value JSONB NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('normal', 'excellent', 'good', 'low', 'caution', 'elevated')),
  quality VARCHAR(20) DEFAULT 'Good' CHECK (quality IN ('Excellent', 'Good', 'Fair', 'Poor')),
  confidence VARCHAR(20) DEFAULT 'Medium' CHECK (confidence IN ('High', 'Medium', 'Low')),
  quality_score INTEGER CHECK (quality_score BETWEEN 0 AND 100),
  scan_duration INTEGER NOT NULL,
  scan_method VARCHAR(50) DEFAULT 'camera_ppg',
  device_info JSONB DEFAULT '{}',
  series_data JSONB DEFAULT '[]',
  raw_signal_ref VARCHAR(500),
  algorithm_version VARCHAR(20) DEFAULT '1.0.0',
  processing_time_ms INTEGER,
  measured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scan_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scan_type VARCHAR(20) NOT NULL,
  status VARCHAR(20) DEFAULT 'initiated' CHECK (status IN ('initiated', 'calibrating', 'active', 'processing', 'completed', 'failed', 'cancelled')),
  progress INTEGER DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  current_phase VARCHAR(50),
  reading_ids UUID[] DEFAULT '{}',
  frame_count INTEGER DEFAULT 0,
  signal_samples JSONB DEFAULT '[]',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reading_id UUID REFERENCES vital_readings(id),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),
  vital_type VARCHAR(20) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  recommendations TEXT[] DEFAULT '{}',
  is_read BOOLEAN DEFAULT FALSE,
  dismissed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_type VARCHAR(30) DEFAULT 'health_summary',
  report_id_code VARCHAR(50) NOT NULL UNIQUE,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  summary JSONB NOT NULL,
  insights JSONB DEFAULT '[]',
  wellness_score INTEGER,
  pdf_path VARCHAR(500),
  pdf_size_bytes INTEGER,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_insights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  insight_type VARCHAR(30) NOT NULL,
  vital_types VARCHAR(20)[] NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  severity VARCHAR(20) DEFAULT 'info',
  confidence DECIMAL(3,2),
  data_points JSONB DEFAULT '{}',
  correlation_r DECIMAL(4,3),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  resource VARCHAR(100),
  resource_id UUID,
  ip_address INET,
  user_agent TEXT,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_readings_user_vital ON vital_readings(user_id, vital_type);
CREATE INDEX IF NOT EXISTS idx_readings_user_time ON vital_readings(user_id, measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON scan_sessions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_user ON alerts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id, generated_at DESC);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_users_updated ON users;
CREATE TRIGGER trigger_users_updated
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();
