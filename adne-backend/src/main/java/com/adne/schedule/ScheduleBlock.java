package com.adne.schedule;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "schedule_blocks")
class ScheduleBlock {
    @Id
    @Column(length = 36)
    private String id;
    @Column(name = "student_id", nullable = false, length = 36)
    private String studentId;
    @Column(name = "group_id", nullable = false, length = 36)
    private String groupId;
    @Column(name = "course_name", nullable = false, length = 160)
    private String courseName;
    @Column(name = "course_code", length = 40)
    private String courseCode;
    @Column(length = 80)
    private String classroom;
    @Column(name = "day_of_week", nullable = false)
    private int dayOfWeek;
    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;
    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;
    @Column(name = "color_hex", nullable = false, length = 7)
    private String colorHex;

    protected ScheduleBlock() {}

    ScheduleBlock(String studentId, ScheduleModels.Entry entry, int dayOfWeek) {
        id = UUID.randomUUID().toString();
        this.studentId = studentId;
        groupId = entry.id();
        courseName = entry.courseName();
        courseCode = entry.courseCode();
        classroom = entry.classroom();
        this.dayOfWeek = dayOfWeek;
        startTime = entry.startTime();
        endTime = entry.endTime();
        colorHex = entry.colorHex();
    }

    String groupId() { return groupId; }
    int dayOfWeek() { return dayOfWeek; }

    ScheduleModels.Entry toEntry(List<Integer> days) {
        return new ScheduleModels.Entry(groupId, courseName, courseCode, classroom, days, startTime, endTime, colorHex);
    }
}
