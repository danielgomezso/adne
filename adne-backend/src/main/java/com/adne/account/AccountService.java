package com.adne.account;

import com.adne.security.TokenService;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
class AccountService {
    private static final Duration SESSION_LIFETIME = Duration.ofHours(1);
    private final StudentRepository students;
    private final AccountAccess access;
    private final PasswordEncoder passwords;
    private final TokenService tokens;
    private final DemoSessions demos;
    private final JdbcTemplate jdbc;
    private final Clock clock;
    private final String dummyHash;

    AccountService(StudentRepository students, AccountAccess access, PasswordEncoder passwords, TokenService tokens,
                   DemoSessions demos, JdbcTemplate jdbc, Clock clock) {
        this.students = students;
        this.access = access;
        this.passwords = passwords;
        this.tokens = tokens;
        this.demos = demos;
        this.jdbc = jdbc;
        this.clock = clock;
        dummyHash = passwords.encode(UUID.randomUUID().toString());
    }

    @Transactional
    public TokenService.Session register(AccountRequests.Register request) {
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña supera el máximo de 72 bytes.");
        }
        Student student = new Student(request.fullName(), request.studentNumber(), request.email(),
                passwords.encode(request.password()), request.defaultPassingGrade());
        students.saveAndFlush(student);
        return startSession(student);
    }

    @Transactional
    public TokenService.Session login(AccountRequests.Login request) {
        String identifier = request.identifier().strip();
        var account = identifier.contains("@")
                ? students.findByEmail(AccountRequests.normalizeEmail(identifier))
                : students.findByStudentNumber(AccountRequests.normalizeNumber(identifier));
        var student = account.filter(s -> !s.isDemoSession());
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72
                || !passwords.matches(request.password(), student.map(Student::passwordHash).orElse(dummyHash))
                || student.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "El carné, correo o contraseña es incorrecto.");
        }
        return startSession(student.get());
    }

    private TokenService.Session startSession(Student student) {
        Instant now = clock.instant();
        Instant expiresAt = now.plus(SESSION_LIFETIME);
        Student owner = student.isDemoTemplate() ? demos.open(student, expiresAt) : student;
        return tokens.issue(owner.profile(), now, expiresAt);
    }

    @Transactional(readOnly = true)
    public Profile profile(String subject) {
        return access.require(subject).profile();
    }

    @Transactional
    public Profile update(String subject, AccountRequests.ProfileUpdate request) {
        Student student = access.lockForWrite(subject);
        student.update(request);
        students.flush();
        return student.profile();
    }

    @Transactional
    public void reset(String subject, AccountRequests.Reset request) {
        if (!Boolean.TRUE.equals(request.confirmed())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confirma el reinicio de los datos académicos.");
        }
        Student student = access.lockForWrite(subject);
        jdbc.update("delete from academic_terms where student_id = ?", subject);
        jdbc.update("delete from degrees where student_id = ?", subject);
        jdbc.update("delete from important_documents where student_id = ?", subject);
        student.resetPreferences();
    }
}
