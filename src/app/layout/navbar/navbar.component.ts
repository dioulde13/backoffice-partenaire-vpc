import { Component, EventEmitter, Output, inject, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService, UserProfile } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent implements OnInit {
  @Output() toggleMenu = new EventEmitter<void>();

  isDropdownOpen = false;
  user: UserProfile | null = null;

  private authService = inject(AuthService);
  private router = inject(Router);
  private notify = inject(NotificationService);

  ngOnInit() {
    this.authService.currentUser$.subscribe(user => {
      this.user = user;
    });
  }

  get userInitials(): string {
    if (!this.user || !this.user.name) return 'U';
    const names = this.user.name.split(' ');
    if (names.length >= 2) {
      return (names[0][0] + names[1][0]).toUpperCase();
    }
    return this.user.name.substring(0, 2).toUpperCase();
  }

  get userHandle(): string {
    if (!this.user || !this.user.name) return '@user';
    return '@' + this.user.name.split(' ')[0].toLowerCase();
  }

  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const targetElement = event.target as HTMLElement;
    if (!targetElement.closest('.user-profile')) {
      this.isDropdownOpen = false;
    }
  }

  onLogout(event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.notify.info('Vous avez été déconnecté.');
    this.authService.logout();
  }
}