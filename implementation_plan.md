# VitalScan AI — Complete Backend Implementation Plan

## Executive Summary

**VitalScan AI** is a camera-based health vitals monitoring application that currently exists as a **pure client-side prototype** with no backend. All data lives in `localStorage`, scans produce hardcoded demo values, and the `HeartRateDetector` class (PPG signal processing) is never wired to a real camera feed. The existing [server.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/server.js) is a 37-line static file server — no API routes, no database, no authentication.

This plan delivers a **production-grade backend** that transforms VitalScan AI from a UI demo into a fully functional health-signals platform.

---

## Current Codebase Analysis

### Existing Files

| File | Lines | Role | Key Observations |
|------|-------|------|------------------|
| [index.html](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/index.html) | 41 | Entry point | Splash screen + `#app` mount. Loads Inter, JetBrains Mono, Poppins fonts |
| [app.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js) | 783 | All frontend logic | SPA with virtual DOM via `innerHTML`. Contains `HeartRateDetector` class (L703–L778), state management, 5 tabs (home/analytics/scan/history/profile), scan workflow, charts, PDF view |
| [styles.css](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/styles.css) | 737 | Full design system | Dark glassmorphism, responsive breakpoints, 20+ keyframe animations, print styles |
| [server.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/server.js) | 37 | Static file server | Raw `http` module, no Express, no API routes, serves 4 file types only |

### What the Frontend Expects (Implicit API Contract)

From analyzing [app.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js), the frontend manages these **5 vital signals**:

| Signal | Key | Unit | Duration | Method |
|--------|-----|------|----------|--------|
| Heart Rate | `heart` | BPM | 30s | Camera PPG |
| Blood Oxygen (SpO2) | `oxygen` | % | 45s | Camera PPG |
| Stress Level | `stress` | /100 | 60s | HRV + Breathing |
| Breathing Rate | `breath` | /min | 30s | Camera movement |
| Blood Pressure (est.) | `bp` | mmHg | 60s | PTT estimation |

Each reading object has this shape (from [app.js:L54-L64](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L54-L64)):

```javascript
{
  id: string,           // "heart-0-1716567600000"
  vital: string,        // "heart" | "oxygen" | "stress" | "breath" | "bp"
  value: number|string, // 72 or "120/80"
  status: string,       // "normal" | "excellent" | "low" | "caution" | "elevated"
  quality: string,      // "Excellent" | "Good"
  confidence: string,   // "High" | "Medium" | "Low"
  duration: number,     // seconds
  timestamp: number,    // epoch ms
  series: array         // [68, 73, 75, 70, 72, 71, 72]
}
```

### Existing Signal Processing (`HeartRateDetector`)

The [HeartRateDetector class](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L703-L778) implements:
- Moving average smoothing (configurable window)
- Bandpass approximation (high-pass via slow MA subtraction + low-pass via 3-sample MA)
- Peak detection with adaptive threshold (mean + 0.55σ) and minimum distance
- Outlier rejection via median-based filtering (±22% of median)
- Quality scoring combining interval regularity (70%) and amplitude (30%)

> [!IMPORTANT]
> This class is **never instantiated** in the current code. Scans use hardcoded values from `sampleResult()` at [L485-L494](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L485-L494). The backend must properly wire this processing pipeline.

---

## User Review Required

> [!IMPORTANT]
> **Technology Stack Confirmation**: This plan uses **Node.js (Express)** + **PostgreSQL** + **Redis** + **WebSocket**. If you prefer a different stack (e.g., Python/FastAPI, Go, etc.), let me know before implementation.

> [!WARNING]
> **Camera Access & Signal Processing**: Real PPG (photoplethysmography) from smartphone cameras requires significant front-end camera integration. The backend will handle signal processing and ML inference, but the camera feed capture must happen client-side. Should we implement the full camera pipeline, or keep the demo mode with the option to plug in real camera data later?

> [!IMPORTANT]
> **HIPAA / Medical Disclaimer Compliance**: Health data storage has regulatory implications. This plan includes encryption-at-rest and access controls, but full HIPAA compliance requires additional organizational measures. Should we implement full HIPAA-grade security, or a strong-but-simplified approach for a hackathon/MVP?

---

## Open Questions

1. **External AI/ML Models**: Should we integrate with any external health AI APIs (e.g., Google Health API, Apple HealthKit bridge), or keep all inference local?
2. **User Authentication Provider**: Should we use a managed auth provider (Firebase Auth, Auth0) or build custom JWT authentication?
3. **Deployment Target**: Docker + cloud (GCP/AWS), or simple VPS deployment?
4. **Multi-user vs Single-user**: Should we support multiple user profiles with full RBAC, or is this primarily a single-user personal health tool?
5. **Real-time Requirements**: How critical is WebSocket real-time streaming during scans? The current UI polls with `setInterval(500ms)`.

---

## Architecture Overview

