require "digest/sha256"

module Mxriana::Services
  class AttachmentService
    # Upload encrypted chunk
    def self.upload_chunk(encrypted_data : Bytes) : String?
      # Compute content hash
      hash = Digest::SHA256.hexdigest(encrypted_data)
      
      # Check if chunk already exists (deduplication)
      return hash if Mxriana::Models::Chunk.exists?(hash)
      
      # Create chunk
      chunk = Mxriana::Models::Chunk.new(
        content_hash: hash,
        encrypted_data: encrypted_data,
        size: encrypted_data.size.to_i64
      )
      
      result = Mxriana::Models::Chunk.create(chunk)
      result ? hash : nil
    end

    # Retrieve chunk by hash
    def self.get_chunk(content_hash : String) : Bytes?
      chunk = Mxriana::Models::Chunk.find_by_hash(content_hash)
      chunk ? chunk.encrypted_data : nil
    end

    # Validate chunk size
    def self.validate_chunk_size(size : Int64) : Bool
      size > 0 && size <= Mxriana::Config::CHUNK_SIZE
    end

    # Delete orphaned chunks (not referenced by any messages)
    # This should be run periodically by garbage collector
    def self.delete_orphaned_chunks
      # This is a placeholder - in production, implement reference counting
      # or periodic cleanup based on chunk age
      Log.info { "Chunk garbage collection not yet implemented" }
    end
  end
end