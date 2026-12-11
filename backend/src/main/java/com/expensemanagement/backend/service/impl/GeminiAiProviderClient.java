package com.expensemanagement.backend.service.impl;

import com.expensemanagement.backend.config.GeminiProperties;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.service.AiPromptPayload;
import com.expensemanagement.backend.service.AiProviderClient;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;
import java.net.http.HttpTimeoutException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeoutException;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * [CNTT46-80] Tích hợp Google Gemini API với cấu hình timeout, xử lý quota/lỗi schema và không ghi lộ API key.
 */
@Service
public class GeminiAiProviderClient implements AiProviderClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiAiProviderClient.class);
    private static final Pattern MODEL_NAME_PATTERN = Pattern.compile("/models/([^/:?]+)");

    private final RestClient geminiRestClient;
    private final GeminiProperties geminiProperties;
    private final ObjectMapper objectMapper;

    public GeminiAiProviderClient(
            @Qualifier("geminiRestClient") RestClient geminiRestClient,
            GeminiProperties geminiProperties,
            ObjectMapper objectMapper
    ) {
        this.geminiRestClient = geminiRestClient;
        this.geminiProperties = geminiProperties;
        this.objectMapper = objectMapper;
    }

    @Override
    public String generateReply(AiPromptPayload prompt) {
        if (prompt == null || prompt.userPrompt() == null || prompt.userPrompt().isBlank()) {
            throw new IllegalArgumentException("Nội dung gửi tới AI không được để trống");
        }

        String apiKey = geminiProperties.getKey();
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("Gemini API key chưa được cấu hình");
            throw new AiProviderException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ AI chưa được cấu hình API key"
            );
        }

        String apiUrl = geminiProperties.getUrl();
        if (apiUrl == null || apiUrl.isBlank()) {
            log.warn("Gemini API URL chưa được cấu hình");
            throw new AiProviderException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ AI chưa được cấu hình endpoint"
            );
        }

        Map<String, Object> requestBody = buildRequestBody(prompt);

        try {
            String rawResponse = geminiRestClient.post()
                    .uri(apiUrl.trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", apiKey.trim())
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            return extractReplyText(rawResponse);
        } catch (HttpStatusCodeException ex) {
            throw mapHttpStatusException(ex);
        } catch (ResourceAccessException ex) {
            throw mapNetworkException(ex);
        } catch (AiProviderException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Lỗi không xác định khi gọi AI provider: {}", ex.getClass().getSimpleName());
            throw new AiProviderException(
                    HttpStatus.BAD_GATEWAY,
                    "Dịch vụ AI gặp sự cố khi xử lý yêu cầu"
            );
        }
    }

    @Override
    public String getProviderName() {
        String url = geminiProperties.getUrl();
        if (url != null) {
            Matcher matcher = MODEL_NAME_PATTERN.matcher(url);
            if (matcher.find()) {
                return "gemini:" + matcher.group(1);
            }
        }
        return "gemini";
    }

    private Map<String, Object> buildRequestBody(AiPromptPayload prompt) {
        Map<String, Object> body = new LinkedHashMap<>();

        if (prompt.systemInstruction() != null && !prompt.systemInstruction().isBlank()) {
            body.put("system_instruction", Map.of(
                    "parts", List.of(Map.of("text", prompt.systemInstruction()))
            ));
        }

        body.put("contents", List.of(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", prompt.userPrompt()))
        )));

        Map<String, Object> generationConfig = new LinkedHashMap<>();
        generationConfig.put("temperature", geminiProperties.getTemperature());
        generationConfig.put("maxOutputTokens", geminiProperties.getMaxOutputTokens());
        body.put("generationConfig", generationConfig);

        return body;
    }

    private String extractReplyText(String rawResponse) {
        if (rawResponse == null || rawResponse.isBlank()) {
            throw new AiProviderException(
                    HttpStatus.BAD_GATEWAY,
                    "Phản hồi từ dịch vụ AI bị rỗng"
            );
        }

        try {
            JsonNode root = objectMapper.readTree(rawResponse);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                log.warn("Gemini response thiếu mảng candidates hợp lệ");
                throw new AiProviderException(
                        HttpStatus.BAD_GATEWAY,
                        "Phản hồi từ dịch vụ AI không đúng định dạng"
                );
            }

            JsonNode parts = candidates.get(0).path("content").path("parts");
            if (!parts.isArray() || parts.isEmpty()) {
                log.warn("Gemini response thiếu content.parts hợp lệ");
                throw new AiProviderException(
                        HttpStatus.BAD_GATEWAY,
                        "Phản hồi từ dịch vụ AI không đúng định dạng"
                );
            }

            StringBuilder replyBuilder = new StringBuilder();
            for (JsonNode part : parts) {
                JsonNode textNode = part.get("text");
                if (textNode != null && textNode.isTextual()) {
                    String piece = textNode.asText();
                    if (!piece.isBlank()) {
                        if (!replyBuilder.isEmpty()) {
                            replyBuilder.append('\n');
                        }
                        replyBuilder.append(piece.trim());
                    }
                }
            }

            String reply = replyBuilder.toString().trim();
            if (reply.isEmpty()) {
                throw new AiProviderException(
                        HttpStatus.BAD_GATEWAY,
                        "Dịch vụ AI không trả về nội dung hợp lệ"
                );
            }
            return reply;
        } catch (JsonProcessingException ex) {
            log.warn("Không thể phân tích JSON trả về từ Gemini API");
            throw new AiProviderException(
                    HttpStatus.BAD_GATEWAY,
                    "Phản hồi từ dịch vụ AI không đúng định dạng JSON"
            );
        }
    }

    private AiProviderException mapHttpStatusException(HttpStatusCodeException ex) {
        int statusCode = ex.getStatusCode().value();
        log.warn("Gemini API trả về mã lỗi HTTP {}", statusCode);

        if (statusCode == HttpStatus.TOO_MANY_REQUESTS.value()) {
            return new AiProviderException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Hệ thống AI đang vượt hạn mức sử dụng (quota). Vui lòng thử lại sau."
            );
        }
        if (statusCode == HttpStatus.UNAUTHORIZED.value() || statusCode == HttpStatus.FORBIDDEN.value()) {
            return new AiProviderException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Không thể xác thực với dịch vụ AI. Vui lòng kiểm tra cấu hình."
            );
        }
        if (statusCode == HttpStatus.GATEWAY_TIMEOUT.value() || statusCode == HttpStatus.REQUEST_TIMEOUT.value()) {
            return new AiProviderException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Trợ lý AI phản hồi quá thời gian quy định. Vui lòng thử lại."
            );
        }
        if (statusCode == HttpStatus.SERVICE_UNAVAILABLE.value()) {
            return new AiProviderException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Dịch vụ AI tạm thời gián đoạn. Vui lòng thử lại sau."
            );
        }
        return new AiProviderException(
                HttpStatus.BAD_GATEWAY,
                "Dịch vụ AI gặp sự cố khi xử lý yêu cầu."
        );
    }

    private AiProviderException mapNetworkException(ResourceAccessException ex) {
        if (isTimeoutCause(ex)) {
            log.warn("Kết nối tới Gemini API bị timeout");
            return new AiProviderException(
                    HttpStatus.GATEWAY_TIMEOUT,
                    "Trợ lý AI phản hồi quá thời gian quy định. Vui lòng thử lại."
            );
        }
        log.warn("Không thể kết nối tới Gemini API: {}", ex.getClass().getSimpleName());
        return new AiProviderException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "Không thể kết nối đến dịch vụ AI. Vui lòng thử lại sau."
        );
    }

    private boolean isTimeoutCause(Throwable throwable) {
        Throwable current = throwable;
        while (current != null) {
            if (current instanceof SocketTimeoutException
                    || current instanceof HttpTimeoutException
                    || current instanceof TimeoutException) {
                return true;
            }
            current = current.getCause();
        }
        return false;
    }
}
