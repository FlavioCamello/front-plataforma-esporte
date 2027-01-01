import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, OnInit, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { CanDeactivateFn, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { EventDetail, EventReadinessSectionKey } from '../../../../core/models/event.model';
import { USER_HOME_ROUTE } from '../../../../core/routing/app-routes';
import { EVENT_SECTIONS, EVENT_STATUS_LABELS } from '../event-sections';

export const confirmEventExit: CanDeactivateFn<{ form: FormGroup }> = ({ form }) =>
  !form.dirty || (inject(DOCUMENT).defaultView?.confirm(
    'Sair sem salvar? As alterações desta tela serão descartadas.'
  ) ?? true);

@Component({
  selector: 'app-event-editor',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './event-editor.component.html',
  styleUrl: './event-editor.component.scss',
})
export class EventEditorComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly event = input.required<EventDetail>();
  readonly section = input.required<EventReadinessSectionKey>();
  readonly form = input.required<FormGroup>();
  readonly editable = input.required<boolean>();
  readonly saving = input.required<boolean>();
  readonly error = input<string | null>(null);
  readonly save = output<string>();

  readonly menuOpen = signal(false);
  readonly sections = EVENT_SECTIONS;
  readonly statusLabels = EVENT_STATUS_LABELS;
  readonly index = computed(() => this.sections.findIndex(s => s.key === this.section()));
  readonly current = computed(() => this.sections[this.index()]);
  readonly next = computed(() => this.sections.at(this.index() + 1));
  readonly base = computed(() => `${USER_HOME_ROUTE}/eventos/${this.event().id}`);

  ngOnInit(): void {
    // A tela já recebeu os dados iniciais. Inclusões em FormArray e cópias de lotes
    // também precisam da proteção de saída, mesmo sem digitação.
    const form = this.form();
    form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => form.markAsDirty());
  }
}
