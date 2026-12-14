import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { AuthApiService } from '../../../core/auth/auth-api.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../core/auth/auth-http.util';
import { environment } from '../../../../environments/environment';
import { BrandMarkComponent } from '../../../shared/brand-mark/brand-mark.component';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    BrandMarkComponent,
  ],
  templateUrl: './forgot-password.component.html',
  styleUrl: '../auth-card.scss',
})
export class ForgotPasswordComponent {
  private readonly authApi = inject(AuthApiService);
  private readonly fb = inject(FormBuilder);

  readonly mailInboxUrl = environment.mailInboxUrl;
  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly resetUrl = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.resetUrl.set(null);

    try {
      const result = await firstValueFrom(
        this.authApi.requestPasswordReset(this.form.controls.email.value)
      );
      this.successMessage.set(result.message);
      this.resetUrl.set(result.resetUrl?.trim() || null);
    } catch (error) {
      try {
        mapAuthHttpError(error, 'Não foi possível enviar o e-mail. Tente novamente.');
      } catch (mapped) {
        this.errorMessage.set(getAuthErrorMessage(mapped));
      }
    } finally {
      this.loading.set(false);
    }
  }
}
