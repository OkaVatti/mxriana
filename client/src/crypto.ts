import { ed25519 } from '@noble/curves/ed25519';
import { x25519 } from '@noble/curves/ed25519';
import { sha256 } from '@noble/hashes/sha256';
import { randomBytes } from '@noble/hashes/utils';
import { Keyring } from './keyrings';

export interface MessageContent {
    subject: string;
    body: string;
    attachments: any[];
}

export interface MessageEnvelope {
    version: number;
    msg_id: string;
    sender_pub: string;
    recipient_pub_fingerprint: string;
    ephemeral_pub: string;
    hpke_encrypted_key: string;
    aead_nonce: string;
    aead_ciphertext: string;
    signature: string;
    timestamp: number;
}

export class CryptoManager {
    async createMessageEnvelope(
        keyring: Keyring,
        recipientFingerprint: string,
        content: MessageContent
    ): Promise<MessageEnvelope> {
        // Generate message ID
        const msgId = this.generateMessageId();

        // Get sender keys
        const senderEd25519Pub = keyring.getEd25519PublicKey();
        if (!senderEd25519Pub) throw new Error('No sender public key');

        // Serialize message content
        const contentJson = JSON.stringify(content);
        const contentBytes = new TextEncoder().encode(contentJson);

        // Generate ephemeral X25519 keypair
        const ephemeralPrivate = x25519.utils.randomPrivateKey();
        const ephemeralPublic = x25519.getPublicKey(ephemeralPrivate);

        // For simplicity, we'll use a symmetric key approach
        // In production, implement proper HPKE or X25519 key encapsulation
        const messageKey = randomBytes(32);

        // Encrypt content with ChaCha20-Poly1305 simulation
        // Note: noble/hashes doesn't include ChaCha20, so we'll use a placeholder
        // In production, use @noble/ciphers or Web Crypto API
        const nonce = randomBytes(12);
        const ciphertext = await this.aeadEncrypt(messageKey, nonce, contentBytes);

        // Encrypt message key for recipient (simplified)
        const encryptedKey = this.bytesToBase64(messageKey); // INSECURE - implement proper key wrapping

        // Create envelope
        const timestamp = Math.floor(Date.now() / 1000);
        const envelope: MessageEnvelope = {
            version: 1,
            msg_id: msgId,
            sender_pub: senderEd25519Pub,
            recipient_pub_fingerprint: recipientFingerprint,
            ephemeral_pub: this.bytesToBase64(ephemeralPublic),
            hpke_encrypted_key: encryptedKey,
            aead_nonce: this.bytesToBase64(nonce),
            aead_ciphertext: this.bytesToBase64(ciphertext),
            signature: '',
            timestamp
        };

        // Sign envelope
        const canonical = this.canonicalizeEnvelope(envelope);
        const signature = await this.sign(keyring, canonical);
        envelope.signature = signature;

        return envelope;
    }

    async decryptMessageEnvelope(
        keyring: Keyring,
        envelopeJson: string
    ): Promise<MessageContent> {
        const envelope: MessageEnvelope = JSON.parse(envelopeJson);

        // Verify signature
        const canonical = this.canonicalizeEnvelope(envelope);
        const valid = await this.verify(
            envelope.sender_pub,
            canonical,
            envelope.signature
        );

        if (!valid) {
            throw new Error('Invalid signature');
        }

        // Decrypt message key (simplified - implement proper key unwrapping)
        const messageKey = this.base64ToBytes(envelope.hpke_encrypted_key);

        // Decrypt content
        const nonce = this.base64ToBytes(envelope.aead_nonce);
        const ciphertext = this.base64ToBytes(envelope.aead_ciphertext);
        const plaintext = await this.aeadDecrypt(messageKey, nonce, ciphertext);

        // Parse content
        const contentJson = new TextDecoder().decode(plaintext);
        return JSON.parse(contentJson);
    }

    private async sign(keyring: Keyring, message: Uint8Array): Promise<string> {
        const privateKey = keyring.getEd25519PrivateKey();
        if (!privateKey) throw new Error('No private key');

        const signature = ed25519.sign(message, privateKey);
        return this.bytesToBase64(signature);
    }

    private async verify(
        publicKeyB64: string,
        message: Uint8Array,
        signatureB64: string
    ): Promise<boolean> {
        try {
            const publicKey = this.base64ToBytes(publicKeyB64);
            const signature = this.base64ToBytes(signatureB64);
            return ed25519.verify(signature, message, publicKey);
        } catch {
            return false;
        }
    }

    private canonicalizeEnvelope(envelope: MessageEnvelope): Uint8Array {
        const canonical =
            envelope.version.toString() +
            envelope.msg_id +
            envelope.sender_pub +
            envelope.recipient_pub_fingerprint +
            envelope.ephemeral_pub +
            envelope.hpke_encrypted_key +
            envelope.aead_nonce +
            envelope.aead_ciphertext +
            envelope.timestamp.toString();

        return new TextEncoder().encode(canonical);
    }

    private generateMessageId(): string {
        const bytes = randomBytes(16);
        return this.bytesToBase64(bytes).substring(0, 22);
    }

    private async aeadEncrypt(
        key: Uint8Array,
        nonce: Uint8Array,
        plaintext: Uint8Array
    ): Promise<Uint8Array> {
        // Placeholder - implement with Web Crypto API ChaCha20-Poly1305
        // or use @noble/ciphers when available
        // For now, return plaintext (INSECURE)
        console.warn('AEAD encryption not implemented - using plaintext');
        return plaintext;
    }

    private async aeadDecrypt(
        key: Uint8Array,
        nonce: Uint8Array,
        ciphertext: Uint8Array
    ): Promise<Uint8Array> {
        // Placeholder - implement with Web Crypto API ChaCha20-Poly1305
        // For now, return ciphertext as plaintext (INSECURE)
        console.warn('AEAD decryption not implemented - using ciphertext as plaintext');
        return ciphertext;
    }

    private bytesToBase64(bytes: Uint8Array): string {
        return btoa(String.fromCharCode(...bytes));
    }

    private base64ToBytes(base64: string): Uint8Array {
        return Uint8Array.from(atob(base64), c => c.charCodeAt(0));
    }
}