package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.ChatRequest;
import com.expensemanagement.backend.DTO.response.CategorySummaryDTO;
import com.expensemanagement.backend.DTO.response.ChatResponse;
import com.expensemanagement.backend.DTO.response.FinancialSummaryDTO;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.service.impl.ChatServiceImpl;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatServiceTest {

    @Mock
    private TransactionQueryService transactionQueryService;

    @Mock
    private FinancialPromptBuilder financialPromptBuilder;

    @Mock
    private AiProviderClient aiProviderClient;

    @InjectMocks
    private ChatServiceImpl chatService;

    @Test
    @DisplayName("ask() với dữ liệu hợp lệ và không truyền ngày -> Mặc định lấy tháng hiện tại và trả về phản hồi")
    void ask_withValidMessageAndDefaultDateRange_shouldReturnChatResponse() {
        // 1. Arrange (Given)
        Long userId = 1L;
        ChatRequest request = ChatRequest.builder()
                .message("   Tháng này tôi chi bao nhiêu?   ")
                .build();

        FinancialSummaryDTO summary = FinancialSummaryDTO.builder()
                .userId(userId)
                .totalIncome(new BigDecimal("10000000.00"))
                .totalExpense(new BigDecimal("3500000.00"))
                .netBalance(new BigDecimal("6500000.00"))
                .totalWalletBalance(new BigDecimal("15000000.00"))
                .transactionCount(5L)
                .categoryBreakdown(List.of(
                        CategorySummaryDTO.builder()
                                .categoryId(2L)
                                .categoryName("Ăn uống")
                                .categoryType("EXPENSE")
                                .totalAmount(new BigDecimal("2000000.00"))
                                .percentage(new BigDecimal("57.14"))
                                .transactionCount(3L)
                                .build()
                ))
                .build();

        AiPromptPayload promptPayload = new AiPromptPayload("sys", "user");

        when(transactionQueryService.getFinancialSummary(eq(userId), any(LocalDateTime.class), any(LocalDateTime.class)))
                .thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, "Tháng này tôi chi bao nhiêu?"))
                .thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload))
                .thenReturn("  Tổng chi tháng này của bạn là 3.500.000 đ.  ");
        when(aiProviderClient.getProviderName()).thenReturn("gemini");

        // 2. Act (When)
        ChatResponse response = chatService.ask(userId, request);

        // 3. Assert (Then)
        YearMonth currentMonth = YearMonth.now();
        ArgumentCaptor<LocalDateTime> fromCaptor = ArgumentCaptor.forClass(LocalDateTime.class);
        ArgumentCaptor<LocalDateTime> toCaptor = ArgumentCaptor.forClass(LocalDateTime.class);
        verify(transactionQueryService).getFinancialSummary(eq(userId), fromCaptor.capture(), toCaptor.capture());

        assertThat(fromCaptor.getValue()).isEqualTo(currentMonth.atDay(1).atStartOfDay());
        assertThat(toCaptor.getValue().toLocalDate()).isEqualTo(currentMonth.atEndOfMonth());
        assertThat(response.getReply()).isEqualTo("Tổng chi tháng này của bạn là 3.500.000 đ.");
        assertThat(response.isDataEmpty()).isFalse();
        assertThat(response.getProvider()).isEqualTo("gemini");
        assertThat(response.getGeneratedAt()).isNotNull();
    }

    @Test
    @DisplayName("ask() khi user chưa có giao dịch -> Đánh dấu dataEmpty = true")
    void ask_whenNoTransactionsInRange_shouldSetDataEmptyTrue() {
        // 1. Arrange (Given)
        Long userId = 2L;
        LocalDateTime from = LocalDateTime.of(2026, 12, 1, 0, 0, 0);
        LocalDateTime to = LocalDateTime.of(2026, 12, 31, 23, 59, 59);
        ChatRequest request = ChatRequest.builder()
                .message("Tóm tắt chi tiêu tháng 12")
                .fromDate(from)
                .toDate(to)
                .build();

        FinancialSummaryDTO emptySummary = FinancialSummaryDTO.builder()
                .userId(userId)
                .fromDate(from)
                .toDate(to)
                .totalIncome(BigDecimal.ZERO)
                .totalExpense(BigDecimal.ZERO)
                .netBalance(BigDecimal.ZERO)
                .totalWalletBalance(BigDecimal.ZERO)
                .transactionCount(0L)
                .categoryBreakdown(List.of())
                .build();

        AiPromptPayload promptPayload = new AiPromptPayload("sys", "user");
        when(transactionQueryService.getFinancialSummary(userId, from, to)).thenReturn(emptySummary);
        when(financialPromptBuilder.buildPrompt(emptySummary, "Tóm tắt chi tiêu tháng 12")).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload)).thenReturn("Hiện chưa có dữ liệu giao dịch trong kỳ này.");
        when(aiProviderClient.getProviderName()).thenReturn("gemini");

        // 2. Act (When)
        ChatResponse response = chatService.ask(userId, request);

        // 3. Assert (Then)
        assertThat(response.isDataEmpty()).isTrue();
        assertThat(response.getFromDate()).isEqualTo(from);
        assertThat(response.getToDate()).isEqualTo(to);
    }

    @Test
    @DisplayName("ask() khi userId null -> Ném UnauthorizedException")
    void ask_whenUserIdIsNull_shouldThrowUnauthorizedException() {
        // 1. Arrange (Given)
        ChatRequest request = ChatRequest.builder().message("Xin chào").build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(null, request))
                .isInstanceOf(UnauthorizedException.class)
                .hasMessageContaining("đăng nhập");
        verifyNoInteractions(transactionQueryService, financialPromptBuilder, aiProviderClient);
    }

    @Test
    @DisplayName("ask() khi message rỗng -> Ném IllegalArgumentException")
    void ask_whenMessageBlank_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        ChatRequest request = ChatRequest.builder().message("   ").build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được để trống");
        verifyNoInteractions(transactionQueryService, aiProviderClient);
    }

    @Test
    @DisplayName("ask() khi message vượt quá 1000 ký tự -> Ném IllegalArgumentException")
    void ask_whenMessageTooLong_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        ChatRequest request = ChatRequest.builder().message("a".repeat(1001)).build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("1000");
        verifyNoInteractions(transactionQueryService, aiProviderClient);
    }

    @Test
    @DisplayName("ask() khi fromDate sau toDate -> Ném IllegalArgumentException")
    void ask_whenFromDateAfterToDate_shouldThrowIllegalArgumentException() {
        // 1. Arrange (Given)
        ChatRequest request = ChatRequest.builder()
                .message("Tổng chi?")
                .fromDate(LocalDateTime.of(2026, 12, 20, 0, 0))
                .toDate(LocalDateTime.of(2026, 12, 10, 0, 0))
                .build();

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(1L, request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Thời gian bắt đầu");
        verifyNoInteractions(transactionQueryService, aiProviderClient);
    }

    @Test
    @DisplayName("ask() khi AI Provider trả về chuỗi rỗng -> Ném AiProviderException 502")
    void ask_whenProviderReturnsBlankReply_shouldThrowBadGatewayException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        ChatRequest request = ChatRequest.builder().message("Phân tích chi tiêu").build();
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder().userId(userId).transactionCount(1L).build();
        AiPromptPayload promptPayload = new AiPromptPayload("sys", "user");

        when(transactionQueryService.getFinancialSummary(eq(userId), any(), any())).thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, "Phân tích chi tiêu")).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload)).thenReturn("   ");

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(userId, request))
                .isInstanceOf(AiProviderException.class)
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_GATEWAY);
    }

    @Test
    @DisplayName("ask() khi AI Provider timeout -> Truyền tiếp AiProviderException 504")
    void ask_whenProviderTimesOut_shouldPropagateAiProviderException() {
        // 1. Arrange (Given)
        Long userId = 1L;
        ChatRequest request = ChatRequest.builder().message("Phân tích chi tiêu").build();
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder().userId(userId).transactionCount(1L).build();
        AiPromptPayload promptPayload = new AiPromptPayload("sys", "user");

        when(transactionQueryService.getFinancialSummary(eq(userId), any(), any())).thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, "Phân tích chi tiêu")).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload))
                .thenThrow(new AiProviderException(HttpStatus.GATEWAY_TIMEOUT, "Trợ lý AI phản hồi quá thời gian quy định"));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(userId, request))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("quá thời gian")
                .extracting("status")
                .isEqualTo(HttpStatus.GATEWAY_TIMEOUT);
    }

    @Test
    @DisplayName("ask() khi request null -> Ném IllegalArgumentException")
    void ask_whenRequestIsNull_shouldThrowIllegalArgumentException() {
        // 1. Act & 2. Assert (When & Then)
        assertThatThrownBy(() -> chatService.ask(1L, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được để trống");
        verifyNoInteractions(transactionQueryService, financialPromptBuilder, aiProviderClient);
    }

    @Test
    @DisplayName("ask() khi message dài đúng ngưỡng tối đa 1000 ký tự -> Xử lý thành công")
    void ask_whenMessageAtExactMaxLength1000_shouldSucceed() {
        // 1. Arrange (Given)
        Long userId = 3L;
        String exactMaxMessage = "a".repeat(1000);
        ChatRequest request = ChatRequest.builder().message(exactMaxMessage).build();
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder().userId(userId).transactionCount(2L).build();
        AiPromptPayload promptPayload = new AiPromptPayload("sys", exactMaxMessage);

        when(transactionQueryService.getFinancialSummary(eq(userId), any(), any())).thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, exactMaxMessage)).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload)).thenReturn("Phân tích thành công.");
        when(aiProviderClient.getProviderName()).thenReturn("gemini");

        // 2. Act (When)
        ChatResponse response = chatService.ask(userId, request);

        // 3. Assert (Then)
        assertThat(response.getReply()).isEqualTo("Phân tích thành công.");
        assertThat(response.isDataEmpty()).isFalse();
    }

    @Test
    @DisplayName("ask() khi chỉ truyền fromDate -> Tự động lấy toDate là thời điểm hiện tại")
    void ask_whenOnlyFromDateProvided_shouldDefaultToDateToNow() {
        // 1. Arrange (Given)
        Long userId = 4L;
        LocalDateTime fromDate = LocalDateTime.now().minusDays(7).withNano(0);
        ChatRequest request = ChatRequest.builder()
                .message("Chi tiêu 7 ngày qua")
                .fromDate(fromDate)
                .build();
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder().userId(userId).transactionCount(1L).build();
        AiPromptPayload promptPayload = new AiPromptPayload("sys", "Chi tiêu 7 ngày qua");

        when(transactionQueryService.getFinancialSummary(eq(userId), eq(fromDate), any(LocalDateTime.class)))
                .thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, "Chi tiêu 7 ngày qua")).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload)).thenReturn("OK");
        when(aiProviderClient.getProviderName()).thenReturn("gemini");

        // 2. Act (When)
        ChatResponse response = chatService.ask(userId, request);

        // 3. Assert (Then)
        assertThat(response.getFromDate()).isEqualTo(fromDate);
        assertThat(response.getToDate()).isAfterOrEqualTo(fromDate);
    }

    @Test
    @DisplayName("ask() khi chỉ truyền toDate -> Tự động lấy fromDate từ đầu tháng của toDate")
    void ask_whenOnlyToDateProvided_shouldDefaultFromDateToStartOfMonth() {
        // 1. Arrange (Given)
        Long userId = 5L;
        LocalDateTime toDate = LocalDateTime.of(2026, 11, 18, 23, 59, 59);
        LocalDateTime expectedFrom = LocalDateTime.of(2026, 11, 1, 0, 0, 0);
        ChatRequest request = ChatRequest.builder()
                .message("Chi tiêu tới ngày 18/11")
                .toDate(toDate)
                .build();
        FinancialSummaryDTO summary = FinancialSummaryDTO.builder().userId(userId).transactionCount(1L).build();
        AiPromptPayload promptPayload = new AiPromptPayload("sys", "Chi tiêu tới ngày 18/11");

        when(transactionQueryService.getFinancialSummary(userId, expectedFrom, toDate)).thenReturn(summary);
        when(financialPromptBuilder.buildPrompt(summary, "Chi tiêu tới ngày 18/11")).thenReturn(promptPayload);
        when(aiProviderClient.generateReply(promptPayload)).thenReturn("OK");
        when(aiProviderClient.getProviderName()).thenReturn("gemini");

        // 2. Act (When)
        ChatResponse response = chatService.ask(userId, request);

        // 3. Assert (Then)
        assertThat(response.getFromDate()).isEqualTo(expectedFrom);
        assertThat(response.getToDate()).isEqualTo(toDate);
    }
}
