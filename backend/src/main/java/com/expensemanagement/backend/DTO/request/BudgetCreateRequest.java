package com.expensemanagement.backend.DTO.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BudgetCreateRequest {

    @NotNull(message = "Danh mục không được để trống")
    private Long categoryId;

    @NotNull(message = "Hạn mức ngân sách không được để trống")
    @DecimalMin(value = "0.01", message = "Hạn mức ngân sách phải lớn hơn 0")
    @DecimalMax(value = "9999999999999.99", message = "Hạn mức ngân sách không được vượt quá 9.999.999.999.999 đ")
    private BigDecimal budgetAmount;

    @NotNull(message = "Ngày bắt đầu không được để trống")
    private LocalDate startDate;

    @NotNull(message = "Ngày kết thúc không được để trống")
    private LocalDate endDate;
}
