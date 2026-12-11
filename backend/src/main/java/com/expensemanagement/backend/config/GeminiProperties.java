package com.expensemanagement.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * [CNTT46-80] Cấu hình kết nối Google Gemini API đọc hoàn toàn từ biến môi trường / properties.
 */
@Getter
@Setter
@Component
@ConfigurationProperties(prefix = "gemini.api")
public class GeminiProperties {

    private String key = "";
    private String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent";
    private int connectTimeout = 15000;
    private int readTimeout = 60000;
    private double temperature = 0.2;
    private int maxOutputTokens = 1024;

    @Override
    public String toString() {
        return "GeminiProperties{" +
                "key='" + (key != null && !key.isBlank() ? "[REDACTED]" : "") + '\'' +
                ", url='" + url + '\'' +
                ", connectTimeout=" + connectTimeout +
                ", readTimeout=" + readTimeout +
                ", temperature=" + temperature +
                ", maxOutputTokens=" + maxOutputTokens +
                '}';
    }
}
