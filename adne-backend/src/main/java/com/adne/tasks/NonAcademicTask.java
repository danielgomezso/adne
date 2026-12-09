package com.adne.tasks;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "non_academic_tasks")
class NonAcademicTask {
    @Id
    @Column(length = 36)
    private String id;
    @Column(name = "student_id", nullable = false, length = 36, updatable = false)
    private String studentId;
    @Column(nullable = false, length = 160)
    private String title;
    @Column(length = 2000)
    private String description;
    @Column(name = "task_date", nullable = false)
    private LocalDate taskDate;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected NonAcademicTask() {}

    NonAcademicTask(String studentId, TaskModels.Input input, Instant now) {
        id = UUID.randomUUID().toString();
        this.studentId = studentId;
        createdAt = now;
        update(input, now);
    }

    void update(TaskModels.Input input, Instant now) {
        title = input.title().strip();
        String text = input.description();
        description = text == null || text.isBlank() ? null : text.strip();
        taskDate = input.taskDate();
        updatedAt = now;
    }

    TaskModels.Entry toEntry() {
        return new TaskModels.Entry(id, title, description, taskDate, createdAt, updatedAt);
    }
}
