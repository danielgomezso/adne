package com.adne.academic;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

import static com.adne.academic.AcademicModels.*;

@RestController
@RequestMapping("/api/courses/{courseId}/categories")
class AssessmentController {
    private final AssessmentService assessments;

    AssessmentController(AssessmentService assessments) {
        this.assessments = assessments;
    }

    @GetMapping
    List<Category> categories(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId) {
        return assessments.categories(jwt.getSubject(), courseId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Category createCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                            @Valid @RequestBody CategoryInput input) {
        return assessments.createCategory(jwt.getSubject(), courseId, input);
    }

    @GetMapping("/{id}")
    Category category(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                      @PathVariable String id) {
        return assessments.category(jwt.getSubject(), courseId, id);
    }

    @PutMapping("/{id}")
    Category updateCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                            @PathVariable String id, @Valid @RequestBody CategoryInput input) {
        return assessments.updateCategory(jwt.getSubject(), courseId, id, input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteCategory(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                        @PathVariable String id) {
        assessments.deleteCategory(jwt.getSubject(), courseId, id);
    }

    @GetMapping("/{categoryId}/evaluations")
    List<Evaluation> evaluations(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                                 @PathVariable String categoryId) {
        return assessments.evaluations(jwt.getSubject(), courseId, categoryId);
    }

    @PostMapping("/{categoryId}/evaluations")
    @ResponseStatus(HttpStatus.CREATED)
    Evaluation createEvaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                                @PathVariable String categoryId, @Valid @RequestBody EvaluationInput input) {
        return assessments.createEvaluation(jwt.getSubject(), courseId, categoryId, input);
    }

    @GetMapping("/{categoryId}/evaluations/{id}")
    Evaluation evaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                          @PathVariable String categoryId, @PathVariable String id) {
        return assessments.evaluation(jwt.getSubject(), courseId, categoryId, id);
    }

    @PutMapping("/{categoryId}/evaluations/{id}")
    Evaluation updateEvaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                                @PathVariable String categoryId, @PathVariable String id,
                                @Valid @RequestBody EvaluationInput input) {
        return assessments.updateEvaluation(jwt.getSubject(), courseId, categoryId, id, input);
    }

    @DeleteMapping("/{categoryId}/evaluations/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteEvaluation(@AuthenticationPrincipal Jwt jwt, @PathVariable String courseId,
                          @PathVariable String categoryId, @PathVariable String id) {
        assessments.deleteEvaluation(jwt.getSubject(), courseId, categoryId, id);
    }
}
