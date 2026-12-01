package com.expensemanagement.backend.DTO.response;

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
public class TransactionResponse {

    private Long transactionId;
    private Long walletId;
    private String walletName;
    private Long destinationWalletId;
    private String destinationWalletName;
    private Long categoryId;
    private String categoryName;
    private String transactionType;
    private BigDecimal amount;
    private LocalDateTime transactionDate;
    private String note;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
