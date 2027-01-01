import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { getAuthErrorMessage, mapAuthHttpError } from '../../../../core/auth/auth-http.util';
import { EventsApiService } from '../../../../core/events/events-api.service';
import {
  EventAssistantMessage,
  EventAssistantSession,
} from '../../../../core/models/event-assistant.model';

export type AssistantTextPart = { text: string; bold: boolean };
export type AssistantBlock = { kind: 'p' | 'li'; parts: AssistantTextPart[] };

@Component({
  selector: 'app-event-assistant-chat',
  standalone: true,
  imports: [FormsModule, RouterLink, MatButtonModule, MatIconModule],
  templateUrl: './event-assistant-chat.component.html',
  styleUrl: './event-assistant-chat.component.scss',
})
export class EventAssistantChatComponent implements OnInit, OnDestroy {
  private readonly eventsApi = inject(EventsApiService);
  private readonly zone = inject(NgZone);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly eventId = input<string | null>(null);
  readonly backLink = input('/home/eventos');
  readonly backLabel = input('Voltar');
  readonly eventCreated = output<string>();
  readonly eventChanged = output<void>();

  readonly session = signal<EventAssistantSession | null>(null);
  readonly draft = signal('');
  readonly loading = signal(false);
  readonly sending = signal(false);
  readonly listening = signal(false);
  readonly transcribing = signal(false);
  readonly micAvailable = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly messages = computed(() => this.session()?.messages ?? []);
  readonly canWrite = computed(() => this.session()?.canWrite !== false);
  readonly currentEventId = computed(() => this.session()?.eventId || this.eventId());
  readonly quotaLabel = computed(() => {
    const quota = this.session()?.quota;
    if (!quota) return '';
    return `${quota.dayUsed} de ${quota.dayLimit} hoje`;
  });
  readonly starters = [
    'Corrida de 10 km no dia 12 de abril, às 7h, em Campinas.',
    'Trail de 21 km com 800 vagas e primeiro lote a R$ 120.',
  ];

  @ViewChild('thread') private thread?: ElementRef<HTMLElement>;