```mermaid
graph TB
    subgraph Client["Frontend (Browser)"]
        UI["app.js - SPA UI"]
        CAM["Camera API - MediaStream"]
        PPG["PPG Frame Extractor"]
        WS_C["WebSocket Client"]
    end

    subgraph API_Gateway["API Gateway (Express.js)"]
        AUTH["Auth Middleware - JWT"]
        RATE["Rate Limiter"]
        CORS["CORS Handler"]
        ROUTER["Route Handler"]
    end

    subgraph Core_Services["Core Backend Services"]
        VITAL_SVC["Vitals Service"]
        SCAN_SVC["Scan Processing Service"]
        ALERT_SVC["Alert Engine"]
        REPORT_SVC["PDF Report Generator"]
        USER_SVC["User Profile Service"]
        ANALYTICS_SVC["Analytics Service"]
    end

    subgraph ML_Pipeline["Signal Processing Pipeline"]
        SIGNAL["Signal Ingestion Queue"]
        HR_PROC["Heart Rate Processor"]
        SPO2_PROC["SpO2 Processor"]
        STRESS_PROC["Stress / HRV Analyzer"]
        BREATH_PROC["Breathing Rate Detector"]
        BP_PROC["BP Estimator - PTT"]
    end

    subgraph Data["Data Layer"]
        PG["PostgreSQL"]
        REDIS["Redis - Cache + Pub/Sub"]
        S3["File Storage - Reports"]
    end

    subgraph Infra["Infrastructure"]
        WS_S["WebSocket Server"]
        QUEUE["Bull/BullMQ Job Queue"]
        CRON["Scheduled Jobs"]
    end

    UI --> CAM --> PPG --> WS_C
    WS_C --> WS_S
    UI --> ROUTER
    ROUTER --> AUTH --> RATE
    RATE --> VITAL_SVC & SCAN_SVC & REPORT_SVC & USER_SVC & ANALYTICS_SVC
    WS_S --> SIGNAL
    SIGNAL --> HR_PROC & SPO2_PROC & STRESS_PROC & BREATH_PROC & BP_PROC
    HR_PROC & SPO2_PROC & STRESS_PROC & BREATH_PROC & BP_PROC --> VITAL_SVC
    VITAL_SVC --> ALERT_SVC
    VITAL_SVC --> PG
    ALERT_SVC --> REDIS
    REPORT_SVC --> S3
    ANALYTICS_SVC --> PG & REDIS
    USER_SVC --> PG
    QUEUE --> REDIS
    CRON --> QUEUE
```

---

## Proposed Changes

### Phase 1: Project Scaffolding & Configuration

#### [NEW] `package.json`
Initialize with:
```json
{
  "name": "vitalscan-ai-backend",
  "version": "1.0.0",
  "type": "module",
  "engines": { "node": ">=20.0.0" },
  "scripts": {
    "dev": "nodemon --experimental-specifier-resolution=node src/server.js",
    "start": "node src/server.js",
    "db:migrate": "node src/db/migrate.js",
    "db:seed": "node src/db/seed.js",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint src/"
  }
}
```

**Dependencies:**
| Package | Purpose |
|---------|---------|
| `express` | HTTP framework |
| `pg` / `pg-pool` | PostgreSQL client |
| `redis` / `ioredis` | Redis client |
| `ws` | WebSocket server |
| `jsonwebtoken` | JWT auth |
| `bcryptjs` | Password hashing |
| `bullmq` | Job queue for async processing |
| `pdfkit` | PDF report generation |
| `helmet` | Security headers |
| `cors` | Cross-origin resource sharing |
| `express-rate-limit` | API rate limiting |
| `zod` | Request validation |
| `winston` | Structured logging |
| `dotenv` | Environment config |
| `uuid` | ID generation |
| `nanoid` | Short ID generation |

#### [NEW] `.env.example`
```env
NODE_ENV=development
PORT=4173
DATABASE_URL=postgresql://vitalscan:password@localhost:5432/vitalscan
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-256-bit-secret
JWT_REFRESH_SECRET=your-refresh-256-bit-secret
JWT_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
CORS_ORIGINS=http://localhost:4173,http://localhost:3000
ENCRYPTION_KEY=32-byte-hex-key-for-data-at-rest
FILE_STORAGE_PATH=./storage
LOG_LEVEL=info
```

#### [NEW] `src/config/index.js`
Centralized configuration loader with validation using Zod schemas. Fails fast on missing required environment variables.

---

### Phase 2: Database Schema & Migrations

#### [NEW] `src/db/schema.sql`

