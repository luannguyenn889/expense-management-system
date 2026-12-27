package com.expensemanagement.backend.controller;

import com.expensemanagement.backend.DTO.request.CategoryCreateRequest;
import com.expensemanagement.backend.DTO.request.CategoryUpdateRequest;
import com.expensemanagement.backend.DTO.response.ApiResponse;
import com.expensemanagement.backend.DTO.response.CategoryResponse;
import com.expensemanagement.backend.service.CategoryService;
import com.expensemanagement.backend.util.SecurityUtils;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/categories")
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<CategoryResponse>>> getCategories(
            @RequestParam(required = false) String type
    ) {
        List<CategoryResponse> categories = categoryService.getCategories(SecurityUtils.getCurrentUserId(), type);
        return ResponseEntity.ok(ApiResponse.success(categories));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CategoryResponse>> createCategory(
            @Valid @RequestBody CategoryCreateRequest request
    ) {
        CategoryResponse category = categoryService.createCategory(SecurityUtils.getCurrentUserId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo danh mục thành công", category));
    }

    @PutMapping("/{categoryId}")
    public ResponseEntity<ApiResponse<CategoryResponse>> updateCategory(
            @PathVariable Long categoryId,
            @Valid @RequestBody CategoryUpdateRequest request
    ) {
        CategoryResponse category = categoryService.updateCategory(
                SecurityUtils.getCurrentUserId(),
                categoryId,
                request
        );
        return ResponseEntity.ok(ApiResponse.success(category));
    }

    @DeleteMapping("/{categoryId}")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long categoryId) {
        categoryService.deleteCategory(SecurityUtils.getCurrentUserId(), categoryId);
        return ResponseEntity.noContent().build();
    }
}
