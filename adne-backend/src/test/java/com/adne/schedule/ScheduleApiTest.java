package com.adne.schedule;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ScheduleApiTest {
    private static final String PATH = "/api/schedule";
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcClient db;
    private String owner;
    private String other;

    @BeforeEach
    void createStudents() {
        owner = createStudent();
        other = createStudent();
    }

    @AfterEach
    void removeStudents() {
        db.sql("delete from students where id in (?, ?)").params(owner, other).update();
    }

    @Test
    void onlyTheOwnerCanReadOrChangeAMultiDayClass() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(post(PATH)).andExpect(status().isUnauthorized());
        var id = UUID.randomUUID().toString();
        var create = Map.of("courseName", "  Databases  ", "courseCode", "DB-201", "classroom", "Lab 02",
                "daysOfWeek", List.of(3, 1), "startTime", "09:00", "endTime", "10:50", "colorHex", "#1b245a");
        for (int attempt = 0; attempt < 2; attempt++) {
            request(owner, post(PATH).param("id", id), create).andExpect(status().isCreated())
                    .andExpect(jsonPath("$.id").value(id)).andExpect(jsonPath("$.colorHex").value("#1B245A"))
                    .andExpect(jsonPath("$.daysOfWeek[0]").value(1));
        }
        request(owner, get(PATH), null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].courseName").value("Databases")).andExpect(jsonPath("$[0].classroom").value("Lab 02"));
        request(other, get(PATH), null).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        String entryPath = PATH + "/" + id;
        request(owner, get(entryPath), null).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));
        request(other, get(entryPath), null).andExpect(status().isNotFound());
        request(other, put(entryPath), create).andExpect(status().isNotFound());
        request(other, delete(entryPath), null).andExpect(status().isNotFound());

        var update = Map.of("courseName", "Algorithms", "daysOfWeek", List.of(2, 6), "startTime", "08:00",
                "endTime", "08:50", "colorHex", "#AB3221");
        request(owner, put(entryPath), update).andExpect(status().isOk()).andExpect(jsonPath("$.courseCode").isEmpty())
                .andExpect(jsonPath("$.daysOfWeek[1]").value(6)).andExpect(jsonPath("$.startTime").value("08:00"));
        request(owner, get(PATH), null).andExpect(jsonPath("$[0].daysOfWeek.length()").value(2))
                .andExpect(jsonPath("$[0].daysOfWeek[0]").value(2));
        request(owner, delete(entryPath), null).andExpect(status().isNoContent());
        request(owner, get(PATH), null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void rejectsInvalidFieldsAndOverlapsForTheSameStudent() throws Exception {
        var lesson = Map.<String, Object>of("courseName", "Networks", "daysOfWeek", List.of(1, 3),
                "startTime", "09:00", "endTime", "10:50", "colorHex", "#01029A");
        request(owner, post(PATH), lesson).andExpect(status().isCreated());
        request(owner, post(PATH), lesson).andExpect(status().isConflict());
        request(other, post(PATH), lesson).andExpect(status().isCreated());

        var invalid = new HashMap<>(lesson);
        invalid.put("endTime", "08:50");
        request(owner, post(PATH), invalid).andExpect(status().isBadRequest());
        invalid.put("daysOfWeek", List.of(7));
        invalid.put("colorHex", "red");
        request(owner, post(PATH), invalid).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.colorHex").exists());
        request(owner, get(PATH), null).andExpect(jsonPath("$.length()").value(1));
    }

    private String createStudent() {
        String id = UUID.randomUUID().toString();
        db.sql("""
                insert into students (id, full_name, student_number, email, password_hash)
                values (?, ?, ?, ?, ?)
                """).params(id, "Test Student", id, id + "@example.test", "!").update();
        return id;
    }

    private ResultActions request(String student, MockHttpServletRequestBuilder request, Object body) throws Exception {
        if (body != null) request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsBytes(body));
        return mvc.perform(request.with(jwt().jwt(token -> token.subject(student))));
    }
}
