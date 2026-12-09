package com.adne.account;

import java.sql.Date;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class DemoSessions {
    private final StudentRepository students;
    private final JdbcTemplate jdbc;
    private final Clock clock;

    DemoSessions(StudentRepository students, JdbcTemplate jdbc, Clock clock) {
        this.students = students;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional
    public Student open(Student template, Instant expiresAt) {
        Student session = students.saveAndFlush(Student.demoSession(template, LocalDateTime.ofInstant(expiresAt, ZoneOffset.UTC)));
        String owner = template.id();
        Map<String, String> owners = Map.of(owner, session.id());
        copySchedule(owner, session.id());
        copy("important_documents", "student_id, title, document_type, content",
                "student_id = ?", owner, Map.of("student_id", owners), 0);
        Date start = jdbc.queryForObject("select min(start_date) from academic_terms where student_id = ? and archived = false",
                Date.class, owner);
        long days = start == null ? 0 : ChronoUnit.DAYS.between(start.toLocalDate().plusWeeks(6), LocalDate.now(clock));

        copy("non_academic_tasks", "student_id, title, description, task_date",
                "student_id = ?", owner, Map.of("student_id", owners), days);
        var degrees = copy("degrees", "student_id, name, institution, notes, study_plan_url",
                "student_id = ?", owner, Map.of("student_id", owners), days);
        var terms = copy("academic_terms", "student_id, name, start_date, end_date, archived",
                "student_id = ?", owner, Map.of("student_id", owners), days);
        copy("calendar_tasks", "term_id, title, due_date",
                "term_id in (select id from academic_terms where student_id = ?)",
                owner, Map.of("term_id", terms), days);
        var courses = copy("courses", "student_id, degree_id, term_id, name, code, passing_grade", "student_id = ?",
                owner, Map.of("student_id", owners, "degree_id", degrees, "term_id", terms), days);
        var categories = copy("assessment_categories", "course_id, name, weight, expected_count",
                "course_id in (select id from courses where student_id = ?)", owner, Map.of("course_id", courses), days);
        copy("evaluations", "category_id, title, due_date, total_points, earned_points, notes",
                "category_id in (select c.id from assessment_categories c join courses k on k.id = c.course_id where k.student_id = ?)",
                owner, Map.of("category_id", categories), days);
        return session;
    }

    private void copySchedule(String owner, String session) {
        Map<String, String> groups = new HashMap<>();
        var blocks = jdbc.queryForList("""
                select group_id, course_name, course_code, classroom, day_of_week, start_time, end_time, color_hex
                from schedule_blocks where student_id = ?
                """, owner);
        List<Object[]> batch = blocks.stream().map(block -> new Object[] {
                UUID.randomUUID().toString(), session,
                groups.computeIfAbsent((String) block.get("group_id"), key -> UUID.randomUUID().toString()),
                block.get("course_name"), block.get("course_code"), block.get("classroom"), block.get("day_of_week"),
                block.get("start_time"), block.get("end_time"), block.get("color_hex")
        }).toList();
        jdbc.batchUpdate("""
                insert into schedule_blocks
                (id, student_id, group_id, course_name, course_code, classroom, day_of_week, start_time, end_time, color_hex)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, batch);
    }

    private Map<String, String> copy(String table, String attributes, String ownerFilter, String owner,
                                     Map<String, Map<String, String>> parentIds, long days) {
        String columns = "id, " + attributes;
        List<String> names = List.of(columns.split(", "));
        List<Map<String, Object>> source = jdbc.queryForList("select " + columns + " from " + table + " where " + ownerFilter, owner);
        Map<String, String> newIds = new HashMap<>();
        List<Object[]> batch = new ArrayList<>();
        for (Map<String, Object> row : source) {
            String newId = UUID.randomUUID().toString();
            newIds.put((String) row.get("id"), newId);
            row.put("id", newId);
            parentIds.forEach((column, mapping) -> row.put(column, mapping.get(row.get(column))));
            Object[] values = names.stream().map(row::get)
                    .map(value -> value instanceof Date date ? Date.valueOf(date.toLocalDate().plusDays(days)) : value)
                    .toArray();
            batch.add(values);
        }
        if (!batch.isEmpty()) {
            String parameters = String.join(", ", java.util.Collections.nCopies(names.size(), "?"));
            jdbc.batchUpdate("insert into " + table + " (" + columns + ") values (" + parameters + ")", batch);
        }
        return newIds;
    }

    @Scheduled(fixedDelayString = "PT15M")
    @Transactional
    public void purgeExpired() {
        students.deleteExpiredDemoSessions(LocalDateTime.now(clock));
    }
}
