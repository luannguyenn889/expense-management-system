package com.expensemanagement.backend.config;

import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.service.AiPromptPayload;
import com.expensemanagement.backend.service.AiProviderClient;
import com.expensemanagement.backend.service.FinancialPromptBuilder;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;

/**
 * Fallback beans khi chưa có triển khai cụ thể cho AI Provider (CNTT46-80) hoặc Prompt Builder (CNTT46-81).
 */
@Configuration
public class ChatFallbackConfig {

    @Bean
    @ConditionalOnMissingBean(AiProviderClient.class)
    public AiProviderClient fallbackAiProviderClient() {
        return new AiProviderClient() {
            @Override
            public String generateReply(AiPromptPayload prompt) {
                throw new AiProviderException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Dịch vụ AI Provider chưa được cấu hình"
                );
            }

            @Override
            public String getProviderName() {
                return "unconfigured";
            }
        };
    }

    @Bean
    @ConditionalOnMissingBean(FinancialPromptBuilder.class)
    public FinancialPromptBuilder fallbackFinancialPromptBuilder() {
        return (FinancialSummaryDTO summary, String userMessage) -> new AiPromptPayload(
                "Bạn là trợ lý tài chính cá nhân WealthWise. Chỉ trả lời dựa trên dữ liệu được cung cấp.",
                userMessage != null ? userMessage.trim() : ""
        );
    }
}
