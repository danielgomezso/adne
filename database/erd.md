# Modelo de datos de ADNE

Cada curso pertenece a una carrera y a un ciclo del mismo estudiante. Las dos claves foráneas compuestas de `courses` incluyen `student_id`. En las tablas `degrees` y `academic_terms`, el par `(id, student_id)` cuenta con una restricción de unicidad para validar estas referencias.

[Ver el diagrama en SVG](erd.svg) · [Ver el diagrama en PNG de alta resolución](erd.png)

```mermaid
erDiagram
    students ||--o{ important_documents : owns
    students ||--o{ non_academic_tasks : owns
    students ||--o{ schedule_blocks : owns
    students ||--o{ courses : owns
    students ||--o{ degrees : cursa
    students ||--o{ academic_terms : organiza
    degrees ||--o{ courses : agrupa
    academic_terms ||--o{ courses : contiene
    academic_terms ||--o{ calendar_tasks : programa
    courses ||--o{ assessment_categories : pondera
    assessment_categories ||--o{ evaluations : incluye

    students {
        VARCHAR(36) id PK
        VARCHAR(160) full_name
        VARCHAR(40) student_number UK
        VARCHAR(254) email UK
        VARCHAR(100) password_hash
        VARCHAR(40) national_id "opcional"
        DECIMAL default_passing_grade "DECIMAL(5,2)"
        BOOLEAN is_demo
        TIMESTAMP demo_expires_at "opcional"
    }

    degrees {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(160) name
        VARCHAR(160) institution
        VARCHAR(2000) notes "opcional"
        VARCHAR(2048) study_plan_url "opcional"
    }

    academic_terms {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(120) name
        DATE start_date
        DATE end_date
        BOOLEAN archived
    }

    courses {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(36) degree_id FK
        VARCHAR(36) term_id FK
        VARCHAR(160) name
        VARCHAR(40) code "opcional"
        DECIMAL passing_grade "DECIMAL(5,2)"
    }

    assessment_categories {
        VARCHAR(36) id PK
        VARCHAR(36) course_id FK
        VARCHAR(120) name
        DECIMAL weight "DECIMAL(5,2)"
        INTEGER expected_count "opcional"
    }

    evaluations {
        VARCHAR(36) id PK
        VARCHAR(36) category_id FK
        VARCHAR(160) title
        DATE due_date
        DECIMAL total_points "DECIMAL(10,2)"
        DECIMAL earned_points "DECIMAL(10,2) · opcional"
        VARCHAR(1000) notes "opcional"
    }

    important_documents {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(160) title
        VARCHAR(24) document_type
        VARCHAR(10000) content
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    calendar_tasks {
        VARCHAR(36) id PK
        VARCHAR(36) term_id FK
        VARCHAR(160) title
        DATE due_date
    }

    non_academic_tasks {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(160) title
        VARCHAR(2000) description "opcional"
        DATE task_date
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    schedule_blocks {
        VARCHAR(36) id PK
        VARCHAR(36) student_id FK
        VARCHAR(36) group_id
        VARCHAR(160) course_name
        VARCHAR(40) course_code "opcional"
        VARCHAR(80) classroom "opcional"
        SMALLINT day_of_week
        TIME start_time
        TIME end_time
        VARCHAR(7) color_hex
    }
```

Una línea expresa una relación de uno a cero o muchos. Los comentarios indican los atributos que admiten `NULL` y la precisión de los decimales. Un ciclo archivado conserva sus cursos, evaluaciones y tareas del calendario. Las tareas pertenecen al ciclo y se guardan sin puntos ni rubro. Un rubro con `expected_count` nulo reparte su peso entre las evaluaciones registradas. Una evaluación con `earned_points` nulo está pendiente de calificar.

Cada documento pertenece a un estudiante. Su contenido puede ser texto o una URL y las fechas se guardan con zona horaria. Al eliminar un estudiante también se eliminan sus documentos.

Las tareas no académicas pertenecen directamente al estudiante. Su fecha es independiente del ciclo y su descripción es opcional. El índice compuesto por estudiante y fecha ordena la agenda. Los bloques del horario también pertenecen al estudiante y comparten un identificador de grupo cuando una clase se repite varios días.
