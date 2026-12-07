package com.adne.account;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountAccess {
    private final StudentRepository students;

    public AccountAccess(StudentRepository students) {
        this.students = students;
    }

    public Student require(String subject) {
        return students.findById(subject).orElseThrow(AccountAccess::missing);
    }

    public Student lockForWrite(String subject) {
        Student student = students.lockById(subject).orElseThrow(AccountAccess::missing);
        if (student.isDemoTemplate()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "La plantilla de demostración está protegida.");
        }
        return student;
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "La sesión ya no está disponible.");
    }
}
