package com.adne.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "students")
public class Student {
    @Id
    @Column(length = 36)
    private String id;
    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;
    @Column(name = "student_number", nullable = false, length = 40)
    private String studentNumber;
    @Column(nullable = false, length = 254)
    private String email;
    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;
    @Column(name = "national_id", length = 40)
    private String nationalId;
    @Column(name = "default_passing_grade", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultPassingGrade;
    @Column(name = "is_demo", nullable = false)
    private boolean demo;
    @Column(name = "demo_expires_at")
    private LocalDateTime demoExpiresAt;

    protected Student() {}

    Student(String fullName, String studentNumber, String email, String passwordHash, BigDecimal defaultPassingGrade) {
        this.id = UUID.randomUUID().toString();
        this.fullName = fullName;
        this.studentNumber = studentNumber;
        this.email = email;
        this.passwordHash = passwordHash;
        this.defaultPassingGrade = defaultPassingGrade;
    }

    static Student demoSession(Student template, LocalDateTime expiresAt) {
        String suffix = UUID.randomUUID().toString().replace("-", "");
        Student student = new Student(template.fullName, "DEMO-" + suffix.toUpperCase(java.util.Locale.ROOT),
                suffix + "@session.adne.invalid", "!", template.defaultPassingGrade);
        student.demo = true;
        student.demoExpiresAt = expiresAt;
        return student;
    }

    void update(AccountRequests.ProfileUpdate update) {
        fullName = update.fullName();
        studentNumber = update.studentNumber();
        email = update.email();
        nationalId = update.nationalId();
        defaultPassingGrade = update.defaultPassingGrade();
    }

    void resetPreferences() {
        nationalId = null;
        defaultPassingGrade = BigDecimal.valueOf(70);
    }

    public String id() { return id; }
    String passwordHash() { return passwordHash; }
    boolean isDemoTemplate() { return demo && demoExpiresAt == null; }
    boolean isDemoSession() { return demoExpiresAt != null; }

    Profile profile() {
        return new Profile(id, fullName, studentNumber, email, nationalId, defaultPassingGrade, demo);
    }
}
