package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.BudgetCreateRequest;
import com.expensemanagement.backend.DTO.request.BudgetUpdateRequest;
import com.expensemanagement.backend.DTO.response.ApiResponse;
import com.expensemanagement.backend.DTO.response.BudgetResponse;
import com.expensemanagement.backend.service.BudgetService;
import com.expensemanagement.backend.util.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/api/v1/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BudgetResponse>> createBudget(
            @Valid @RequestBody BudgetCreateRequest request
    ) {
        BudgetResponse budget = budgetService.createBudget(SecurityUtils.getCurrentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo ngân sách thành công", budget));
    }

    @PutMapping("/{budgetId}")
    public ResponseEntity<ApiResponse<BudgetResponse>> updateBudget(
            @PathVariable Long budgetId,
            @Valid @RequestBody BudgetUpdateRequest request
    ) {
        BudgetResponse budget = budgetService.updateBudget(
                SecurityUtils.getCurrentUserId(),
                budgetId,
                request
        );
        return ResponseEntity.ok(ApiResponse.success(budget));
    }
}
