package com.expensemanagement.backend.DTO.response;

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
public class BudgetUsageResponse {
    private Long budgetId;
    private Long categoryId;
    private BigDecimal budgetAmount;
    private BigDecimal actualExpense;
    private BigDecimal remainingAmount;
    private BigDecimal usagePercentage;
    private LocalDate startDate;
    private LocalDate endDate;
    private Boolean isActive;
    private String warningStatus;
    private String warningMessage;
    private BigDecimal warningThreshold;
}
