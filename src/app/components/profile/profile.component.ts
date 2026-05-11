import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, UserProfile } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit {
  activeTab = 'info';
  private authService = inject(AuthService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  user = {
    name: '',
    handle: '',
    email: '',
    msisdn: '',
    partnerName: '',
    idBanqueExterne: null as number | null,
    btEnabled: true
  };

  passwords = {
    current: '',
    new: '',
    confirm: ''
  };

  isLoading = true;
  errorMessage = '';

  // Skeleton placeholder arrays
  skeletonFields = Array(6);

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    this.isLoading = true;
    this.errorMessage = '';

    // ✅ Utiliser AuthService.getMe() au lieu de apiService.getPartnerProfile()
    this.authService.getMe().subscribe({
      next: (res) => {
        this.isLoading = false;
        if (res.status === 200 && res.data) {
          const u: UserProfile = res.data;
          this.user = {
            name: u.name || '',
            handle: '@' + (u.name ? u.name.split(' ')[0].toLowerCase() : 'user'),
            email: u.email || '',
            msisdn: u.msisdn || '',
            partnerName: u.partnerName || 'N/A',
            idBanqueExterne: u.idBanqueExterne || null,
            btEnabled: u.btEnabled
          };
          this.cdr.detectChanges(); // ✅ Force le rafraîchissement
        }
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'Erreur lors du chargement du profil.';
        this.notify.error('Impossible de charger le profil.');
      }
    });
  }

  setTab(tab: string) {
    this.activeTab = tab;
  }

  saveInfo() {
    this.notify.success('Informations sauvegardées avec succès !');
  }

  changePassword() {
    if (this.passwords.new !== this.passwords.confirm) {
      this.notify.error('Les mots de passe ne correspondent pas.');
      return;
    }
    this.notify.success('Mot de passe modifié avec succès !');
    this.passwords = { current: '', new: '', confirm: '' };
  }

  onlyNumbers(event: any) {
    const pattern = /[0-9]/;
    const inputChar = String.fromCharCode(event.charCode);
    if (!pattern.test(inputChar)) {
      event.preventDefault();
    }
  }
}