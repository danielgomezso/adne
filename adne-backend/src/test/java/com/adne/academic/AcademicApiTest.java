package com.adne.academic;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AcademicApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcClient db;
    private String owner;
    private String other;
    private String degree;
    private String term;
    private String course;

    @BeforeEach
    void createAcademicContext() throws Exception {
        owner = createStudent();
        other = createStudent();
        degree = create("/api/degrees", Map.of("name", "Engineering", "institution", "University"));
        term = create("/api/terms", Map.of("name", "First term", "startDate", "2020-01-01", "endDate", "2020-05-31"));
        course = create("/api/courses", Map.of("name", "Databases", "degreeId", degree, "termId", term));
    }

    @AfterEach
    void removeStudents() {
        db.sql("DELETE FROM students WHERE id IN (?, ?)").params(owner, other).update();
    }

    @Test
    void recordsPendingAndGradedWorkAndEnforcesCategoryLimits() throws Exception {
        String categories = "/api/courses/" + course + "/categories";
        String quizzes = create(categories, Map.of("name", "Quizzes", "weight", 40));
        String exam = create(categories, Map.of("name", "Exam", "weight", 60, "expectedCount", 1));
        request(owner, post(categories), Map.of("name", "Labs", "weight", 1)).andExpect(status().isConflict());
        request(owner, get("/api/courses/" + course), null).andExpect(jsonPath("$.configuredWeight").value(100))
                .andExpect(jsonPath("$.passingGrade").value(75));
        String exams = categories + "/" + exam + "/evaluations";
        String examId = create(exams, Map.of("title", "Final", "dueDate", "2020-05-20", "totalPoints", 45));
        request(owner, get(exams + "/" + examId), null).andExpect(jsonPath("$.earnedPoints").isEmpty());
        var result = Map.of("title", "Final", "dueDate", "2020-05-20", "totalPoints", 45, "earnedPoints", 38);
        request(owner, put(exams + "/" + examId), result).andExpect(status().isOk())
                .andExpect(jsonPath("$.earnedPoints").value(38));
        request(owner, post(exams), result).andExpect(status().isConflict());
        String quizPath = categories + "/" + quizzes + "/evaluations";
        create(quizPath, Map.of("title", "Quiz 1", "dueDate", "2020-02-01", "totalPoints", 100, "earnedPoints", 0));
        create(quizPath, Map.of("title", "Quiz 2", "dueDate", "2020-02-10", "totalPoints", 100));
        request(owner, put(categories + "/" + quizzes), Map.of("name", "Quizzes", "weight", 40, "expectedCount", 1))
                .andExpect(status().isConflict());
        request(owner, get("/api/terms/" + term + "/evaluations"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3)).andExpect(jsonPath("$[0].earnedPoints").value(0))
                .andExpect(jsonPath("$[2].courseName").value("Databases"))
                .andExpect(jsonPath("$[2].totalPoints").value(45));
    }

    @Test
    void storesMultilineNotesInCourseAndCalendarAndAllowsClearingThem() throws Exception {
        String categories = "/api/courses/" + course + "/categories";
        String category = create(categories, Map.of("name", "Labs", "weight", 100));
        String evaluations = categories + "/" + category + "/evaluations";
        String notes = "Review joins.\nBring the schema.";
        var input = Map.of("title", "Lab", "dueDate", "2020-02-01", "totalPoints", 10, "notes", notes);
        String id = create(evaluations, input);
        String evaluation = evaluations + "/" + id;
        request(owner, get(evaluation), null).andExpect(jsonPath("$.notes").value(notes));
        request(owner, get(evaluations), null).andExpect(jsonPath("$[0].notes").value(notes));
        request(owner, get("/api/terms/" + term + "/evaluations"), null)
                .andExpect(jsonPath("$[0].notes").value(notes));
        request(other, get(evaluation), null).andExpect(status().isNotFound());
        request(owner, put(evaluation), Map.of("title", "Lab", "dueDate", "2020-02-01",
                "totalPoints", 10, "notes", "x".repeat(1001))).andExpect(status().isBadRequest());
        request(owner, put(evaluation), Map.of("title", "Lab", "dueDate", "2020-02-01",
                "totalPoints", 10, "notes", "   ")).andExpect(status().isOk()).andExpect(jsonPath("$.notes").isEmpty());
        request(owner, get(evaluation), null).andExpect(jsonPath("$.notes").isEmpty());
    }

    @Test
    void storesUngradedTasksWithinTheTermWithoutAddingAssessments() throws Exception {
        String termUrl = "/api/terms/" + term;
        String tasks = termUrl + "/tasks";
        var input = Map.of("title", "  Read chapter 2  ", "dueDate", "2020-02-01");
        request(other, post(tasks), input).andExpect(status().isNotFound());
        request(owner, post(tasks), Map.of("title", "Reading", "dueDate", "2020-06-01"))
                .andExpect(status().isBadRequest());
        String task = create(tasks, input);
        request(owner, get(tasks), null).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(task))
                .andExpect(jsonPath("$[0].title").value("Read chapter 2"))
                .andExpect(jsonPath("$[0].dueDate").value("2020-02-01"));
        request(other, get(tasks), null).andExpect(status().isNotFound());
        request(owner, get(termUrl + "/evaluations"), null).andExpect(jsonPath("$.length()").value(0));
        request(owner, put(termUrl), Map.of("name", "Shortened term", "startDate", "2020-03-01", "endDate", "2020-05-31"))
                .andExpect(status().isConflict());
        request(owner, post(termUrl + "/archive"), null).andExpect(status().isOk());
        request(owner, post(tasks), input).andExpect(status().isConflict());
        request(owner, get(tasks), null).andExpect(jsonPath("$[0].id").value(task));
    }

    @Test
    void savesCourseAndRubricsAtomicallyAndRebalancesWeights() throws Exception {
        String courseUrl = "/api/courses/" + course;
        String categories = courseUrl + "/categories";
        String exam = create(categories, Map.of("name", "Exam", "weight", 60));
        String labs = create(categories, Map.of("name", "Labs", "weight", 40));
        var input = Map.of("name", "Database Systems", "degreeId", degree, "termId", term);
        var drafts = List.of(
                Map.of("id", exam, "category", Map.of("name", "Exam", "weight", 80)),
                Map.of("id", labs, "category", Map.of("name", "Labs", "weight", 20, "expectedCount", 3)));

        request(owner, put(courseUrl + "/plan"), Map.of("course", input, "categories", drafts, "removedCategoryIds", List.of()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.configuredWeight").value(100));
        request(owner, get(categories + "/" + labs), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.weight").value(20)).andExpect(jsonPath("$.expectedCount").value(3));

        create(categories + "/" + exam + "/evaluations",
                Map.of("title", "Midterm", "dueDate", "2020-02-01", "totalPoints", 100));
        var blocked = Map.of("name", "Discarded", "degreeId", degree, "termId", term);
        request(owner, put(courseUrl + "/plan"), Map.of("course", blocked, "categories", List.of(), "removedCategoryIds", List.of(exam)))
                .andExpect(status().isConflict());
        request(owner, get(courseUrl), null).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Database Systems"));
        request(owner, get(categories + "/" + exam + "/evaluations"), null)
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));

        var excessive = List.of(Map.of("category", Map.of("name", "Labs", "weight", 60)),
                Map.of("category", Map.of("name", "Exam", "weight", 50)));
        request(owner, post("/api/courses/plan"), Map.of("course", blocked, "categories", excessive, "removedCategoryIds", List.of()))
                .andExpect(status().isConflict());
        request(owner, get("/api/courses"), null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void concurrentCategoryWritesRespectTheSameCourseBudget() throws Exception {
        String categories = "/api/courses/" + course + "/categories";
        create(categories, Map.of("name", "Project", "weight", 40));
        CountDownLatch ready = new CountDownLatch(2);
        Callable<Integer> addCategory = () -> {
            ready.countDown();
            if (!ready.await(10, TimeUnit.SECONDS)) {
                throw new IllegalStateException("The second request did not start");
            }
            return request(owner, post(categories), Map.of("name", "Exam", "weight", 40))
                    .andReturn().getResponse().getStatus();
        };
        try (var threads = Executors.newFixedThreadPool(2)) {
            var results = threads.invokeAll(List.of(addCategory, addCategory), 20, TimeUnit.SECONDS);
            assertThat(List.of(results.getFirst().get(), results.getLast().get())).containsExactlyInAnyOrder(201, 409);
        }
        request(owner, get("/api/courses/" + course), null).andExpect(jsonPath("$.configuredWeight").value(80));
    }

    @Test
    void scopesResourceAccessToTheStudentAndToTheParentResource() throws Exception {
        String categories = "/api/courses/" + course + "/categories";
        String category = create(categories, Map.of("name", "Quizzes", "weight", 30));
        String assessments = categories + "/" + category + "/evaluations";
        String evaluation = create(assessments, Map.of("title", "Quiz", "dueDate", "2020-02-01", "totalPoints", 20));
        request(other, get("/api/courses"), null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        request(other, get("/api/degrees/" + degree), null).andExpect(status().isNotFound());
        request(other, get("/api/terms/" + term + "/evaluations"), null).andExpect(status().isNotFound());
        request(other, get(assessments), null).andExpect(status().isNotFound());
        request(other, delete(assessments + "/" + evaluation), null).andExpect(status().isNotFound());
        request(other, post("/api/courses"), Map.of("name", "Course", "degreeId", degree, "termId", term))
                .andExpect(status().isNotFound());
        String second = create("/api/courses", Map.of("name", "Algorithms", "degreeId", degree, "termId", term));
        request(owner, delete("/api/courses/" + second + "/categories/" + category), null).andExpect(status().isNotFound());
        request(owner, get(assessments + "/" + evaluation), null).andExpect(status().isOk());
    }

    @Test
    void archivesCoursesAndKeepsEveryNestedResourceReadOnly() throws Exception {
        String categories = "/api/courses/" + course + "/categories";
        String category = create(categories, Map.of("name", "Project", "weight", 100));
        String evaluations = categories + "/" + category + "/evaluations";
        var input = Map.of("title", "Milestone", "dueDate", "2020-01-31", "totalPoints", 15);
        String evaluation = create(evaluations, input);
        request(owner, post("/api/terms/" + term + "/archive"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.archived").value(true));
        request(owner, post("/api/terms/" + term + "/archive"), null).andExpect(status().isOk());
        request(owner, get("/api/courses").param("termId", term).param("degreeId", degree), null)
                .andExpect(jsonPath("$[0].id").value(course));
        request(owner, delete("/api/terms/" + term), null).andExpect(status().isConflict());
        request(owner, delete("/api/courses/" + course), null).andExpect(status().isConflict());
        request(owner, delete(categories + "/" + category), null).andExpect(status().isConflict());
        request(owner, put(evaluations + "/" + evaluation), input).andExpect(status().isConflict());
        request(owner, get(evaluations + "/" + evaluation), null).andExpect(status().isOk());
        String next = create("/api/terms", Map.of("name", "Next", "startDate", "2021-01-01",
                "endDate", LocalDate.now().plusYears(1).toString()));
        request(owner, post("/api/terms/" + next + "/archive"), null).andExpect(status().isConflict());
    }

    @Test
    void deletesDegreesAndTheirActiveAndArchivedCoursesWithoutDeletingTermsOrOtherCourses() throws Exception {
        String archivedCategories = "/api/courses/" + course + "/categories";
        String archivedCategory = create(archivedCategories, Map.of("name", "Project", "weight", 100));
        String archivedEvaluation = create(archivedCategories + "/" + archivedCategory + "/evaluations",
                Map.of("title", "Milestone", "dueDate", "2020-02-01", "totalPoints", 15, "earnedPoints", 12));
        String task = create("/api/terms/" + term + "/tasks", Map.of("title", "Reading", "dueDate", "2020-02-01"));
        request(owner, post("/api/terms/" + term + "/archive"), null).andExpect(status().isOk());
        String activeTerm = create("/api/terms", Map.of("name", "Next", "startDate", "2021-01-01",
                "endDate", LocalDate.now().plusYears(1).toString()));
        String activeCourse = create("/api/courses", Map.of("name", "Networks", "degreeId", degree, "termId", activeTerm));
        String otherDegree = create("/api/degrees", Map.of("name", "Design", "institution", "University"));
        String unrelatedCourse = create("/api/courses", Map.of("name", "Design", "degreeId", otherDegree, "termId", activeTerm));

        String degreeUrl = "/api/degrees/" + degree;
        request(other, delete(degreeUrl), null).andExpect(status().isNotFound());
        request(owner, delete(degreeUrl), null).andExpect(status().isNoContent());
        request(owner, get(degreeUrl), null).andExpect(status().isNotFound());
        request(owner, get("/api/courses/" + activeCourse), null).andExpect(status().isNotFound());
        request(owner, get("/api/courses/" + course), null).andExpect(status().isNotFound());
        request(owner, get("/api/courses/" + unrelatedCourse), null).andExpect(status().isOk());
        request(owner, get("/api/terms/" + term + "/tasks"), null).andExpect(jsonPath("$[0].id").value(task));
        request(owner, get("/api/terms/" + activeTerm), null).andExpect(status().isOk());
        assertThat(db.sql("SELECT COUNT(*) FROM assessment_categories WHERE id = ?")
                .param(archivedCategory).query(Integer.class).single()).isZero();
        assertThat(db.sql("SELECT COUNT(*) FROM evaluations WHERE id = ?")
                .param(archivedEvaluation).query(Integer.class).single()).isZero();
    }

    @Test
    void deletesAnActiveCourseAndItsEvaluationsWithoutDeletingTheDegree() throws Exception {
        String courseUrl = "/api/courses/" + course;
        String category = create(courseUrl + "/categories", Map.of("name", "Lab", "weight", 100));
        create(courseUrl + "/categories/" + category + "/evaluations",
                Map.of("title", "Lab", "dueDate", "2020-02-01", "totalPoints", 10));
        request(other, delete(courseUrl), null).andExpect(status().isNotFound());
        request(owner, delete(courseUrl), null).andExpect(status().isNoContent());
        request(owner, get(courseUrl), null).andExpect(status().isNotFound());
        request(owner, get("/api/degrees/" + degree), null).andExpect(status().isOk());
        request(owner, get("/api/terms/" + term + "/evaluations"), null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void validatesTheStudyPlanCalendarAndEvaluationScores() throws Exception {
        request(owner, post("/api/degrees"), Map.of("name", "Degree", "institution", "Campus", "studyPlanUrl", "wrong"))
                .andExpect(status().isBadRequest());
        String categories = "/api/courses/" + course + "/categories";
        String category = create(categories, Map.of("name", "Lab", "weight", 50));
        String evaluations = categories + "/" + category + "/evaluations";
        request(owner, post(evaluations), Map.of("title", "Lab", "dueDate", "2020-08-01", "totalPoints", 10))
                .andExpect(status().isBadRequest());
        request(owner, post(evaluations), Map.of("title", "Lab", "dueDate", "2020-02-01", "totalPoints", 10, "earnedPoints", 11))
                .andExpect(status().isBadRequest());
        create(evaluations, Map.of("title", "Lab", "dueDate", "2020-02-01", "totalPoints", 10));
        request(owner, put("/api/terms/" + term), Map.of("name", "Trimester", "startDate", "2020-03-01", "endDate", "2020-05-31"))
                .andExpect(status().isConflict());
        request(owner, delete(categories + "/" + category), null).andExpect(status().isNoContent());
        request(owner, get("/api/terms/" + term + "/evaluations"), null).andExpect(jsonPath("$.length()").value(0));
    }

    private String createStudent() {
        String id = UUID.randomUUID().toString();
        db.sql("""
                INSERT INTO students (id, full_name, student_number, email, password_hash, default_passing_grade)
                VALUES (?, ?, ?, ?, ?, ?)
                """).params(id, "Test Student", id, id + "@example.test", "!", 75).update();
        return id;
    }

    private String create(String path, Object body) throws Exception {
        var response = request(owner, post(path), body).andExpect(status().isCreated()).andReturn().getResponse();
        JsonNode resource = json.readTree(response.getContentAsByteArray());
        return resource.required("id").asText();
    }

    private ResultActions request(String subject, MockHttpServletRequestBuilder builder, Object body) throws Exception {
        builder.with(jwt().jwt(token -> token.subject(subject)));
        if (body != null) {
            builder.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body));
        }
        return mvc.perform(builder);
    }
}
