package com.adne.academic;

import com.adne.account.AccountAccess;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static com.adne.academic.AcademicModels.*;
import static com.adne.academic.AcademicRules.*;

@Service
@Transactional(readOnly = true)
class CourseService {
    private static final String COURSES = """
            SELECT c.id, c.degree_id, c.term_id, c.name, c.code, c.passing_grade,
                   (SELECT COALESCE(SUM(a.weight), 0) FROM assessment_categories a
                    WHERE a.course_id = c.id) AS configured_weight
            FROM courses c WHERE c.student_id = ?
            """;
    private final JdbcClient db;
    private final AccountAccess accounts;
    private final AcademicCatalog catalog;

    CourseService(JdbcClient db, AccountAccess accounts, AcademicCatalog catalog) {
        this.db = db;
        this.accounts = accounts;
        this.catalog = catalog;
    }

    List<Course> courses(String owner, String degreeId, String termId) {
        StringBuilder sql = new StringBuilder(COURSES);
        var parameters = new ArrayList<String>();
        parameters.add(owner);
        if (degreeId != null) {
            sql.append(" AND c.degree_id = ?");
            parameters.add(degreeId);
        }
        if (termId != null) {
            sql.append(" AND c.term_id = ?");
            parameters.add(termId);
        }
        sql.append(" ORDER BY c.name, c.id");
        return db.sql(sql.toString()).params(parameters).query(Course.class).list();
    }

    Course course(String owner, String id) {
        return db.sql(COURSES + " AND c.id = ?").params(owner, id).query(Course.class)
                .optional().orElseThrow(AcademicRules::missing);
    }

    Term editableTermForCourse(String owner, String id) {
        return catalog.openTerm(owner, course(owner, id).termId());
    }

    @Transactional
    Course create(String owner, CourseInput input) {
        accounts.lockForWrite(owner);
        catalog.degree(owner, input.degreeId());
        catalog.openTerm(owner, input.termId());
        String id = UUID.randomUUID().toString();
        db.sql("""
                INSERT INTO courses (id, student_id, degree_id, term_id, name, code, passing_grade)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """).params(id, owner, input.degreeId(), input.termId(), input.name().strip(),
                        optionalText(input.code()), passingGrade(owner, input.passingGrade())).update();
        return course(owner, id);
    }

    @Transactional
    Course update(String owner, String id, CourseInput input) {
        accounts.lockForWrite(owner);
        var current = editableTermForCourse(owner, id);
        catalog.degree(owner, input.degreeId());
        if (!current.id().equals(input.termId())) {
            var target = catalog.openTerm(owner, input.termId());
            int outside = db.sql("""
                    SELECT COUNT(*) FROM evaluations e JOIN assessment_categories a ON a.id = e.category_id
                    WHERE a.course_id = ? AND (e.due_date < ? OR e.due_date > ?)
                    """).params(id, target.startDate(), target.endDate()).query(Integer.class).single();
            if (outside > 0) {
                throw conflict("Hay evaluaciones fuera de las fechas del ciclo de destino.");
            }
        }
        db.sql("""
                UPDATE courses SET degree_id = ?, term_id = ?, name = ?, code = ?, passing_grade = ?
                WHERE student_id = ? AND id = ?
                """).params(input.degreeId(), input.termId(), input.name().strip(), optionalText(input.code()),
                        passingGrade(owner, input.passingGrade()), owner, id).update();
        return course(owner, id);
    }

    @Transactional
    void delete(String owner, String id) {
        accounts.lockForWrite(owner);
        editableTermForCourse(owner, id);
        db.sql("DELETE FROM courses WHERE student_id = ? AND id = ?").params(owner, id).update();
    }

    private BigDecimal passingGrade(String owner, BigDecimal value) {
        if (value != null) {
            return value;
        }
        return db.sql("SELECT default_passing_grade FROM students WHERE id = ?")
                .param(owner).query(BigDecimal.class).single();
    }
}
