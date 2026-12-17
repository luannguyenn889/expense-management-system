package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.DTO.response.IncomeExpenseComparisonDTO;

import java.time.LocalDateTime;
import java.util.List;

/**
 * [CNTT46-61] Dịch vụ truy vấn & tổng hợp dữ liệu tài chính sạch phục vụ tích hợp AI (Sprint 3).
 */
public interface TransactionQueryService {

    FinancialSummaryDTO getFinancialSummary(Long userId, LocalDateTime fromDate, LocalDateTime toDate);

    FinancialSummaryDTO getFinancialSummary(
            Long userId,
            Long walletId,
            LocalDateTime fromDate,
            LocalDateTime toDate
    );

    List<CategorySummaryDTO> getTopExpenseCategories(Long userId, LocalDateTime fromDate, LocalDateTime toDate, int limit);

    List<CategorySummaryDTO> getCategoryExpenseStats(
            Long userId,
            Long walletId,
            String period,
            Integer year,
            Integer month,
            Integer quarter
    );

    IncomeExpenseComparisonDTO getIncomeExpenseComparison(
            Long userId,
            Long walletId,
            String period,
            Integer year,
            Integer month,
            Integer quarter
    );
}
