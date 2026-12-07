package com.adne.health;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import javax.sql.DataSource;
import java.sql.SQLException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class HealthControllerTest {
    @Test
    void reportsAnAvailableDatabase() {
        var database = new DriverManagerDataSource("jdbc:h2:mem:health");
        var response = new HealthController(JdbcClient.create(database)).check();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).isEqualTo(new HealthController.Health("UP"));
    }

    @Test
    void reportsAnUnavailableDatabaseWithoutLeakingConnectionDetails() throws SQLException {
        DataSource database = mock(DataSource.class);
        when(database.getConnection()).thenThrow(new SQLException("internal connection details"));
        var response = new HealthController(JdbcClient.create(database)).check();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getBody()).isEqualTo(new HealthController.Health("DOWN"));
    }
}
