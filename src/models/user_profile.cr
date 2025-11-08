require "json"

module Mxriana::Models
  class UserProfile
    include JSON::Serializable

    property id : Int64?
    property username : String
    property fingerprint : String
    property ed25519_public_key : String
    property x25519_public_key : String
    property primary_domain : String
    property created_at : Int64
    property updated_at : Int64

    def initialize(
      @username : String,
      @fingerprint : String,
      @ed25519_public_key : String,
      @x25519_public_key : String,
      @primary_domain : String = "mxriana.i2p",
    )
      now = Time.utc.to_unix
      @id = nil
      @created_at = now
      @updated_at = now
    end

    def email_address : String
      "#{@username}@#{@primary_domain}"
    end

    def alternate_address : String
      alt_domain = @primary_domain == "mxriana.i2p" ? "mx.i2p" : "mxriana.i2p"
      "#{@username}@#{alt_domain}"
    end

    def self.create(
      username : String,
      fingerprint : String,
      ed25519_pub : String,
      x25519_pub : String,
      primary_domain : String = "mxriana.i2p",
    ) : UserProfile?
      now = Time.utc.to_unix

      begin
        Mxriana::DB.exec(
          "INSERT INTO users (username, fingerprint, ed25519_public_key, x25519_public_key, primary_domain, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          username, fingerprint, ed25519_pub, x25519_pub, primary_domain, now, now
        )

        find_by_username(username)
      rescue ex : SQLite3::Exception
        Log.error { "Failed to create user: #{ex.message}" }
        nil
      end
    end

    def self.find_by_username(username : String) : UserProfile?
      Mxriana::DB.query_one?(
        "SELECT id, username, fingerprint, ed25519_public_key, x25519_public_key, primary_domain, created_at, updated_at FROM users WHERE username = ?",
        username
      ) do |rs|
        user = UserProfile.new(
          username: rs.read(String),
          fingerprint: rs.read(String),
          ed25519_public_key: rs.read(String),
          x25519_public_key: rs.read(String),
          primary_domain: rs.read(String)
        )
        user.id = rs.read(Int64)
        rs.read(String) # skip fingerprint again
        user.created_at = rs.read(Int64)
        user.updated_at = rs.read(Int64)
        user
      end
    end

    def self.find_by_fingerprint(fingerprint : String) : UserProfile?
      Mxriana::DB.query_one?(
        "SELECT id, username, fingerprint, ed25519_public_key, x25519_public_key, primary_domain, created_at, updated_at FROM users WHERE fingerprint = ?",
        fingerprint
      ) do |rs|
        user = UserProfile.new(
          username: rs.read(String),
          fingerprint: rs.read(String),
          ed25519_public_key: rs.read(String),
          x25519_public_key: rs.read(String),
          primary_domain: rs.read(String)
        )
        user.id = rs.read(Int64)
        rs.read(String) # skip username
        user.created_at = rs.read(Int64)
        user.updated_at = rs.read(Int64)
        user
      end
    end

    def self.find_by_email(email : String) : UserProfile?
      parts = email.split("@")
      return nil if parts.size != 2

      username = parts[0]
      domain = parts[1]

      return nil unless ["mxriana.i2p", "mx.i2p"].includes?(domain)

      find_by_username(username)
    end

    def self.exists_username?(username : String) : Bool
      count = Mxriana::DB.scalar(
        "SELECT COUNT(*) FROM users WHERE username = ?",
        username
      ).as(Int64)
      count > 0
    end

    def self.exists_fingerprint?(fingerprint : String) : Bool
      count = Mxriana::DB.scalar(
        "SELECT COUNT(*) FROM users WHERE fingerprint = ?",
        fingerprint
      ).as(Int64)
      count > 0
    end

    def update_primary_domain(domain : String) : Bool
      return false unless ["mxriana.i2p", "mx.i2p"].includes?(domain)

      @primary_domain = domain
      @updated_at = Time.utc.to_unix

      result = Mxriana::DB.exec(
        "UPDATE users SET primary_domain = ?, updated_at = ? WHERE username = ?",
        @primary_domain, @updated_at, @username
      )

      result.rows_affected > 0
    end

    def to_public_json
      {
        username:           @username,
        fingerprint:        @fingerprint,
        email:              email_address,
        alternate_email:    alternate_address,
        ed25519_public_key: @ed25519_public_key,
        x25519_public_key:  @x25519_public_key,
        created_at:         @created_at,
      }
    end
  end
end
