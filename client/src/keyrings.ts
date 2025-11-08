import { ed25519 } from '@noble/curves/ed25519';
import { x25519 } from '@noble/curves/ed25519';
import { sha256 } from '@noble/hashes/sha256';
import { randomBytes } from '@noble/hashes/utils';

export interface KeyPair {
    publicKey: Uint8Array;
    privateKey: Uint8Array;
}

export interface Keys {
    ed25519: KeyPair;
    x25519: KeyPair;
    fingerprint: string;
}

export class Keyring {
    private keys: Keys | null = null;
    private deviceId: string;

    constructor() {
        this.deviceId = this.generateDeviceId();
    }

    async init() {
        // Try to load keys from IndexedDB
        const stored = await this.loadFromStorage();
        if (stored) {
            this.keys = stored;
        }
    }

    hasKeys(): boolean {
        return this.keys !== null;
    }

    async generateKeys(): Promise<void> {
        // Generate Ed25519 keypair for signing
        const ed25519Private = ed25519.utils.randomPrivateKey();
        const ed25519Public = ed25519.getPublicKey(ed25519Private);

        // Generate X25519 keypair for encryption
        const x25519Private = x25519.utils.randomPrivateKey();
        const x25519Public = x25519.getPublicKey(x25519Private);

        // Compute fingerprint (SHA256 of Ed25519 public key)
        const fingerprintHash = sha256(ed25519Public);
        const fingerprint = this.bytesToBase64(fingerprintHash).substring(0, 43);

        this.keys = {
            ed25519: {
                publicKey: ed25519Public,
                privateKey: ed25519Private
            },
            x25519: {
                publicKey: x25519Public,
                privateKey: x25519Private
            },
            fingerprint
        };

        // Save to IndexedDB
        await this.saveToStorage(this.keys);
    }

    getFingerprint(): string | null {
        return this.keys?.fingerprint || null;
    }

    getDeviceId(): string {
        return this.deviceId;
    }

    getEd25519PublicKey(): string | null {
        if (!this.keys) return null;
        return this.bytesToBase64(this.keys.ed25519.publicKey);
    }

    getX25519PublicKey(): string | null {
        if (!this.keys) return null;
        return this.bytesToBase64(this.keys.x25519.publicKey);
    }

    getEd25519PrivateKey(): Uint8Array | null {
        return this.keys?.ed25519.privateKey || null;
    }

    getX25519PrivateKey(): Uint8Array | null {
        return this.keys?.x25519.privateKey || null;
    }

    getRegistrationData(): any {
        if (!this.keys) throw new Error('No keys available');

        return {
            fingerprint: this.keys.fingerprint,
            ed25519_public_key: this.bytesToBase64(this.keys.ed25519.publicKey),
            x25519_public_key: this.bytesToBase64(this.keys.x25519.publicKey)
        };
    }

    async exportKeys(passphrase: string): Promise<string> {
        if (!this.keys) throw new Error('No keys to export');

        // In production, encrypt with passphrase using Argon2 + ChaCha20-Poly1305
        // For now, just base64 encode (INSECURE - implement proper encryption)
        const exported = {
            ed25519_private: this.bytesToBase64(this.keys.ed25519.privateKey),
            x25519_private: this.bytesToBase64(this.keys.x25519.privateKey),
            ed25519_public: this.bytesToBase64(this.keys.ed25519.publicKey),
            x25519_public: this.bytesToBase64(this.keys.x25519.publicKey),
            fingerprint: this.keys.fingerprint
        };

        return JSON.stringify(exported);
    }

    async importKeys(exported: string, passphrase: string): Promise<void> {
        // In production, decrypt with passphrase
        const data = JSON.parse(exported);

        this.keys = {
            ed25519: {
                privateKey: this.base64ToBytes(data.ed25519_private),
                publicKey: this.base64ToBytes(data.ed25519_public)
            },
            x25519: {
                privateKey: this.base64ToBytes(data.x25519_private),
                publicKey: this.base64ToBytes(data.x25519_public)
            },
            fingerprint: data.fingerprint
        };

        await this.saveToStorage(this.keys);
    }

    private async loadFromStorage(): Promise<Keys | null> {
        try {
            const db = await this.openDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(['keys'], 'readonly');
                const store = tx.objectStore('keys');
                const request = store.get('main');

                request.onsuccess = () => {
                    const result = request.result;
                    if (result) {
                        resolve({
                            ed25519: {
                                publicKey: new Uint8Array(result.ed25519_public),
                                privateKey: new Uint8Array(result.ed25519_private)
                            },
                            x25519: {
                                publicKey: new Uint8Array(result.x25519_public),
                                privateKey: new Uint8Array(result.x25519_private)
                            },
                            fingerprint: result.fingerprint
                        });
                    } else {
                        resolve(null);
                    }
                };

                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error('Failed to load keys from storage:', error);
            return null;
        }
    }

    private async saveToStorage(keys: Keys): Promise<void> {
        try {
            const db = await this.openDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(['keys'], 'readwrite');
                const store = tx.objectStore('keys');

                const data = {
                    id: 'main',
                    ed25519_public: Array.from(keys.ed25519.publicKey),
                    ed25519_private: Array.from(keys.ed25519.privateKey),
                    x25519_public: Array.from(keys.x25519.publicKey),
                    x25519_private: Array.from(keys.x25519.privateKey),
                    fingerprint: keys.fingerprint
                };

                const request = store.put(data);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error('Failed to save keys to storage:', error);
            throw error;
        }
    }

    private openDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('mxriana', 1);

            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains('keys')) {
                    db.createObjectStore('keys', { keyPath: 'id' });
                }
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    private generateDeviceId(): string {
        const bytes = randomBytes(16);
        return this.bytesToBase64(bytes).substring(0, 22);
    }

    private bytesToBase64(bytes: Uint8Array): string {
        return btoa(String.fromCharCode(...bytes));
    }

    private base64ToBytes(base64: string): Uint8Array {
        return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    }
}