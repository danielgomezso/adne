package com.adne.academic;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.adne.academic.AcademicModels.*;
import static com.adne.academic.AcademicRules.*;

@Service
class CoursePlanService {
    private final CourseService courses;
    private final AssessmentService assessments;

    CoursePlanService(CourseService courses, AssessmentService assessments) {
        this.courses = courses;
        this.assessments = assessments;
    }

    @Transactional
    Course save(String owner, String id, CoursePlanInput input) {
        Course course = id == null ? courses.create(owner, input.course()) : courses.update(owner, id, input.course());
        String courseId = course.id();
        var existing = assessments.categories(owner, courseId).stream()
                .collect(Collectors.toMap(Category::id, Function.identity()));
        var changedIds = new HashSet<String>();

        for (String removedId : input.removedCategoryIds()) {
            requireCategory(existing.containsKey(removedId), changedIds.add(removedId));
            if (!assessments.evaluations(owner, courseId, removedId).isEmpty()) {
                throw conflict("El rubro tiene evaluaciones registradas. Elimínalas antes de retirar el rubro.");
            }
            assessments.deleteCategory(owner, courseId, removedId);
        }
        for (CategoryDraft draft : input.categories()) {
            if (draft.id() != null) {
                requireCategory(existing.containsKey(draft.id()), changedIds.add(draft.id()));
            }
        }

        var ordered = input.categories().stream().sorted(Comparator.comparing(draft -> draft.id() == null
                ? draft.category().weight()
                : draft.category().weight().subtract(existing.get(draft.id()).weight()))).toList();
        for (CategoryDraft draft : ordered) {
            if (draft.id() == null) {
                assessments.createCategory(owner, courseId, draft.category());
            } else {
                assessments.updateCategory(owner, courseId, draft.id(), draft.category());
            }
        }
        return courses.course(owner, courseId);
    }

    private static void requireCategory(boolean exists, boolean unique) {
        if (!exists) throw conflict("Los rubros del curso cambiaron. Vuelve a cargar el curso.");
        if (!unique) throw invalid("Cada rubro solo puede aparecer una vez en el plan del curso.");
    }
}
