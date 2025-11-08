require "json"

module Mxriana::Models
  class MessageEnvelope
    include JSON::Serializable

    property version : Int32
    property msg_id : String
    property sender_pub : String
    property recipient_pub_fingerprint : String
    property ephemeral_pub : String
    property hpke_encrypted_key : String
    property aead_nonce : String
    property aead_ciphertext : String
    property signature : String
    property timestamp : Int64

    def initialize(
      @version : Int32,
      @msg_id : String,
      @sender_pub : String,
      @recipient_pub_fingerprint : String,
      @ephemeral_pub : String,
      @hpke_encrypted_key : String,
      @aead_nonce : String,
      @aead_ciphertext : String,
      @signature : String,
      @timestamp : Int64,
    )
    end
  end

  class Message
    property id : Int64?
    property msg_id : String
    property sender_fingerprint : String
    property recipient_fingerprint : String
    property encrypted_envelope : Bytes
    property timestamp : Int64
    property ephemeral : Bool
    property delivered : Bool
    property created_at : Int64

    def initialize(
      @msg_id : String,
      @sender_fingerprint : String,
      @recipient_fingerprint : String,
      @encrypted_envelope : Bytes,
      @timestamp : Int64,
      @ephemeral : Bool = false,
    )
      @id = nil
      @delivered = false
      @created_at = Time.utc.to_unix
    end

    def self.create(msg : Message) : Message?
      begin
        Mxriana::DB.exec(
          "INSERT INTO messages (msg_id, sender_fingerprint, recipient_fingerprint, encrypted_envelope, timestamp, ephemeral, delivered, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          msg.msg_id,
          msg.sender_fingerprint,
          msg.recipient_fingerprint,
          msg.encrypted_envelope,
          msg.timestamp,
          msg.ephemeral ? 1 : 0,
          msg.delivered ? 1 : 0,
          msg.created_at
        )

        find_by_msg_id(msg.msg_id)
      rescue ex : SQLite3::Exception
        Log.error { "Failed to create message: #{ex.message}" }
        nil
      end
    end

    def self.find_by_msg_id(msg_id : String) : Message?
      Mxriana::DB.query_one?(
        "SELECT id, msg_id, sender_fingerprint, recipient_fingerprint, encrypted_envelope, timestamp, ephemeral, delivered, created_at FROM messages WHERE msg_id = ?",
        msg_id
      ) do |rs|
        msg = Message.new(
          msg_id: rs.read(String),
          sender_fingerprint: rs.read(String),
          recipient_fingerprint: rs.read(String),
          encrypted_envelope: rs.read(Bytes),
          timestamp: rs.read(Int64),
          ephemeral: rs.read(Int64) == 1
        )
        msg.id = rs.read(Int64)
        rs.read(Int64) # skip delivered
        msg.created_at = rs.read(Int64)
        msg
      end
    end

    def self.inbox_for(recipient_fingerprint : String, since : Int64? = nil, limit : Int32 = 100) : Array(Message)
      messages = [] of Message

      query = if since
                "SELECT id, msg_id, sender_fingerprint, recipient_fingerprint, encrypted_envelope, timestamp, ephemeral, delivered, created_at FROM messages WHERE recipient_fingerprint = ? AND timestamp > ? ORDER BY timestamp DESC LIMIT ?"
              else
                "SELECT id, msg_id, sender_fingerprint, recipient_fingerprint, encrypted_envelope, timestamp, ephemeral, delivered, created_at FROM messages WHERE recipient_fingerprint = ? ORDER BY timestamp DESC LIMIT ?"
              end

      if since
        Mxriana::DB.query(query, recipient_fingerprint, since, limit) do |rs|
          rs.each do
            msg = Message.new(
              msg_id: rs.read(String),
              sender_fingerprint: rs.read(String),
              recipient_fingerprint: rs.read(String),
              encrypted_envelope: rs.read(Bytes),
              timestamp: rs.read(Int64),
              ephemeral: rs.read(Int64) == 1
            )
            msg.id = rs.read(Int64)
            rs.read(Int64) # skip delivered
            msg.created_at = rs.read(Int64)
            messages << msg
          end
        end
      else
        Mxriana::DB.query(query, recipient_fingerprint, limit) do |rs|
          rs.each do
            msg = Message.new(
              msg_id: rs.read(String),
              sender_fingerprint: rs.read(String),
              recipient_fingerprint: rs.read(String),
              encrypted_envelope: rs.read(Bytes),
              timestamp: rs.read(Int64),
              ephemeral: rs.read(Int64) == 1
            )
            msg.id = rs.read(Int64)
            rs.read(Int64) # skip delivered
            msg.created_at = rs.read(Int64)
            messages << msg
          end
        end
      end

      messages
    end

    def self.mark_delivered(msg_id : String)
      Mxriana::DB.exec(
        "UPDATE messages SET delivered = 1 WHERE msg_id = ?",
        msg_id
      )
    end

    def self.delete(msg_id : String) : Bool
      result = Mxriana::DB.exec(
        "DELETE FROM messages WHERE msg_id = ?",
        msg_id
      )
      result.rows_affected > 0
    end

    def self.delete_old_messages(days : Int32)
      cutoff = Time.utc.to_unix - (days * 86400)
      Mxriana::DB.exec(
        "DELETE FROM messages WHERE timestamp < ?",
        cutoff
      )
    end

    def self.mark_read(msg_id : String)
      Mxriana::DB.exec(
        "UPDATE messages SET read = 1 WHERE msg_id = ?",
        msg_id
      )
    end

    def self.delete_delivered_ephemeral
      Mxriana::DB.exec(
        "DELETE FROM messages WHERE ephemeral = 1 AND delivered = 1"
      )
    end
  end

  class Chunk
    property id : Int64?
    property content_hash : String
    property encrypted_data : Bytes
    property size : Int64
    property created_at : Int64

    def initialize(
      @content_hash : String,
      @encrypted_data : Bytes,
      @size : Int64,
    )
      @id = nil
      @created_at = Time.utc.to_unix
    end

    def self.create(chunk : Chunk) : Chunk?
      begin
        Mxriana::DB.exec(
          "INSERT INTO chunks (content_hash, encrypted_data, size, created_at) VALUES (?, ?, ?, ?)",
          chunk.content_hash,
          chunk.encrypted_data,
          chunk.size,
          chunk.created_at
        )

        find_by_hash(chunk.content_hash)
      rescue ex : SQLite3::Exception
        # Chunk might already exist (deduplication)
        find_by_hash(chunk.content_hash)
      end
    end

    def self.find_by_hash(content_hash : String) : Chunk?
      Mxriana::DB.query_one?(
        "SELECT id, content_hash, encrypted_data, size, created_at FROM chunks WHERE content_hash = ?",
        content_hash
      ) do |rs|
        chunk = Chunk.new(
          content_hash: rs.read(String),
          encrypted_data: rs.read(Bytes),
          size: rs.read(Int64)
        )
        chunk.id = rs.read(Int64)
        chunk.created_at = rs.read(Int64)
        chunk
      end
    end

    def self.exists?(content_hash : String) : Bool
      count = Mxriana::DB.scalar(
        "SELECT COUNT(*) FROM chunks WHERE content_hash = ?",
        content_hash
      ).as(Int64)
      count > 0
    end
  end
end
