require "socket"

module Mxriana::Config::I2P
  # I2P SAM (Simple Anonymous Messaging) integration
  # This module provides helpers for I2P tunnel configuration
  # Note: Actual tunnel creation is done via I2P router configuration

  class SamBridge
    property host : String
    property port : Int32
    property socket : TCPSocket?

    def initialize(@host = "127.0.0.1", @port = 7656)
    end

    def connect
      @socket = TCPSocket.new(@host, @port)
      handshake
    end

    def disconnect
      @socket.try &.close
      @socket = nil
    end

    private def handshake
      sock = @socket
      return unless sock

      # SAM handshake
      sock.puts "HELLO VERSION MIN=3.0 MAX=3.3\n"
      response = sock.gets

      unless response && response.includes?("HELLO REPLY RESULT=OK")
        raise "SAM handshake failed: #{response}"
      end

      Log.info { "Connected to I2P SAM bridge at #{@host}:#{@port}" }
    end

    def session_status
      sock = @socket
      return nil unless sock

      sock.puts "SESSION STATUS\n"
      sock.gets
    end
  end

  # Check I2P availability
  def self.check_availability
    begin
      bridge = SamBridge.new(
        Config::I2P_SAM_HOST,
        Config::I2P_SAM_PORT
      )
      bridge.connect
      status = bridge.session_status
      bridge.disconnect
      status
    rescue ex
      Log.warn { "I2P SAM bridge not available: #{ex.message}" }
      nil
    end
  end

  # Verify I2P setup
  def self.verify_setup
    if Config::I2P_ENABLED
      status = check_availability
      if status
        Log.info { "I2P SAM bridge is available" }
        Log.info { "Configure your I2P HTTP server tunnel to point to #{Config::HOST}:#{Config::PORT}" }
        Log.info { "Your eepsite will be accessible via your I2P tunnel destination" }
      else
        Log.warn { "I2P is enabled but SAM bridge is not reachable" }
        Log.warn { "Please ensure I2P router is running and SAM is enabled" }
      end
    end
  end
end
