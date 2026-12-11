package com.expensemanagement.backend.config;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

/**
 * [CNTT46-80] Cấu hình HTTP client có timeout cho việc gọi AI Provider.
 */
@Configuration
public class AiClientConfig {

    @Bean
    @Qualifier("geminiRestClient")
    public RestClient geminiRestClient(RestClient.Builder builder, GeminiProperties geminiProperties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(Math.max(1000, geminiProperties.getConnectTimeout())));
        requestFactory.setReadTimeout(Duration.ofMillis(Math.max(1000, geminiProperties.getReadTimeout())));

        return builder
                .requestFactory(requestFactory)
                .build();
    }
}
