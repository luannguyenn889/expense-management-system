import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

type ProfileTab = 'details' | 'password';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const currentPassword = control.get('currentPassword')?.value;
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  const errors: ValidationErrors = {};
  if (newPassword && confirmPassword && newPassword !== confirmPassword) {
    errors['passwordMismatch'] = true;
  }
  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors['sameAsCurrent'] = true;
  }
  return Object.keys(errors).length ? errors : null;
}

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Profile {
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);

  private savedProfile = this.authService.profile();
  protected readonly activeTab = signal<ProfileTab>('details');
  protected readonly successMessage = signal('');
  protected readonly errorMessage = signal('');
  protected readonly profileForm = this.formBuilder.nonNullable.group({
    fullName: [
      this.savedProfile.fullName,
      [Validators.required, Validators.pattern(/.*\S.*/), Validators.maxLength(100)],
    ],
    username: [
      this.savedProfile.username,
      [Validators.required, Validators.pattern(/.*\S.*/), Validators.maxLength(50)],
    ],
    email: [
      this.savedProfile.email || '',
      [Validators.required, Validators.email, Validators.maxLength(255)],
    ],
  });
  protected readonly passwordForm = this.formBuilder.nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator },
  );

  protected selectTab(tab: ProfileTab): void {
    this.activeTab.set(tab);
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  protected onSave(): void {
    this.successMessage.set('');
    this.errorMessage.set('');
    this.profileForm.markAllAsTouched();
    if (this.profileForm.invalid) {
      return;
    }

    const updatedProfile = {
      fullName: this.profileForm.controls.fullName.value.trim(),
      username: this.profileForm.controls.username.value.trim(),
      email: this.profileForm.controls.email.value.trim().toLowerCase(),
    };
    this.authService.updateProfile(updatedProfile).subscribe({
      next: (savedProfile) => {
        const saved = {
          fullName: savedProfile.fullName,
          username: savedProfile.username,
          email: savedProfile.email,
        };
        this.savedProfile = saved;
        this.profileForm.setValue(saved);
        this.successMessage.set('Cập nhật thông tin tài khoản thành công.');
      },
      error: (error) => {
        this.errorMessage.set(error?.error?.message || 'Không thể cập nhật thông tin tài khoản.');
      },
    });
  }

  protected onCancel(): void {
    this.profileForm.reset(this.savedProfile);
    this.profileForm.markAsPristine();
    this.successMessage.set('');
    this.errorMessage.set('');
  }

  protected onChangePassword(): void {
    this.successMessage.set('');
    this.errorMessage.set('');
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) {
      return;
    }

    this.authService.changePassword(this.passwordForm.getRawValue()).subscribe({
      next: () => {
        this.passwordForm.reset();
        this.successMessage.set('Đổi mật khẩu thành công.');
      },
      error: (error) => {
        this.errorMessage.set(error?.error?.message || 'Không thể đổi mật khẩu.');
      },
    });
  }

  protected onCancelPasswordChange(): void {
    this.passwordForm.reset();
    this.passwordForm.markAsPristine();
    this.successMessage.set('');
  }
}