```sql
-- =============================================
-- VitalScan AI - Complete Database Schema
-- =============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================
-- 1. USERS TABLE
-- =============================================
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email           VARCHAR(255) UNIQUE NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    
    -- Profile data (matches frontend profile screen)
    first_name      VARCHAR(100) NOT NULL DEFAULT 'Alex',
    last_name       VARCHAR(100) NOT NULL DEFAULT 'Johnson',
    date_of_birth   DATE,
    sex             VARCHAR(20) CHECK (sex IN ('male', 'female', 'other', 'prefer_not_to_say')),
    height_cm       DECIMAL(5,1),
    weight_kg       DECIMAL(5,1),
    activity_level  VARCHAR(20) CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
    
    -- Medical context
    known_conditions TEXT[] DEFAULT '{}',
    medications      TEXT[] DEFAULT '{}',
    family_history   JSONB DEFAULT '{}',
    
    -- Settings
    units           VARCHAR(10) DEFAULT 'metric' CHECK (units IN ('metric', 'imperial')),
    notification_prefs JSONB DEFAULT '{"push": true, "email": false, "sms": false}',
    reminder_schedule  JSONB DEFAULT '{"morning": true, "evening": false, "custom": []}',
    health_goals       JSONB DEFAULT '{}',
    
    -- Metadata
    avatar_url      VARCHAR(500),
    timezone        VARCHAR(50) DEFAULT 'UTC',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at   TIMESTAMPTZ,
    is_active       BOOLEAN DEFAULT TRUE
);

-- =============================================
-- 2. REFRESH TOKENS TABLE
-- =============================================
CREATE TABLE refresh_tokens (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  VARCHAR(255) NOT NULL,
    device_info JSONB DEFAULT '{}',
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at  TIMESTAMPTZ
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_expires ON refresh_tokens(expires_at);

-- =============================================
-- 3. VITAL READINGS TABLE (core data)
-- =============================================
CREATE TABLE vital_readings (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- Vital type: heart, oxygen, stress, breath, bp
    vital_type      VARCHAR(20) NOT NULL CHECK (vital_type IN ('heart', 'oxygen', 'stress', 'breath', 'bp')),
    
    -- Primary value (number for most, string like "120/80" stored as JSONB for bp)
    value           JSONB NOT NULL,  -- {"numeric": 72} or {"systolic": 120, "diastolic": 80}
    
    -- Status classification
    status          VARCHAR(20) NOT NULL CHECK (status IN ('normal', 'excellent', 'good', 'low', 'caution', 'elevated')),
    
    -- Signal quality
    quality         VARCHAR(20) DEFAULT 'Good' CHECK (quality IN ('Excellent', 'Good', 'Fair', 'Poor')),
    confidence      VARCHAR(20) DEFAULT 'Medium' CHECK (confidence IN ('High', 'Medium', 'Low')),
    quality_score   INTEGER CHECK (quality_score BETWEEN 0 AND 100),
    
    -- Scan metadata
    scan_duration   INTEGER NOT NULL,  -- seconds
    scan_method     VARCHAR(50) DEFAULT 'camera_ppg',  -- camera_ppg, manual_entry, device_sync
    device_info     JSONB DEFAULT '{}',
    
    -- Time series data (for sparklines and charts)
    series_data     JSONB DEFAULT '[]',  -- array of data points
    
    -- Raw signal data reference (for reprocessing)
    raw_signal_ref  VARCHAR(500),  -- S3/storage path to raw PPG data
    
    -- Processing metadata
    algorithm_version VARCHAR(20) DEFAULT '1.0.0',
    processing_time_ms INTEGER,
    
    -- Timestamps
    measured_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance indexes
CREATE INDEX idx_readings_user_vital ON vital_readings(user_id, vital_type);
CREATE INDEX idx_readings_user_time ON vital_readings(user_id, measured_at DESC);
CREATE INDEX idx_readings_vital_time ON vital_readings(vital_type, measured_at DESC);
CREATE INDEX idx_readings_status ON vital_readings(status) WHERE status IN ('caution', 'elevated');

-- =============================================
-- 4. SCAN SESSIONS TABLE
-- =============================================
CREATE TABLE scan_sessions (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    -- What type of scan: heart, oxygen, stress, breath, bp, full
    scan_type       VARCHAR(20) NOT NULL,
    
    -- Session lifecycle
    status          VARCHAR(20) DEFAULT 'initiated' 
                    CHECK (status IN ('initiated', 'calibrating', 'active', 'processing', 'completed', 'failed', 'cancelled')),
    
    -- Progress tracking
    progress        INTEGER DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    current_phase   VARCHAR(50),  -- "Calibrating signal...", "Analyzing heart...", etc.
    
    -- Results (populated on completion)
    reading_ids     UUID[] DEFAULT '{}',  -- references to vital_readings
    
    -- Raw signal storage
    frame_count     INTEGER DEFAULT 0,
    signal_samples  JSONB DEFAULT '[]',   -- compressed signal data
    
    -- Timing
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sessions_user ON scan_sessions(user_id, created_at DESC);

-- =============================================
-- 5. ALERTS TABLE
-- =============================================
CREATE TABLE alerts (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reading_id      UUID REFERENCES vital_readings(id),
    
    -- Alert classification
    level           INTEGER NOT NULL CHECK (level BETWEEN 1 AND 3),  -- 1=info, 2=warning, 3=critical
    vital_type      VARCHAR(20) NOT NULL,
    
    -- Content
    title           VARCHAR(255) NOT NULL,
    message         TEXT NOT NULL,
    recommendations TEXT[] DEFAULT '{}',
    
    -- State
    is_read         BOOLEAN DEFAULT FALSE,
    dismissed_at    TIMESTAMPTZ,
    
    -- Timestamps
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_alerts_user ON alerts(user_id, created_at DESC);
CREATE INDEX idx_alerts_unread ON alerts(user_id) WHERE is_read = FALSE;

-- =============================================
-- 6. REPORTS TABLE
-- =============================================
CREATE TABLE reports (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    report_type     VARCHAR(30) DEFAULT 'health_summary',
    report_id_code  VARCHAR(50) NOT NULL UNIQUE,  -- "VSA-2025-05-24-001"
    
    -- Date range covered
    period_start    TIMESTAMPTZ NOT NULL,
    period_end      TIMESTAMPTZ NOT NULL,
    
    -- Generated content
    summary         JSONB NOT NULL,          -- structured report data
    insights        JSONB DEFAULT '[]',      -- AI-generated insights
    wellness_score  INTEGER,
    
    -- File reference
    pdf_path        VARCHAR(500),
    pdf_size_bytes  INTEGER,
    
    -- Metadata
    generated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reports_user ON reports(user_id, generated_at DESC);

-- =============================================
-- 7. HEALTH INSIGHTS TABLE (AI-Generated)
-- =============================================
CREATE TABLE health_insights (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    
    insight_type    VARCHAR(30) NOT NULL,  -- correlation, trend, anomaly, recommendation
    vital_types     VARCHAR(20)[] NOT NULL,  -- which vitals this insight relates to
    
    -- Content
    title           VARCHAR(255) NOT NULL,
    description     TEXT NOT NULL,
    severity        VARCHAR(20) DEFAULT 'info',
    confidence      DECIMAL(3,2),  -- 0.00 to 1.00
    
    -- Supporting data
    data_points     JSONB DEFAULT '{}',
    correlation_r   DECIMAL(4,3),  -- for correlation insights
    
    -- Validity
    valid_from      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    valid_until     TIMESTAMPTZ,
    is_active       BOOLEAN DEFAULT TRUE,
    
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_insights_user ON health_insights(user_id, created_at DESC);

-- =============================================
-- 8. AUDIT LOG (for compliance)
-- =============================================
CREATE TABLE audit_log (
    id          BIGSERIAL PRIMARY KEY,
    user_id     UUID REFERENCES users(id),
    action      VARCHAR(100) NOT NULL,
    resource    VARCHAR(100),
    resource_id UUID,
    ip_address  INET,
    user_agent  TEXT,
    details     JSONB DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_user ON audit_log(user_id, created_at DESC);

-- =============================================
-- Trigger: auto-update updated_at
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_updated
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();
```

