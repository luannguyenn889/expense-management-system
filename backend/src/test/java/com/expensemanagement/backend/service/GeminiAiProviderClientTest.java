package com.expensemanagement.backend.service;

import com.expensemanagement.backend.config.GeminiProperties;
import com.expensemanagement.backend.exception.AiProviderException;
import com.expensemanagement.backend.service.impl.GeminiAiProviderClient;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.net.SocketTimeoutException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class GeminiAiProviderClientTest {

    private static final String TEST_URL =
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent";
    private static final String TEST_API_KEY = "test-secret-gemini-key-12345";

    private MockRestServiceServer mockServer;
    private GeminiProperties properties;
    private GeminiAiProviderClient client;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();

        properties = new GeminiProperties();
        properties.setKey(TEST_API_KEY);
        properties.setUrl(TEST_URL);
        properties.setConnectTimeout(5000);
        properties.setReadTimeout(10000);

        client = new GeminiAiProviderClient(builder.build(), properties, new ObjectMapper());
    }

    @Test
    @DisplayName("generateReply() khi Gemini trả về JSON hợp lệ -> Trích xuất đúng câu trả lời và gửi API key qua header")
    void generateReply_withValidGeminiResponse_shouldReturnText() {
        // 1. Arrange (Given)
        String geminiJson = """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          { "text": "Tổng chi tiêu tháng này là 3.500.000 đ." },
                          { "text": "Danh mục cao nhất là Ăn uống." }
                        ]
                      }
                    }
                  ]
                }
                """;

        mockServer.expect(requestTo(TEST_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", TEST_API_KEY))
                .andExpect(jsonPath("$.system_instruction.parts[0].text").value("System instruction"))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value("Tôi chi bao nhiêu?"))
                .andRespond(withSuccess(geminiJson, MediaType.APPLICATION_JSON));

        // 2. Act (When)
        String reply = client.generateReply(new AiPromptPayload("System instruction", "Tôi chi bao nhiêu?"));

        // 3. Assert (Then)
        mockServer.verify();
        assertThat(reply).isEqualTo("Tổng chi tiêu tháng này là 3.500.000 đ.\nDanh mục cao nhất là Ăn uống.");
        assertThat(client.getProviderName()).isEqualTo("gemini:gemini-flash-lite-latest");
    }

    @Test
    @DisplayName("generateReply() khi thiếu API key -> Ném AiProviderException 503 mà không gọi HTTP")
    void generateReply_whenApiKeyBlank_shouldThrow503ServiceUnavailable() {
        // 1. Arrange (Given)
        properties.setKey("   ");

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Xin chào")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("API key")
                .extracting("status")
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        mockServer.verify();
    }

    @Test
    @DisplayName("generateReply() khi Gemini trả về HTTP 429 Quota -> Ném AiProviderException 429")
    void generateReply_whenQuotaExceeded_shouldThrow429TooManyRequests() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("quota")
                .extracting("status")
                .isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
    }

    @Test
    @DisplayName("generateReply() khi Gemini trả về HTTP 401 -> Ném 503 và không lộ API key trong thông báo lỗi")
    void generateReply_whenUnauthorized_shouldThrow503WithoutLeakingKey() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withStatus(HttpStatus.UNAUTHORIZED));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .satisfies(ex -> {
                    AiProviderException aiEx = (AiProviderException) ex;
                    assertThat(aiEx.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(aiEx.getMessage()).doesNotContain(TEST_API_KEY);
                });
    }

    @Test
    @DisplayName("generateReply() khi kết nối bị SocketTimeoutException -> Ném AiProviderException 504")
    void generateReply_whenSocketTimesOut_shouldThrow504GatewayTimeout() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(request -> {
                    throw new SocketTimeoutException("Read timed out");
                });

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("quá thời gian")
                .extracting("status")
                .isEqualTo(HttpStatus.GATEWAY_TIMEOUT);
    }

    @Test
    @DisplayName("generateReply() khi JSON trả về sai schema (thiếu candidates) -> Ném AiProviderException 502")
    void generateReply_whenResponseSchemaInvalid_shouldThrow502BadGateway() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withSuccess("{\"unexpected\": true}", MediaType.APPLICATION_JSON));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("không đúng định dạng")
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_GATEWAY);
    }

    @Test
    @DisplayName("generateReply() khi JSON lỗi cú pháp -> Ném AiProviderException 502")
    void generateReply_whenMalformedJson_shouldThrow502BadGateway() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withSuccess("{not-valid-json", MediaType.APPLICATION_JSON));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("JSON")
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_GATEWAY);
    }

    @Test
    @DisplayName("GeminiProperties.toString() phải ẩn API key để không lộ trong log")
    void geminiProperties_toString_shouldRedactApiKey() {
        assertThat(properties.toString())
                .contains("[REDACTED]")
                .doesNotContain(TEST_API_KEY);
    }

    @Test
    @DisplayName("generateReply() khi prompt null hoặc userPrompt rỗng -> Ném IllegalArgumentException")
    void generateReply_whenPromptNullOrBlank_shouldThrowIllegalArgumentException() {
        assertThatThrownBy(() -> client.generateReply(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được để trống");

        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "   ")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("không được để trống");
    }

    @Test
    @DisplayName("generateReply() khi Gemini trả về HTTP 503 -> Ném AiProviderException 503")
    void generateReply_whenProviderUnavailable503_shouldThrow503ServiceUnavailable() {
        // 1. Arrange (Given)
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("tạm thời gián đoạn")
                .extracting("status")
                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    @DisplayName("generateReply() khi candidates rỗng hoặc parts chỉ chứa khoảng trắng -> Ném AiProviderException 502")
    void generateReply_whenCandidatesEmptyOrPartsBlank_shouldThrow502BadGateway() {
        // 1. Arrange (Given)
        String blankPartsJson = """
                {
                  "candidates": [
                    {
                      "content": {
                        "parts": [
                          { "text": "   " }
                        ]
                      }
                    }
                  ]
                }
                """;
        mockServer.expect(requestTo(TEST_URL))
                .andRespond(withSuccess(blankPartsJson, MediaType.APPLICATION_JSON));

        // 2. Act & 3. Assert (When & Then)
        assertThatThrownBy(() -> client.generateReply(new AiPromptPayload("sys", "Phân tích")))
                .isInstanceOf(AiProviderException.class)
                .hasMessageContaining("không trả về nội dung hợp lệ")
                .extracting("status")
                .isEqualTo(HttpStatus.BAD_GATEWAY);
    }
}
