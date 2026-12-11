package com.expensemanagement.backend.service;

/**
 * [CNTT46-79 / CNTT46-80] Giao diện trừu tượng gọi AI Provider để sinh câu trả lời tài chính.
 */
public interface AiProviderClient {

    String generateReply(AiPromptPayload prompt);

    String getProviderName();
}
