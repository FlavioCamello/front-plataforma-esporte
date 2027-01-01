import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';

@Component({
  selector: 'app-event-assistant-launch',
  standalone: true,
  imports: [RouterLink, MatIconModule],
  template: `
    <a class="launch" [routerLink]="href()">
      <span class="icon" aria-hidden="true"><mat-icon>forum</mat-icon></span>
      <span class="copy">
        <strong>{{ title() }}</strong>
        <small>{{ hint() }}</small>
      </span>
      <mat-icon class="go" aria-hidden="true">chevron_right</mat-icon>
    </a>
  `,
  styles: `
    :host { display: block; margin-top: 1rem; }
    .launch {
      display: flex;
      align-items: center;
      gap: 0.8rem;
      min-height: 4.6rem;
      padding: 0.95rem 1rem;
      border: 1px solid color-mix(in srgb, var(--brand-night) 12%, transparent);
      border-radius: var(--brand-radius);
      background: var(--brand-white);
      color: inherit;
      text-decoration: none;
    }
    .launch:focus-visible { outline: 2px solid var(--brand-pulse-dark); outline-offset: 2px; }
    .icon {
      flex: none;
      width: 2.4rem;
      height: 2.4rem;
      border-radius: 12px;
      display: grid;
      place-items: center;
      background: var(--brand-night);
      color: var(--brand-court);
    }
    .copy { flex: 1; min-width: 0; display: grid; gap: 0.15rem; }
    strong { font-size: 1.02rem; }
    small { color: color-mix(in srgb, var(--brand-night) 68%, transparent); font-size: 0.86rem; line-height: 1.4; }
    .go { color: color-mix(in srgb, var(--brand-night) 45%, transparent); }
  `,
})
export class EventAssistantLaunchComponent {
  readonly eventId = input<string | null>(null);
  readonly title = input('Conversar com o assistente');
  readonly hint = input('Conte o evento com suas palavras. A conversa abre em tela cheia.');

  readonly href = computed(() => {
    const eventId = this.eventId();
    return eventId
      ? `${USER_HOME_ROUTE}/eventos/${eventId}/assistente`
      : `${USER_HOME_ROUTE}/eventos/novo/assistente`;
  });
}
