package com.adne.academic;

import com.adne.account.AccountAccess;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static com.adne.academic.AcademicModels.*;
import static com.adne.academic.AcademicRules.*;

@Service
@Transactional(readOnly = true)
class AssessmentService {
    private static final String CATEGORIES = """
            SELECT id, course_id, name, weight, expected_count FROM assessment_categories WHERE course_id = ?
            """;
    private static final String EVALUATIONS = """
            SELECT id, category_id, title, due_date, total_points, earned_points, notes FROM evaluations WHERE category_id = ?
            """;
    private final JdbcClient db;
    private final AccountAccess accounts;
    private final CourseService courses;

    AssessmentService(JdbcClient db, AccountAccess accounts, CourseService courses) {
        this.db = db;
        this.accounts = accounts;
        this.courses = courses;
    }

    List<Category> categories(String owner, String courseId) {
        courses.course(owner, courseId);
        return db.sql(CATEGORIES + " ORDER BY name, id").param(courseId).query(Category.class).list();
    }

    Category category(String owner, String courseId, String id) {
        courses.course(owner, courseId);
        return findCategory(courseId, id);
    }

    @Transactional
    Category createCategory(String owner, String courseId, CategoryInput input) {
        accounts.lockForWrite(owner);
        courses.editableTermForCourse(owner, courseId);
        String id = UUID.randomUUID().toString();
        validateWeight(courseId, id, input.weight());
        db.sql("INSERT INTO assessment_categories (id, course_id, name, weight, expected_count) VALUES (?, ?, ?, ?, ?)")
                .params(id, courseId, input.name().strip(), input.weight(), input.expectedCount()).update();
        return findCategory(courseId, id);
    }

    @Transactional
    Category updateCategory(String owner, String courseId, String id, CategoryInput input) {
        accounts.lockForWrite(owner);
        courses.editableTermForCourse(owner, courseId);
        findCategory(courseId, id);
        validateWeight(courseId, id, input.weight());
        if (input.expectedCount() != null && evaluationCount(id) > input.expectedCount()) {
            throw conflict("La cantidad configurada es menor al número de evaluaciones registradas.");
        }
        db.sql("UPDATE assessment_categories SET name = ?, weight = ?, expected_count = ? WHERE course_id = ? AND id = ?")
                .params(input.name().strip(), input.weight(), input.expectedCount(), courseId, id).update();
        return findCategory(courseId, id);
    }

    @Transactional
    void deleteCategory(String owner, String courseId, String id) {
        accounts.lockForWrite(owner);
        courses.editableTermForCourse(owner, courseId);
        findCategory(courseId, id);
        db.sql("DELETE FROM assessment_categories WHERE course_id = ? AND id = ?").params(courseId, id).update();
    }

    List<Evaluation> evaluations(String owner, String courseId, String categoryId) {
        category(owner, courseId, categoryId);
        return db.sql(EVALUATIONS + " ORDER BY due_date, title, id").param(categoryId)
                .query(Evaluation.class).list();
    }

    Evaluation evaluation(String owner, String courseId, String categoryId, String id) {
        category(owner, courseId, categoryId);
        return findEvaluation(categoryId, id);
    }

    @Transactional
    Evaluation createEvaluation(String owner, String courseId, String categoryId, EvaluationInput input) {
        accounts.lockForWrite(owner);
        Term term = courses.editableTermForCourse(owner, courseId);
        Category category = findCategory(courseId, categoryId);
        validateEvaluation(term, input);
        if (category.expectedCount() != null && evaluationCount(categoryId) >= category.expectedCount()) {
            throw conflict("Ya registraste la cantidad de evaluaciones prevista para este rubro.");
        }
        String id = UUID.randomUUID().toString();
        db.sql("""
                INSERT INTO evaluations (id, category_id, title, due_date, total_points, earned_points, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """).params(id, categoryId, input.title().strip(), input.dueDate(), input.totalPoints(),
                        input.earnedPoints(), optionalText(input.notes())).update();
        return findEvaluation(categoryId, id);
    }

    @Transactional
    Evaluation updateEvaluation(String owner, String courseId, String categoryId, String id, EvaluationInput input) {
        accounts.lockForWrite(owner);
        Term term = courses.editableTermForCourse(owner, courseId);
        findCategory(courseId, categoryId);
        findEvaluation(categoryId, id);
        validateEvaluation(term, input);
        db.sql("""
                UPDATE evaluations SET title = ?, due_date = ?, total_points = ?, earned_points = ?, notes = ?
                WHERE category_id = ? AND id = ?
                """).params(input.title().strip(), input.dueDate(), input.totalPoints(),
                        input.earnedPoints(), optionalText(input.notes()), categoryId, id).update();
        return findEvaluation(categoryId, id);
    }

    @Transactional
    void deleteEvaluation(String owner, String courseId, String categoryId, String id) {
        accounts.lockForWrite(owner);
        courses.editableTermForCourse(owner, courseId);
        findCategory(courseId, categoryId);
        findEvaluation(categoryId, id);
        db.sql("DELETE FROM evaluations WHERE category_id = ? AND id = ?").params(categoryId, id).update();
    }

    private Category findCategory(String courseId, String id) {
        return db.sql(CATEGORIES + " AND id = ?").params(courseId, id).query(Category.class)
                .optional().orElseThrow(AcademicRules::missing);
    }

    private Evaluation findEvaluation(String categoryId, String id) {
        return db.sql(EVALUATIONS + " AND id = ?").params(categoryId, id).query(Evaluation.class)
                .optional().orElseThrow(AcademicRules::missing);
    }

    private void validateWeight(String courseId, String categoryId, BigDecimal weight) {
        BigDecimal others = db.sql("SELECT COALESCE(SUM(weight), 0) FROM assessment_categories WHERE course_id = ? AND id <> ?")
                .params(courseId, categoryId).query(BigDecimal.class).single();
        if (others.add(weight).compareTo(BigDecimal.valueOf(100)) > 0) {
            throw conflict("La suma de los porcentajes de los rubros supera el 100 %.");
        }
    }

    private int evaluationCount(String categoryId) {
        return db.sql("SELECT COUNT(*) FROM evaluations WHERE category_id = ?").param(categoryId)
                .query(Integer.class).single();
    }

    private static void validateEvaluation(Term term, EvaluationInput input) {
        if (input.dueDate().isBefore(term.startDate()) || input.dueDate().isAfter(term.endDate())) {
            throw invalid("La fecha de la evaluación debe pertenecer al ciclo del curso.");
        }
        if (input.earnedPoints() != null && input.earnedPoints().compareTo(input.totalPoints()) > 0) {
            throw invalid("Los puntos obtenidos superan el total de la evaluación.");
        }
    }
}
