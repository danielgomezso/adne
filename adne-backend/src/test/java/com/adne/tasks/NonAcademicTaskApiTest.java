package com.adne.tasks;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NonAcademicTaskApiTest {
    private static final String PATH = "/api/non-academic-tasks";
    private static final String INPUT = """
            {"title": "  Renew bus pass  ", "description": "Bring ID.\\nCheck the deadline.", "taskDate": "2031-07-14"}
            """;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcClient db;

    @Test
    void validatesAndScopesEveryOperationToTheJwtSubject() throws Exception {
        String owner = createStudent();
        String other = createStudent();
        try {
            mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
            mvc.perform(post(PATH).with(jwt().jwt(token -> token.subject(owner)))
                    .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());

            mvc.perform(post(PATH).with(jwt().jwt(token -> token.subject(owner)))
                    .contentType(MediaType.APPLICATION_JSON).content(INPUT.replace("Renew bus pass", " ")))
                    .andExpect(status().isBadRequest());
            var created = mvc.perform(post(PATH).with(jwt().jwt(token -> token.subject(owner)))
                    .contentType(MediaType.APPLICATION_JSON).content(INPUT))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Renew bus pass"))
                    .andExpect(jsonPath("$.description").value("Bring ID.\nCheck the deadline."))
                    .andExpect(jsonPath("$.taskDate").value("2031-07-14"))
                    .andExpect(jsonPath("$.createdAt").isString()).andExpect(jsonPath("$.updatedAt").isString())
                    .andReturn().getResponse();
            String entry = PATH + "/" + json.readTree(created.getContentAsString()).get("id").asText();

            var ownerJwt = jwt().jwt(token -> token.subject(owner));
            var otherJwt = jwt().jwt(token -> token.subject(other));
            mvc.perform(get(PATH).with(ownerJwt)).andExpect(jsonPath("$.length()").value(1));
            mvc.perform(get(PATH).with(otherJwt)).andExpect(jsonPath("$.length()").value(0));
            mvc.perform(get(entry).with(otherJwt)).andExpect(status().isNotFound());
            mvc.perform(put(entry).with(otherJwt).contentType(MediaType.APPLICATION_JSON).content(INPUT))
                    .andExpect(status().isNotFound());
            mvc.perform(delete(entry).with(otherJwt)).andExpect(status().isNotFound());
            mvc.perform(get(entry).with(ownerJwt)).andExpect(status().isOk())
                    .andExpect(jsonPath("$.title").value("Renew bus pass"));
            mvc.perform(put(entry).with(ownerJwt).contentType(MediaType.APPLICATION_JSON)
                    .content(INPUT.replace("2031-07-14", "2031-07-15")))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.taskDate").value("2031-07-15"));
            mvc.perform(delete(entry).with(ownerJwt)).andExpect(status().isNoContent());
            mvc.perform(get(entry).with(ownerJwt)).andExpect(status().isNotFound());
        } finally {
            db.sql("delete from students where id in (?, ?)").params(owner, other).update();
        }
    }

    @Test
    void demoSessionsReceiveIndependentCopiesOfTheSeedTasks() throws Exception {
        String first = openDemo();
        String second = openDemo();
        var response = mvc.perform(get(PATH).header("Authorization", "Bearer " + first))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3)).andReturn().getResponse();
        String id = json.readTree(response.getContentAsString()).get(0).get("id").asText();
        mvc.perform(delete(PATH + "/" + id).header("Authorization", "Bearer " + first))
                .andExpect(status().isNoContent());
        mvc.perform(get(PATH).header("Authorization", "Bearer " + second))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3));
    }

    private String createStudent() {
        String id = UUID.randomUUID().toString();
        db.sql("insert into students (id, full_name, student_number, email, password_hash) values (?, ?, ?, ?, ?)")
                .params(id, "Task test student", id, id + "@test.invalid", "!").update();
        return id;
    }

    private String openDemo() throws Exception {
        var response = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"identifier": "DEMO-001", "password": "AdneDemo2026!"}
                        """)).andExpect(status().isOk()).andReturn().getResponse();
        return json.readTree(response.getContentAsString()).get("accessToken").asText();
    }
}
