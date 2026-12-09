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

${importantDocumentsAccess};

INSERT INTO important_documents (id, student_id, title, document_type, content)
SELECT doc.id, students.id, doc.title, doc.document_type, doc.content
FROM students CROSS JOIN (VALUES
    ('905cba2b-7708-48a0-b120-433dc61e3029', 'Matrícula UCR', 'WEB_LINK', 'https://ematricula.ucr.ac.cr/'),
    ('905cba2b-7708-48a0-b120-433dc61e3030', 'Lista para preparar la matrícula', 'NOTE',
     'Revisa los requisitos del plan de estudios, confirma los cupos y guarda un horario alternativo.')
) AS doc(id, title, document_type, content)
WHERE students.id = '00000000-0000-4000-8000-000000000001' AND students.is_demo = TRUE;
