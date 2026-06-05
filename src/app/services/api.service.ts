import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface Transaction {
  // champs existants
  vcReference?: string;
  vcStatut?: string;
  vcMsisdn?: string;
  mMontant?: number;
  dtCreated?: string;
  ReferencePartenaire?: string;
  Reference?: string;
  reference?: string;
  DateTransaction?: string;
  date?: string;
  TelephoneClient?: string;
  Telephone?: string;
  telephoneClient?: string;
  phone?: string;
  Montant?: number;
  Amount?: number;
  MontantTransaction?: number;
  montant?: number;
  Statut?: string;
  Status?: string;
  StatutTransaction?: string;
  statut?: string;
  // nouveaux champs
  id?: string;
  vcChassi?: string;
  vcDescription?: string;
  vcModeAchat?: string;
  vcNumVignetteComplet?: string;
  vcPlaque?: string;
  vcPlaqueNonFormat?: string;
  vcType?: string;
  Type?: string;
  type?: string;
  Plaque?: string;
  plaque?: string;
  Ref?: string;
  Date?: string;
  [key: string]: any;
}

export interface TransactionsData {
  transactions: Transaction[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface VignetteCheckResponse {
  status: number;
  message: string;
  success?: boolean;
  env?: string;
  plaque?: string;
  data?: {
    status?: number;
    message?: string;
    data?: any;
    [key: string]: any;
  };
  external?: any;
}

export interface StatsData {
  totalMontant: number;
  reussies: number;
  enAttente: number;
  echecs: number;
  annulees: number;
  totalTransactions: number;
}

export interface PartnerData {
  user: {
    id: number;
    nom: string;
    email: string;
    telephone: string;
  };
  partner: any;
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private apiUrl = environment.apiUrl;
  private statsCache: StatsData | null = null;

  constructor(private http: HttpClient) {}

  // Utilitaire : extrait `res.data` si la réponse enveloppe les données
  private extractData<T>(res: any): T {
    // Si la réponse a une structure { success: true, data: ... }
    if (res && res.success === true && res.data !== undefined) {
      return res.data;
    }
    // Cas particulier où status est renvoyé dans le body (ancien pattern)
    if (res && res.status === 200 && res.data !== undefined) {
      return res.data;
    }
    return res;
  }

  // ─── Transaction Endpoints ─────────────────────────────────

  getTransactions(filters?: {
    startDate?: string;
    endDate?: string;
    reference?: string;
    phone?: string;
    page?: number;
    limit?: number;
  }): Observable<TransactionsData> {
    let params = new HttpParams();
    if (filters) {
      if (filters.startDate) params = params.set('startDate', filters.startDate);
      if (filters.endDate) params = params.set('endDate', filters.endDate);
      if (filters.reference) params = params.set('reference', filters.reference);
      if (filters.phone) params = params.set('phone', filters.phone);
      if (filters.page) params = params.set('page', filters.page.toString());
      if (filters.limit) params = params.set('limit', filters.limit.toString());
    }
    return this.http
      .get<any>(`${this.apiUrl}/transactions`, { params })
      .pipe(map((res) => this.extractData<TransactionsData>(res)));
  }

  searchTransaction(reference: string): Observable<Transaction> {
    return this.http
      .get<any>(`${this.apiUrl}/transactions/search/${encodeURIComponent(reference)}`)
      .pipe(map((res) => this.extractData<Transaction>(res)));
  }

  checkVignette(plaque: string, env: 'dev' | 'prod' = 'dev'): Observable<VignetteCheckResponse> {
    let params = new HttpParams().set('plaque', plaque).set('env', env);
    return this.http.get<VignetteCheckResponse>(`${this.apiUrl}/vignette/check`, { params });
  }

  // getStats(filters?: { startDate?: string; endDate?: string }): Observable<StatsData> {
  //   return this.getTransactions({
  //     ...filters,
  //     limit: 1000,
  //   }).pipe(
  //     map((data) => {
  //       const transactions = data.transactions;

  //       const reussies = transactions.filter((t) => t.vcStatut === 'Success').length;
  //       const annulees = transactions.filter((t) => t.vcStatut === 'CANCELED').length;
  //       const echecs = transactions.filter((t) => t.vcStatut === 'Failed').length;
  //       const enAttente = transactions.filter((t) => t.vcStatut === 'PENDING').length;

  //       const totalMontant = transactions
  //         .filter((t) => t.vcStatut === 'Success')
  //         .reduce((sum, t) => sum + (t.mMontant || 0), 0);

  //       return {
  //         totalMontant,
  //         reussies,
  //         enAttente,
  //         echecs,
  //         annulees,
  //         totalTransactions: data.pagination.total,
  //       };
  //     }),
  //   );
  // }

  getStats(filters?: { startDate?: string; endDate?: string }): Observable<StatsData> {
    let params = new HttpParams();
    if (filters) {
      if (filters.startDate) params = params.set('startDate', filters.startDate);
      if (filters.endDate) params = params.set('endDate', filters.endDate);
    }
    return this.http
      .get<any>(`${this.apiUrl}/transactions/stats`, { params })
      .pipe(map((res) => this.extractData<StatsData>(res)));
  }

  exportTransactions(filters?: {
    startDate?: string;
    endDate?: string;
    reference?: string;
    phone?: string;
  }): Observable<Blob> {
    let params = new HttpParams();
    if (filters) {
      if (filters.startDate) params = params.set('startDate', filters.startDate);
      if (filters.endDate) params = params.set('endDate', filters.endDate);
      if (filters.reference) params = params.set('reference', filters.reference);
      if (filters.phone) params = params.set('phone', filters.phone);
    }
    return this.http.get(`${this.apiUrl}/transactions/export`, {
      params,
      responseType: 'blob',
    });
  }

  // ─── Partner Endpoints ─────────────────────────────────────

  getPartnerProfile(): Observable<PartnerData> {
    return this.http
      .get<any>(`${this.apiUrl}/partners/profile`)
      .pipe(map((res) => this.extractData<PartnerData>(res)));
  }

  // ─── User Management ───────────────────────────────────────

  getUsers(): Observable<any> {
    return this.http
      .get<any>(`${this.apiUrl}/auth/users`)
      .pipe(map((res) => this.extractData<any>(res)));
  }

  addUser(userData: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/add-user`, userData);
  }

  getPartners(): Observable<any> {
    return this.http
      .get<any>(`${this.apiUrl}/partners`)
      .pipe(map((res) => this.extractData<any>(res)));
  }
}
