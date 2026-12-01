package com.expensemanagement.backend.DTO.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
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
public class WalletDepositRequest {

    @NotNull(message = "Ví nhận tiền không được để trống")
    private Long walletId;

    @NotNull(message = "Số tiền nạp không được để trống")
    @DecimalMin(value = "0.01", message = "Số tiền nạp phải lớn hơn 0")
    @DecimalMax(value = "9999999999999.99", message = "Số tiền nạp không được vượt quá 9.999.999.999.999 đ")
    private BigDecimal amount;

    private Long categoryId;

    private LocalDateTime transactionDate;

    @Size(max = 500, message = "Ghi chú tối đa 500 ký tự")
    private String note;
}
