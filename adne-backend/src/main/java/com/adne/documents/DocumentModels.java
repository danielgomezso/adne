package com.adne.documents;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;

final class DocumentModels {
    private DocumentModels() {}

    enum Type { WEB_LINK, NOTE, STUDY_PLAN, PROCEDURE, OTHER }

    record Input(@NotBlank @Size(max = 160) String title, @NotNull Type documentType,
                 @NotBlank @Size(max = 10000) String content) {}

    record Entry(String id, String title, Type documentType, String content, Instant createdAt, Instant updatedAt) {}
}
