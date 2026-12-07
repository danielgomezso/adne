package com.adne.account;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Locale;

public final class AccountRequests {
    private static final String STUDENT_NUMBER = "[A-Z0-9][A-Z0-9._-]{0,39}";
    private AccountRequests() {}

    public record Login(@NotBlank @Size(max = 254) String identifier,
                        @NotBlank @Size(max = 72) String password) {}

    public record Register(@NotBlank @Size(max = 160) String fullName,
                           @NotBlank @Pattern(regexp = STUDENT_NUMBER) String studentNumber,
                           @NotBlank @Email @Size(max = 254) String email,
                           @NotBlank @Size(min = 8, max = 72) String password,
                           @DecimalMin("0") @DecimalMax("100") @Digits(integer = 3, fraction = 2)
                           BigDecimal defaultPassingGrade) {
        public Register {
            fullName = trim(fullName);
            studentNumber = normalizeNumber(studentNumber);
            email = normalizeEmail(email);
            if (defaultPassingGrade == null) defaultPassingGrade = BigDecimal.valueOf(70);
        }
    }

    public record ProfileUpdate(@NotBlank @Size(max = 160) String fullName,
                                @NotBlank @Pattern(regexp = STUDENT_NUMBER) String studentNumber,
                                @NotBlank @Email @Size(max = 254) String email,
                                @Size(max = 40) String nationalId,
                                @NotNull @DecimalMin("0") @DecimalMax("100")
                                @Digits(integer = 3, fraction = 2) BigDecimal defaultPassingGrade) {
        public ProfileUpdate {
            fullName = trim(fullName);
            studentNumber = normalizeNumber(studentNumber);
            email = normalizeEmail(email);
            nationalId = nationalId == null || nationalId.isBlank() ? null : nationalId.strip();
        }
    }

    public record Reset(@NotNull Boolean confirmed) {}

    static String normalizeNumber(String value) {
        return value == null ? null : value.strip().toUpperCase(Locale.ROOT);
    }

    static String normalizeEmail(String value) {
        return value == null ? null : value.strip().toLowerCase(Locale.ROOT);
    }

    private static String trim(String value) {
        return value == null ? null : value.strip();
    }
}
