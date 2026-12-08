package com.adne.academic;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import static com.adne.academic.AcademicModels.*;

@RestController
@RequestMapping("/api/courses")
class CourseController {
    private final CourseService courses;
    private final CoursePlanService plans;

    CourseController(CourseService courses, CoursePlanService plans) {
        this.courses = courses;
        this.plans = plans;
    }

    @GetMapping
    List<Course> courses(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) String degreeId,
                         @RequestParam(required = false) String termId) {
        return courses.courses(jwt.getSubject(), degreeId, termId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Course create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CourseInput input) {
        return courses.create(jwt.getSubject(), input);
    }

    @PostMapping("/plan")
    @ResponseStatus(HttpStatus.CREATED)
    Course createPlan(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CoursePlanInput input) {
        return plans.save(jwt.getSubject(), null, input);
    }

    @GetMapping("/{id}")
    Course course(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        return courses.course(jwt.getSubject(), id);
    }

    @PutMapping("/{id}")
    Course update(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                  @Valid @RequestBody CourseInput input) {
        return courses.update(jwt.getSubject(), id, input);
    }

    @PutMapping("/{id}/plan")
    Course updatePlan(@AuthenticationPrincipal Jwt jwt, @PathVariable String id,
                      @Valid @RequestBody CoursePlanInput input) {
        return plans.save(jwt.getSubject(), id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable String id) {
        courses.delete(jwt.getSubject(), id);
    }
}
