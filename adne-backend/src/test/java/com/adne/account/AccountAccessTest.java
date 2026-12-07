package com.adne.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class AccountAccessTest {
    private final StudentRepository students = mock(StudentRepository.class);
    private final AccountAccess access = new AccountAccess(students);

    @Test
    void templateIsNeverWritable() {
        Student template = mock(Student.class);
        when(template.isDemoTemplate()).thenReturn(true);
        when(students.lockById("seed")).thenReturn(Optional.of(template));

        assertThatExceptionOfType(ResponseStatusException.class).isThrownBy(() -> access.lockForWrite("seed"))
                .satisfies(error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void removedSessionCannotWrite() {
        when(students.lockById("expired")).thenReturn(Optional.empty());

        assertThatExceptionOfType(ResponseStatusException.class).isThrownBy(() -> access.lockForWrite("expired"))
                .satisfies(error -> assertThat(error.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}
