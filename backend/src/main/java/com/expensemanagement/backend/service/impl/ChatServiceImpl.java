package com.expensemanagement.backend.service.impl;

import com.expensemanagement.backend.DTO.request.ChatRequest;
import com.expensemanagement.backend.DTO.response.ChatResponse;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.service.AiPromptPayload;
import com.expensemanagement.backend.service.AiProviderClient;
import com.expensemanagement.backend.service.ChatService;
import com.expensemanagement.backend.service.FinancialPromptBuilder;
import com.expensemanagement.backend.service.TransactionQueryService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;

@Service
public class ChatServiceImpl implements ChatService {

    public static final int MAX_MESSAGE_LENGTH = 1000;

    private final TransactionQueryService transactionQueryService;
    private final FinancialPromptBuilder financialPromptBuilder;
    private final AiProviderClient aiProviderClient;

    public ChatServiceImpl(
            TransactionQueryService transactionQueryService,
            FinancialPromptBuilder financialPromptBuilder,
            AiProviderClient aiProviderClient
    ) {
        this.transactionQueryService = transactionQueryService;
        this.financialPromptBuilder = financialPromptBuilder;
        this.aiProviderClient = aiProviderClient;
    }

    @Override
    public ChatResponse ask(Long userId, ChatRequest request) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để sử dụng trợ lý AI");
        }
        if (request == null || request.getMessage() == null || request.getMessage().isBlank()) {
            throw new IllegalArgumentException("Câu hỏi không được để trống");
        }

        String normalizedMessage = request.getMessage().trim();
        if (normalizedMessage.length() > MAX_MESSAGE_LENGTH) {
            throw new IllegalArgumentException("Câu hỏi không được vượt quá " + MAX_MESSAGE_LENGTH + " ký tự");
        }

        DateRange range = resolveDateRange(request.getFromDate(), request.getToDate());
        FinancialSummaryDTO summary = transactionQueryService.getFinancialSummary(
                userId,
                range.fromDate(),
                range.toDate()
        );

        AiPromptPayload prompt = financialPromptBuilder.buildPrompt(summary, normalizedMessage);
        String rawReply = aiProviderClient.generateReply(prompt);

        if (rawReply == null || rawReply.isBlank()) {
            throw new AiProviderException(
                    HttpStatus.BAD_GATEWAY,
                    "Không nhận được phản hồi hợp lệ từ trợ lý AI"
            );
        }

        boolean dataEmpty = summary == null || summary.getTransactionCount() <= 0;

        return ChatResponse.builder()
                .reply(rawReply.trim())
                .fromDate(range.fromDate())
                .toDate(range.toDate())
                .dataEmpty(dataEmpty)
                .provider(aiProviderClient.getProviderName())
                .generatedAt(LocalDateTime.now().withNano(0))
                .build();
    }

    private DateRange resolveDateRange(LocalDateTime fromDate, LocalDateTime toDate) {
        LocalDateTime resolvedFrom = fromDate;
        LocalDateTime resolvedTo = toDate;

        if (resolvedFrom == null && resolvedTo == null) {
            YearMonth currentMonth = YearMonth.now();
            resolvedFrom = currentMonth.atDay(1).atStartOfDay();
            resolvedTo = currentMonth.atEndOfMonth().atTime(LocalTime.of(23, 59, 59));
        } else if (resolvedFrom != null && resolvedTo == null) {
            resolvedTo = LocalDateTime.now().withNano(0);
        } else if (resolvedFrom == null) {
            resolvedFrom = resolvedTo.withDayOfMonth(1).toLocalDate().atStartOfDay();
        }

        if (resolvedFrom.isAfter(resolvedTo)) {
            throw new IllegalArgumentException("Thời gian bắt đầu không được sau thời gian kết thúc");
        }

        return new DateRange(resolvedFrom, resolvedTo);
    }

    private record DateRange(LocalDateTime fromDate, LocalDateTime toDate) {
    }
}
