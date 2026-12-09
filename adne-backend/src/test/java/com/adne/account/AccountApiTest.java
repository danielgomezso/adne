package com.adne.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AccountApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired DemoSessions demos;

    @Test
    void registrationAcceptsEitherLoginIdentifierAndAppliesDefaults() throws Exception {
        String number = "A-" + UUID.randomUUID().toString().substring(0, 12);
        String email = number.toLowerCase(java.util.Locale.ROOT) + "@example.test";
        var registration = Map.of("fullName", "Andrea Cruz", "email", email, "studentNumber", number,
                "password", "PrivateExample01!");
        var session = json(postJson("/api/auth/register", registration)
                .andExpect(status().isCreated()).andExpect(jsonPath("$.profile.defaultPassingGrade").value(70))
                .andExpect(jsonPath("$.profile.passwordHash").doesNotExist()));
        String token = session.path("accessToken").asText();
        for (String identifier : new String[]{email.toUpperCase(java.util.Locale.ROOT), number.toLowerCase(java.util.Locale.ROOT)}) {
            login(identifier, "PrivateExample01!").andExpect(status().isOk())
                    .andExpect(jsonPath("$.profile.id").value(session.at("/profile/id").asText()));
        }
        postJson("/api/auth/register", registration).andExpect(status().isConflict());
        login(email, "wrong-password").andExpect(status().isUnauthorized());
        mvc.perform(put("/api/profile").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(
                                Map.of("fullName", "Andrea López", "email", email, "studentNumber", number,
                                        "nationalId", "TEST-01", "defaultPassingGrade", 85))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nationalId").value("TEST-01"));
        reset(token, true).andExpect(status().isNoContent());
        mvc.perform(get("/api/profile").header("Authorization", "Bearer " + token)).andExpect(status().isOk())
                .andExpect(jsonPath("$.nationalId").isEmpty()).andExpect(jsonPath("$.defaultPassingGrade").value(70));
    }

    @Test
    void validationRejectsBadFieldsAndDuplicateNormalizedIdentity() throws Exception {
        postJson("/api/auth/register", Map.of("fullName", " ", "email", "invalid", "studentNumber", "bad@number",
                        "password", "abc", "defaultPassingGrade", 101))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.fullName").exists())
                .andExpect(jsonPath("$.fields.defaultPassingGrade").exists()).andExpect(jsonPath("$.fields.studentNumber").exists());
        postJson("/api/auth/register", Map.of("fullName", "Otra persona", "email", " DEMO@ADNE.EXAMPLE ",
                        "studentNumber", "DEMO-002", "password", "SomePass1234"))
                .andExpect(status().isConflict());
    }

    @Test
    void demoCopiesHaveIndependentGradesAndExpireWithoutChangingTheSeed() throws Exception {
        JsonNode first = json(login("DEMO-001", "AdneDemo2026!").andExpect(status().isOk()));
        JsonNode second = json(login("demo@adne.example", "AdneDemo2026!").andExpect(status().isOk()));
        String firstId = first.at("/profile/id").asText();
        String secondId = second.at("/profile/id").asText();
        String token = first.path("accessToken").asText();
        String templateId = "00000000-0000-4000-8000-000000000001";
        assertThat(firstId).isNotEqualTo(secondId).isNotEqualTo(templateId);
        int seeded = evaluationCount(templateId);
        assertThat(seeded).isPositive();
        assertThat(evaluationCount(firstId)).isEqualTo(seeded);
        JsonNode schedule = json(mvc.perform(get("/api/schedule").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].daysOfWeek.length()").value(2)));
        mvc.perform(delete("/api/schedule/" + schedule.get(0).path("id").asText()).header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/schedule").header("Authorization", "Bearer " + second.path("accessToken").asText()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        reset(token, false).andExpect(status().isBadRequest());
        assertThat(evaluationCount(firstId)).isEqualTo(seeded);
        reset(token, true).andExpect(status().isNoContent());
        assertThat(evaluationCount(firstId)).isZero();
        assertThat(evaluationCount(secondId)).isEqualTo(seeded);
        login(first.at("/profile/email").asText(), "AdneDemo2026!").andExpect(status().isUnauthorized());
        jdbc.update("update students set demo_expires_at = ? where id = ?", LocalDateTime.of(2000, 1, 1, 0, 0), secondId);
        demos.purgeExpired();
        assertThat(evaluationCount(secondId)).isZero();
        assertThat(evaluationCount(templateId)).isEqualTo(seeded);
    }

    @Test
    void profileNeedsBearerAuthenticationAndPreflightIsOriginScoped() throws Exception {
        mvc.perform(get("/api/profile")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/profile").header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        mvc.perform(options("/api/profile").header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "PUT").header("Access-Control-Request-Headers", "authorization"))
                .andExpect(status().isOk()).andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:4200"));
        mvc.perform(options("/api/profile").header("Origin", "https://unrelated.example")
                        .header("Access-Control-Request-Method", "PUT")).andExpect(status().isForbidden());
    }

    private int evaluationCount(String owner) {
        return jdbc.queryForObject("""
                select count(*) from evaluations e join assessment_categories a on a.id = e.category_id
                join courses c on c.id = a.course_id where c.student_id = ?
                """, Integer.class, owner);
    }

    private ResultActions reset(String token, boolean confirmed) throws Exception {
        return mvc.perform(post("/api/profile/reset").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(Map.of("confirmed", confirmed))));
    }

    private ResultActions login(String identifier, String password) throws Exception {
        return postJson("/api/auth/login", Map.of("identifier", identifier, "password", password));
    }

    private ResultActions postJson(String path, Object value) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(value)));
    }

    private JsonNode json(ResultActions response) throws Exception {
        return mapper.readTree(response.andReturn().getResponse().getContentAsByteArray());
    }
}
