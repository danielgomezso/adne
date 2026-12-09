package com.adne.tasks;

import com.adne.account.AccountAccess;
import java.time.Clock;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class NonAcademicTaskService {
    private final NonAcademicTaskRepository tasks;
    private final AccountAccess accounts;
    private final Clock clock;

    NonAcademicTaskService(NonAcademicTaskRepository tasks, AccountAccess accounts, Clock clock) {
        this.tasks = tasks;
        this.accounts = accounts;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<TaskModels.Entry> list(String studentId) {
        accounts.require(studentId);
        return tasks.findByStudentIdOrderByTaskDateAscIdAsc(studentId).stream()
                .map(NonAcademicTask::toEntry).toList();
    }

    @Transactional(readOnly = true)
    public TaskModels.Entry get(String studentId, String id) {
        accounts.require(studentId);
        return requireTask(studentId, id).toEntry();
    }

    @Transactional
    public TaskModels.Entry create(String studentId, TaskModels.Input input) {
        accounts.lockForWrite(studentId);
        validateDate(input);
        return tasks.save(new NonAcademicTask(studentId, input, clock.instant())).toEntry();
    }

    @Transactional
    public TaskModels.Entry update(String studentId, String id, TaskModels.Input input) {
        accounts.lockForWrite(studentId);
        NonAcademicTask task = requireTask(studentId, id);
        validateDate(input);
        task.update(input, clock.instant());
        return task.toEntry();
    }

    @Transactional
    public void delete(String studentId, String id) {
        accounts.lockForWrite(studentId);
        tasks.delete(requireTask(studentId, id));
    }

    private static void validateDate(TaskModels.Input input) {
        int year = input.taskDate().getYear();
        if (year < 1 || year > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid task date.");
        }
    }

    private NonAcademicTask requireTask(String studentId, String id) {
        return tasks.findByIdAndStudentId(id, studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found."));
    }
}
