import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { environment } from '../../../environments/environment';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.css'
})
export class UsersComponent implements OnInit {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  users: any[] = [];
  filteredUsers: any[] = [];
  searchTerm: string = '';
  partners: any[] = [];
  isLoading = true;
  isSaving = false;
  showAddModal = false;

  newUser = {
    email: '',
    password: '',
    name: '',
    msisdn: '',
    idBanqueExterne: ''
  };

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.isLoading = true;
    
    // 1. Chargement des Utilisateurs
    this.apiService.getUsers().subscribe({
      next: (res) => {
        // Filtrage dynamique selon l'environnement (exclut l'admin 6 ou 10)
        this.users = (res.users || [])
          .filter((u: any) => Number(u.idBanqueExterne) !== environment.adminBankId)
          .map((u: any) => {
            // Normalisation de la date pour l'affichage
            if (u.dtCreated && typeof u.dtCreated === 'string' && !u.dtCreated.includes('Z')) {
              u.dtCreated = u.dtCreated.trim().replace(' ', 'T') + 'Z';
            }
            return u;
          });
        
        this.filterUsers();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.notify.error('Erreur lors du chargement des utilisateurs.');
      }
    });

    // 2. Chargement des Partenaires (Banques)
    this.apiService.getPartners().subscribe({
      next: (res) => {
        // Filtrage dynamique également ici pour la liste déroulante d'ajout
        this.partners = (res.partners || []).filter((p: any) => Number(p.id) !== environment.adminBankId);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Erreur partners:', err);
      }
    });
  }

  onSearch() {
    this.filterUsers();
  }

  filterUsers() {
    if (!this.searchTerm) {
      this.filteredUsers = [...this.users];
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredUsers = this.users.filter(u =>
        u.name?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term) ||
        u.msisdn?.includes(term)
      );
    }
    this.cdr.detectChanges();
  }

  openModal() {
    this.showAddModal = true;
    this.newUser = { email: '', password: '', name: '', msisdn: '', idBanqueExterne: '' };
  }

  closeModal() {
    this.showAddModal = false;
  }

  onSubmit(form: any) {
    if (form.invalid) {
      this.notify.error('Veuillez remplir correctement tous les champs.');
      return;
    }

    this.isSaving = true;
    this.apiService.addUser(this.newUser).subscribe({
      next: () => {
        this.notify.success('Utilisateur ajouté avec succès.');
        this.isSaving = false;
        this.closeModal();
        this.loadData();
      },
      error: (err) => {
        this.isSaving = false;
        this.notify.error(err.error?.message || "Erreur lors de l'ajout.");
      }
    });
  }

  getPartnerName(id: number) {
    const p = this.partners.find(x => x.id === id);
    return p ? p.vcNom : 'Inconnu';
  }

  onlyNumbers(event: any) {
    const pattern = /[0-9]/;
    const inputChar = String.fromCharCode(event.charCode);
    if (!pattern.test(inputChar)) {
      event.preventDefault();
    }
  }
}
