package com.adne.schedule;

import com.fasterxml.jackson.annotation.JsonFormat;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import java.util.List;

final class ScheduleModels {
    private ScheduleModels() {}

    record Input(
            @NotBlank @Size(max = 160) String courseName,
            @Size(max = 40) String courseCode,
            @Size(max = 80) String classroom,
            @NotNull @Size(min = 1, max = 6) List<@NotNull @Min(1) @Max(6) Integer> daysOfWeek,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime,
            @NotBlank @Pattern(regexp = "#[0-9a-fA-F]{6}") String colorHex) {}

    record Entry(String id, String courseName, String courseCode, String classroom, List<Integer> daysOfWeek,
                 @JsonFormat(pattern = "HH:mm") LocalTime startTime,
                 @JsonFormat(pattern = "HH:mm") LocalTime endTime, String colorHex) {}
}
