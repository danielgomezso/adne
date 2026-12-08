package com.adne.academic;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import static com.adne.academic.AcademicModels.*;

@RestController
@RequestMapping("/api")
class AcademicCatalogController {
    private final AcademicCatalog catalog;

    AcademicCatalogController(AcademicCatalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/degrees")
    List<Degree> degrees(@AuthenticationPrincipal Jwt jwt) {
        return catalog.degrees(jwt.getSubject());
    }

    @PostMapping("/degrees")
    @ResponseStatus(HttpStatus.CREATED)
    Degree createDegree(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DegreeInput input) {
        return catalog.createDegree(jwt.getSubject(), input);
    }

    @GetMapping("/degrees/{id}")
    Degree degree(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return catalog.degree(jwt.getSubject(), id);
    }

    @PutMapping("/degrees/{id}")
    Degree updateDegree(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                        @Valid @RequestBody DegreeInput input) {
        return catalog.updateDegree(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/degrees/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteDegree(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        catalog.deleteDegree(jwt.getSubject(), id);
    }

    @GetMapping("/terms")
    List<Term> terms(@AuthenticationPrincipal Jwt jwt) {
        return catalog.terms(jwt.getSubject());
    }

    @PostMapping("/terms")
    @ResponseStatus(HttpStatus.CREATED)
    Term createTerm(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TermInput input) {
        return catalog.createTerm(jwt.getSubject(), input);
    }

    @GetMapping("/terms/{id}")
    Term term(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return catalog.term(jwt.getSubject(), id);
    }

    @PutMapping("/terms/{id}")
    Term updateTerm(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                    @Valid @RequestBody TermInput input) {
        return catalog.updateTerm(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/terms/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteTerm(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        catalog.deleteTerm(jwt.getSubject(), id);
    }

    @PostMapping("/terms/{id}/archive")
    Term archiveTerm(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return catalog.archiveTerm(jwt.getSubject(), id);
    }

    @GetMapping("/terms/{id}/evaluations")
    List<CalendarEntry> calendar(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return catalog.calendar(jwt.getSubject(), id);
    }

    @GetMapping("/terms/{id}/tasks")
    List<CalendarTask> calendarTasks(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return catalog.calendarTasks(jwt.getSubject(), id);
    }

    @PostMapping("/terms/{id}/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    CalendarTask createCalendarTask(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                                    @Valid @RequestBody CalendarTaskInput input) {
        return catalog.createCalendarTask(jwt.getSubject(), id, input);
    }
}
