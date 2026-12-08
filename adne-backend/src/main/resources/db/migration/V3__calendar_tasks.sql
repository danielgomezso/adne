CREATE TABLE calendar_tasks (
    id VARCHAR(36) PRIMARY KEY,
    term_id VARCHAR(36) NOT NULL,
    title VARCHAR(160) NOT NULL,
    due_date DATE NOT NULL,
    CONSTRAINT fk_calendar_tasks_term FOREIGN KEY (term_id) REFERENCES academic_terms (id) ON DELETE CASCADE
);

CREATE INDEX ix_calendar_tasks_term_date ON calendar_tasks (term_id, due_date);
