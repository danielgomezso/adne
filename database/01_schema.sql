CREATE TABLE students (
    id VARCHAR(36) PRIMARY KEY,
    full_name VARCHAR(160) NOT NULL,
    student_number VARCHAR(40) NOT NULL UNIQUE,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    national_id VARCHAR(40),
    default_passing_grade DECIMAL(5, 2) NOT NULL DEFAULT 70,
    is_demo BOOLEAN NOT NULL DEFAULT FALSE,
    demo_expires_at TIMESTAMP,
    CONSTRAINT ck_students_passing_grade CHECK (default_passing_grade BETWEEN 0 AND 100),
    CONSTRAINT ck_students_demo_expiry CHECK (demo_expires_at IS NULL OR is_demo = TRUE)
);

CREATE TABLE degrees (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    name VARCHAR(160) NOT NULL,
    institution VARCHAR(160) NOT NULL,
    notes VARCHAR(2000),
    study_plan_url VARCHAR(2048),
    CONSTRAINT fk_degrees_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
    CONSTRAINT uq_degrees_owner UNIQUE (id, student_id)
);

CREATE TABLE academic_terms (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_terms_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
    CONSTRAINT uq_terms_owner UNIQUE (id, student_id),
    CONSTRAINT ck_terms_dates CHECK (end_date >= start_date)
);

CREATE TABLE courses (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    degree_id VARCHAR(36) NOT NULL,
    term_id VARCHAR(36) NOT NULL,
    name VARCHAR(160) NOT NULL,
    code VARCHAR(40),
    passing_grade DECIMAL(5, 2) NOT NULL,
    CONSTRAINT fk_courses_degree FOREIGN KEY (degree_id, student_id)
        REFERENCES degrees (id, student_id) ON DELETE CASCADE,
    CONSTRAINT fk_courses_term FOREIGN KEY (term_id, student_id)
        REFERENCES academic_terms (id, student_id) ON DELETE CASCADE,
    CONSTRAINT ck_courses_passing_grade CHECK (passing_grade BETWEEN 0 AND 100)
);

CREATE TABLE assessment_categories (
    id VARCHAR(36) PRIMARY KEY,
    course_id VARCHAR(36) NOT NULL,
    name VARCHAR(120) NOT NULL,
    weight DECIMAL(5, 2) NOT NULL,
    expected_count INTEGER,
    CONSTRAINT fk_categories_course FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE,
    CONSTRAINT ck_categories_weight CHECK (weight > 0 AND weight <= 100),
    CONSTRAINT ck_categories_count CHECK (expected_count IS NULL OR expected_count > 0)
);

CREATE TABLE evaluations (
    id VARCHAR(36) PRIMARY KEY,
    category_id VARCHAR(36) NOT NULL,
    title VARCHAR(160) NOT NULL,
    due_date DATE NOT NULL,
    total_points DECIMAL(10, 2) NOT NULL,
    earned_points DECIMAL(10, 2),
    notes VARCHAR(1000),
    CONSTRAINT fk_evaluations_category FOREIGN KEY (category_id)
        REFERENCES assessment_categories (id) ON DELETE CASCADE,
    CONSTRAINT ck_evaluations_total CHECK (total_points > 0),
    CONSTRAINT ck_evaluations_score CHECK (earned_points IS NULL OR earned_points BETWEEN 0 AND total_points)
);

CREATE TABLE calendar_tasks (
    id VARCHAR(36) PRIMARY KEY,
    term_id VARCHAR(36) NOT NULL,
    title VARCHAR(160) NOT NULL,
    due_date DATE NOT NULL,
    CONSTRAINT fk_calendar_tasks_term FOREIGN KEY (term_id) REFERENCES academic_terms (id) ON DELETE CASCADE
);

CREATE TABLE schedule_blocks (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL,
    group_id VARCHAR(36) NOT NULL,
    course_name VARCHAR(160) NOT NULL,
    course_code VARCHAR(40),
    classroom VARCHAR(80),
    day_of_week INTEGER NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    color_hex VARCHAR(7) NOT NULL,
    CONSTRAINT fk_schedule_blocks_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE,
    CONSTRAINT uq_schedule_blocks_group_day UNIQUE (student_id, group_id, day_of_week),
    CONSTRAINT ck_schedule_blocks_day CHECK (day_of_week BETWEEN 1 AND 6),
    CONSTRAINT ck_schedule_blocks_time CHECK (start_time < end_time)
);

CREATE INDEX ix_calendar_tasks_term_date ON calendar_tasks (term_id, due_date);
CREATE INDEX ix_students_demo_expiry ON students (demo_expires_at);
CREATE INDEX ix_degrees_student ON degrees (student_id);
CREATE INDEX ix_terms_student_archive ON academic_terms (student_id, archived);
CREATE INDEX ix_courses_degree ON courses (degree_id, student_id);
CREATE INDEX ix_courses_term ON courses (term_id, student_id);
CREATE INDEX ix_categories_course ON assessment_categories (course_id);
CREATE INDEX ix_evaluations_category_date ON evaluations (category_id, due_date);

CREATE TABLE important_documents (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    document_type VARCHAR(24) NOT NULL,
    content VARCHAR(10000) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_important_documents_type CHECK (document_type IN ('WEB_LINK', 'NOTE', 'STUDY_PLAN', 'PROCEDURE', 'OTHER'))
);

CREATE INDEX ix_important_documents_owner_updated ON important_documents (student_id, updated_at DESC, id);

ALTER TABLE important_documents ENABLE ROW LEVEL SECURITY;

CREATE TABLE non_academic_tasks (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES students (id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    description VARCHAR(2000),
    task_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX ix_non_academic_tasks_student_date ON non_academic_tasks (student_id, task_date);
