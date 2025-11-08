module Mxriana::Services
  class PushDispatcher
    # Send notification to connected device
    def self.notify_device(device_id : String, notification : String) : Bool
      socket = Mxriana::WS_CONNECTIONS[device_id]?
      
      if socket
        begin
          socket.send(notification)
          Log.debug { "Notification sent to device #{device_id}" }
          true
        rescue ex
          Log.error { "Failed to send notification to #{device_id}: #{ex.message}" }
          Mxriana::WS_CONNECTIONS.delete(device_id)
          false
        end
      else
        Log.debug { "Device #{device_id} not connected" }
        false
      end
    end

    # Notify all devices for a user
    def self.notify_user(user_fingerprint : String, notification : String)
      # Find all connected devices for user
      devices_notified = 0
      
      Mxriana::WS_CONNECTIONS.each do |device_id, socket|
        # In production, verify device belongs to user via DB lookup
        if notify_device(device_id, notification)
          devices_notified += 1
        end
      end
      
      Log.info { "Notified #{devices_notified} devices for user #{user_fingerprint[0..7]}..." }
    end

    # Publish notification via Redis pub/sub (for multi-server setup)
    def self.publish_notification(channel : String, message : String)
      begin
        Mxriana::REDIS.publish(channel, message)
        Log.debug { "Published notification to channel #{channel}" }
      rescue ex
        Log.error { "Failed to publish to Redis: #{ex.message}" }
      end
    end

    # Subscribe to notifications (run in background fiber)
    def self.subscribe_notifications
      spawn do
        loop do
          begin
            Mxriana::REDIS.subscribe("mxriana:notifications") do |on|
              on.message do |channel, message|
                Log.debug { "Received notification from Redis: #{message}" }
                # Parse and dispatch to local connections
                dispatch_redis_notification(message)
              end
            end
          rescue ex
            Log.error { "Redis subscription error: #{ex.message}" }
            sleep 5.seconds
          end
        end
      end
    end

    private def self.dispatch_redis_notification(message : String)
      # Parse notification JSON and dispatch to appropriate devices
      begin
        data = JSON.parse(message)
        device_id = data["device_id"].as_s
        notification = data["notification"].to_json
        notify_device(device_id, notification)
      rescue ex
        Log.error { "Failed to parse Redis notification: #{ex.message}" }
      end
    end
  end
end