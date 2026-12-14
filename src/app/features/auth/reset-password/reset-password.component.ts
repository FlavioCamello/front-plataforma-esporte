import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

import { AuthApiService } from '../../../core/auth/auth-api.service';
import { getAuthErrorMessage, mapAuthHttpError } from '../../../core/auth/auth-http.util';
import { BrandMarkComponent } from '../../../shared/brand-mark/brand-mark.component';

@Component({
  selector: 'app-reset-password',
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
  templateUrl: './reset-password.component.html',
  styleUrl: '../auth-card.scss',
})
export class ResetPasswordComponent implements OnInit {
  private readonly authApi = inject(AuthApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly success = signal(false);
  readonly tokenPresent = signal(false);
  private token = '';

  readonly form = this.fb.nonNullable.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', [Validators.required]],
  });

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token')?.trim() ?? '';
    this.tokenPresent.set(this.token.length > 0);
    if (!this.token) {
      this.errorMessage.set('Link inválido. Peça um novo e-mail de recuperação.');
    }
  }

  async submit(): Promise<void> {
    if (!this.token) {
      this.errorMessage.set('Link inválido. Peça um novo e-mail de recuperação.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const password = this.form.controls.password.value;
    const confirmPassword = this.form.controls.confirmPassword.value;
    if (password !== confirmPassword) {
      this.errorMessage.set('Senha e confirmação de senha não conferem.');
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      await firstValueFrom(this.authApi.resetPassword(this.token, password, confirmPassword));
      this.success.set(true);
    } catch (error) {
      try {
        mapAuthHttpError(error, 'Não foi possível redefinir a senha. Tente novamente.');
      } catch (mapped) {
        this.errorMessage.set(getAuthErrorMessage(mapped));
      }
    } finally {
      this.loading.set(false);
    }
  }
}
