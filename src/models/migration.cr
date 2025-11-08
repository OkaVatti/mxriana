module Mxriana::Models
  class Migration
    def self.run
      create_users_table
      create_messages_table
      create_chunks_table
      create_devices_table
      create_message_reads_table
      create_sessions_table
      create_indices
      Log.info { "Database migrations completed" }
    end

    private def self.create_users_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS users (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE,
          fingerprint TEXT NOT NULL UNIQUE,
          ed25519_public_key TEXT NOT NULL,
          x25519_public_key TEXT NOT NULL,
          primary_domain TEXT NOT NULL DEFAULT 'mxriana.i2p',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        )
      SQL
    end

    private def self.create_messages_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          msg_id TEXT NOT NULL UNIQUE,
          sender_username TEXT NOT NULL,
          recipient_username TEXT NOT NULL,
          sender_fingerprint TEXT NOT NULL,
          recipient_fingerprint TEXT NOT NULL,
          encrypted_envelope BLOB NOT NULL,
          timestamp INTEGER NOT NULL,
          ephemeral INTEGER DEFAULT 0,
          delivered INTEGER DEFAULT 0,
          read INTEGER DEFAULT 0,
          created_at INTEGER NOT NULL
        )
      SQL
    end

    private def self.create_chunks_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS chunks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          content_hash TEXT NOT NULL UNIQUE,
          encrypted_data BLOB NOT NULL,
          size INTEGER NOT NULL,
          created_at INTEGER NOT NULL
        )
      SQL
    end

    private def self.create_devices_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS devices (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          device_id TEXT NOT NULL UNIQUE,
          username TEXT NOT NULL,
          user_fingerprint TEXT NOT NULL,
          device_public_key TEXT NOT NULL,
          signed_device_cert TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          last_seen INTEGER NOT NULL,
          FOREIGN KEY (username) REFERENCES users(username),
          FOREIGN KEY (user_fingerprint) REFERENCES users(fingerprint)
        )
      SQL
    end

    private def self.create_message_reads_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS message_reads (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          msg_id TEXT NOT NULL,
          device_id TEXT NOT NULL,
          read_at INTEGER NOT NULL,
          UNIQUE(msg_id, device_id),
          FOREIGN KEY (msg_id) REFERENCES messages(msg_id),
          FOREIGN KEY (device_id) REFERENCES devices(device_id)
        )
      SQL
    end

    private def self.create_sessions_table
      Mxriana::DB.exec <<-SQL
        CREATE TABLE IF NOT EXISTS sessions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_token TEXT NOT NULL UNIQUE,
          username TEXT NOT NULL,
          device_id TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL,
          FOREIGN KEY (username) REFERENCES users(username)
        )
      SQL
    end

    private def self.create_indices
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_users_fingerprint ON users(fingerprint)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_recipient_username ON messages(recipient_username, timestamp DESC)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_sender_username ON messages(sender_username, timestamp DESC)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_recipient ON messages(recipient_fingerprint, timestamp DESC)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_sender ON messages(sender_fingerprint, timestamp DESC)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_msg_id ON messages(msg_id)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_timestamp ON messages(timestamp DESC)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_messages_ephemeral ON messages(ephemeral, timestamp)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_chunks_hash ON chunks(content_hash)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_devices_username ON devices(username)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_devices_user ON devices(user_fingerprint)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_devices_id ON devices(device_id)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(session_token)"
      Mxriana::DB.exec "CREATE INDEX IF NOT EXISTS idx_sessions_username ON sessions(username)"
    end
  end
end
