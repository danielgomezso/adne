package com.adne.documents;

import com.adne.account.AccountAccess;
import java.time.Clock;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class DocumentService {
    private final DocumentRepository documents;
    private final AccountAccess accounts;
    private final Clock clock;

    DocumentService(DocumentRepository documents, AccountAccess accounts, Clock clock) {
        this.documents = documents;
        this.accounts = accounts;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<DocumentModels.Entry> list(String studentId) {
        accounts.require(studentId);
        return documents.findByStudentIdOrderByUpdatedAtDescIdAsc(studentId).stream()
                .map(ImportantDocument::toEntry).toList();
    }

    @Transactional(readOnly = true)
    public DocumentModels.Entry get(String studentId, String id) {
        accounts.require(studentId);
        return requireDocument(studentId, id).toEntry();
    }

    @Transactional
    public DocumentModels.Entry create(String studentId, DocumentModels.Input input) {
        accounts.lockForWrite(studentId);
        return documents.save(new ImportantDocument(studentId, input, clock.instant())).toEntry();
    }

    @Transactional
    public DocumentModels.Entry update(String studentId, String id, DocumentModels.Input input) {
        accounts.lockForWrite(studentId);
        ImportantDocument document = requireDocument(studentId, id);
        document.update(input, clock.instant());
        return document.toEntry();
    }

    @Transactional
    public void delete(String studentId, String id) {
        accounts.lockForWrite(studentId);
        documents.delete(requireDocument(studentId, id));
    }

    private ImportantDocument requireDocument(String studentId, String id) {
        return documents.findByIdAndStudentId(id, studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found."));
    }
}
