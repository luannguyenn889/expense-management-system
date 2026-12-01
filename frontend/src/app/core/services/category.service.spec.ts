import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { Category } from '../models/category.model';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let categoryService: CategoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    categoryService = TestBed.inject(CategoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should fetch categories with optional type filter', () => {
    const mockCategories: Category[] = [
      { categoryId: 1, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
    ];

    let result: Category[] | undefined;
    categoryService.getCategories('EXPENSE').subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne(
      (request) =>
        request.url === `${environment.apiUrl}/categories` &&
        request.params.get('type') === 'EXPENSE',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ code: 200, message: 'Success', data: mockCategories });

    expect(result).toEqual(mockCategories);
  });

  it('should create a new category', () => {
    const created: Category = {
      categoryId: 10,
      userId: 1,
      categoryName: 'Du lịch',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    let result: Category | undefined;
    categoryService
      .createCategory({ categoryName: 'Du lịch', categoryType: 'EXPENSE' })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ categoryName: 'Du lịch', categoryType: 'EXPENSE' });
    req.flush({ code: 201, message: 'Created', data: created });

    expect(result).toEqual(created);
  });

  it('should update an existing category', () => {
    const updated: Category = {
      categoryId: 10,
      userId: 1,
      categoryName: 'Du lịch & Nghỉ dưỡng',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    let result: Category | undefined;
    categoryService
      .updateCategory(10, { categoryName: 'Du lịch & Nghỉ dưỡng', categoryType: 'EXPENSE' })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories/10`);
    expect(req.request.method).toBe('PUT');
    req.flush({ code: 200, message: 'Success', data: updated });

    expect(result).toEqual(updated);
  });

  it('should delete a category by id', () => {
    let completed = false;
    categoryService.deleteCategory(10).subscribe(() => {
      completed = true;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories/10`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(completed).toBe(true);
  });

  it('should fetch all categories without type param when type is omitted', () => {
    let result: Category[] | undefined;
    categoryService.getCategories().subscribe((data) => {
      result = data;
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('type')).toBe(false);
    req.flush({ code: 200, message: 'Success', data: [] });

    expect(result).toEqual([]);
  });

  it('should send isShared flag when creating a shared category', () => {
    const shared: Category = {
      categoryId: 20,
      userId: null,
      categoryName: 'Y tế',
      categoryType: 'EXPENSE',
      isActive: true,
    };

    let result: Category | undefined;
    categoryService
      .createCategory({ categoryName: 'Y tế', categoryType: 'EXPENSE', isShared: true })
      .subscribe((data) => {
        result = data;
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories`);
    expect(req.request.body).toEqual({
      categoryName: 'Y tế',
      categoryType: 'EXPENSE',
      isShared: true,
    });
    req.flush({ code: 201, message: 'Created', data: shared });

    expect(result).toEqual(shared);
  });

  it('should throw error when backend returns null data on createCategory', () => {
    let caughtError: Error | undefined;
    categoryService
      .createCategory({ categoryName: 'Trùng', categoryType: 'EXPENSE' })
      .subscribe({
        error: (err: Error) => {
          caughtError = err;
        },
      });

    const req = httpTesting.expectOne(`${environment.apiUrl}/categories`);
    req.flush({ code: 400, message: 'Danh mục đã tồn tại', data: null });

    expect(caughtError?.message).toBe('Danh mục đã tồn tại');
  });
});
