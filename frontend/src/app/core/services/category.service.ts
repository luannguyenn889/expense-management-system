import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import {
  Category,
  CategoryCreateRequest,
  CategoryType,
  CategoryUpdateRequest,
} from '../models/category.model';
import { unwrapApiResponse } from '../utils/api-response.util';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getCategories(type?: CategoryType): Observable<Category[]> {
    let params = new HttpParams();
    if (type) {
      params = params.set('type', type);
    }
    return this.http
      .get<ApiResponse<Category[]>>(`${this.apiUrl}/categories`, { params })
      .pipe(map(unwrapApiResponse));
  }

  createCategory(request: CategoryCreateRequest): Observable<Category> {
    return this.http
      .post<ApiResponse<Category>>(`${this.apiUrl}/categories`, request)
      .pipe(map(unwrapApiResponse));
  }

  updateCategory(categoryId: number, request: CategoryUpdateRequest): Observable<Category> {
    return this.http
      .put<ApiResponse<Category>>(`${this.apiUrl}/categories/${categoryId}`, request)
      .pipe(map(unwrapApiResponse));
  }

  deleteCategory(categoryId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/categories/${categoryId}`);
  }
}
