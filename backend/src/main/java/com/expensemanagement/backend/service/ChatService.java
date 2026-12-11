package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.ChatRequest;
import com.expensemanagement.backend.DTO.response.ChatResponse;

/**
 * [CNTT46-79] Dịch vụ điều phối hội thoại AI Chatbot dựa trên dữ liệu tài chính của người dùng.
 */
public interface ChatService {

    ChatResponse ask(Long userId, ChatRequest request);
}
