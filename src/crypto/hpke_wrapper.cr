require "sodium"
require "base64"

module Mxriana::Crypto
  # Simplified HPKE-style hybrid encryption using X25519 + ChaCha20-Poly1305
  # This implements a basic hybrid encryption pattern:
  # 1. Generate ephemeral X25519 keypair
  # 2. Perform DH with recipient's public key
  # 3. Use HKDF to derive AEAD key
  # 4. Encrypt data with ChaCha20-Poly1305
  class HpkeWrapper
    # Encrypt data for recipient
    # Returns tuple of (ephemeral_public_key, encrypted_key, nonce, ciphertext)
    def self.encrypt(
      recipient_x25519_pub : String,
      plaintext : Bytes
    ) : {String, String, String, String}
      # Generate ephemeral keypair
      ephemeral_secret = Sodium::CryptoBox::SecretKey.new
      ephemeral_public = ephemeral_secret.public_key
      
      # Recipient public key
      recipient_pub = Sodium::CryptoBox::PublicKey.new(Base64.decode(recipient_x25519_pub))
      
      # Perform DH
      shared_secret = Sodium::CryptoBox.new(ephemeral_secret, recipient_pub).shared_secret
      
      # Derive AEAD key using HKDF
      aead_key = derive_aead_key(shared_secret)
      
      # Generate nonce
      nonce = Random::Secure.random_bytes(12)
      
      # Encrypt with ChaCha20-Poly1305
      cipher = Sodium::Cipher::Aead::ChaCha20Poly1305IETF.new(aead_key)
      ciphertext = cipher.encrypt(plaintext, nonce: nonce)
      
      {
        Base64.strict_encode(ephemeral_public.to_slice),
        Base64.strict_encode(aead_key),
        Base64.strict_encode(nonce),
        Base64.strict_encode(ciphertext)
      }
    end

    # Decrypt data using recipient's private key
    def self.decrypt(
      recipient_x25519_secret : String,
      ephemeral_pub : String,
      encrypted_key : String,
      nonce : String,
      ciphertext : String
    ) : Bytes?
      begin
        # Recipient secret key
        secret_key = Sodium::CryptoBox::SecretKey.new(Base64.decode(recipient_x25519_secret))
        
        # Ephemeral public key
        eph_pub = Sodium::CryptoBox::PublicKey.new(Base64.decode(ephemeral_pub))
        
        # Perform DH to recover shared secret
        shared_secret = Sodium::CryptoBox.new(secret_key, eph_pub).shared_secret
        
        # Derive AEAD key
        aead_key = derive_aead_key(shared_secret)
        
        # Decrypt with ChaCha20-Poly1305
        cipher = Sodium::Cipher::Aead::ChaCha20Poly1305IETF.new(aead_key)
        plaintext = cipher.decrypt(
          Base64.decode(ciphertext),
          nonce: Base64.decode(nonce)
        )
        
        plaintext
      rescue ex
        Log.error { "Decryption failed: #{ex.message}" }
        nil
      end
    end

    # Derive AEAD key from shared secret using HKDF-like pattern
    private def self.derive_aead_key(shared_secret : Bytes) : Bytes
      # Simple HKDF-SHA256 derivation
      # In production, use proper HKDF implementation
      salt = "mxriana-hpke-v1".to_slice
      info = "aead-key".to_slice
      
      # Extract
      hasher = Sodium::Digest::SHA256.new
      hasher.update(salt)
      hasher.update(shared_secret)
      prk = hasher.final
      
      # Expand to 32 bytes for ChaCha20-Poly1305
      hasher2 = Sodium::Digest::SHA256.new
      hasher2.update(prk)
      hasher2.update(info)
      hasher2.update(Bytes[0x01])
      okm = hasher2.final
      
      okm[0..31]
    end

    # Encrypt symmetric key for message (simplified)
    def self.encrypt_message_key(
      recipient_x25519_pub : String,
      message_key : Bytes
    ) : {String, String}
      ephemeral_secret = Sodium::CryptoBox::SecretKey.new
      ephemeral_public = ephemeral_secret.public_key
      
      recipient_pub = Sodium::CryptoBox::PublicKey.new(Base64.decode(recipient_x25519_pub))
      
      box = Sodium::CryptoBox.new(ephemeral_secret, recipient_pub)
      
      # Use crypto_box for key encapsulation
      nonce = Random::Secure.random_bytes(24)
      encrypted = box.encrypt(message_key, nonce: nonce)
      
      combined = Bytes.new(nonce.size + encrypted.size)
      combined.copy_from(nonce)
      combined[nonce.size..].copy_from(encrypted)
      
      {
        Base64.strict_encode(ephemeral_public.to_slice),
        Base64.strict_encode(combined)
      }
    end
  end
end