require "sodium"
require "base64"

module Mxriana::Crypto
  class KeyStore
    # Verify Ed25519 signature
    def self.verify_signature(public_key : String, message : Bytes, signature : String) : Bool
      begin
        pub_bytes = Base64.decode(public_key)
        sig_bytes = Base64.decode(signature)

        return false if pub_bytes.size != 32 || sig_bytes.size != 64

        verify_key = Sodium::Sign::PublicKey.new(pub_bytes)
        verify_key.verify(message, sig_bytes)
        true
      rescue ex
        Log.error { "Signature verification failed: #{ex.message}" }
        false
      end
    end

    # Compute SHA256 fingerprint
    def self.compute_fingerprint(public_key : String) : String
      begin
        pub_bytes = Base64.decode(public_key)
        digest = Sodium::Digest::SHA256.new
        hash = digest.digest(pub_bytes)
        Base64.strict_encode(hash)[0..42] # Truncate to 43 chars
      rescue ex
        Log.error { "Fingerprint computation failed: #{ex.message}" }
        ""
      end
    end

    # Generate random nonce for AEAD
    def self.generate_nonce : String
      nonce = Random::Secure.random_bytes(12)
      Base64.strict_encode(nonce)
    end

    # Verify message envelope structure and signature
    def self.verify_envelope(envelope_json : String) : Bool
      begin
        envelope = Mxriana::Models::MessageEnvelope.from_json(envelope_json)

        # Reconstruct canonical bytes for signature verification
        canonical = String.build do |str|
          str << envelope.version
          str << envelope.msg_id
          str << envelope.sender_pub
          str << envelope.recipient_pub_fingerprint
          str << envelope.ephemeral_pub
          str << envelope.hpke_encrypted_key
          str << envelope.aead_nonce
          str << envelope.aead_ciphertext
          str << envelope.timestamp
        end

        verify_signature(
          envelope.sender_pub,
          canonical.to_slice,
          envelope.signature
        )
      rescue ex
        Log.error { "Envelope verification failed: #{ex.message}" }
        false
      end
    end
  end
end
