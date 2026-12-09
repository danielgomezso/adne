package com.adne.academic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class AcademicModels {
    private AcademicModels() {}

    public record DegreeInput(
            @NotBlank @Size(max = 160) String name,
            @NotBlank @Size(max = 160) String institution,
            @Size(max = 2000) String notes,
            @Size(max = 2048) String studyPlanUrl) {}

    public record Degree(String id, String name, String institution, String notes, String studyPlanUrl) {}

    public record TermInput(
            @NotBlank @Size(max = 120) String name,
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate) {}

    public record Term(String id, String name, LocalDate startDate, LocalDate endDate, boolean archived) {}

    public record CourseInput(
            @NotBlank @Size(max = 160) String name,
            @Size(max = 40) String code,
            @NotBlank @Size(max = 36) String degreeId,
            @NotBlank @Size(max = 36) String termId,
            @DecimalMin("0") @DecimalMax("100") @Digits(integer = 3, fraction = 2) BigDecimal passingGrade) {}

    public record Course(String id, String degreeId, String termId, String name, String code,
                         BigDecimal passingGrade, BigDecimal configuredWeight) {}

    public record CategoryInput(
            @NotBlank @Size(max = 120) String name,
            @NotNull @DecimalMin(value = "0", inclusive = false) @DecimalMax("100")
            @Digits(integer = 3, fraction = 2) BigDecimal weight,
            @Positive Integer expectedCount) {}

    public record Category(String id, String courseId, String name, BigDecimal weight, Integer expectedCount) {}

    public record CategoryDraft(@Size(max = 36) String id, @NotNull @Valid CategoryInput category) {}

    public record CoursePlanInput(
            @NotNull @Valid CourseInput course,
            @NotNull List<@NotNull @Valid CategoryDraft> categories,
            @NotNull List<@NotBlank @Size(max = 36) String> removedCategoryIds) {}

    public record EvaluationInput(
            @NotBlank @Size(max = 160) String title,
            @NotNull LocalDate dueDate,
            @NotNull @DecimalMin(value = "0", inclusive = false) @Digits(integer = 8, fraction = 2)
            BigDecimal totalPoints,
            @DecimalMin("0") @Digits(integer = 8, fraction = 2) BigDecimal earnedPoints,
            @Size(max = 1000) String notes) {}

    public record Evaluation(String id, String categoryId, String title, LocalDate dueDate,
                             BigDecimal totalPoints, BigDecimal earnedPoints, String notes) {}

    public record CalendarEntry(String id, String courseId, String courseName, String categoryId,
                                String categoryName, String title, LocalDate dueDate,
                                BigDecimal totalPoints, BigDecimal earnedPoints, String notes) {}

    public record CalendarTaskInput(@NotBlank @Size(max = 160) String title, @NotNull LocalDate dueDate) {}

    public record CalendarTask(String id, String title, LocalDate dueDate) {}
}
