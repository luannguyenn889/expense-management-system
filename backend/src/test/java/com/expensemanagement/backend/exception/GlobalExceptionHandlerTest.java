package com.expensemanagement.backend.exception;

import com.expensemanagement.backend.DTO.response.ApiResponse;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.format.DateTimeParseException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void handleTypeMismatch_returnsFriendlyBadRequestWithoutTechnicalDetails() {
        var response = handler.handleTypeMismatch(mock(MethodArgumentTypeMismatchException.class));

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getCode()).isEqualTo(400);
        assertThat(response.getBody().getMessage()).isEqualTo(
                "Tham số không hợp lệ. Vui lòng kiểm tra lại dữ liệu đã nhập."
        );
    }

    @Test
    void handleDateTimeParse_returnsFriendlyBadRequestWithoutTechnicalDetails() {
        var exception = new DateTimeParseException("invalid date", "ngay-khong-hop-le", 0);

        var response = handler.handleDateTimeParse(exception);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        ApiResponse<Void> body = response.getBody();
        assertThat(body).isNotNull();
        assertThat(body.getCode()).isEqualTo(400);
        assertThat(body.getMessage()).isEqualTo(
                "Định dạng ngày hoặc thời gian không hợp lệ. Vui lòng nhập lại."
        );
        assertThat(body.getMessage()).doesNotContain("invalid date");
    }
}
