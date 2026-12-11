package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.ChatRequest;
import com.expensemanagement.backend.DTO.response.ChatResponse;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.service.ChatService;
import com.expensemanagement.backend.util.JwtTokenProvider;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ChatControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private ChatService chatService;

    @Test
    @DisplayName("POST /api/v1/chat hợp lệ kèm JWT -> Trả về HTTP 200 OK và dữ liệu ChatResponse")
    void askFinancialAssistant_withValidRequestAndToken_shouldReturn200Ok() throws Exception {
        // 1. Arrange (Given)
        Long userId = 10L;
        String token = jwtTokenProvider.generateToken(userId);
        ChatRequest request = ChatRequest.builder()
                .message("Tháng này tôi chi bao nhiêu?")
                .build();

        ChatResponse mockResponse = ChatResponse.builder()
                .reply("Tổng chi tháng này của bạn là 2.500.000 đ.")
                .fromDate(LocalDateTime.of(2026, 12, 1, 0, 0, 0))
                .toDate(LocalDateTime.of(2026, 12, 31, 23, 59, 59))
                .dataEmpty(false)
                .provider("gemini")
                .generatedAt(LocalDateTime.of(2026, 12, 11, 18, 30, 0))
                .build();

        when(chatService.ask(eq(userId), any(ChatRequest.class))).thenReturn(mockResponse);

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(200))
                .andExpect(jsonPath("$.data.reply").value("Tổng chi tháng này của bạn là 2.500.000 đ."))
                .andExpect(jsonPath("$.data.dataEmpty").value(false))
                .andExpect(jsonPath("$.data.provider").value("gemini"));
    }

    @Test
    @DisplayName("POST /api/v1/chat khi thiếu message -> Trả về HTTP 400 Bad Request")
    void askFinancialAssistant_withBlankMessage_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(10L);
        ChatRequest request = ChatRequest.builder().message("   ").build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.message").value("Câu hỏi không được để trống"));
    }

    @Test
    @DisplayName("POST /api/v1/chat không có JWT -> Bị chặn truy cập")
    void askFinancialAssistant_withoutToken_shouldBeRejected() throws Exception {
        // 1. Arrange (Given)
        ChatRequest request = ChatRequest.builder().message("Xin chào").build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().is4xxClientError());
    }

    @Test
    @DisplayName("POST /api/v1/chat khi AI Provider gặp lỗi 504 Timeout -> Trả về HTTP 504")
    void askFinancialAssistant_whenAiProviderTimesOut_shouldReturn504GatewayTimeout() throws Exception {
        // 1. Arrange (Given)
        Long userId = 10L;
        String token = jwtTokenProvider.generateToken(userId);
        ChatRequest request = ChatRequest.builder().message("Phân tích chi tiêu").build();

        when(chatService.ask(eq(userId), any(ChatRequest.class)))
                .thenThrow(new AiProviderException(HttpStatus.GATEWAY_TIMEOUT, "Trợ lý AI phản hồi quá thời gian quy định"));

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isGatewayTimeout())
                .andExpect(jsonPath("$.code").value(504))
                .andExpect(jsonPath("$.message").value("Trợ lý AI phản hồi quá thời gian quy định"));
    }

    @Test
    @DisplayName("POST /api/v1/chat khi JSON sai định dạng ngày -> Trả về HTTP 400 Bad Request")
    void askFinancialAssistant_withMalformedJson_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(10L);
        String invalidPayload = "{\"message\":\"Xin chào\",\"fromDate\":\"invalid-date\"}";

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidPayload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400));
    }

    @Test
    @DisplayName("POST /api/v1/chat khi message vượt quá 1000 ký tự -> Trả về HTTP 400 Bad Request")
    void askFinancialAssistant_whenMessageExceeds1000Chars_shouldReturn400BadRequest() throws Exception {
        // 1. Arrange (Given)
        String token = jwtTokenProvider.generateToken(10L);
        ChatRequest request = ChatRequest.builder().message("x".repeat(1001)).build();

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.message").value("Câu hỏi không được vượt quá 1000 ký tự"));
    }

    @Test
    @DisplayName("POST /api/v1/chat khi AI Provider hết quota -> Trả về HTTP 429 Too Many Requests")
    void askFinancialAssistant_whenAiQuotaExceeded_shouldReturn429TooManyRequests() throws Exception {
        // 1. Arrange (Given)
        Long userId = 10L;
        String token = jwtTokenProvider.generateToken(userId);
        ChatRequest request = ChatRequest.builder().message("Phân tích chi tiêu").build();

        when(chatService.ask(eq(userId), any(ChatRequest.class)))
                .thenThrow(new AiProviderException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Hệ thống AI đang vượt hạn mức sử dụng (quota). Vui lòng thử lại sau."
                ));

        // 2. Act & 3. Assert (When & Then)
        mockMvc.perform(post("/api/v1/chat")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value(429))
                .andExpect(jsonPath("$.message").value("Hệ thống AI đang vượt hạn mức sử dụng (quota). Vui lòng thử lại sau."));
    }
}
