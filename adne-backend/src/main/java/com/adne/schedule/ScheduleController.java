package com.adne.schedule;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import static com.adne.schedule.ScheduleModels.Entry;
import static com.adne.schedule.ScheduleModels.Input;

@RestController
@RequestMapping("/api/schedule")
class ScheduleController {
    private final ScheduleService schedules;

    ScheduleController(ScheduleService schedules) {
        this.schedules = schedules;
    }

    @GetMapping
    List<Entry> list(@AuthenticationPrincipal Jwt jwt) {
        return schedules.list(jwt.getSubject());
    }

    @GetMapping("/{id}")
    Entry get(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return schedules.get(jwt.getSubject(), id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Entry create(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) UUID id,
                 @Valid @RequestBody Input input) {
        return schedules.create(jwt.getSubject(), id, input);
    }

    @PutMapping("/{id}")
    Entry update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id, @Valid @RequestBody Input input) {
        return schedules.update(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        schedules.delete(jwt.getSubject(), id);
    }
}
