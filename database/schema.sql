-- MySQL 8.0.46; non-destructive initial installation. Run once in an empty schema.
USE shipyard_safety;
SET NAMES utf8mb4;

CREATE TABLE roles (
 id INT AUTO_INCREMENT PRIMARY KEY,
 code VARCHAR(32) NOT NULL UNIQUE,
 name VARCHAR(50) NOT NULL,
 description VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE users (
 id INT AUTO_INCREMENT PRIMARY KEY,
 employee_no VARCHAR(32) NOT NULL UNIQUE,
 password_hash VARCHAR(255) NOT NULL,
 real_name VARCHAR(50) NOT NULL,
 role_id INT NOT NULL,
 status TINYINT NOT NULL DEFAULT 1 CHECK (status IN (0,1)),
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE work_types (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(50) NOT NULL UNIQUE,
 description VARCHAR(500),
 status TINYINT NOT NULL DEFAULT 1 CHECK (status IN (0,1)),
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE work_locations (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL UNIQUE,
 description VARCHAR(500),
 status TINYINT NOT NULL DEFAULT 1 CHECK (status IN (0,1)),
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE work_permits (
 id INT AUTO_INCREMENT PRIMARY KEY,
 applicant_id INT NOT NULL,
 work_type_id INT NOT NULL,
 location_id INT NOT NULL,
 title VARCHAR(100) NOT NULL,
 description TEXT NOT NULL,
 safety_measures TEXT NOT NULL,
 planned_start_at DATETIME NOT NULL,
 planned_end_at DATETIME NOT NULL,
 actual_start_at DATETIME,
 actual_end_at DATETIME,
 status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 last_control_by INT,
 last_control_at DATETIME,
 last_control_reason TEXT,
 CHECK (status IN ('PENDING','RETURNED','APPROVED','IN_PROGRESS','SUSPENDED','COMPLETED','WITHDRAWN','CANCELLED','TERMINATED')),
 CHECK (planned_end_at > planned_start_at),
 CHECK (actual_end_at IS NULL OR (actual_start_at IS NOT NULL AND actual_end_at >= actual_start_at)),
 CHECK ((status IN ('IN_PROGRESS','SUSPENDED') AND actual_start_at IS NOT NULL AND actual_end_at IS NULL) OR (status IN ('COMPLETED','TERMINATED') AND actual_start_at IS NOT NULL AND actual_end_at IS NOT NULL) OR (status IN ('PENDING','RETURNED','APPROVED','WITHDRAWN','CANCELLED') AND actual_start_at IS NULL AND actual_end_at IS NULL)),
 FOREIGN KEY (applicant_id) REFERENCES users(id) ON DELETE RESTRICT,
 FOREIGN KEY (work_type_id) REFERENCES work_types(id) ON DELETE RESTRICT,
 FOREIGN KEY (location_id) REFERENCES work_locations(id) ON DELETE RESTRICT,
 FOREIGN KEY (last_control_by) REFERENCES users(id) ON DELETE RESTRICT,
 INDEX idx_permit_applicant_status (applicant_id,status,submitted_at),
 INDEX idx_permit_status_submitted (status,submitted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE approval_records (
 id INT AUTO_INCREMENT PRIMARY KEY,
 permit_id INT NOT NULL,
 approver_id INT NOT NULL,
 result VARCHAR(20) NOT NULL CHECK (result IN ('APPROVED','RETURNED')),
 opinion TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (permit_id) REFERENCES work_permits(id) ON DELETE RESTRICT,
 FOREIGN KEY (approver_id) REFERENCES users(id) ON DELETE RESTRICT,
 INDEX idx_approval_permit_time (permit_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE hazards (
 id INT AUTO_INCREMENT PRIMARY KEY,
 permit_id INT,
 location_id INT NOT NULL,
 reporter_id INT NOT NULL,
 assignee_id INT,
 assigned_by INT,
 title VARCHAR(100) NOT NULL,
 description TEXT NOT NULL,
 source VARCHAR(20) NOT NULL CHECK (source IN ('APPROVAL','WORK_PATROL','ROUTINE_PATROL')),
 severity VARCHAR(20) NOT NULL CHECK (severity IN ('GENERAL','MAJOR')),
 status VARCHAR(24) NOT NULL DEFAULT 'UNASSIGNED',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 assigned_at DATETIME,
 closed_at DATETIME,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CHECK (status IN ('UNASSIGNED','PENDING_RECTIFICATION','PENDING_REINSPECTION','CLOSED')),
 CHECK ((source='ROUTINE_PATROL' AND permit_id IS NULL) OR (source IN ('APPROVAL','WORK_PATROL') AND permit_id IS NOT NULL)),
 CHECK ((status='UNASSIGNED' AND assignee_id IS NULL AND assigned_by IS NULL AND assigned_at IS NULL) OR (status<>'UNASSIGNED' AND assignee_id IS NOT NULL AND assigned_by IS NOT NULL AND assigned_at IS NOT NULL)),
 CHECK ((status='CLOSED' AND closed_at IS NOT NULL) OR (status<>'CLOSED' AND closed_at IS NULL)),
 FOREIGN KEY (permit_id) REFERENCES work_permits(id) ON DELETE RESTRICT,
 FOREIGN KEY (location_id) REFERENCES work_locations(id) ON DELETE RESTRICT,
 FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE RESTRICT,
 FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE RESTRICT,
 FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE RESTRICT,
 INDEX idx_hazard_permit_status (permit_id,status),
 INDEX idx_hazard_assignee_status (assignee_id,status),
 INDEX idx_hazard_status_created (status,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE rectifications (
 id INT AUTO_INCREMENT PRIMARY KEY,
 hazard_id INT NOT NULL,
 rectifier_id INT NOT NULL,
 content TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (hazard_id) REFERENCES hazards(id) ON DELETE RESTRICT,
 FOREIGN KEY (rectifier_id) REFERENCES users(id) ON DELETE RESTRICT,
 INDEX idx_rectification_hazard_time (hazard_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE reinspection_records (
 id INT AUTO_INCREMENT PRIMARY KEY,
 rectification_id INT NOT NULL UNIQUE,
 inspector_id INT NOT NULL,
 result VARCHAR(20) NOT NULL CHECK (result IN ('PASSED','FAILED')),
 opinion TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (rectification_id) REFERENCES rectifications(id) ON DELETE RESTRICT,
 FOREIGN KEY (inspector_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE SQL SECURITY INVOKER VIEW v_permit_details AS
SELECT p.*, u.real_name AS applicant_name, t.name AS work_type_name, l.name AS location_name
FROM work_permits p JOIN users u ON u.id=p.applicant_id
JOIN work_types t ON t.id=p.work_type_id JOIN work_locations l ON l.id=p.location_id;
CREATE SQL SECURITY INVOKER VIEW v_hazard_details AS
SELECT h.*, l.name AS location_name, p.title AS permit_title,
 r.real_name AS reporter_name, a.real_name AS assignee_name
FROM hazards h JOIN work_locations l ON l.id=h.location_id
JOIN users r ON r.id=h.reporter_id LEFT JOIN users a ON a.id=h.assignee_id
LEFT JOIN work_permits p ON p.id=h.permit_id;

-- Guard redundant location references; service still checks authorization and workflow.
DELIMITER $$
CREATE TRIGGER trg_hazard_location_insert BEFORE INSERT ON hazards FOR EACH ROW
BEGIN
 IF NEW.permit_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM work_permits WHERE id=NEW.permit_id AND location_id=NEW.location_id) THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Hazard location must match permit location';
 END IF;
END$$
CREATE TRIGGER trg_hazard_location_update BEFORE UPDATE ON hazards FOR EACH ROW
BEGIN
 IF NEW.permit_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM work_permits WHERE id=NEW.permit_id AND location_id=NEW.location_id) THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Hazard location must match permit location';
 END IF;
END$$
CREATE TRIGGER trg_permit_location_immutable BEFORE UPDATE ON work_permits FOR EACH ROW
BEGIN
 IF NEW.location_id <> OLD.location_id OR NEW.work_type_id <> OLD.work_type_id THEN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Create a new permit to change location or type';
 END IF;
END$$
DELIMITER ;
