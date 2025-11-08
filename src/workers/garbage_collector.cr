module Mxriana::Workers
  class GarbageCollector
    def self.run
      Log.info { "Starting garbage collector" }

      loop do
        begin
          # Delete old messages
          Mxriana::Models::Message.delete_old_messages(
            Mxriana::Config::MESSAGE_RETENTION_DAYS
          )

          # Delete delivered ephemeral messages
          Mxriana::Models::Message.delete_delivered_ephemeral

          # Delete orphaned chunks (future feature)
          # Mxriana::Services::AttachmentService.delete_orphaned_chunks

          Log.info { "Garbage collection completed" }

          # Run every hour
          sleep 1.hour
        rescue ex
          Log.error { "Garbage collector error: #{ex.message}" }
          sleep 1.hour
        end
      end
    end
  end
end
