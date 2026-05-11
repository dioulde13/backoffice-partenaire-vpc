import { Component, inject, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-otp',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './otp.component.html',
  styleUrl: './otp.component.css'
})
export class OtpComponent implements OnInit, AfterViewInit {
  otp1 = '';
  otp2 = '';
  otp3 = '';
  otp4 = '';

  isLoading = false;
  isResending = false;
  errorMessage = '';
  successMessage = '';
  attemptsRemaining = 5;

  @ViewChild('otp1Input') otp1Input!: ElementRef<HTMLInputElement>;
  @ViewChild('otp2Input') otp2Input!: ElementRef<HTMLInputElement>;
  @ViewChild('otp3Input') otp3Input!: ElementRef<HTMLInputElement>;
  @ViewChild('otp4Input') otp4Input!: ElementRef<HTMLInputElement>;

  private router = inject(Router);
  private authService = inject(AuthService);
  private notify = inject(NotificationService);

  // Délai pour éviter double-soumission
  private autoVerifyTimeout: any = null;

  ngOnInit() {
    // Redirect to login if no pending email
    if (!this.authService.getPendingEmail()) {
      this.router.navigate(['/login']);
    }
  }

  ngAfterViewInit() {
    // Focus automatique sur le premier champ
    setTimeout(() => {
      if (this.otp1Input) {
        this.otp1Input.nativeElement.focus();
      }
    }, 100);
  }

  get pendingEmail(): string {
    return this.authService.getPendingEmail();
  }

  // ─── Gestion du collage (Ctrl+V) ──────────────────────────────
  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pastedData = event.clipboardData?.getData('text') || '';
    // Extraire uniquement les chiffres du texte collé
    const digits = pastedData.replace(/\D/g, '').slice(0, 4);

    if (digits.length >= 1) this.otp1 = digits[0];
    if (digits.length >= 2) this.otp2 = digits[1];
    if (digits.length >= 3) this.otp3 = digits[2];
    if (digits.length >= 4) this.otp4 = digits[3];

    // Focus sur le dernier champ rempli ou le suivant
    if (digits.length >= 4) {
      this.otp4Input?.nativeElement.focus();
      // ✅ Auto-vérification après collage complet
      this.tryAutoVerify();
    } else if (digits.length === 3) {
      this.otp4Input?.nativeElement.focus();
    } else if (digits.length === 2) {
      this.otp3Input?.nativeElement.focus();
    } else if (digits.length === 1) {
      this.otp2Input?.nativeElement.focus();
    }
  }

  // ─── Navigation clavier entre les champs ──────────────────────
  onKeyUp(event: KeyboardEvent, index: number) {
    const key = event.key;

    // Naviguer vers le champ suivant si un chiffre est saisi
    if (key >= '0' && key <= '9') {
      if (index < 4) {
        this.getInputByIndex(index + 1)?.focus();
      }
      // ✅ Vérifier si les 4 champs sont remplis → auto-verify
      this.tryAutoVerify();
    }

    // Naviguer vers le champ précédent sur Backspace
    if (key === 'Backspace') {
      if (index > 1) {
        this.getInputByIndex(index - 1)?.focus();
      }
    }
  }

  // ─── Gestion de la saisie (empêche les non-chiffres) ──────────
  onInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    // Ne garder que le dernier chiffre saisi
    const cleaned = input.value.replace(/\D/g, '').slice(-1);

    switch (index) {
      case 1: this.otp1 = cleaned; break;
      case 2: this.otp2 = cleaned; break;
      case 3: this.otp3 = cleaned; break;
      case 4: this.otp4 = cleaned; break;
    }

    // ✅ Vérifier si les 4 champs sont remplis → auto-verify
    this.tryAutoVerify();
  }

  // ─── Auto-vérification quand les 4 chiffres sont remplis ──────
  private tryAutoVerify(): void {
    const otpCode = this.otp1 + this.otp2 + this.otp3 + this.otp4;
    if (otpCode.length === 4 && /^\d{4}$/.test(otpCode) && !this.isLoading) {
      // Petit délai pour laisser l'UI se mettre à jour
      if (this.autoVerifyTimeout) {
        clearTimeout(this.autoVerifyTimeout);
      }
      this.autoVerifyTimeout = setTimeout(() => {
        this.onVerify();
      }, 100);
    }
  }

  private getInputByIndex(index: number): HTMLInputElement | null {
    switch (index) {
      case 1: return this.otp1Input?.nativeElement || null;
      case 2: return this.otp2Input?.nativeElement || null;
      case 3: return this.otp3Input?.nativeElement || null;
      case 4: return this.otp4Input?.nativeElement || null;
      default: return null;
    }
  }

  // ─── Vérification OTP ─────────────────────────────────────────
  onVerify() {
    const otpCode = this.otp1 + this.otp2 + this.otp3 + this.otp4;

    if (otpCode.length !== 4) {
      this.errorMessage = 'Veuillez saisir les 4 chiffres du code.';
      this.notify.warning('Veuillez saisir les 4 chiffres du code.');
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.authService.verifyOtp(otpCode).subscribe({
      next: (res) => {
        // console.log("res: ", res);
        if (res.status === 200) {
          // Redirection immédiate
          this.router.navigate(['/dashboard']);
          this.notify.success('Connexion réussie !');
        } else {
          this.isLoading = false;
          this.errorMessage = res.message || 'Code OTP incorrect.';
          this.notify.error(this.errorMessage);
          if (res.attemptsRemaining !== undefined) {
            this.attemptsRemaining = res.attemptsRemaining;
          }
          this.clearOtp();
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'Code OTP incorrect.';
        this.notify.error(this.errorMessage);
        if (err.error?.attemptsRemaining !== undefined) {
          this.attemptsRemaining = err.error.attemptsRemaining;
        }
        this.clearOtp();
      }
    });
  }

  resendOtp(event: Event) {
    event.preventDefault();
    this.isResending = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.authService.resendOtp().subscribe({
      next: (res) => {
        this.isResending = false;
        if (res.status === 200) {
          this.successMessage = 'Un nouveau code a été envoyé à votre email.';
          this.notify.success('Nouveau code OTP envoyé avec succès.');
          this.clearOtp();
          // Re-focus sur le premier champ
          setTimeout(() => this.otp1Input?.nativeElement.focus(), 100);
        } else {
          this.errorMessage = res.message || 'Erreur lors du renvoi.';
          this.notify.error(this.errorMessage);
        }
      },
      error: (err) => {
        this.isResending = false;
        this.errorMessage = err.error?.message || 'Erreur lors du renvoi du code.';
        this.notify.error(this.errorMessage);
      }
    });
  }

  private clearOtp() {
    this.otp1 = '';
    this.otp2 = '';
    this.otp3 = '';
    this.otp4 = '';
    // Re-focus sur le premier champ après clear
    setTimeout(() => this.otp1Input?.nativeElement.focus(), 100);
  }
}
