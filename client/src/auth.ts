import { Keyring } from './keyrings';
import { ApiClient } from './api';

export interface User {
    username: string;
    fingerprint: string;
    email: string;
    alternate_email: string;
    ed25519_public_key: string;
    x25519_public_key: string;
    created_at: number;
}

export class AuthManager {
    private api: ApiClient;
    private keyring: Keyring;
    private sessionToken: string | null = null;
    private currentUser: User | null = null;

    constructor(api: ApiClient, keyring: Keyring) {
        this.api = api;
        this.keyring = keyring;
        this.loadSession();
    }

    async register(username: string, primaryDomain: string): Promise<boolean> {
        try {
            if (!this.keyring.hasKeys()) {
                await this.keyring.generateKeys();
            }

            const deviceId = this.keyring.getDeviceId();
            const registration = {
                ...this.keyring.getRegistrationData(),
                username,
                primary_domain: primaryDomain,
                device_id: deviceId
            };

            const result = await this.api.register(registration);

            if (result.status === 'ok') {
                this.sessionToken = result.session_token;
                this.currentUser = result.user;
                this.saveSession();
                return true;
            }

            return false;
        } catch (error) {
            console.error('Registration failed:', error);
            return false;
        }
    }

    async login(username: string): Promise<boolean> {
        try {
            if (!this.keyring.hasKeys()) {
                return false;
            }

            const deviceId = this.keyring.getDeviceId();

            // In production, implement proper challenge-response
            const challengeResponse = 'dummy_signature';

            const result = await this.api.login({
                username,
                challenge_response: challengeResponse,
                device_id: deviceId
            });

            if (result.status === 'ok') {
                this.sessionToken = result.session_token;
                this.currentUser = result.user;
                this.saveSession();
                return true;
            }

            return false;
        } catch (error) {
            console.error('Login failed:', error);
            return false;
        }
    }

    async logout(): Promise<void> {
        try {
            if (this.sessionToken) {
                await this.api.logout(this.sessionToken);
            }
        } catch (error) {
            console.error('Logout failed:', error);
        } finally {
            this.sessionToken = null;
            this.currentUser = null;
            this.clearSession();
        }
    }

    isAuthenticated(): boolean {
        return this.sessionToken !== null && this.currentUser !== null;
    }

    getUser(): User | null {
        return this.currentUser;
    }

    getToken(): string | null {
        return this.sessionToken;
    }

    private saveSession() {
        if (this.sessionToken && this.currentUser) {
            localStorage.setItem('mxriana_token', this.sessionToken);
            localStorage.setItem('mxriana_user', JSON.stringify(this.currentUser));
        }
    }

    private loadSession() {
        const token = localStorage.getItem('mxriana_token');
        const userJson = localStorage.getItem('mxriana_user');

        if (token && userJson) {
            this.sessionToken = token;
            try {
                this.currentUser = JSON.parse(userJson);
            } catch {
                this.clearSession();
            }
        }
    }

    private clearSession() {
        localStorage.removeItem('mxriana_token');
        localStorage.removeItem('mxriana_user');
    }
}