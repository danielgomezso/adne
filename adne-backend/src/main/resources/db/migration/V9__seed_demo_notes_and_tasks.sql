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
