module Mxriana::Config
  # Server configuration
  PORT = ENV.fetch("PORT", "3000").to_i
  HOST = ENV.fetch("HOST", "127.0.0.1")
  ENV_NAME = ENV.fetch("KEMAL_ENV", "development")

  # Database configuration
  DB_PATH = ENV.fetch("MXRIANA_DB_PATH", "./mxriana.db")

  # Redis configuration
  REDIS_HOST = ENV.fetch("REDIS_HOST", "localhost")
  REDIS_PORT = ENV.fetch("REDIS_PORT", "6379").to_i

  # I2P configuration
  I2P_ENABLED = ENV.fetch("I2P_ENABLED", "true") == "true"
  I2P_SAM_HOST = ENV.fetch("I2P_SAM_HOST", "127.0.0.1")
  I2P_SAM_PORT = ENV.fetch("I2P_SAM_PORT", "7656").to_i

  # Message storage configuration
  MAX_MESSAGE_SIZE = ENV.fetch("MAX_MESSAGE_SIZE", "10485760").to_i # 10MB default
  MAX_ATTACHMENT_SIZE = ENV.fetch("MAX_ATTACHMENT_SIZE", "52428800").to_i # 50MB default
  CHUNK_SIZE = ENV.fetch("CHUNK_SIZE", "4194304").to_i # 4MB chunks

  # Message retention
  MESSAGE_RETENTION_DAYS = ENV.fetch("MESSAGE_RETENTION_DAYS", "90").to_i
  EPHEMERAL_MESSAGE_TTL_SECONDS = ENV.fetch("EPHEMERAL_MESSAGE_TTL", "3600").to_i

  # WebSocket configuration
  WS_PING_INTERVAL = ENV.fetch("WS_PING_INTERVAL", "30").to_i
  WS_TIMEOUT = ENV.fetch("WS_TIMEOUT", "300").to_i

  # JWT configuration
  JWT_SECRET = ENV.fetch("JWT_SECRET", "change_this_in_production_#{Random::Secure.hex(32)}")
  JWT_EXPIRY = ENV.fetch("JWT_EXPIRY", "86400").to_i # 24 hours

  # Rate limiting
  RATE_LIMIT_ENABLED = ENV.fetch("RATE_LIMIT_ENABLED", "true") == "true"
  RATE_LIMIT_REQUESTS = ENV.fetch("RATE_LIMIT_REQUESTS", "100").to_i
  RATE_LIMIT_WINDOW = ENV.fetch("RATE_LIMIT_WINDOW", "3600").to_i # 1 hour
end
