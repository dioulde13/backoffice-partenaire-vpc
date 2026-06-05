import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, VignetteCheckResponse } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-vignette',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './vignette.component.html',
  styleUrls: ['./vignette.component.css'],
})
export class VignetteComponent {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  plaqueInput = '';
  environment: 'dev' | 'prod' = environment.env as 'dev' | 'prod';
  result: VignetteCheckResponse | null = null;
  isLoading = false;
  errorMessage = '';
  notFound = false;

  get resultData() {
    return this.result?.data?.data || null;
  }

  get resultMessage() {
    return this.result?.data?.message || this.result?.message || '';
  }

  get isValide(): boolean {
    const statut = String(this.resultData?.statut || this.resultData?.status || '')
      .toLowerCase()
      .trim();
    if (statut.includes('non')) return false;
    return statut.includes('valid') || statut.includes('pay') || statut.includes('ok');
  }

  get isNonPaye(): boolean {
    const statut = String(this.resultData?.statut || this.resultData?.status || '')
      .toLowerCase()
      .trim();
    return statut.includes('non');
  }

  verifier(): void {
    const plaque = this.plaqueInput.trim();
    this.errorMessage = '';
    this.notFound = false;
    this.result = null;

    if (!plaque) {
      this.errorMessage = 'Veuillez saisir un numéro de plaque.';
      this.notify.warning(this.errorMessage);
      return;
    }

    this.isLoading = true;

    this.apiService.checkVignette(plaque, this.environment).subscribe({
      next: (data) => {
        this.isLoading = false;
        this.result = data;

        const innerStatus = data?.data?.status;
        const innerData   = data?.data?.data;
        const innerMsg    = (data?.data?.message || data?.message || '').toLowerCase();

        const isNotFound =
          innerData === null ||
          innerData === undefined ||
          innerStatus === 404 ||
          innerMsg.includes('introuvable') ||
          innerMsg.includes('not found');

        if (isNotFound) {
          this.notFound = true;
          this.result = null;
        } else if (!data.success) {
          this.errorMessage = data.message || 'Une erreur est survenue.';
          this.notify.error(this.errorMessage);
        }

        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        const msg = (err.error?.message || '').toLowerCase();
        if (msg.includes('introuvable') || msg.includes('not found')) {
          this.notFound = true;
          this.result = null;
        } else {
          this.errorMessage = err.error?.message || 'Impossible de vérifier la vignette.';
          this.notify.error(this.errorMessage);
        }
        this.cdr.detectChanges();
      },
    });
  }

  reinitialiser(): void {
    this.plaqueInput = '';
    this.environment = environment.env as 'dev' | 'prod';
    this.result = null;
    this.errorMessage = '';
    this.notFound = false;
  }
}