import { CommonModule } from '@angular/common';
import { Component, LOCALE_ID, inject, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { ApiService, Transaction } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';

registerLocaleData(localeFr);

@Component({
  selector: 'app-transaction-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transaction-search.html',
  styleUrl: './transaction-search.css',
  providers: [{ provide: LOCALE_ID, useValue: 'fr-FR' }],
})
export class TransactionSearch {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  referenceInput = '';
  transaction: Transaction | null = null;
  isLoading = false;
  errorMessage = '';

  get statutLabel(): string {
    if (!this.transaction) return '';
    const statut = this.getStatus(this.transaction).toLowerCase();

    if (
      statut.includes('valid') ||
      statut.includes('réussi') ||
      statut.includes('reussi') ||
      statut.includes('success') ||
      statut.includes('confirmé')
    )
      return 'Validé';

    if (statut.includes('attente') || statut.includes('pending') || statut.includes('en cours'))
      return 'En attente';

    if (
      statut.includes('échec') ||
      statut.includes('echec') ||
      statut.includes('echoue') ||
      statut.includes('échoué') ||
      statut.includes('fail')
    )
      return 'Échoué';

    if (statut.includes('annul') || statut.includes('canceled') || statut.includes('cancelled'))
      return 'Annulé';

    return this.getStatus(this.transaction);
  }

  get statutClass(): string {
    const label = this.statutLabel.toLowerCase();
    if (label.includes('valid')) return 'badge-valide';
    if (label.includes('attente')) return 'badge-en_attente';
    if (label.includes('choué')) return 'badge-echec';
    if (label.includes('annul')) return 'badge-annule';
    return '';
  }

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

    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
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

  rechercher(): void {
    const ref = this.referenceInput.trim();
    this.errorMessage = '';
    this.transaction = null;

    if (!ref) {
      this.errorMessage = 'Veuillez saisir une référence.';
      this.notify.warning('Veuillez saisir une référence.');
      return;
    }

    this.isLoading = true;

    this.apiService.searchTransaction(ref).subscribe({
      next: (data: Transaction) => {
        console.log('Transaction trouvée:', data);
        this.isLoading = false;
        this.transaction = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || `Aucune transaction trouvée pour « ${ref} ».`;
        this.cdr.detectChanges();
      },
    });
  }

  reinitialiser(): void {
    this.referenceInput = '';
    this.transaction = null;
    this.errorMessage = '';
  }

  exporterCSV(): void {
    if (!this.transaction) return;
    const tx = this.transaction;
    const rows = [
      [
        'Référence',
        'Référence partenaire',
        'ID',
        'N° vignette',
        'Date',
        'Téléphone',
        'Plaque',
        'Châssis',
        'Description',
        'Type',
        'Mode achat',
        'Montant (GNF)',
        'Statut',
      ],
      [
        this.getRef(tx),
        tx.ReferencePartenaire || '',
        tx.id || '',
        tx.vcNumVignetteComplet || '',
        this.formatDateForExport(tx),
        this.getPhone(tx),
        tx.vcPlaque || '',
        tx.vcChassi || '',
        tx.vcDescription || '',
        tx.vcType || '',
        tx.vcModeAchat || '',
        this.getAmount(tx).toString(),
        this.statutLabel,
      ],
    ];
    const csv = rows.map((r) => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.getRef(tx)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    this.notify.success('Fichier CSV exporté avec succès.');
  }
}
