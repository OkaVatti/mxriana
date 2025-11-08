require "kemal"
require "sqlite3"
require "sodium"
require "jwt"
require "redis"

# load application code - keep these; if they don't work with `require` you may need to require files individually
require "./config/*"
require "./models/*"
require "./crypto/*"
require "./services/*"
require "./controllers/*"
require "./workers/*"

module Mxriana
  VERSION = "0.1.0"

  # Initialize database
  DB_PATH = ENV.fetch("MXRIANA_DB_PATH", "./mxriana.db")
  # Avoid shadowing a `DB` constant used by other libraries: use DATABASE
  DATABASE = SQLite3::Database.open DB_PATH

  # Initialize Redis for pub/sub
  REDIS = Redis.new(
    host: ENV.fetch("REDIS_HOST", "localhost"),
    port: ENV.fetch("REDIS_PORT", "6379").to_i
  )

  # Run migrations (assumes this uses DATABASE or your models know where to look)
  Mxriana::Models::Migration.run

  # WebSocket connections registry
  WS_CONNECTIONS = Hash(String, HTTP::WebSocket).new

  # Start background workers
  spawn do
    Mxriana::Workers::DeliveryWorker.run
  end

  spawn do
    Mxriana::Workers::GarbageCollector.run
  end

  # Serve static files from public directory (Kemal helper)
  serve_static({"gzip" => true, "dir_listing" => false})

  # CORS configuration for I2P access (use Kemal filter `before`)
  before do |env|
    env.response.headers["Access-Control-Allow-Origin"] = "*"
    env.response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    env.response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
  end

  # OPTIONS handler for CORS preflight
  options "/*" do |env|
    env.response.status_code = 204
  end

  # Health check endpoint
  get "/health" do |env|
    env.response.content_type = "application/json"
    {status: "ok", version: VERSION}.to_json
  end

  # Authentication routes
  post "/api/register" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.register(env)
  end

  post "/api/login" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.login(env)
  end

  post "/api/logout" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.logout(env)
  end

  # User profile routes
  get "/api/user/profile" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.get_profile(env)
  end

  put "/api/user/settings" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.update_settings(env)
  end

  # Message routes
  post "/api/send" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.send_message(env)
  end

  get "/api/inbox" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.inbox(env)
  end

  get "/api/message/:id" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.get_message(env)
  end

  delete "/api/message/:id" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.delete_message(env)
  end

  # Attachment routes
  post "/api/upload-chunk" do |env|
    env.response.content_type = "application/json"
    Mxriana::Controllers::ApiController.upload_chunk(env)
  end

  get "/api/chunk/:hash" do |env|
    env.response.content_type = "application/octet-stream"
    Mxriana::Controllers::ApiController.get_chunk(env)
  end

  # WebSocket route for real-time notifications
  ws "/ws/:device_id" do |socket, env|
    Mxriana::Controllers::WsController.handle(socket, env)
  end

  # Catch-all route for SPA (serves index.html for client-side routing)
  get "/*" do |env|
    # Don't handle API routes
    if env.request.path.starts_with?("/api") || env.request.path.starts_with?("/ws")
      env.response.status_code = 404
      env.response.content_type = "application/json"
      {error: "Not found"}.to_json
    else
      # Serve index.html for all other routes (SPA)
      env.response.content_type = "text/html"
      if File.exists?("./public/index.html")
        File.read("./public/index.html")
      else
        env.response.status_code = 404
        "<!DOCTYPE html><html><head><title>mxriana</title></head><body><h1>mxriana</h1><p>Frontend not built. Run: cd client && pnpm run build</p></body></html>"
      end
    end
  end

  # Error handlers
  error 404 do |env|
    env.response.content_type = "application/json"
    {error: "Not found"}.to_json
  end

  error 500 do |env, ex|
    Log.error { "Internal error: #{ex.message}\n#{ex.backtrace.join("\n")}" }
    env.response.content_type = "application/json"
    {error: "Internal server error"}.to_json
  end

  # Graceful shutdown
  at_exit do
    Log.info { "Shutting down mxriana..." }

    # Close all WebSocket connections
    WS_CONNECTIONS.each do |device_id, socket|
      begin
        socket.close
      rescue ex
        Log.warn { "Error closing websocket #{device_id}: #{ex.message}" }
      end
    end
    WS_CONNECTIONS.clear

    # Close database connection
    begin
      DATABASE.close
    rescue ex
      Log.warn { "Error closing database: #{ex.message}" }
    end

    # Close Redis connection
    begin
      REDIS.close
    rescue ex
      Log.warn { "Error closing redis: #{ex.message}" }
    end

    Log.info { "Shutdown complete" }
  end

  # Server configuration
  Kemal.config.port = ENV.fetch("PORT", "3000").to_i
  Kemal.config.env = ENV.fetch("KEMAL_ENV", "development")
  Kemal.config.host_binding = ENV.fetch("HOST", "127.0.0.1")

  # Logging
  if Kemal.config.env == "production"
    Kemal.config.logging = true
  end

  # Startup messages
  Log.info { "=" * 60 }
  Log.info { "Starting mxriana v#{VERSION}" }
  Log.info { "Environment: #{Kemal.config.env}" }
  Log.info { "Listening on: #{Kemal.config.host_binding}:#{Kemal.config.port}" }
  Log.info { "Database: #{DB_PATH}" }
  Log.info { "Redis: #{ENV.fetch("REDIS_HOST", "localhost")}:#{ENV.fetch("REDIS_PORT", "6379")}" }
  Log.info { "=" * 60 }

  if ENV.fetch("I2P_ENABLED", "true") == "true"
    Log.info { "" }
    Log.info { "I2P Integration:" }
    Log.info { "  Configure your I2P HTTP server tunnel to point to:" }
    Log.info { "  #{Kemal.config.host_binding}:#{Kemal.config.port}" }
    Log.info { "  Your eepsite will be accessible via your I2P tunnel destination" }
    Log.info { "" }

    # Verify I2P setup in the background
    spawn do
      sleep 2.seconds
      Mxriana::Config::I2P.verify_setup
    end
  end

  # Start the server
  Kemal.run
end
