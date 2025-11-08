require "json"

module Mxriana::Models
  class Session
    include JSON::Serializable

    property id : Int64?
    property session_token : String
    property username : String
    property device_id : String
    property created_at : Int64
    property expires_at : Int64

    def initialize(
      @session_token : String,
      @username : String,
      @device_id : String,
      @expires_at : Int64,
    )
      @id = nil
      @created_at = Time.utc.to_unix
    end

    def self.create(username : String, device_id : String, ttl : Int32 = 86400) : Session?
      token = generate_token
      now = Time.utc.to_unix
      expires = now + ttl

      begin
        Mxriana::DB.exec(
          "INSERT INTO sessions (session_token, username, device_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
          token, username, device_id, now, expires
        )

        find_by_token(token)
      rescue ex : SQLite3::Exception
        Log.error { "Failed to create session: #{ex.message}" }
        nil
      end
    end

    def self.find_by_token(token : String) : Session?
      Mxriana::DB.query_one?(
        "SELECT id, session_token, username, device_id, created_at, expires_at FROM sessions WHERE session_token = ?",
        token
      ) do |rs|
        session = Session.new(
          session_token: rs.read(String),
          username: rs.read(String),
          device_id: rs.read(String),
          expires_at: rs.read(Int64)
        )
        session.id = rs.read(Int64)
        rs.read(String) # skip token
        rs.read(String) # skip username
        session.created_at = rs.read(Int64)
        session
      end
    end

    def self.validate(token : String) : Session?
      session = find_by_token(token)
      return nil unless session

      if Time.utc.to_unix > session.expires_at
        delete(token)
        return nil
      end

      session
    end

    def self.delete(token : String)
      Mxriana::DB.exec("DELETE FROM sessions WHERE session_token = ?", token)
    end

    def self.delete_expired
      now = Time.utc.to_unix
      Mxriana::DB.exec("DELETE FROM sessions WHERE expires_at < ?", now)
    end

    private def self.generate_token : String
      Random::Secure.hex(32)
    end

    def expired? : Bool
      Time.utc.to_unix > @expires_at
    end
  end
end
