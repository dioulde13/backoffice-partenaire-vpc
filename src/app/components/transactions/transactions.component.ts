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
  styleUrl: './transactions.component.css',
})
export class TransactionsComponent implements OnInit, OnDestroy {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  filter = {
    startDate: '',
    endDate: '',
    reference: '',
    phone: '',
  };

  allTransactions: Transaction[] = [];
  filteredTransactions: Transaction[] = [];
  paginatedTransactions: Transaction[] = [];

  isLoading = true;
  errorMessage = '';
  isExporting = false;

  // Pagination
  currentPage = 1;
  totalPages = 1;
  totalItems = 0;
  itemsPerPage = 10;

  skeletonRows = Array(8);

  // Modal
  showModal = false;
  selectedTransaction: Transaction | null = null;

  ngOnInit() {
    this.loadAllData();
  }

  ngOnDestroy() {}

  loadAllData() {
    this.isLoading = true;
    this.errorMessage = '';

    this.apiService.getTransactions({ limit: 1000 }).subscribe({
      next: (data: TransactionsData) => {
        this.allTransactions = data.transactions || [];
        this.applyFilters();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ API Error:', err);
        this.isLoading = false;
        this.errorMessage = 'Erreur lors du chargement des données.';
      },
    });
  }

  applyFilters() {
    this.isLoading = true;

    setTimeout(() => {
      let results = [...this.allTransactions];

      if (this.filter.startDate) {
        const start = new Date(this.filter.startDate + 'T00:00:00Z').getTime();
        results = results.filter((tx) => {
          const txDate = new Date(this.getDate(tx)).getTime();
          return txDate >= start;
        });
      }

      if (this.filter.endDate) {
        const end = new Date(this.filter.endDate + 'T23:59:59Z').getTime();
        results = results.filter((tx) => {
          const txDate = new Date(this.getDate(tx)).getTime();
          return txDate <= end;
        });
      }

      if (this.filter.reference) {
        const ref = this.filter.reference.toLowerCase();
        results = results.filter(
          (tx) =>
            this.getRef(tx).toLowerCase().includes(ref) ||
            (tx.ReferencePartenaire && tx.ReferencePartenaire.toLowerCase().includes(ref)),
        );
      }

      if (this.filter.phone) {
        const phone = this.filter.phone;
        results = results.filter((tx) => this.getPhone(tx).includes(phone));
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

  updatePaginatedData() {
    const startIdx = (this.currentPage - 1) * this.itemsPerPage;
    const endIdx = startIdx + this.itemsPerPage;
    this.paginatedTransactions = this.filteredTransactions.slice(startIdx, endIdx);
  }

  resetFilters() {
    this.filter = { startDate: '', endDate: '', reference: '', phone: '' };
    this.applyFilters();
  }

  // ─── Getters ───────────────────────────────────────────────

  getRef(tx: Transaction): string {
    return (
      tx.vcReference || tx.ReferencePartenaire || tx.Reference || tx.reference || tx['Ref'] || ''
    );
  }

  getDate(tx: Transaction): string {
    const d = tx.dtCreated || tx.DateTransaction || tx.date || tx['Date'] || '';
    if (!d) return '';
    if (typeof d === 'string' && !d.includes('Z') && !d.includes('+')) {
      return d.trim().replace(' ', 'T') + 'Z';
    }
    return d;
  }

  formatDateForExport(tx: Transaction): string {
    const d = this.getDate(tx);
    if (!d) return '';
    const date = new Date(d);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  getPhone(tx: Transaction): string {
    return (
      tx.vcMsisdn ||
      tx.TelephoneClient ||
      tx.Telephone ||
      tx.telephoneClient ||
      tx.phone ||
      tx['Phone'] ||
      ''
    );
  }

  getAmount(tx: Transaction): number {
    return tx.mMontant || tx.Montant || tx.Amount || tx.MontantTransaction || tx.montant || 0;
  }

  getStatus(tx: Transaction): string {
    return tx.vcStatut || tx.Statut || tx.Status || tx.StatutTransaction || tx.statut || '';
  }

  getStatusLabel(tx: Transaction): string {
    const status = this.getStatus(tx);
    switch (status) {
      case 'Success':
        return 'Réussie';
      case 'PENDING':
        return 'En attente';
      case 'Failed':
        return 'Échouée';
      case 'CANCELED':
        return 'Annulée';
      default:
        return status || '—';
    }
  }

  getStatusClass(tx: Transaction): string {
    const status = this.getStatus(tx);
    switch (status) {
      case 'Success':
        return 'status-reussie';
      case 'PENDING':
        return 'status-attente';
      case 'Failed':
        return 'status-echec';
      case 'CANCELED':
        return 'status-annulee';
      default:
        return '';
    }
  }

  getType(tx: Transaction): string {
    return tx.vcType || tx['Type'] || tx['type'] || '';
  }

  getPlaque(tx: Transaction): string {
    return tx.vcPlaque || tx['Plaque'] || tx['plaque'] || tx.vcPlaqueNonFormat || '';
  }

  // ─── Pagination ────────────────────────────────────────────

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.updatePaginatedData();
      this.cdr.detectChanges();
    }
  }

  // ─── Modal ─────────────────────────────────────────────────

  openDetails(tx: Transaction) {
    this.selectedTransaction = tx;
    this.showModal = true;
    document.body.style.overflow = 'hidden';
  }

  closeDetails() {
    this.showModal = false;
    this.selectedTransaction = null;
    document.body.style.overflow = 'auto';
  }

  // ─── Exports ───────────────────────────────────────────────

  exportToExcel() {
    if (this.filteredTransactions.length === 0) {
      this.notify.error('Aucune donnée à exporter.');
      return;
    }

    const data = this.filteredTransactions.map((tx) => ({
      Date: this.formatDateForExport(tx),
      Référence: this.getRef(tx),
      'Réf. Partenaire': tx.ReferencePartenaire || '',
      Téléphone: this.getPhone(tx),
      Montant: this.getAmount(tx),
      Type: this.getType(tx),
      Catégorie: tx.vcDescription || '',
      Châssis: tx.vcChassi || '',
      Plaque: this.getPlaque(tx),
      'Mode Achat': tx.vcModeAchat || '',
      'N° Vignette': tx.vcNumVignetteComplet || '',
      Statut: this.getStatusLabel(tx),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Transactions');
    XLSX.writeFile(workbook, `transactions_${new Date().getTime()}.xlsx`);
  }

  exportToPdf() {
    if (this.filteredTransactions.length === 0) {
      this.notify.error('Aucune donnée à exporter.');
      return;
    }

    const doc = new jsPDF('l', 'mm', 'a4');
    doc.text('Historique des Transactions', 14, 15);

    const head = [
      [
        'Date',
        'Référence',
        'Réf. Partenaire',
        'Téléphone',
        'Montant',
        'Type',
        'Catégorie',
        'Châssis',
        'Plaque',
        'Mode',
        'Vignette',
        'Statut',
      ],
    ];

    const body = this.filteredTransactions.map((tx) => [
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
      this.getStatusLabel(tx),
    ]);

    autoTable(doc, {
      head,
      body,
      startY: 20,
      theme: 'grid',
      styles: { fontSize: 8 },
    });

    doc.save(`transactions_${new Date().getTime()}.pdf`);
  }
}
