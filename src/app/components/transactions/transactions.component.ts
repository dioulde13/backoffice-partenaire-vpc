import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { ApiService, Transaction, TransactionsData } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-transactions',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './transactions.component.html',
  styleUrl: './transactions.component.css'
})
export class TransactionsComponent implements OnInit, OnDestroy {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  filter = {
    startDate: '',
    endDate: '',
    reference: '',
    phone: ''
  };

  allTransactions: Transaction[] = []; // Toute la donnée brute
  filteredTransactions: Transaction[] = []; // Donnée après filtres
  paginatedTransactions: Transaction[] = []; // Donnée affichée (page courante)

  isLoading = true;
  errorMessage = '';
  isExporting = false;

  // Pagination
  currentPage = 1;
  totalPages = 1;
  totalItems = 0;
  itemsPerPage = 10;

  // Skeleton placeholder array
  skeletonRows = Array(8);

  // Modal Detail
  showModal = false;
  selectedTransaction: Transaction | null = null;

  ngOnInit() {
    this.loadAllData();
  }

  ngOnDestroy() { }

  // Charge toutes les données au début
  loadAllData() {
    this.isLoading = true;
    this.errorMessage = '';

    // On récupère un large set (ex: 1000) pour permettre le filtre local
    this.apiService.getTransactions({ limit: 1000 }).subscribe({
      next: (data: TransactionsData) => {
        this.allTransactions = data.transactions || [];
        console.log(this.allTransactions);
        this.applyFilters(); // Initialise filteredTransactions
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ API Error:', err);
        this.isLoading = false;
        this.errorMessage = 'Erreur lors du chargement des données.';
        // this.notify.error('Impossible de charger les transactions.');
      }
    });
  }

  // Applique les filtres localement sur allTransactions
  applyFilters() {
    this.isLoading = true;

    // Petit timeout pour laisser l'UI afficher le loader si besoin
    setTimeout(() => {
      let results = [...this.allTransactions];

      // Filtre par Date Début
      if (this.filter.startDate) {
        // Force la date de début en début de journée UTC
        const start = new Date(this.filter.startDate + 'T00:00:00Z').getTime();
        results = results.filter(tx => {
          const dateStr = this.getDate(tx);
          const txDate = new Date(dateStr).getTime();
          return txDate >= start;
        });
      }

      // Filtre par Date Fin
      if (this.filter.endDate) {
        // Force la date de fin en fin de journée UTC
        const end = new Date(this.filter.endDate + 'T23:59:59Z').getTime();
        results = results.filter(tx => {
          const dateStr = this.getDate(tx);
          const txDate = new Date(dateStr).getTime();
          return txDate <= end;
        });
      }

      // Filtre par Référence
      if (this.filter.reference) {
        const ref = this.filter.reference.toLowerCase();
        results = results.filter(tx =>
          this.getRef(tx).toLowerCase().includes(ref) ||
          (tx.ReferencePartenaire && tx.ReferencePartenaire.toLowerCase().includes(ref))
        );
      }

      // Filtre par Téléphone
      if (this.filter.phone) {
        const phone = this.filter.phone;
        results = results.filter(tx => this.getPhone(tx).includes(phone));
      }

      this.filteredTransactions = results;
      this.totalItems = results.length;
      this.totalPages = Math.ceil(this.totalItems / this.itemsPerPage) || 1;
      this.currentPage = 1;
      this.updatePaginatedData();

      this.isLoading = false;
      this.cdr.detectChanges();
    }, 50);
  }

  // Met à jour la liste affichée selon la page
  updatePaginatedData() {
    const startIdx = (this.currentPage - 1) * this.itemsPerPage;
    const endIdx = startIdx + this.itemsPerPage;
    this.paginatedTransactions = this.filteredTransactions.slice(startIdx, endIdx);
  }

  // Reset all filters
  resetFilters() {
    this.filter = {
      startDate: '',
      endDate: '',
      reference: '',
      phone: ''
    };
    this.applyFilters();
    // this.notify.success('Filtres réinitialisés.');
  }

  getRef(tx: Transaction): string {
    return tx.vcReference || tx.ReferencePartenaire || tx.Reference || tx.reference || tx['Ref'] || '';
  }

  getDate(tx: Transaction): string {
    const d = tx.dtCreated || tx.DateTransaction || tx.date || tx['Date'] || '';
    if (!d) return '';
    // Si la date est une chaîne et n'a pas d'indicateur de fuseau horaire (Z ou +), on force UTC
    if (typeof d === 'string' && !d.includes('Z') && !d.includes('+')) {
      // Remplace l'espace par T pour le format ISO et ajoute Z
      return d.trim().replace(' ', 'T') + 'Z';
    }
    return d;
  }

