package com.adne.documents;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "important_documents")
class ImportantDocument {
    @Id
    @Column(length = 36)
    private String id;
    @Column(name = "student_id", nullable = false, length = 36, updatable = false)
    private String studentId;
    @Column(nullable = false, length = 160)
    private String title;
    @Enumerated(EnumType.STRING)
    @Column(name = "document_type", nullable = false, length = 24)
    private DocumentModels.Type documentType;
    @Column(nullable = false, length = 10000)
    private String content;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ImportantDocument() {}

    ImportantDocument(String studentId, DocumentModels.Input input, Instant now) {
        id = UUID.randomUUID().toString();
        this.studentId = studentId;
        createdAt = now;
        update(input, now);
    }

    void update(DocumentModels.Input input, Instant now) {
        title = input.title().strip();
        documentType = input.documentType();
        content = input.content().strip();
        updatedAt = now;
    }

    DocumentModels.Entry toEntry() {
        return new DocumentModels.Entry(id, title, documentType, content, createdAt, updatedAt);
    }
}
