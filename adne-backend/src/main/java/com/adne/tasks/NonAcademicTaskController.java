package com.adne.tasks;

import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/non-academic-tasks")
class NonAcademicTaskController {
    private final NonAcademicTaskService tasks;

    NonAcademicTaskController(NonAcademicTaskService tasks) {
        this.tasks = tasks;
    }

    @GetMapping
    List<TaskModels.Entry> list(@AuthenticationPrincipal Jwt jwt) {
        return tasks.list(jwt.getSubject());
    }

    @GetMapping("/{id}")
    TaskModels.Entry get(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return tasks.get(jwt.getSubject(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TaskModels.Entry create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TaskModels.Input input) {
        return tasks.create(jwt.getSubject(), input);
    }

    @PutMapping("/{id}")
    TaskModels.Entry update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                                @Valid @RequestBody TaskModels.Input input) {
        return tasks.update(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        tasks.delete(jwt.getSubject(), id);
    }
}
