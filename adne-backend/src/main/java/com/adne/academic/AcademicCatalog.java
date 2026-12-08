package com.adne.academic;

import com.adne.account.AccountAccess;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static com.adne.academic.AcademicModels.*;
import static com.adne.academic.AcademicRules.*;

@Service
@Transactional(readOnly = true)
class AcademicCatalog {
    private static final String DEGREES = """
            SELECT id, name, institution, notes, study_plan_url FROM degrees WHERE student_id = ?
            """;
    private static final String TERMS = """
            SELECT id, name, start_date, end_date, archived FROM academic_terms WHERE student_id = ?
            """;
    private final JdbcClient db;
    private final AccountAccess accounts;
    private final Clock clock;

    AcademicCatalog(JdbcClient db, AccountAccess accounts, Clock clock) {
        this.db = db;
        this.accounts = accounts;
        this.clock = clock;
    }

    List<Degree> degrees(String owner) {
        return db.sql(DEGREES + " ORDER BY name, id").param(owner).query(Degree.class).list();
    }

    Degree degree(String owner, String id) {
        return db.sql(DEGREES + " AND id = ?").params(owner, id).query(Degree.class)
                .optional().orElseThrow(AcademicRules::missing);
    }

    @Transactional
    Degree createDegree(String owner, DegreeInput input) {
        accounts.lockForWrite(owner);
        String id = UUID.randomUUID().toString();
        db.sql("INSERT INTO degrees (id, student_id, name, institution, notes, study_plan_url) VALUES (?, ?, ?, ?, ?, ?)")
                .params(id, owner, input.name().strip(), input.institution().strip(),
                        optionalText(input.notes()), studyPlanUrl(input.studyPlanUrl())).update();
        return degree(owner, id);
    }

    @Transactional
    Degree updateDegree(String owner, String id, DegreeInput input) {
        accounts.lockForWrite(owner);
        degree(owner, id);
        db.sql("UPDATE degrees SET name = ?, institution = ?, notes = ?, study_plan_url = ? WHERE student_id = ? AND id = ?")
                .params(input.name().strip(), input.institution().strip(), optionalText(input.notes()),
                        studyPlanUrl(input.studyPlanUrl()), owner, id).update();
        return degree(owner, id);
    }

    @Transactional
    void deleteDegree(String owner, String id) {
        accounts.lockForWrite(owner);
        degree(owner, id);
        int courses = db.sql("SELECT COUNT(*) FROM courses WHERE student_id = ? AND degree_id = ?")
                .params(owner, id).query(Integer.class).single();
        if (courses > 0) {
            throw conflict("La carrera tiene cursos vinculados. Debes conservarla o trasladar los cursos activos.");
        }
        db.sql("DELETE FROM degrees WHERE student_id = ? AND id = ?").params(owner, id).update();
    }

    List<Term> terms(String owner) {
        return db.sql(TERMS + " ORDER BY start_date DESC, id").param(owner).query(Term.class).list();
    }

    Term term(String owner, String id) {
        return db.sql(TERMS + " AND id = ?").params(owner, id).query(Term.class)
                .optional().orElseThrow(AcademicRules::missing);
    }

    Term openTerm(String owner, String id) {
        var term = term(owner, id);
        if (term.archived()) {
            throw conflict("El ciclo está archivado y sus cursos son de solo lectura.");
        }
        return term;
    }

    @Transactional
    Term createTerm(String owner, TermInput input) {
        accounts.lockForWrite(owner);
        validateDates(input);
        int open = db.sql("SELECT COUNT(*) FROM academic_terms WHERE student_id = ? AND archived = FALSE")
                .param(owner).query(Integer.class).single();
        if (open > 0) {
            throw conflict("Archiva el ciclo activo antes de iniciar otro.");
        }
        String id = UUID.randomUUID().toString();
        db.sql("INSERT INTO academic_terms (id, student_id, name, start_date, end_date, archived) VALUES (?, ?, ?, ?, ?, FALSE)")
                .params(id, owner, input.name().strip(), input.startDate(), input.endDate()).update();
        return term(owner, id);
    }

