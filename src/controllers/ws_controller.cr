module Mxriana::Controllers
  class WsController
    def self.handle(socket : HTTP::WebSocket, env : HTTP::Server::Context)
      device_id = env.params.url["device_id"]

      Log.info { "WebSocket connection from device: #{device_id}" }

      # Store connection
      Mxriana::WS_CONNECTIONS[device_id] = socket

      # Update device last_seen
      Mxriana::Models::Device.update_last_seen(device_id)

      # Send connection acknowledgement
      socket.send({
        type:      "connected",
        device_id: device_id,
        timestamp: Time.utc.to_unix,
      }.to_json)

      # Handle incoming messages
      socket.on_message do |message|
        handle_message(device_id, message, socket)
      end

      # Handle pings
      socket.on_ping do
        socket.pong
        Mxriana::Models::Device.update_last_seen(device_id)
      end

      # Handle close
      socket.on_close do |code, message|
        Log.info { "WebSocket closed for device #{device_id}: #{code} - #{message}" }
        Mxriana::WS_CONNECTIONS.delete(device_id)
      end

      # Keepalive ping loop
      spawn do
        loop do
          break if socket.closed?
          sleep Mxriana::Config::WS_PING_INTERVAL.seconds
          begin
            socket.ping
          rescue ex
            Log.error { "Ping failed for device #{device_id}: #{ex.message}" }
            break
          end
        end
      end
    rescue ex
      Log.error { "WebSocket error for device #{device_id}: #{ex.message}" }
      Mxriana::WS_CONNECTIONS.delete(device_id)
    end

    private def self.handle_message(device_id : String, message : String, socket : HTTP::WebSocket)
      begin
        data = JSON.parse(message)
        msg_type = data["type"].as_s

        case msg_type
        when "ping"
          socket.send({type: "pong", timestamp: Time.utc.to_unix}.to_json)
        when "ack"
          # Message delivery acknowledgement
          msg_id = data["msg_id"].as_s
          Mxriana::Models::Message.mark_delivered(msg_id)
          Log.debug { "Message #{msg_id} acknowledged by device #{device_id}" }
        when "subscribe"
          # Subscribe to specific channels (future feature)
          Log.debug { "Device #{device_id} subscribed to channels" }
        else
          Log.warn { "Unknown message type from device #{device_id}: #{msg_type}" }
        end
      rescue ex
        Log.error { "Failed to handle WebSocket message from #{device_id}: #{ex.message}" }
      end
    end
  end
end
