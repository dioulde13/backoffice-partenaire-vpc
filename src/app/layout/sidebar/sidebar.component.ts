import { Component, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.css'
})
export class SidebarComponent {
  private authService = inject(AuthService);
  
  @Input() isCollapsed = false;
  @Output() closeSidebar = new EventEmitter<void>();

  get isAdmin(): boolean {
    const user = this.authService.getCurrentUser();
    return user?.idBanqueExterne === environment.adminBankId;
  }

  onClose() {
    // On ne ferme automatiquement que sur mobile
    if (window.innerWidth <= 768) {
      this.closeSidebar.emit();
    }
  }
}