    @Transactional
    Term updateTerm(String owner, String id, TermInput input) {
        accounts.lockForWrite(owner);
        openTerm(owner, id);
        validateDates(input);
        int outside = db.sql("""
                SELECT COUNT(*) FROM evaluations e JOIN assessment_categories a ON a.id = e.category_id
                JOIN courses c ON c.id = a.course_id WHERE c.student_id = ? AND c.term_id = ?
                AND (e.due_date < ? OR e.due_date > ?)
                """).params(owner, id, input.startDate(), input.endDate()).query(Integer.class).single();
        if (outside > 0) {
            throw conflict("Hay evaluaciones fuera de las nuevas fechas del ciclo.");
        }
        boolean tasksOutside = db.sql("""
                SELECT EXISTS (SELECT 1 FROM calendar_tasks WHERE term_id = ? AND (due_date < ? OR due_date > ?))
                """).params(id, input.startDate(), input.endDate()).query(Boolean.class).single();
        if (tasksOutside) {
            throw conflict("Hay tareas fuera de las nuevas fechas del ciclo.");
        }
        db.sql("UPDATE academic_terms SET name = ?, start_date = ?, end_date = ? WHERE student_id = ? AND id = ?")
                .params(input.name().strip(), input.startDate(), input.endDate(), owner, id).update();
        return term(owner, id);
    }

    @Transactional
    Term archiveTerm(String owner, String id) {
        accounts.lockForWrite(owner);
        var term = term(owner, id);
        if (term.archived()) {
            return term;
        }
        if (term.endDate().isAfter(LocalDate.now(clock))) {
            throw conflict("Podrás archivar el ciclo al alcanzar su fecha de cierre.");
        }
        db.sql("UPDATE academic_terms SET archived = TRUE WHERE student_id = ? AND id = ?")
                .params(owner, id).update();
        return term(owner, id);
    }

    @Transactional
    void deleteTerm(String owner, String id) {
        accounts.lockForWrite(owner);
        openTerm(owner, id);
        boolean hasEntries = db.sql("""
                SELECT EXISTS (SELECT 1 FROM courses WHERE student_id = ? AND term_id = ?)
                    OR EXISTS (SELECT 1 FROM calendar_tasks WHERE term_id = ?)
                """).params(owner, id, id).query(Boolean.class).single();
        if (hasEntries) {
            throw conflict("Solo se pueden eliminar ciclos vacíos.");
        }
        db.sql("DELETE FROM academic_terms WHERE student_id = ? AND id = ?").params(owner, id).update();
    }

    List<CalendarEntry> calendar(String owner, String id) {
        term(owner, id);
        return db.sql("""
                SELECT e.id, c.id AS course_id, c.name AS course_name, a.id AS category_id, a.name AS category_name,
                       e.title, e.due_date, e.total_points, e.earned_points
                FROM courses c JOIN assessment_categories a ON a.course_id = c.id
                JOIN evaluations e ON e.category_id = a.id
                WHERE c.student_id = ? AND c.term_id = ? ORDER BY e.due_date, c.name, e.title, e.id
                """).params(owner, id).query(CalendarEntry.class).list();
    }

    List<CalendarTask> calendarTasks(String owner, String termId) {
        term(owner, termId);
        return db.sql("SELECT id, title, due_date FROM calendar_tasks WHERE term_id = ? ORDER BY due_date, title, id")
                .param(termId).query(CalendarTask.class).list();
    }

    @Transactional
    CalendarTask createCalendarTask(String owner, String termId, CalendarTaskInput input) {
        accounts.lockForWrite(owner);
        var term = openTerm(owner, termId);
        if (input.dueDate().isBefore(term.startDate()) || input.dueDate().isAfter(term.endDate())) {
            throw invalid("La fecha de la tarea debe estar dentro del ciclo lectivo.");
        }
        var task = new CalendarTask(UUID.randomUUID().toString(), input.title().strip(), input.dueDate());
        db.sql("INSERT INTO calendar_tasks (id, term_id, title, due_date) VALUES (?, ?, ?, ?)")
                .params(task.id(), termId, task.title(), task.dueDate()).update();
        return task;
    }

    private static void validateDates(TermInput input) {
        if (input.startDate().isAfter(input.endDate())) {
            throw invalid("La fecha final debe ser igual o posterior a la fecha inicial.");
        }
    }

    private static String studyPlanUrl(String value) {
        String text = optionalText(value);
        if (text == null) {
            return null;
        }
        try {
            URI uri = new URI(text);
            if (("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()))
                    && uri.getHost() != null && uri.getUserInfo() == null) {
                return text;
            }
        } catch (URISyntaxException ignored) {
            throw invalid("Ingresa una URL HTTP o HTTPS válida para el plan de estudios.");
        }
        throw invalid("Ingresa una URL HTTP o HTTPS válida para el plan de estudios.");
    }
}
