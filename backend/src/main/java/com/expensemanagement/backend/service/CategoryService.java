package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.CategoryCreateRequest;
import com.expensemanagement.backend.DTO.request.CategoryUpdateRequest;
import com.expensemanagement.backend.DTO.response.CategoryResponse;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.User;
import com.expensemanagement.backend.exception.ForbiddenException;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Objects;

@Service
public class CategoryService {

    private static final String TYPE_INCOME = "INCOME";
    private static final String TYPE_EXPENSE = "EXPENSE";
    private static final int MAX_CATEGORY_NAME_LENGTH = 100;

    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;

    public CategoryService(
            CategoryRepository categoryRepository,
            TransactionRepository transactionRepository,
            UserRepository userRepository
    ) {
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> getCategories(Long userId, String categoryType) {
        requireAuthenticatedUser(userId);
        String normalizedType = categoryType == null || categoryType.isBlank()
                ? null
                : normalizeCategoryType(categoryType);

        return categoryRepository.findVisibleCategories(userId, normalizedType).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public CategoryResponse createCategory(Long userId, CategoryCreateRequest request) {
        requireAuthenticatedUser(userId);
        if (request == null) {
            throw new IllegalArgumentException("Thông tin danh mục không hợp lệ");
        }

        String categoryName = normalizeCategoryName(request.getCategoryName());
        String categoryType = normalizeCategoryType(request.getCategoryType());
        boolean isShared = Boolean.TRUE.equals(request.getIsShared());
        if (isShared) {
            requireAdmin(userId);
        }

        Category category = Category.builder()
                .userId(isShared ? null : userId)
                .categoryName(categoryName)
                .categoryType(categoryType)
                .isActive(true)
                .build();

        return mapToResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse updateCategory(Long userId, Long categoryId, CategoryUpdateRequest request) {
        requireAuthenticatedUser(userId);
        if (categoryId == null || request == null) {
            throw new IllegalArgumentException("Thông tin cập nhật danh mục không hợp lệ");
        }

        Category category = getActiveCategory(categoryId);
        requireCategoryManagementPermission(userId, category);

        String categoryName = normalizeCategoryName(request.getCategoryName());
        String newType = request.getCategoryType() == null
                ? category.getCategoryType()
                : normalizeCategoryType(request.getCategoryType());

        if (!newType.equalsIgnoreCase(category.getCategoryType())
                && transactionRepository.existsByCategoryIdAndTransactionTypeNot(categoryId, newType)) {
            throw new IllegalArgumentException(
                    "Không thể đổi loại danh mục vì danh mục đang được sử dụng bởi giao dịch khác loại"
            );
        }

        category.setCategoryName(categoryName);
        category.setCategoryType(newType);
        return mapToResponse(categoryRepository.save(category));
    }

    @Transactional
    public void deleteCategory(Long userId, Long categoryId) {
        requireAuthenticatedUser(userId);
        if (categoryId == null) {
            throw new IllegalArgumentException("ID danh mục không hợp lệ");
        }

        Category category = getActiveCategory(categoryId);
        requireCategoryManagementPermission(userId, category);
        if (transactionRepository.existsByCategoryId(categoryId)) {
            throw new IllegalArgumentException("Không thể xóa danh mục đang được sử dụng bởi giao dịch");
        }

        categoryRepository.delete(category);
    }

    private Category getActiveCategory(Long categoryId) {
        return categoryRepository.findByCategoryIdAndIsActiveTrue(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Danh mục không tồn tại hoặc đã ngừng sử dụng"));
    }

    private void requireCategoryManagementPermission(Long userId, Category category) {
        if (category.getUserId() == null) {
            requireAdmin(userId);
        } else if (!Objects.equals(userId, category.getUserId())) {
            throw new ForbiddenException("Bạn không có quyền quản lý danh mục này");
        }
    }

    private void requireAdmin(Long userId) {
        boolean isAdmin = userRepository.findById(userId)
                .map(user -> User.ROLE_ADMIN.equals(user.getNormalizedRole()))
                .orElse(false);
        if (!isAdmin) {
            throw new ForbiddenException("Chỉ ADMIN mới có quyền quản lý danh mục dùng chung");
        }
    }

    private void requireAuthenticatedUser(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để quản lý danh mục");
        }
    }

    private String normalizeCategoryName(String categoryName) {
        if (categoryName == null || categoryName.isBlank()) {
            throw new IllegalArgumentException("Tên danh mục không được để trống");
        }
        String normalizedName = categoryName.trim();
        if (normalizedName.length() > MAX_CATEGORY_NAME_LENGTH) {
            throw new IllegalArgumentException("Tên danh mục tối đa 100 ký tự");
        }
        return normalizedName;
    }

    private String normalizeCategoryType(String categoryType) {
        if (categoryType == null || categoryType.isBlank()) {
            throw new IllegalArgumentException("Loại danh mục không được để trống");
        }
        String normalizedType = categoryType.trim().toUpperCase(Locale.ROOT);
        if (!TYPE_INCOME.equals(normalizedType) && !TYPE_EXPENSE.equals(normalizedType)) {
            throw new IllegalArgumentException("Loại danh mục chỉ chấp nhận INCOME hoặc EXPENSE");
        }
        return normalizedType;
    }

    private CategoryResponse mapToResponse(Category category) {
        return CategoryResponse.builder()
                .categoryId(category.getCategoryId())
                .userId(category.getUserId())
                .categoryName(category.getCategoryName())
                .categoryType(category.getCategoryType())
                .isActive(category.getIsActive())
                .createdAt(category.getCreatedAt())
                .updatedAt(category.getUpdatedAt())
                .build();
    }
}
