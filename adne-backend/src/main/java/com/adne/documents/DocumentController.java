package com.adne.documents;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/documents")
class DocumentController {
    private final DocumentService documents;

    DocumentController(DocumentService documents) {
        this.documents = documents;
    }

    @GetMapping
    List<DocumentModels.Entry> list(@AuthenticationPrincipal Jwt jwt) {
        return documents.list(jwt.getSubject());
    }

    @GetMapping("/{id}")
    DocumentModels.Entry get(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return documents.get(jwt.getSubject(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    DocumentModels.Entry create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DocumentModels.Input input) {
        return documents.create(jwt.getSubject(), input);
    }

    @PutMapping("/{id}")
    DocumentModels.Entry update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                                @Valid @RequestBody DocumentModels.Input input) {
        return documents.update(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        documents.delete(jwt.getSubject(), id);
    }
}
