import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { Category } from '../../../core/models/category.model';
import { AuthService } from '../../../core/services/auth.service';
import { CategoryService } from '../../../core/services/category.service';
import { CategoryList } from './category-list';

describe('CategoryList Component', () => {
  const sampleCategories: Category[] = [
    { categoryId: 1, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
    { categoryId: 2, userId: 10, categoryName: 'Ăn trưa', categoryType: 'EXPENSE', isActive: true },
    { categoryId: 3, userId: 10, categoryName: 'Thưởng dự án', categoryType: 'INCOME', isActive: true },
  ];

  function setup(isAdmin = false) {
    const categoryService = {
      getCategories: vi.fn().mockReturnValue(of(sampleCategories)),
      createCategory: vi.fn().mockReturnValue(
        of({
          categoryId: 4,
          userId: 10,
          categoryName: 'Cà phê',
          categoryType: 'EXPENSE',
          isActive: true,
        }),
      ),
      updateCategory: vi.fn().mockReturnValue(
        of({
          categoryId: 2,
          userId: 10,
          categoryName: 'Ăn uống',
          categoryType: 'EXPENSE',
          isActive: true,
        }),
      ),
      deleteCategory: vi.fn().mockReturnValue(of(void 0)),
    };

    const authService = {
      isAdmin: signal(isAdmin),
    };

    TestBed.configureTestingModule({
      imports: [CategoryList],
      providers: [
        provideRouter([]),
        { provide: CategoryService, useValue: categoryService },
        { provide: AuthService, useValue: authService },
      ],
    });

    const fixture = TestBed.createComponent(CategoryList);
    fixture.detectChanges();
    return { fixture, categoryService };
  }

  it('should render categories and filter by Thu/Chi tabs', () => {
    const { fixture } = setup(false);
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('.category-item').length).toBe(3);

    const tabs = element.querySelectorAll<HTMLButtonElement>('.tab-button');
    tabs[1].click(); // Chi tiêu
    fixture.detectChanges();
    expect(element.querySelectorAll('.category-item').length).toBe(1);
    expect(element.textContent).toContain('Ăn trưa');

    tabs[2].click(); // Thu nhập
    fixture.detectChanges();
    expect(element.querySelectorAll('.category-item').length).toBe(2);
  });

  it('should hide edit/delete buttons on shared categories for regular users and show them for ADMIN', () => {
    const regular = setup(false);
    const regularItems = regular.fixture.nativeElement.querySelectorAll('.category-item');
    expect(regularItems[0].textContent).toContain('Mặc định');
    expect(regularItems[0].querySelectorAll('.action-btn').length).toBe(0);
    expect(regularItems[1].querySelectorAll('.action-btn').length).toBe(2);

    TestBed.resetTestingModule();

    const admin = setup(true);
    const adminItems = admin.fixture.nativeElement.querySelectorAll('.category-item');
    expect(adminItems[0].querySelectorAll('.action-btn').length).toBe(2);
  });

  it('should create a new category when form is valid', () => {
    const { fixture, categoryService } = setup(false);
    const element = fixture.nativeElement as HTMLElement;

    const nameInput = element.querySelector<HTMLInputElement>('#category-name')!;
    nameInput.value = 'Cà phê';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = element.querySelector<HTMLFormElement>('aside form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(categoryService.createCategory).toHaveBeenCalledWith({
      categoryName: 'Cà phê',
      categoryType: 'EXPENSE',
    });
    expect(element.textContent).toContain('Đã tạo danh mục "Cà phê" thành công.');
  });

  it('should edit and delete a personal category', () => {
    const { fixture, categoryService } = setup(false);
    const element = fixture.nativeElement as HTMLElement;

    const editBtn = element.querySelector<HTMLButtonElement>('button[aria-label="Sửa danh mục Ăn trưa"]')!;
    editBtn.click();
    fixture.detectChanges();

    const editInput = element.querySelector<HTMLInputElement>('#edit-category-name')!;
    editInput.value = 'Ăn uống';
    editInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const modalForm = element.querySelector<HTMLFormElement>('.modal-card form')!;
    modalForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(categoryService.updateCategory).toHaveBeenCalledWith(2, {
      categoryName: 'Ăn uống',
      categoryType: 'EXPENSE',
    });

    const deleteBtn = element.querySelector<HTMLButtonElement>('button[aria-label="Xóa danh mục Ăn trưa"]')!;
    deleteBtn.click();
    fixture.detectChanges();

    const confirmBtn = element.querySelector<HTMLButtonElement>('.danger-btn')!;
    confirmBtn.click();
    fixture.detectChanges();

    expect(categoryService.deleteCategory).toHaveBeenCalledWith(2);
  });

  it('should show error state when loading categories fails', () => {
    const categoryService = {
      getCategories: vi.fn().mockReturnValue(throwError(() => new Error('Lỗi mạng'))),
      createCategory: vi.fn(),
      updateCategory: vi.fn(),
      deleteCategory: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [CategoryList],
      providers: [
        provideRouter([]),
        { provide: CategoryService, useValue: categoryService },
        { provide: AuthService, useValue: { isAdmin: signal(false) } },
      ],
    });
    const fixture = TestBed.createComponent(CategoryList);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Lỗi mạng');
  });

  it('should filter categories by search keyword', () => {
    const { fixture } = setup(false);
    const el = fixture.nativeElement as HTMLElement;

    const searchInput = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    searchInput.value = 'Thưởng';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const items = el.querySelectorAll('.category-item');
    expect(items.length).toBe(1);
    expect(items[0].textContent).toContain('Thưởng dự án');
  });

  it('should show validation error when submitting blank category name', () => {
    const { fixture, categoryService } = setup(false);
    const el = fixture.nativeElement as HTMLElement;

    const form = el.querySelector<HTMLFormElement>('aside form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(categoryService.createCategory).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Tên danh mục không được để trống');
  });

  it('should allow ADMIN to create a shared category when isShared is checked', () => {
    const { fixture, categoryService } = setup(true);
    const el = fixture.nativeElement as HTMLElement;

    const nameInput = el.querySelector<HTMLInputElement>('#category-name')!;
    nameInput.value = 'Bảo hiểm';
    nameInput.dispatchEvent(new Event('input'));

    const sharedCheckbox = el.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    sharedCheckbox.click();
    fixture.detectChanges();

    const form = el.querySelector<HTMLFormElement>('aside form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(categoryService.createCategory).toHaveBeenCalledWith({
      categoryName: 'Bảo hiểm',
      categoryType: 'EXPENSE',
      isShared: true,
    });
  });

  it('should show error banner when deleting a category fails', () => {
    const { fixture, categoryService } = setup(false);
    categoryService.deleteCategory.mockReturnValue(
      throwError(() => new Error('Danh mục đang được sử dụng')),
    );
    const el = fixture.nativeElement as HTMLElement;

    el.querySelector<HTMLButtonElement>('button[aria-label="Xóa danh mục Ăn trưa"]')!.click();
    fixture.detectChanges();
    el.querySelector<HTMLButtonElement>('.danger-btn')!.click();
    fixture.detectChanges();

    expect(el.textContent).toContain('Danh mục đang được sử dụng');
  });
});
