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
