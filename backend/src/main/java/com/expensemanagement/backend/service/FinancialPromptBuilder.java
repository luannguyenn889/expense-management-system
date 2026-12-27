package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;

/**
 * [CNTT46-79 / CNTT46-81] Tạo prompt và ngữ cảnh tài chính tin cậy cho AI từ FinancialSummaryDTO.
 */
public interface FinancialPromptBuilder {

    AiPromptPayload buildPrompt(FinancialSummaryDTO summary, String userMessage);
}
