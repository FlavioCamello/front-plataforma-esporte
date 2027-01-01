import { Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../../core/auth/auth.service';
import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';
import { EventAssistantChatComponent } from '../event-assistant-chat/event-assistant-chat.component';

@Component({
  selector: 'app-event-assistant-page',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, EventAssistantChatComponent],
  templateUrl: './event-assistant-page.component.html',
  styleUrl: './event-assistant-page.component.scss',
})
export class EventAssistantPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly homeRoute = USER_HOME_ROUTE;
  readonly eventId = this.route.snapshot.paramMap.get('id');
  readonly isAdmin = computed(() => this.auth.currentUser()?.accountType === 'Admin');
  readonly backLink = computed(() =>
    this.eventId ? `${this.homeRoute}/eventos/${this.eventId}` : `${this.homeRoute}/eventos/novo`
  );
  readonly backLabel = computed(() => (this.eventId ? 'Voltar ao painel' : 'Voltar ao formulário'));

  async onEventCreated(eventId: string): Promise<void> {
    await this.router.navigateByUrl(`${this.homeRoute}/eventos/${eventId}/assistente`);
  }
}
