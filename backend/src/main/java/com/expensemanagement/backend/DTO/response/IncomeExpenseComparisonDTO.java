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
public class IncomeExpenseComparisonDTO {
    private Long userId;
    private Long walletId;
    private LocalDateTime currentFromDate;
    private LocalDateTime currentToDate;
    private LocalDateTime previousFromDate;
    private LocalDateTime previousToDate;
    private BigDecimal currentIncome;
    private BigDecimal currentExpense;
    private BigDecimal currentNet;
    private BigDecimal previousIncome;
    private BigDecimal previousExpense;
    private BigDecimal previousNet;
    private BigDecimal incomeDifference;
    private BigDecimal expenseDifference;
    private BigDecimal netDifference;
    private BigDecimal incomeChangePercentage;
    private BigDecimal expenseChangePercentage;
    private BigDecimal netChangePercentage;
}
