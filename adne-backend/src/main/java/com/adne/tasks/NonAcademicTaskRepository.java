package com.adne.tasks;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface NonAcademicTaskRepository extends JpaRepository<NonAcademicTask, String> {
    List<NonAcademicTask> findByStudentIdOrderByTaskDateAscIdAsc(String studentId);
    Optional<NonAcademicTask> findByIdAndStudentId(String id, String studentId);
}
