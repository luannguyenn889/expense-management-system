package com.expensemanagement.backend.DTO.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TransactionCreateRequest {

    @NotNull(message = "Ví giao dịch không được để trống")
    private Long walletId;

    @NotNull(message = "Danh mục không được để trống")
    private Long categoryId;

    @NotBlank(message = "Loại giao dịch không được để trống")
    @Pattern(regexp = "^(?i)(INCOME|EXPENSE)$", message = "Loại giao dịch chỉ chấp nhận INCOME hoặc EXPENSE")
    private String transactionType;

    @NotNull(message = "Số tiền giao dịch không được để trống")
    @DecimalMin(value = "0.01", message = "Số tiền giao dịch phải lớn hơn 0")
    @DecimalMax(value = "9999999999999.99", message = "Số tiền giao dịch không được vượt quá 9.999.999.999.999 đ")
    private BigDecimal amount;

    private LocalDateTime transactionDate;

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;
}