  private mediaStream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recordTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      this.messages();
      this.sending();
      this.loading();
      if (!this.isBrowser || this.loading()) return;
      this.scheduleScrollToEnd();
    });
  }

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.micAvailable.set(
      typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
    );
    void this.startSession();
  }

  ngOnDestroy(): void {
    this.stopMic(false);
  }

  async startSession(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const eventId = this.eventId();
      const session = await firstValueFrom(
        eventId
          ? this.eventsApi.startAssistantEventSession(eventId)
          : this.eventsApi.startAssistantCreateSession()
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível abrir o assistente.'));
      this.session.set(session);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  useStarter(text: string): void {
    this.draft.set(text);
  }

  async send(): Promise<void> {
    const session = this.session();
    const content = this.draft().trim();
    if (!session || !content || this.sending()) return;

    this.sending.set(true);
    this.errorMessage.set(null);
    this.appendLocal({ role: 'user', content, createdAtUtc: new Date().toISOString() });
    this.draft.set('');
    try {
      const turn = await firstValueFrom(this.eventsApi.sendAssistantMessage(session.id, content)).catch(
        (err) => mapAuthHttpError(err, 'Não foi possível falar com o assistente.')
      );
      this.session.set(turn.session);
      this.afterTurn(turn.eventChanged, turn.eventId);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }

  async onPdfSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const session = this.session();
    if (!file || !session || this.sending()) return;
    if (file.size > 10 * 1024 * 1024) {
      this.errorMessage.set('O regulamento em PDF pode ter no máximo 10 MB.');
      return;
    }
    if (file.type && file.type !== 'application/pdf') {
      this.errorMessage.set('Envie o regulamento em PDF.');
      return;
    }

    this.sending.set(true);
    this.errorMessage.set(null);
    try {
      const turn = await firstValueFrom(
        this.eventsApi.attachAssistantRegulation(session.id, file)
      ).catch((err) => mapAuthHttpError(err, 'Não foi possível enviar o PDF.'));
      this.session.set(turn.session);
      this.afterTurn(true, turn.eventId);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }

  toggleMic(): void {
    if (!this.isBrowser || this.transcribing()) return;
    if (this.listening()) {
      this.stopMic(true);
      return;
    }
    void this.startMic();
  }

  trackMessage(index: number, message: EventAssistantMessage): string {
    return `${message.createdAtUtc}-${index}`;
  }

  visibleText(message: EventAssistantMessage): string {
    const content = message.content ?? '';
    if (message.role === 'user' && content.startsWith('Enviei o regulamento em PDF')) {
      return content.split('\n')[0];
    }
    return message.role === 'assistant' ? withPortugueseModalities(content) : content;
  }

  blocks(message: EventAssistantMessage): AssistantBlock[] {
    return parseAssistantText(this.visibleText(message));
  }

  private afterTurn(changed: boolean, eventId: string | null): void {
    if (eventId && !this.eventId()) {
      this.eventCreated.emit(eventId);
      return;
    }
    if (changed) this.eventChanged.emit();
  }

  private appendLocal(message: EventAssistantMessage): void {
    const session = this.session();
    if (!session) return;
    this.session.set({ ...session, messages: [...session.messages, message] });
  }

  private scheduleScrollToEnd(): void {
    queueMicrotask(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => this.scrollThread());
      });
    });
  }

  private scrollThread(): void {
    const el = this.thread?.nativeElement;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }

  private async startMic(): Promise<void> {
    if (!this.micAvailable()) {
      this.errorMessage.set('Este navegador não grava áudio. Digite a mensagem.');
      return;
    }
    this.errorMessage.set(null);
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      this.errorMessage.set('Permita o microfone neste site para falar. Ou digite a mensagem.');
      return;
    }

    const mimeType = this.recorderMime();
    this.chunks = [];
    try {
      this.recorder = mimeType
        ? new MediaRecorder(this.mediaStream, { mimeType })
        : new MediaRecorder(this.mediaStream);
    } catch {
      this.releaseStream();
      this.errorMessage.set('Não consegui iniciar a gravação. Digite a mensagem.');
      return;
    }

    this.recorder.ondataavailable = (event) => {
      if (event.data.size > 0) this.chunks.push(event.data);
    };
    this.recorder.onstop = () => {
      this.zone.run(() => {
        void this.finishRecording();
      });
    };
    this.recorder.start();
    this.listening.set(true);
    this.recordTimer = setTimeout(() => this.stopMic(true), 60_000);
  }

  private stopMic(transcribe: boolean): void {
    if (this.recordTimer) {
      clearTimeout(this.recordTimer);
      this.recordTimer = null;
    }
    const recorder = this.recorder;
    this.recorder = null;
    this.listening.set(false);
    if (!recorder) {
      this.releaseStream();
      return;
    }
    if (!transcribe) {
      recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
      this.releaseStream();
      this.chunks = [];
      return;
    }
    if (recorder.state !== 'inactive') recorder.stop();
    else void this.finishRecording();
  }

  private async finishRecording(): Promise<void> {
    this.releaseStream();
    const session = this.session();
    const type = (this.chunks[0]?.type || 'audio/webm').split(';')[0].trim() || 'audio/webm';
    const blob = new Blob(this.chunks, { type });
    this.chunks = [];
    if (!session || blob.size === 0) {
      this.errorMessage.set('Não ouvi nada. Toque no microfone e fale de novo.');
      return;
    }
    if (blob.size > 2 * 1024 * 1024) {
      this.errorMessage.set('A fala ficou longa demais. Grave um trecho mais curto.');
      return;
    }

    this.transcribing.set(true);
    this.errorMessage.set(null);
    try {
      const fileName = type.includes('ogg') ? 'fala.ogg' : type.includes('mp4') ? 'fala.mp4' : 'fala.webm';
      const result = await firstValueFrom(
        this.eventsApi.transcribeAssistantAudio(session.id, blob, fileName)
      ).catch((err) => mapAuthHttpError(err, 'Não consegui transcrever a fala agora. Tente de novo ou digite.'));
      const text = result.text?.trim();
      if (!text) {
        this.errorMessage.set('Não ouvi nada. Toque no microfone e fale de novo.');
        return;
      }
      const current = this.draft().trim();
      this.draft.set(current ? `${current} ${text}` : text);
    } catch (error) {
      this.errorMessage.set(getAuthErrorMessage(error));
    } finally {
      this.transcribing.set(false);
    }
  }

  private recorderMime(): string | undefined {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
    return candidates.find((type) => MediaRecorder.isTypeSupported(type));
  }

  private releaseStream(): void {
    this.mediaStream?.getTracks().forEach((track) => track.stop());
    this.mediaStream = null;
  }
}

const MODALITY_LABELS: Record<string, string> = {
  Running: 'Corrida',
  Trail: 'Trail',
  Walking: 'Caminhada',
  Cycling: 'Ciclismo',
  Swimming: 'Natação',
  Triathlon: 'Triathlon',
  Other: 'Outro',
};

function withPortugueseModalities(content: string): string {
  return content.replace(
    /\b(Running|Trail|Walking|Cycling|Swimming|Triathlon|Other)\b/g,
    (token) => MODALITY_LABELS[token] ?? token
  );
}

export function parseAssistantText(content: string): AssistantBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: AssistantBlock[] = [];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    const list = line.match(/^\s*[-*]\s+(.*)$/);
    blocks.push({
      kind: list ? 'li' : 'p',
      parts: splitBold(list ? list[1] : line),
    });
  }
  return blocks.length ? blocks : [{ kind: 'p', parts: [{ text: content, bold: false }] }];
}

function splitBold(text: string): AssistantTextPart[] {
  const parts: AssistantTextPart[] = [];
  const pattern = /\*\*(.+?)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index), bold: false });
    parts.push({ text: match[1], bold: true });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), bold: false });
  return parts.length ? parts : [{ text, bold: false }];
}