#### [NEW] `src/db/migrate.js`
Migration runner that reads SQL files and applies them in order. Tracks applied migrations in a `_migrations` table.

#### [NEW] `src/db/seed.js`
Seeds the database with the same demo data currently in `DEMO_READINGS` ([app.js:L22-L31](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L22-L31)), plus a default user profile matching the frontend's "Alex Johnson" data.

#### [NEW] `src/db/pool.js`
PostgreSQL connection pool with health checks, connection retries, and query logging.

---

### Phase 3: Authentication & Authorization

#### [NEW] `src/middleware/auth.js`
JWT middleware that:
- Extracts Bearer token from `Authorization` header
- Verifies token signature and expiry
- Attaches `req.user = { id, email, role }` to request
- Handles token refresh flow

#### [NEW] `src/routes/auth.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/auth/register` | Create new account (email + password) |
| `POST` | `/api/v1/auth/login` | Login → returns `{accessToken, refreshToken}` |
| `POST` | `/api/v1/auth/refresh` | Refresh access token |
| `POST` | `/api/v1/auth/logout` | Revoke refresh token |
| `POST` | `/api/v1/auth/forgot-password` | Send password reset email |
| `POST` | `/api/v1/auth/reset-password` | Reset password with token |

#### [NEW] `src/services/auth.service.js`
Handles:
- Password hashing with bcrypt (12 salt rounds)
- JWT generation with configurable expiry
- Refresh token rotation (one-time-use tokens)
- Device tracking for refresh tokens
- Rate limiting on auth endpoints (5 attempts/15 min)

---

### Phase 4: Core API Routes

#### [NEW] `src/routes/vitals.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/vitals` | List all vitals for user (paginated, filterable) |
| `GET` | `/api/v1/vitals/latest` | Latest reading for each vital type |
| `GET` | `/api/v1/vitals/:type` | All readings for a specific vital (heart/oxygen/etc.) |
| `GET` | `/api/v1/vitals/:type/latest` | Latest single reading for a vital |
| `GET` | `/api/v1/vitals/:type/stats` | Stats: avg, min, max, trend for date range |
| `GET` | `/api/v1/vitals/:type/series` | Time-series data for charting |
| `POST` | `/api/v1/vitals` | Create a new reading (from completed scan or manual entry) |
| `DELETE` | `/api/v1/vitals/:id` | Soft-delete a reading |

**Query Parameters:**
```
?range=7D|30D|3M|custom
&from=2025-01-01T00:00:00Z
&to=2025-05-24T23:59:59Z
&limit=50
&offset=0
&sort=desc
```

#### [NEW] `src/routes/scan.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/scans/start` | Initiate a scan session → returns `sessionId` |
| `GET` | `/api/v1/scans/:sessionId` | Get scan session status and progress |
| `POST` | `/api/v1/scans/:sessionId/signal` | Submit a batch of signal frames |
| `POST` | `/api/v1/scans/:sessionId/complete` | Mark scan as complete, trigger processing |
| `POST` | `/api/v1/scans/:sessionId/cancel` | Cancel active scan |
| `GET` | `/api/v1/scans/history` | Past scan sessions |

#### [NEW] `src/routes/analytics.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/analytics/wellness` | Compute wellness score (mirrors [computeWellness()](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L299-L303)) |
| `GET` | `/api/v1/analytics/correlations` | Cross-vital correlations (e.g., stress ↔ heart rate) |
| `GET` | `/api/v1/analytics/trends` | Trend analysis per vital |
| `GET` | `/api/v1/analytics/insights` | AI-generated health insights |
| `GET` | `/api/v1/analytics/timeline` | Health events timeline |

#### [NEW] `src/routes/alerts.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/alerts` | List alerts (filterable by read/unread/level) |
| `GET` | `/api/v1/alerts/count` | Unread alert count (for bell badge) |
| `PATCH` | `/api/v1/alerts/:id/read` | Mark alert as read |
| `PATCH` | `/api/v1/alerts/:id/dismiss` | Dismiss alert |
| `POST` | `/api/v1/alerts/dismiss-all` | Dismiss all |

#### [NEW] `src/routes/profile.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/v1/profile` | Get user profile |
| `PUT` | `/api/v1/profile` | Update profile fields |
| `PUT` | `/api/v1/profile/medical` | Update medical context |
| `PUT` | `/api/v1/profile/settings` | Update settings/preferences |
| `GET` | `/api/v1/profile/stats` | Total scans, wellness score, active alerts |
| `POST` | `/api/v1/profile/export` | Export all user data (GDPR compliance) |
| `DELETE` | `/api/v1/profile` | Delete account and all data |

