INSERT INTO students (id, full_name, student_number, email, password_hash, default_passing_grade, is_demo)
VALUES (
    '00000000-0000-4000-8000-000000000001', 'Daniela Mora Solís', 'DEMO-001', 'demo@adne.example',
    '$2b$12$xCyVdyrNVSep2vo.rvxxhe30yvewlJNdvrKd8PVaCaiqYKOPwgah6', 70, TRUE
);

INSERT INTO schedule_blocks
    (id, student_id, group_id, course_name, course_code, classroom, day_of_week, start_time, end_time, color_hex)
VALUES
    ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001', 'Bases de Datos I', 'BD-201', 'Lab 02', 1, TIME '09:00:00', TIME '10:50:00', '#033E44'),
    ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001', 'Bases de Datos I', 'BD-201', 'Lab 02', 3, TIME '09:00:00', TIME '10:50:00', '#033E44'),
    ('60000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002', 'Administración de Proyectos', 'AP-210', NULL, 2, TIME '14:00:00', TIME '15:50:00', '#27E0F5');

INSERT INTO degrees (id, student_id, name, institution, notes, study_plan_url)
VALUES
    ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Ingeniería en Computación', 'Tecnológico de Costa Rica · Cartago', 'Énfasis personal en ingeniería de software y bases de datos.', 'https://tec.ac.cr/plan-bachillerato-ingenieria-computacion'),
    ('10000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Administración de Empresas', 'Tecnológico de Costa Rica · Cartago', 'Segunda carrera con interés en gestión de proyectos.', 'https://tec.ac.cr/administracion-empresas');

INSERT INTO academic_terms (id, student_id, name, start_date, end_date, archived)
VALUES
    ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'Semestre actual', CAST(CURRENT_DATE - INTERVAL '42' DAY AS DATE), CAST(CURRENT_DATE + INTERVAL '60' DAY AS DATE), FALSE),
    ('20000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'Semestre anterior', CAST(CURRENT_DATE - INTERVAL '195' DAY AS DATE), CAST(CURRENT_DATE - INTERVAL '81' DAY AS DATE), TRUE);

INSERT INTO courses (id, student_id, degree_id, term_id, name, code, passing_grade)
VALUES
    ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Bases de Datos I', 'BD-201', 70),
    ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', 'Administración de Proyectos', 'AP-210', 75),
    ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'Programación Orientada a Objetos', 'PO-120', 70);

