package com.expensemanagement.backend.DTO.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WalletTransferResponse {

    private TransactionResponse transaction;
    private Long sourceWalletId;
    private String sourceWalletName;
    private BigDecimal sourceWalletBalance;
    private Long destinationWalletId;
    private String destinationWalletName;
    private BigDecimal destinationWalletBalance;
}