#### [NEW] `src/routes/reports.routes.js`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/v1/reports/generate` | Generate PDF report for date range |
| `GET` | `/api/v1/reports` | List generated reports |
| `GET` | `/api/v1/reports/:id/download` | Download PDF |
| `DELETE` | `/api/v1/reports/:id` | Delete report |

---

### Phase 5: Signal Processing Pipeline

> [!IMPORTANT]
> This is the **most critical** phase. It takes the existing `HeartRateDetector` logic from [app.js:L703-L778](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L703-L778) and extends it into a production signal processing pipeline.

#### [NEW] `src/processing/ppg-processor.js`
Core PPG (photoplethysmography) signal processor, ported and enhanced from the frontend's `HeartRateDetector`:

```javascript
class PPGProcessor {
  // Enhanced version of HeartRateDetector with:
  // 1. Butterworth bandpass filter (0.7-4.0 Hz) instead of simple MA subtraction
  // 2. Adaptive peak detection with refractory period
  // 3. Multi-channel analysis (R, G, B) - green channel preferred for SpO2
  // 4. Signal-to-noise ratio calculation
  // 5. Motion artifact detection and rejection
  // 6. Sliding window analysis for real-time results
}
```

#### [NEW] `src/processing/heart-rate.processor.js`
Heart rate extraction pipeline:
- Accepts raw red-channel PPG signal from camera frames
- Applies bandpass filter (0.7–3.5 Hz = 42–210 BPM range)
- Peak detection with adaptive thresholding
- Inter-beat interval (IBI) calculation
- BPM computation with outlier rejection
- Quality and confidence scoring
- Outputs: `{ bpm, status, quality, confidence, qualityScore, waveform, series }`

**Status Classification Logic:**
```
BPM < 50         → "low"
50 ≤ BPM ≤ 60    → "normal" (athletic/resting)
60 ≤ BPM ≤ 100   → "normal"
100 < BPM ≤ 120  → "caution"
BPM > 120        → "elevated"
```

#### [NEW] `src/processing/spo2.processor.js`
Blood oxygen estimation:
- Uses ratio of red-to-infrared (R/IR) absorption — approximated via R and G camera channels
- Calculates AC/DC components of each channel
- Applies empirical calibration curve: `SpO2 ≈ 110 - 25 × (R_ratio)`
- Clips to physiological range (70–100%)
- Lower accuracy than medical pulse oximeters (±3-4% vs ±2%)

**Status Classification:**
```
SpO2 ≥ 97%   → "excellent"
95% ≤ SpO2   → "normal"
90% ≤ SpO2   → "caution"
SpO2 < 90%   → "elevated" (hypoxemia warning)
```