INSERT INTO assessment_categories (id, course_id, name, weight, expected_count)
VALUES
    ('40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Exámenes', 40, 2),
    ('40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'Laboratorios', 30, NULL),
    ('40000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'Proyecto', 30, 1),
    ('40000000-0000-4000-8000-000000000004', '30000000-0000-4000-8000-000000000002', 'Estudios de caso', 50, 2),
    ('40000000-0000-4000-8000-000000000005', '30000000-0000-4000-8000-000000000002', 'Proyecto', 50, 1),
    ('40000000-0000-4000-8000-000000000006', '30000000-0000-4000-8000-000000000003', 'Prácticas', 60, 2),
    ('40000000-0000-4000-8000-000000000007', '30000000-0000-4000-8000-000000000003', 'Examen final', 40, 1);

INSERT INTO evaluations (id, category_id, title, due_date, total_points, earned_points)
VALUES
    ('50000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'Examen de modelado relacional', CAST(CURRENT_DATE - INTERVAL '12' DAY AS DATE), 45, 38),
    ('50000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000001', 'Examen de transacciones', CAST(CURRENT_DATE + INTERVAL '35' DAY AS DATE), 60, NULL),
    ('50000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000002', 'Diagrama entidad-relación', CAST(CURRENT_DATE - INTERVAL '27' DAY AS DATE), 20, 18),
    ('50000000-0000-4000-8000-000000000004', '40000000-0000-4000-8000-000000000002', 'Consultas y agrupaciones', CAST(CURRENT_DATE - INTERVAL '5' DAY AS DATE), 25, 22),
    ('50000000-0000-4000-8000-000000000005', '40000000-0000-4000-8000-000000000002', 'Normalización', CAST(CURRENT_DATE + INTERVAL '3' DAY AS DATE), 25, NULL),
    ('50000000-0000-4000-8000-000000000006', '40000000-0000-4000-8000-000000000003', 'Entrega del sistema de inventario', CAST(CURRENT_DATE + INTERVAL '48' DAY AS DATE), 100, NULL),
    ('50000000-0000-4000-8000-000000000007', '40000000-0000-4000-8000-000000000004', 'Análisis de viabilidad', CAST(CURRENT_DATE - INTERVAL '18' DAY AS DATE), 50, 42),
    ('50000000-0000-4000-8000-000000000008', '40000000-0000-4000-8000-000000000004', 'Estimación de costos', CAST(CURRENT_DATE + INTERVAL '5' DAY AS DATE), 50, NULL),
    ('50000000-0000-4000-8000-000000000009', '40000000-0000-4000-8000-000000000005', 'Plan de ejecución', CAST(CURRENT_DATE + INTERVAL '42' DAY AS DATE), 100, NULL),
    ('50000000-0000-4000-8000-000000000010', '40000000-0000-4000-8000-000000000006', 'Biblioteca de clases', CAST(CURRENT_DATE - INTERVAL '168' DAY AS DATE), 40, 36),
    ('50000000-0000-4000-8000-000000000011', '40000000-0000-4000-8000-000000000006', 'Prototipo de matrícula', CAST(CURRENT_DATE - INTERVAL '124' DAY AS DATE), 50, 45),
    ('50000000-0000-4000-8000-000000000012', '40000000-0000-4000-8000-000000000007', 'Examen de diseño de objetos', CAST(CURRENT_DATE - INTERVAL '85' DAY AS DATE), 100, 82);

INSERT INTO important_documents (id, student_id, title, document_type, content)
SELECT doc.id, students.id, doc.title, doc.document_type, doc.content
FROM students CROSS JOIN (VALUES
    ('905cba2b-7708-48a0-b120-433dc61e3029', 'Matrícula UCR', 'WEB_LINK', 'https://ematricula.ucr.ac.cr/'),
    ('905cba2b-7708-48a0-b120-433dc61e3030', 'Lista para preparar la matrícula', 'NOTE',
     'Revisa los requisitos del plan de estudios, confirma los cupos y guarda un horario alternativo.')
) AS doc(id, title, document_type, content)
WHERE students.id = '00000000-0000-4000-8000-000000000001' AND students.is_demo = TRUE
  AND NOT EXISTS (SELECT 1 FROM important_documents WHERE important_documents.id = doc.id);

UPDATE evaluations SET notes = 'Repasar claves candidatas y dependencias funcionales.
Justificar cada paso de la descomposición hasta tercera forma normal.'
WHERE id = '50000000-0000-4000-8000-000000000005'
  AND EXISTS (SELECT 1 FROM assessment_categories a JOIN courses c ON c.id = a.course_id
              JOIN students s ON s.id = c.student_id
              WHERE a.id = evaluations.category_id AND s.id = '00000000-0000-4000-8000-000000000001'
                AND s.is_demo = TRUE);

UPDATE evaluations SET notes = 'Incluir un diagrama con cardinalidades y adjuntar el archivo fuente.'
WHERE id = '50000000-0000-4000-8000-000000000003'
  AND EXISTS (SELECT 1 FROM assessment_categories a JOIN courses c ON c.id = a.course_id
              JOIN students s ON s.id = c.student_id
              WHERE a.id = evaluations.category_id AND s.id = '00000000-0000-4000-8000-000000000001'
                AND s.is_demo = TRUE);

INSERT INTO non_academic_tasks (id, student_id, title, description, task_date)
SELECT task.id, s.id, task.title, task.description, CAST(t.start_date + task.day_offset AS DATE)
FROM students s JOIN academic_terms t ON t.student_id = s.id
CROSS JOIN (VALUES
    ('70000000-0000-4000-8000-000000000001', 'Renovar el pase de autobús', 'Llevar la cédula y el comprobante de pago.
La oficina cierra a las 16:00.', 45),
    ('70000000-0000-4000-8000-000000000002', 'Retirar lentes en la óptica', 'Confirmar la cita y llevar el estuche.', 42),
    ('70000000-0000-4000-8000-000000000003', 'Organizar compras de la semana', NULL, 48)
) AS task(id, title, description, day_offset)
WHERE s.id = '00000000-0000-4000-8000-000000000001' AND s.is_demo = TRUE
  AND t.id = '20000000-0000-4000-8000-000000000001';
