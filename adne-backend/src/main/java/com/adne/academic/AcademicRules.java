package com.adne.academic;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

final class AcademicRules {
    private AcademicRules() {}

    static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "El recurso académico no existe.");
    }

    static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    static String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }
}