#### [NEW] `src/processing/stress.processor.js`
Stress level estimation via Heart Rate Variability (HRV):
- Extracts R-R intervals from heart rate processor
- Calculates time-domain HRV metrics: SDNN, RMSSD, pNN50
- Computes stress index: `SI = AMo / (2 × Mo × MxDMn)` (Baevsky's stress index)
- Normalizes to 0–100 scale
- Incorporates breathing regularity as secondary signal

**Status Classification:**
```
Stress ≤ 25    → "low" (relaxed)
25 < Stress ≤ 50  → "normal"
50 < Stress ≤ 75  → "caution"
Stress > 75    → "elevated"
```

#### [NEW] `src/processing/breathing-rate.processor.js`
Breathing rate detection:
- Analyzes low-frequency modulation of PPG signal (0.1–0.5 Hz = 6–30 breaths/min)
- Alternative: video-based chest/shoulder movement detection via frame differencing
- Peak-to-peak analysis of respiratory signal
- Outputs breaths per minute

**Status Classification:**
```
Rate < 12    → "low" (bradypnea)
12 ≤ Rate ≤ 20  → "normal"
20 < Rate ≤ 25  → "caution"
Rate > 25    → "elevated" (tachypnea)
```

#### [NEW] `src/processing/blood-pressure.processor.js`
Estimated blood pressure via Pulse Transit Time (PTT):
- Measures pulse wave features: systolic peak, diastolic notch, pulse wave velocity
- Uses calibration model: `SBP = a × PWV² + b × PWV + c`
- Requires initial calibration against known BP
- Clearly marked as **estimation only** — not medical-grade

**Status Classification:**
```
SBP < 90               → "low" (hypotension)
90 ≤ SBP < 120         → "normal"
120 ≤ SBP < 140        → "caution" (elevated/pre-hypertension)
SBP ≥ 140              → "elevated" (hypertension range)
```

#### [NEW] `src/processing/full-scan.orchestrator.js`
Orchestrates a full 5-minute scan:
- Runs all 5 processors in sequence or parallel
- Manages signal allocation (shared PPG source)
- Aggregates results into a unified scan report
- Triggers wellness score recalculation

---

### Phase 6: Real-Time WebSocket Server

#### [NEW] `src/websocket/ws-server.js`

WebSocket server for real-time scan streaming:

```
Client                          Server
  |                                |
  |--[ws] scan.start {type}------->|  Create scan session
  |<-[ws] scan.ready {sessionId}---|
  |                                |
  |--[ws] signal.frame {data}----->|  Stream PPG frames (30fps)
  |<-[ws] signal.ack {quality}----|  Quality feedback per batch
  |                                |
  |--[ws] signal.frame {data}----->|  Continue streaming
  |<-[ws] scan.progress {%}-------|  Progress + live BPM
  |<-[ws] scan.waveform {data}----|  Live waveform for UI
  |                                |
  |--[ws] scan.complete ---------->|  Client signals done
  |<-[ws] scan.result {reading}---|  Final results
  |                                |
```

**Features:**
- Heartbeat mechanism (30s ping/pong)
- Automatic reconnection support
- Session recovery on disconnect
- Binary frame support for efficient signal transfer
- Per-user connection limiting (max 2 concurrent)

#### [NEW] `src/websocket/handlers/scan.handler.js`
Handles scan lifecycle events over WebSocket.

#### [NEW] `src/websocket/handlers/alert.handler.js`
Pushes real-time alerts to connected clients.

---

### Phase 7: Alert Engine

#### [NEW] `src/services/alert.service.js`

Multi-level alert system matching the frontend's existing alert UI ([app.js:L569-L575](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L569-L575) and [L620-L629](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L620-L629)):

| Level | Trigger | Frontend UI | Action |
|-------|---------|-------------|--------|
| 1 (Info) | SpO2 fluctuation, no scan in 3 days | Insight card | Show in insights feed |
| 2 (Warning) | HR > 100, stress > 65 | `alert-banner` toast | Auto-dismiss 10s, tap for detail modal |
| 3 (Critical) | HR > 180, SpO2 < 90 | Full-screen `critical` modal | Emergency services CTA, re-measure option |

**Alert Rules Engine:**
```javascript
const ALERT_RULES = [
  { vital: 'heart', condition: (v) => v > 100 && v <= 150, level: 2, title: 'Elevated Heart Rate' },
  { vital: 'heart', condition: (v) => v > 150, level: 3, title: 'Very High Heart Rate' },
  { vital: 'heart', condition: (v) => v < 50, level: 2, title: 'Low Heart Rate' },
  { vital: 'oxygen', condition: (v) => v < 95 && v >= 90, level: 2, title: 'Low Blood Oxygen' },
  { vital: 'oxygen', condition: (v) => v < 90, level: 3, title: 'Critically Low Oxygen' },
  { vital: 'stress', condition: (v) => v > 75, level: 2, title: 'High Stress Detected' },
  { vital: 'bp', condition: (s) => s >= 140, level: 2, title: 'Elevated Blood Pressure' },
  { vital: 'bp', condition: (s) => s >= 180, level: 3, title: 'Very High Blood Pressure' },
  { vital: 'breath', condition: (v) => v > 25, level: 2, title: 'Rapid Breathing Detected' },
  { vital: 'breath', condition: (v) => v < 10, level: 2, title: 'Slow Breathing Detected' },
];
```

---

### Phase 8: Analytics & AI Insights Service

#### [NEW] `src/services/analytics.service.js`

**Wellness Score Computation** (backend version of [computeWellness()](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L299-L303)):
```javascript
function computeWellness(latestReadings) {
  const weights = {
    heart: 25,    // 25% weight
    oxygen: 25,   // 25% weight  
    stress: 20,   // 20% weight
    breath: 15,   // 15% weight
    bp: 15        // 15% weight
  };
  
  // Score each vital 0-100 based on how close to optimal
  // Weighted average → final wellness score
  // Penalty for missing vitals (no reading in 24h → -5 per vital)
  // Trend bonus: improving trend → +3, stable → 0, worsening → -5
}
```

**Correlation Analysis:**
- Pearson correlation between vital pairs (stress↔heart rate shown in current UI with r=0.82)
- Time-lagged correlation to detect delayed effects
- Stored with confidence intervals

**Trend Detection:**
- Linear regression over configurable windows (7D, 30D, 3M)
- Slope classification: improving / stable / worsening
- Anomaly detection via z-score (>2σ from rolling mean)

**AI Insights Generator:**
Produces the same insight format as [renderInsights()](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L287-L297):
```javascript
// Output format:
{
  status: "normal" | "caution",
  text: "Your resting heart rate has been stable all day.",
  vital: "heart",
  confidence: 0.85
}
```

---

### Phase 9: PDF Report Generation

#### [NEW] `src/services/report.service.js`

Generates PDF reports matching the frontend's [renderPdf()](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L607-L618) layout:

**Report Structure:**
1. **Cover Page**: VitalScan AI branding, wellness gauge, patient info, report ID
2. **Health Summary**: 5-vital grid with latest values, status badges, total measurement count
3. **Per-Vital Pages** (×5): Latest value, interpretation (same text as [interpretation()](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js#L534-L544)), trend chart, recommendations
4. **AI Insights Page**: Correlations, patterns, next-measurement suggestions
5. **Reference Ranges Page**: Normal ranges, medical disclaimer, report ID footer

Uses PDFKit with:
- Embedded charts rendered as SVG-to-PDF paths
- Color scheme matching the dark theme
- Print-optimized layout (white background as in `.pdf-page` CSS)
- Digital signature (report hash for integrity verification)

---

### Phase 10: Server Entry Point & Middleware

#### [MODIFY] [server.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/server.js)
Complete rewrite from 37-line static server to production Express application:

```javascript
// New server.js responsibilities:
// 1. Express app initialization
// 2. Global middleware (helmet, cors, rate limiting, body parsing, logging)
// 3. API route mounting (all /api/v1/* routes)
// 4. Static file serving (index.html, app.js, styles.css)
// 5. WebSocket server attachment
// 6. Database connection pool initialization
// 7. Redis connection
// 8. BullMQ worker initialization
// 9. Graceful shutdown handling
// 10. Error handling middleware
```

---

## Complete File Structure

```
HEART_APP/
├── index.html                          # (existing, unchanged)
├── app.js                              # (existing, modify to use API)
├── styles.css                          # (existing, unchanged)
├── package.json                        # [NEW]
├── .env.example                        # [NEW]
├── .env                                # [NEW] (gitignored)
├── .gitignore                          # [NEW]
│
├── src/
│   ├── server.js                       # [NEW] Main entry point (replaces root server.js)
│   │
│   ├── config/
│   │   └── index.js                    # [NEW] Centralized config + env validation
│   │
│   ├── db/
│   │   ├── pool.js                     # [NEW] PG connection pool
│   │   ├── schema.sql                  # [NEW] Full database schema
│   │   ├── migrate.js                  # [NEW] Migration runner
│   │   └── seed.js                     # [NEW] Demo data seeder
│   │
│   ├── middleware/
│   │   ├── auth.js                     # [NEW] JWT verification
│   │   ├── validate.js                 # [NEW] Zod request validation
│   │   ├── error-handler.js            # [NEW] Global error handler
│   │   ├── rate-limiter.js             # [NEW] Per-route rate limits
│   │   └── audit-logger.js             # [NEW] Audit trail middleware
│   │
│   ├── routes/
│   │   ├── index.js                    # [NEW] Route aggregator
│   │   ├── auth.routes.js              # [NEW] Authentication endpoints
│   │   ├── vitals.routes.js            # [NEW] Vital readings CRUD
│   │   ├── scan.routes.js              # [NEW] Scan session management
│   │   ├── analytics.routes.js         # [NEW] Analytics & insights
│   │   ├── alerts.routes.js            # [NEW] Alert management
│   │   ├── profile.routes.js           # [NEW] User profile
│   │   └── reports.routes.js           # [NEW] PDF report generation
│   │
│   ├── services/
│   │   ├── auth.service.js             # [NEW] Auth business logic
│   │   ├── vitals.service.js           # [NEW] Vitals CRUD + classification
│   │   ├── scan.service.js             # [NEW] Scan orchestration
│   │   ├── alert.service.js            # [NEW] Alert rules engine
│   │   ├── analytics.service.js        # [NEW] Wellness + trends + insights
│   │   ├── report.service.js           # [NEW] PDF generation
│   │   └── user.service.js             # [NEW] Profile management
│   │
│   ├── processing/
│   │   ├── ppg-processor.js            # [NEW] Core PPG signal processor
│   │   ├── heart-rate.processor.js     # [NEW] BPM extraction
│   │   ├── spo2.processor.js           # [NEW] Blood oxygen estimation
│   │   ├── stress.processor.js         # [NEW] HRV-based stress
│   │   ├── breathing-rate.processor.js # [NEW] Respiration rate
│   │   ├── blood-pressure.processor.js # [NEW] PTT-based BP estimation
│   │   └── full-scan.orchestrator.js   # [NEW] Multi-vital scan coordinator
│   │
│   ├── websocket/
│   │   ├── ws-server.js                # [NEW] WebSocket server setup
│   │   └── handlers/
│   │       ├── scan.handler.js         # [NEW] Real-time scan events
│   │       └── alert.handler.js        # [NEW] Push alert notifications
│   │
│   ├── jobs/
│   │   ├── queue.js                    # [NEW] BullMQ queue setup
│   │   ├── workers/
│   │   │   ├── signal-processor.worker.js  # [NEW] Async signal processing
│   │   │   ├── insight-generator.worker.js # [NEW] Background insight generation
│   │   │   └── report-generator.worker.js  # [NEW] Async PDF generation
│   │   └── schedulers/
│   │       └── daily-insights.scheduler.js # [NEW] Daily insight cron
│   │
│   ├── validators/
│   │   ├── auth.validators.js          # [NEW] Auth request schemas
│   │   ├── vitals.validators.js        # [NEW] Vitals request schemas
│   │   ├── scan.validators.js          # [NEW] Scan request schemas
│   │   └── profile.validators.js       # [NEW] Profile request schemas
│   │
│   └── utils/
│       ├── logger.js                   # [NEW] Winston logger
│       ├── crypto.js                   # [NEW] Encryption helpers
│       ├── response.js                 # [NEW] Standardized API responses
│       └── constants.js                # [NEW] Vital ranges, thresholds
│
├── storage/                            # [NEW] Local file storage
│   ├── reports/                        # Generated PDFs
│   └── signals/                        # Raw signal data
│
└── tests/
    ├── unit/
    │   ├── processing/
    │   │   ├── heart-rate.test.js       # [NEW]
    │   │   ├── spo2.test.js             # [NEW]
    │   │   ├── stress.test.js           # [NEW]
    │   │   └── breathing-rate.test.js   # [NEW]
    │   ├── services/
    │   │   ├── alert.service.test.js    # [NEW]
    │   │   ├── analytics.service.test.js# [NEW]
    │   │   └── vitals.service.test.js   # [NEW]
    │   └── validators/
    │       └── vitals.validators.test.js# [NEW]
    ├── integration/
    │   ├── auth.test.js                 # [NEW]
    │   ├── vitals.test.js               # [NEW]
    │   └── scan.test.js                 # [NEW]
    └── fixtures/
        ├── ppg-signal-clean.json        # [NEW] Clean PPG signal data
        ├── ppg-signal-noisy.json        # [NEW] Noisy signal for edge cases
        └── demo-readings.json           # [NEW] Matches DEMO_READINGS
```

**Total new files: ~55**
**Estimated lines of code: ~8,000–10,000**

---

## Frontend Modifications Required

#### [MODIFY] [app.js](file:///c:/Users/ADMIN/OneDrive/Desktop/HEART_APP/app.js)

The frontend needs these changes to consume the backend API:

1. **Replace `localStorage` with API calls**: 
   - `loadReadings()` → `GET /api/v1/vitals/latest`
   - `persistReadings()` → `POST /api/v1/vitals`

2. **Wire `HeartRateDetector` to real camera**:
   - `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })`
   - Canvas frame extraction → red channel mean → `addFrame()`
   - WebSocket streaming of frames to backend

3. **Add API client layer**:
   ```javascript
   const api = {
     get: (path) => fetch(`/api/v1${path}`, { headers: { Authorization: `Bearer ${token}` } }),
     post: (path, body) => fetch(`/api/v1${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
   };
   ```

4. **Add login/register screen** before the main app renders

5. **Replace `sampleResult()` with real scan results** from WebSocket

---

## API Response Format

All API responses follow this standard envelope:

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2025-05-24T18:00:00.000Z",
    "requestId": "req_abc123",
    "pagination": { "total": 42, "limit": 20, "offset": 0 }
  }
}
```

Error responses:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid vital type",
    "details": [{ "field": "vital_type", "message": "Must be one of: heart, oxygen, stress, breath, bp" }]
  },
  "meta": { "timestamp": "...", "requestId": "..." }
}
```

---

## Verification Plan

### Automated Tests

```bash
# Unit tests for all signal processors
npm run test -- --filter processing

# Integration tests for API endpoints
npm run test -- --filter integration

# Full test suite
npm test

# Database migration test
npm run db:migrate -- --dry-run
```

**Specific test scenarios:**

| Test | Description | Validation |
|------|-------------|------------|
| Heart rate processing | Feed known PPG signal → expect BPM within ±3 of known value | Compare with labeled dataset |
| SpO2 estimation | Feed R/G channel ratios → expect SpO2 within ±4% | Calibration curve verification |
| Alert triggering | Submit HR=110 reading → expect level-2 alert created | Check alerts table |
| Wellness scoring | Submit 5 normal readings → expect score ≥ 80 | Match frontend logic |
| Auth flow | Register → login → access protected route → refresh token | Full lifecycle |
| WebSocket scan | Connect → start scan → stream 30s of frames → receive result | End-to-end scan |
| PDF generation | Generate report → verify PDF has 7+ pages, correct data | File integrity + content |
| Rate limiting | Send 101 requests in 1 minute → expect 429 on request 101 | HTTP status code |
| Data export | Request GDPR export → receive all user data in JSON | Completeness check |

### Manual Verification

1. **Start server**: `npm run dev` → verify `http://127.0.0.1:4173` serves the app
2. **Register/Login**: Create account via API, get JWT, verify frontend access
3. **Run a scan**: Use the scan UI → verify data flows through WebSocket → result saved to DB
4. **Check analytics**: Navigate to analytics tab → verify data comes from backend
5. **Generate PDF**: Click "Generate PDF" → verify PDF downloads with correct data
6. **Alert testing**: Submit an elevated reading → verify banner appears via WebSocket push
7. **Profile update**: Edit profile → verify changes persist across sessions
8. **Load testing**: Use `autocannon` or `k6` to verify ≥100 concurrent WebSocket connections

### Database Verification

```bash
# Verify schema
npm run db:migrate

# Verify seed data
npm run db:seed
psql vitalscan -c "SELECT count(*) FROM vital_readings;"  # expect 8 (demo readings)
psql vitalscan -c "SELECT count(*) FROM users;"            # expect 1 (Alex Johnson)
```

---

## Implementation Priority & Phasing

| Phase | Component | Priority | Est. Effort | Dependencies |
|-------|-----------|----------|-------------|--------------|
| 1 | Project scaffolding, config, deps | 🔴 Critical | 2 hours | None |
| 2 | Database schema + migrations | 🔴 Critical | 3 hours | Phase 1 |
| 3 | Authentication (JWT) | 🔴 Critical | 4 hours | Phase 2 |
| 4 | Core API routes (CRUD) | 🔴 Critical | 6 hours | Phase 3 |
| 5 | Signal processing pipeline | 🟠 High | 8 hours | Phase 4 |
| 6 | WebSocket real-time | 🟠 High | 4 hours | Phase 5 |
| 7 | Alert engine | 🟡 Medium | 3 hours | Phase 4 |
| 8 | Analytics & AI insights | 🟡 Medium | 5 hours | Phase 4 |
| 9 | PDF report generation | 🟢 Standard | 4 hours | Phase 8 |
| 10 | Server integration + polish | 🔴 Critical | 3 hours | All |

**Total estimated effort: ~42 hours**

---

## Security Considerations

- **Data Encryption**: AES-256-GCM for sensitive health data at rest
- **Transport**: HTTPS enforced in production (TLS 1.3)
- **Authentication**: JWT with short-lived access tokens (15m) + rotating refresh tokens (7d)
- **Input Validation**: Zod schemas on every endpoint, SQL parameterized queries only
- **Rate Limiting**: 100 req/min general, 5 req/15min on auth, 10 req/min on scans
- **CORS**: Whitelist specific origins only
- **Headers**: Helmet.js for CSP, HSTS, X-Frame-Options, etc.
- **Audit Trail**: Every data access/modification logged
- **GDPR**: Full data export + account deletion endpoints
- **Medical Disclaimer**: Every API response includes `disclaimer` flag for health data
