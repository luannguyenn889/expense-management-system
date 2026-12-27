package com.expensemanagement.backend.DTO.request;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WalletStatusUpdateRequest {

    @NotNull(message = "Trạng thái ví không được để trống")
    private Boolean isActive;
}
