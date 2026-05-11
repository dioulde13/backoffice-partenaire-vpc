import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface LoginResponse {
  status: number;
  message: string;
  data?: {
    email: string;
    otpExpiryMinutes: number;
  };
}

export interface OtpResponse {
  status: number;
  message: string;
  data?: {
    token: string;
    user: UserProfile;
  };
  attemptsRemaining?: number;
}

// ✅ CORRECTION : correspond exactement au schéma réel
export interface UserProfile {
  id: number;
  email: string;
  name: string;           // ✅ "name" et non "nom"
  msisdn: string;         // ✅ "msisdn" et non "telephone"
  idBanqueExterne: number;// ✅ ajouté
  btEnabled: boolean;     // ✅ ajouté
  partnerName: string | null; // ✅ "partnerName" (colonne Partenaire)
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl;
  private currentUser = new BehaviorSubject<UserProfile | null>(null);
  public currentUser$ = this.currentUser.asObservable();

  private pendingEmail = '';

  constructor(private http: HttpClient, private router: Router) {
    const storedUser = localStorage.getItem('vpc_user');
    if (storedUser) {
      try {
        this.currentUser.next(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem('vpc_user');
      }
    }
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/login`, { email, password }).pipe(
      tap((res) => {
        if (res.status === 200) {
          this.pendingEmail = email;
        }
      })
    );
  }

  verifyOtp(otp: string): Observable<OtpResponse> {
    return this.http.post<OtpResponse>(`${this.apiUrl}/auth/verify-otp`, {
      email: this.pendingEmail,
      otp
    }).pipe(
      tap((res) => {
        if (res.status === 200 && res.data) {
          localStorage.setItem('vpc_token', res.data.token);
          localStorage.setItem('vpc_user', JSON.stringify(res.data.user));
          this.currentUser.next(res.data.user);
          this.pendingEmail = '';
        }
      })
    );
  }

  resendOtp(): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/auth/resend-otp`, {
      email: this.pendingEmail
    });
  }

  getMe(): Observable<{ status: number; data: UserProfile }> {
    return this.http.get<{ status: number; data: UserProfile }>(`${this.apiUrl}/auth/me`).pipe(
      tap((res) => {
        if (res.status === 200 && res.data) {
          // ✅ Mettre à jour le user en local si besoin
          localStorage.setItem('vpc_user', JSON.stringify(res.data));
          this.currentUser.next(res.data);
        }
      })
    );
  }

  logout() {
    localStorage.removeItem('vpc_token');
    localStorage.removeItem('vpc_user');
    this.currentUser.next(null);
    this.pendingEmail = '';
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('vpc_token');
  }

  isLoggedIn(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.exp * 1000 > Date.now();
    } catch {
      return false;
    }
  }

  getPendingEmail(): string {
    return this.pendingEmail;
  }

  setPendingEmail(email: string) {
    this.pendingEmail = email;
  }

  getCurrentUser(): UserProfile | null {
    return this.currentUser.getValue();
  }
}