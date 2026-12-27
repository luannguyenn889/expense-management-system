package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.CategoryCreateRequest;
import com.expensemanagement.backend.DTO.request.CategoryUpdateRequest;
import com.expensemanagement.backend.DTO.response.CategoryResponse;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.User;
import com.expensemanagement.backend.exception.ForbiddenException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CategoryServiceTest {

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private CategoryService categoryService;

    @BeforeEach
    void setUp() {
        lenient().when(categoryRepository.save(any(Category.class))).thenAnswer(invocation -> {
            Category category = invocation.getArgument(0);
            if (category.getCategoryId() == null) {
                category.setCategoryId(11L);
            }
            return category;
        });
    }

    @Test
    void getCategories_returnsOnlyVisibleActiveCategoriesAndFiltersByType() {
        Category shared = Category.builder()
                .categoryId(1L).categoryName("Lương").categoryType("INCOME").isActive(true).build();
        when(categoryRepository.findVisibleCategories(7L, "INCOME")).thenReturn(List.of(shared));

        List<CategoryResponse> result = categoryService.getCategories(7L, " income ");

        assertThat(result).hasSize(1);
        assertThat(result.get(0).getCategoryName()).isEqualTo("Lương");
        verify(categoryRepository).findVisibleCategories(7L, "INCOME");
    }

    @Test
    void createCategory_trimsNameAndAssociatesCategoryWithCurrentUser() {
        CategoryCreateRequest request = CategoryCreateRequest.builder()
                .categoryName("  Ăn uống  ")
                .categoryType("expense")
                .build();

        CategoryResponse result = categoryService.createCategory(7L, request);

        ArgumentCaptor<Category> categoryCaptor = ArgumentCaptor.forClass(Category.class);
        verify(categoryRepository).save(categoryCaptor.capture());
        assertThat(categoryCaptor.getValue().getUserId()).isEqualTo(7L);
        assertThat(categoryCaptor.getValue().getCategoryName()).isEqualTo("Ăn uống");
        assertThat(categoryCaptor.getValue().getCategoryType()).isEqualTo("EXPENSE");
        assertThat(result.getCategoryId()).isEqualTo(11L);
    }

    @Test
    void createCategory_rejectsBlankNameOrUnsupportedType() {
        assertThatThrownBy(() -> categoryService.createCategory(7L, CategoryCreateRequest.builder()
                .categoryName("  ")
                .categoryType("INCOME")
                .build()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Tên danh mục");

        assertThatThrownBy(() -> categoryService.createCategory(7L, CategoryCreateRequest.builder()
                .categoryName("Khác")
                .categoryType("TRANSFER")
                .build()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("INCOME hoặc EXPENSE");
    }

    @Test
    void createCategory_sharedCategoryRequiresAdminAndStoresNullOwner() {
        when(userRepository.findById(7L)).thenReturn(Optional.of(User.builder()
                .userId(7L).role(User.ROLE_ADMIN).build()));

        CategoryResponse result = categoryService.createCategory(7L, CategoryCreateRequest.builder()
                .categoryName("Lương")
                .categoryType("INCOME")
                .isShared(true)
                .build());

        assertThat(result.getUserId()).isNull();
        verify(userRepository).findById(7L);
    }

    @Test
    void createCategory_regularUserCannotCreateSharedCategory() {
        when(userRepository.findById(7L)).thenReturn(Optional.of(User.builder()
                .userId(7L).role(User.ROLE_USER).build()));

        assertThatThrownBy(() -> categoryService.createCategory(7L, CategoryCreateRequest.builder()
                .categoryName("Lương")
                .categoryType("INCOME")
                .isShared(true)
                .build()))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("ADMIN");
        verify(categoryRepository, never()).save(any(Category.class));
    }

    @Test
    void updateCategory_renamesOwnedCategoryAndPreservesItsType() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryName("Cũ").categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));

        CategoryResponse result = categoryService.updateCategory(7L, 11L, CategoryUpdateRequest.builder()
                .categoryName("  Mới  ")
                .build());

        assertThat(result.getCategoryName()).isEqualTo("Mới");
        assertThat(result.getCategoryType()).isEqualTo("EXPENSE");
        verify(transactionRepository, never()).existsByCategoryIdAndTransactionTypeNot(anyLong(), anyString());
    }

    @Test
    void updateCategory_rejectsChangingTypeWhenExistingTransactionsWouldMismatch() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(transactionRepository.existsByCategoryIdAndTransactionTypeNot(11L, "INCOME")).thenReturn(true);

        assertThatThrownBy(() -> categoryService.updateCategory(7L, 11L, CategoryUpdateRequest.builder()
                .categoryName("Ăn uống")
                .categoryType("INCOME")
                .build()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đang được sử dụng");
        verify(categoryRepository, never()).save(any(Category.class));
    }

    @Test
    void updateCategory_rejectsEditingAnotherUsersCategory() {
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(Category.builder()
                .categoryId(11L).userId(8L).categoryName("Riêng tư").categoryType("EXPENSE").isActive(true).build()));

        assertThatThrownBy(() -> categoryService.updateCategory(7L, 11L, CategoryUpdateRequest.builder()
                .categoryName("Đổi tên")
                .build()))
                .isInstanceOf(ForbiddenException.class);
        verify(categoryRepository, never()).save(any(Category.class));
    }

    @Test
    void updateCategory_adminCanManageSharedCategory() {
        Category shared = Category.builder()
                .categoryId(11L).categoryName("Lương").categoryType("INCOME").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(shared));
        when(userRepository.findById(7L)).thenReturn(Optional.of(User.builder()
                .userId(7L).role(User.ROLE_ADMIN).build()));

        CategoryResponse result = categoryService.updateCategory(7L, 11L, CategoryUpdateRequest.builder()
                .categoryName("Thu nhập")
                .build());

        assertThat(result.getCategoryName()).isEqualTo("Thu nhập");
        verify(userRepository).findById(7L);
    }

    @Test
    void deleteCategory_rejectsCategoriesUsedByTransactions() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(transactionRepository.existsByCategoryId(11L)).thenReturn(true);

        assertThatThrownBy(() -> categoryService.deleteCategory(7L, 11L))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("đang được sử dụng");
        verify(categoryRepository, never()).delete(any(Category.class));
    }

    @Test
    void deleteCategory_deletesUnusedOwnedCategory() {
        Category category = Category.builder()
                .categoryId(11L).userId(7L).categoryName("Ăn uống").categoryType("EXPENSE").isActive(true).build();
        when(categoryRepository.findByCategoryIdAndIsActiveTrue(11L)).thenReturn(Optional.of(category));
        when(transactionRepository.existsByCategoryId(11L)).thenReturn(false);

        categoryService.deleteCategory(7L, 11L);

        verify(categoryRepository).delete(category);
    }
}
