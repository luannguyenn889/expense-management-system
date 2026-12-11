package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.ChatRequest;
import com.expensemanagement.backend.DTO.response.ApiResponse;
import com.expensemanagement.backend.DTO.response.ChatResponse;
import com.expensemanagement.backend.service.ChatService;
import com.expensemanagement.backend.util.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * [CNTT46-79] REST Controller xử lý yêu cầu hội thoại với trợ lý tài chính AI.
 */
@RestController
@RequestMapping("/api/v1/chat")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ChatResponse>> askFinancialAssistant(
            @Valid @RequestBody ChatRequest request
    ) {
        Long currentUserId = SecurityUtils.getCurrentUserId();
        ChatResponse response = chatService.ask(currentUserId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }
}
