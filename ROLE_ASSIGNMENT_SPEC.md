# 🎯 ROLE & ASSIGNMENT IMPLEMENTATION SPECIFICATION

This document provides granular technical specifications for implementing the Dynamic Role Architecture and Assignment Rule Engine. All engineers and agents must follow these specifications strictly to ensure consistency.

---

## 🏗️ 1. Database Schema (TypeORM Entities)

Every entity must extend `BaseDbEntity` and include `tenantId`.

### 1.1 `designations` Table
*   `id`: UUID
*   `tenant_id`: UUID (Indexed)
*   `name`: VARCHAR (e.g., "Senior Mechanic")
*   `code`: VARCHAR (e.g., "SR_MECH", Unique per tenant)
*   `role_types`: JSONB (Array of `RoleType` enum values: `raiser`, `executor`, etc.)
*   `tier`: VARCHAR (`DesignationTier` enum: `field`, `senior`, `management`, etc.)
*   `is_active`: BOOLEAN (Default: true)

### 1.2 `skills` Table
*   `id`: UUID
*   `tenant_id`: UUID (Indexed)
*   `name`: VARCHAR (e.g., "Electrical Safety")
*   `code`: VARCHAR (e.g., "ELEC_SAFE", Unique per tenant)
*   `category`: VARCHAR (`technical`, `safety`, `certification`, `general`)
*   `is_active`: BOOLEAN (Default: true)

### 1.3 `user_skills` Table
*   `id`: UUID
*   `tenant_id`: UUID (Indexed)
*   `user_id`: UUID (Indexed)
*   `skill_id`: UUID (Indexed)
*   `proficiency_level`: INT (1-5)
*   `certified_at`: TIMESTAMP (Optional)
*   `cert_expires_at`: TIMESTAMP (Optional)

### 1.4 `asset_category_skill_requirements` Table
*   `id`: UUID
*   `tenant_id`: UUID (Indexed)
*   `asset_category_id`: UUID (Indexed)
*   `skill_id`: UUID (Indexed)
*   `min_proficiency`: INT (1-5)
*   `is_mandatory`: BOOLEAN (Default: true)

### 1.5 `assignment_rules` Table
*   `id`: UUID
*   `tenant_id`: UUID (Indexed)
*   `name`: VARCHAR
*   `priority`: INT (Lower number = higher priority)
*   `is_active`: BOOLEAN (Default: true)
*   `conditions`: JSONB (Schema: `AssignmentRuleConditions`)
*   `strategy`: JSONB (Schema: `AssignmentRuleStrategy`)

---

## 📡 2. API Contract (REST Endpoints)

Prefix: `/masters` (as per Master Data decentralization strategy)

### 2.1 Designations
*   `GET /masters/designations` - List all
*   `POST /masters/designations` - Create (with role_types)
*   `PATCH /masters/designations/:id` - Update
*   `DELETE /masters/designations/:id` - Deactivate (Soft delete)

### 2.2 Skills
*   `GET /masters/skills` - List catalog
*   `POST /masters/skills` - Add to catalog
*   `GET /masters/users/:userId/skills` - List skills for a user
*   `POST /masters/users/:userId/skills` - Assign skill to user

### 2.3 Assignment Rules
*   `GET /masters/assignment-rules` - List active rules
*   `POST /masters/assignment-rules` - Create rule
*   `PUT /masters/assignment-rules/reorder` - Update priorities (Batch)

---

## ⚙️ 3. Assignment Engine Logic

The `AssignmentEngine.assign()` method must be refactored to follow this flow:

1.  **Rule Selection**:
    *   Query `AssignmentRuleRepository` for all active rules for the `tenantId`.
    *   Filter rules where `conditions` match the current Work Order (type, priority, assetCategory, site).
    *   Select the rule with the lowest `priority` value.
2.  **Fallback**:
    *   If no rule matches, use the **FIFO** (RoundRobin) strategy with default settings.
3.  **Skill Filtering**:
    *   Identify the `assetCategoryId` of the asset in the work order.
    *   Load all `AssetCategorySkillRequirement` for that category.
    *   Load all active `UserSkill` records for the potential candidates.
    *   Filter candidates based on:
        *   `RoleType.Executor` (Required)
        *   Mandatory skills present? (Check `proficiency_level >= min_proficiency`)
        *   Certification expired? (Check `cert_expires_at` against current time. Behavior: `TENANT_CONFIG.expired_cert_behavior`)
4.  **Strategy Execution**:
    *   Execute the `AssignmentStrategyType` defined in the matched rule (e.g., `LeastLoaded`, `NearestGps`).

---

## 🌱 4. Seed Data Templates (Onboarding)

When a new tenant is created, the system must seed master data based on `industry_type`.

### Industry: `PHARMA`
*   **Designations**: Calibration Specialist, HVAC Tech, QA Inspector, Maintenance Lead.
*   **Skills**: Cleanroom Protocol (L5), Autoclave Maintenance, GxP Documentation.
*   **Rules**: "Critical Equipment → Skill Match (L4+) + Least Loaded".

### Industry: `AUTOMOTIVE`
*   **Designations**: Robot Technician, Welding Specialist, Body Shop Lead.
*   **Skills**: Fanuc Robot Programming, MIG Welding, Hydraulic Press Repair.
*   **Rules**: "Line Stoppage → Nearest Gps + Skill Match".

---

## 🖥️ 5. Frontend Requirements

### 5.1 Designation Management (`web:/settings/designations`)
*   Grid showing Name, Code, Tier, and Role Types (as badges).
*   Modal to create/edit. Select Role Types via Multi-select/Checkboxes.

### 5.2 Skill Matrix (`web:/settings/skills`)
*   Tab 1: **Skill Catalog** (Master list).
*   Tab 2: **User Skills** (Heatmap or grid showing users vs skills with 1-5 dots).
*   Tab 3: **Category Skills** (Map asset categories to required skills).

### 5.3 Assignment Rule Builder (`web:/settings/assignment-rules`)
*   Drag-and-drop list for reordering priorities.
*   Visual builder: "IF [Type = Breakdown] AND [Priority = Critical] THEN Strategy = [SkillMatch]".
