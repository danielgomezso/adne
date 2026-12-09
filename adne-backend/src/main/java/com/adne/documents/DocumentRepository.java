package com.adne.documents;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface DocumentRepository extends JpaRepository<ImportantDocument, String> {
    List<ImportantDocument> findByStudentIdOrderByUpdatedAtDescIdAsc(String studentId);
    Optional<ImportantDocument> findByIdAndStudentId(String id, String studentId);
}