  formatDateForExport(tx: Transaction): string {
    const d = this.getDate(tx);
    if (!d) return '';
    const date = new Date(d);
    const pad = (n: number) => n.toString().padStart(2, '0');
    
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  getPhone(tx: Transaction): string {
    return tx.vcMsisdn || tx.TelephoneClient || tx.Telephone || tx.telephoneClient || tx.phone || tx['Phone'] || '';
  }

  getAmount(tx: Transaction): number {
    return tx.mMontant || tx.Montant || tx.Amount || tx.MontantTransaction || tx.montant || 0;
  }

  getStatus(tx: Transaction): string {
    return tx.vcStatut || tx.Statut || tx.Status || tx.StatutTransaction || tx.statut || '';
  }

  getType(tx: Transaction): string {
    return tx.vcType || tx['Type'] || tx['type'] || '';
  }

  getPlaque(tx: Transaction): string {
    return tx.vcPlaque || tx['Plaque'] || tx['plaque'] || tx.vcPlaqueNonFormat || '';
  }

  getStatusClass(tx: Transaction): string {
    const status = this.getStatus(tx).toLowerCase();
    if (
      status.includes('valid') ||
      status.includes('réussi') ||
      status.includes('reussi') ||
      status.includes('success') ||
      status.includes('confirmé') ||
      status.includes('confirme')
    ) {
      return 'status-validé';
    }
    if (
      status.includes('attente') ||
      status.includes('pending') ||
      status.includes('en cours')
    ) {
      return 'status-en attente';
    }
    if (
      status.includes('échec') ||
      status.includes('echec') ||
      status.includes('echoue') ||
      status.includes('échoué') ||
      status.includes('fail') ||
      status.includes('annul')
    ) {
      return 'status-echoué';
    }
    return '';
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePaginatedData();
      this.cdr.detectChanges();
    }
  }

  openDetails(tx: Transaction) {
    this.selectedTransaction = tx;
    this.showModal = true;
    // Empêcher le scroll du body quand le modal est ouvert
    document.body.style.overflow = 'hidden';
  }

  closeDetails() {
    this.showModal = false;
    this.selectedTransaction = null;
    document.body.style.overflow = 'auto';
  }

  // ─── Exports Client-Side ───────────────────────────────────

  exportToExcel() {
    if (this.filteredTransactions.length === 0) {
      this.notify.error('Aucune donnée à exporter.');
      return;
    }

    const data = this.filteredTransactions.map(tx => ({
      'Date': this.formatDateForExport(tx),
      'Référence': this.getRef(tx),
      'Réf. Partenaire': tx.ReferencePartenaire || '',
      'Téléphone': this.getPhone(tx),
      'Montant': this.getAmount(tx),
      'Type': this.getType(tx),
      'Catégorie': tx.vcDescription || '',
      'Châssis': tx.vcChassi || '',
      'Plaque': this.getPlaque(tx),
      'Mode Achat': tx.vcModeAchat || '',
      'N° Vignette': tx.vcNumVignetteComplet || '',
      'Statut': this.getStatus(tx)
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Transactions');

    // Générer le fichier
    XLSX.writeFile(workbook, `transactions_${new Date().getTime()}.xlsx`);
    // this.notify.success('Export Excel réussi !');
  }

  exportToPdf() {
    if (this.filteredTransactions.length === 0) {
      this.notify.error('Aucune donnée à exporter.');
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4'); // Paysage
    doc.text('Historique des Transactions', 14, 15);

    const head = [['Date', 'Référence', 'Réf. Partenaire', 'Téléphone', 'Montant', 'Type', 'Catégorie', 'Châssis', 'Plaque', 'Mode', 'Vignette', 'Statut']];
    const body = this.filteredTransactions.map(tx => [
      this.formatDateForExport(tx),
      this.getRef(tx),
      tx.ReferencePartenaire || '',
      this.getPhone(tx),
      this.getAmount(tx) + ' GNF',
      this.getType(tx),
      tx.vcDescription || '',
      tx.vcChassi || '',
      this.getPlaque(tx),
      tx.vcModeAchat || '',
      tx.vcNumVignetteComplet || '',
      this.getStatus(tx)
    ]);

    autoTable(doc, {
      head: head,
      body: body,
      startY: 20,
      theme: 'grid',
      styles: { fontSize: 8 }
    });

    doc.save(`transactions_${new Date().getTime()}.pdf`);
    // this.notify.success('Export PDF réussi !');
  }
}