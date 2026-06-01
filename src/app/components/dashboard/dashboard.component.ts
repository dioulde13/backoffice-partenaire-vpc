import {
  Component,
  OnInit,
  inject,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
  AfterViewInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ApiService, StatsData } from '../../services/api.service';
import { NotificationService } from '../../services/notification.service';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent implements OnInit, AfterViewInit {
  private apiService = inject(ApiService);
  private notify = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('statsChart') statsChartCanvas!: ElementRef;
  private chart: Chart | null = null;

  stats: StatsData = {
    totalMontant: 0,
    reussies: 0,
    enAttente: 0,
    echecs: 0,
    annulees: 0,
    totalTransactions: 0,
  };

  filter = {
    startDate: '',
    endDate: '',
  };

  isLoading = true;
  errorMessage = '';

  ngOnInit() {
    this.loadStats();
  }

  ngAfterViewInit() {
    this.initChart();
  }

  applyFilters() {
    this.loadStats();
  }

  resetFilters() {
    this.filter = { startDate: '', endDate: '' };
    this.loadStats();
  }

  loadStats() {
    this.isLoading = true;
    this.errorMessage = '';

    const params = {
      startDate: this.filter.startDate || undefined,
      endDate: this.filter.endDate || undefined,
    };

    this.apiService.getStats(params).subscribe({
      next: (data: StatsData) => {
        this.stats = data;
        this.isLoading = false;
        this.updateChart();
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'Erreur lors du chargement des statistiques.';
        this.notify.error('Impossible de charger les statistiques.');
      },
    });
  }

  private initChart() {
    if (!this.statsChartCanvas) return;

    const ctx = this.statsChartCanvas.nativeElement.getContext('2d');
    this.chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Réussies', 'En attente', 'Échecs', 'Annulées'],
        datasets: [
          {
            data: [
              this.stats.reussies,
              this.stats.enAttente,
              this.stats.echecs,
              this.stats.annulees,
            ],
            backgroundColor: ['#10b981', '#f59e0b', '#ef4444', '#6b7280'],
            borderWidth: 0,
            hoverOffset: 15,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              padding: 20,
              font: { family: 'Inter', size: 12 },
            },
          },
          tooltip: {
            backgroundColor: '#1f2937',
            padding: 12,
            titleFont: { size: 14 },
            bodyFont: { size: 13 },
            cornerRadius: 8,
            displayColors: true,
          },
        },
        cutout: '70%',
      },
    });
  }

  private updateChart() {
    if (this.chart) {
      this.chart.data.datasets[0].data = [
        this.stats.reussies,
        this.stats.enAttente,
        this.stats.echecs,
        this.stats.annulees,
      ];
      this.chart.update();
    }
  }

  get totalVignettes(): number {
    return this.stats.reussies + this.stats.enAttente + this.stats.echecs + this.stats.annulees;
  }

  barWidth(valeur: number): string {
    if (this.totalVignettes === 0) return '0%';
    return `${Math.round((valeur / this.totalVignettes) * 100)}%`;
  }
}
