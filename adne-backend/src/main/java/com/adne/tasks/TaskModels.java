package com.adne.tasks;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;

final class TaskModels {
    private TaskModels() {}

    record Input(@NotBlank @Size(max = 160) String title, @Size(max = 2000) String description,
                 @NotNull LocalDate taskDate) {}

    record Entry(String id, String title, String description, LocalDate taskDate,
                 Instant createdAt, Instant updatedAt) {}
}
