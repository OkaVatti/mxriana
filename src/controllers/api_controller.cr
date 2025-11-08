require "json"

module Mxriana::Controllers
  class ApiController
    # POST /api/register
    def self.register(env)
      begin
        body = env.request.body
        return error_response(env, "Missing request body", 400) unless body

        data = JSON.parse(body.gets_to_end)

        # Extract registration data
        username = data["username"].as_s
        fingerprint = data["fingerprint"].as_s
        ed25519_pub = data["ed25519_public_key"].as_s
        x25519_pub = data["x25519_public_key"].as_s
        primary_domain = data["primary_domain"]?.try(&.as_s) || "mxriana.i2p"
        device_id = data["device_id"]?.try(&.as_s)

        # Validate username
        unless valid_username?(username)
          return error_response(env, "Invalid username format", 400)
        end

        # Validate domain
        unless ["mxriana.i2p", "mx.i2p"].includes?(primary_domain)
          return error_response(env, "Invalid domain", 400)
        end

        # Validate fingerprint matches public key
        computed_fpr = Mxriana::Crypto::KeyStore.compute_fingerprint(ed25519_pub)
        unless computed_fpr == fingerprint
          return error_response(env, "Fingerprint does not match public key", 400)
        end

        # Check if username already exists
        if Mxriana::Models::UserProfile.exists_username?(username)
          return error_response(env, "Username already taken", 409)
        end

        # Check if fingerprint already exists
        if Mxriana::Models::UserProfile.exists_fingerprint?(fingerprint)
          return error_response(env, "Keys already registered", 409)
        end

        # Create user
        user = Mxriana::Models::UserProfile.create(
          username,
          fingerprint,
          ed25519_pub,
          x25519_pub,
          primary_domain
        )

        if user
          # Create session if device_id provided
          session = nil
          if device_id
            session = Mxriana::Models::Session.create(username, device_id)
          end

          env.response.status_code = 201
          {
            status:        "ok",
            user:          user.to_public_json,
            session_token: session.try(&.session_token),
            message:       "User registered successfully",
          }.to_json
        else
          error_response(env, "Failed to create user", 500)
        end
      rescue ex : JSON::ParseException
        error_response(env, "Invalid JSON", 400)
      rescue ex
        Log.error { "Registration error: #{ex.message}\n#{ex.backtrace.join("\n")}" }
        error_response(env, "Internal error", 500)
      end
    end

    # POST /api/login
    def self.login(env)
      begin
        body = env.request.body
        return error_response(env, "Missing request body", 400) unless body

        data = JSON.parse(body.gets_to_end)

        username = data["username"].as_s
        challenge_response = data["challenge_response"].as_s
        device_id = data["device_id"].as_s

        # Find user
        user = Mxriana::Models::UserProfile.find_by_username(username)
        unless user
          return error_response(env, "Invalid credentials", 401)
        end

        # Verify challenge response (signed nonce)
        # In production, implement proper challenge-response
        # For now, we'll create a session

        session = Mxriana::Models::Session.create(username, device_id)

        if session
          {
            status:        "ok",
            user:          user.to_public_json,
            session_token: session.session_token,
          }.to_json
        else
          error_response(env, "Failed to create session", 500)
        end
      rescue ex : JSON::ParseException
        error_response(env, "Invalid JSON", 400)
      rescue ex
        Log.error { "Login error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # POST /api/logout
    def self.logout(env)
      begin
        token = env.request.headers["Authorization"]?.try(&.sub("Bearer ", ""))
        return error_response(env, "Missing authorization", 401) unless token

        Mxriana::Models::Session.delete(token)

        {status: "ok", message: "Logged out"}.to_json
      rescue ex
        Log.error { "Logout error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # GET /api/user/profile
    def self.get_profile(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        user = Mxriana::Models::UserProfile.find_by_username(session.username)
        return error_response(env, "User not found", 404) unless user

        {
          status: "ok",
          user:   user.to_public_json,
        }.to_json
      rescue ex
        Log.error { "Get profile error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # PUT /api/user/settings
    def self.update_settings(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        body = env.request.body
        return error_response(env, "Missing request body", 400) unless body

        data = JSON.parse(body.gets_to_end)

        user = Mxriana::Models::UserProfile.find_by_username(session.username)
        return error_response(env, "User not found", 404) unless user

        # Update primary domain if provided
        if primary_domain = data["primary_domain"]?.try(&.as_s)
          unless user.update_primary_domain(primary_domain)
            return error_response(env, "Failed to update domain", 400)
          end
        end

        {
          status: "ok",
          user:   user.to_public_json,
        }.to_json
      rescue ex : JSON::ParseException
        error_response(env, "Invalid JSON", 400)
      rescue ex
        Log.error { "Update settings error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # POST /api/send
    def self.send_message(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        body = env.request.body
        return error_response(env, "Missing request body", 400) unless body

        envelope_json = body.gets_to_end

        # Verify envelope signature and structure
        unless Mxriana::Crypto::KeyStore.verify_envelope(envelope_json)
          return error_response(env, "Invalid envelope signature", 400)
        end

        envelope = Mxriana::Models::MessageEnvelope.from_json(envelope_json)

        # Resolve recipient by email or fingerprint
        recipient = resolve_recipient(envelope.recipient_pub_fingerprint)
        unless recipient
          return error_response(env, "Recipient not found", 404)
        end

        # Get sender
        sender = Mxriana::Models::UserProfile.find_by_username(session.username)
        return error_response(env, "Sender not found", 404) unless sender

        # Compute sender fingerprint
        sender_fpr = Mxriana::Crypto::KeyStore.compute_fingerprint(envelope.sender_pub)

        # Verify sender fingerprint matches session user
        unless sender_fpr == sender.fingerprint
          return error_response(env, "Sender fingerprint mismatch", 403)
        end

        # Create message record
        message = Mxriana::Models::Message.new(
          msg_id: envelope.msg_id,
          sender_username: sender.username,
          recipient_username: recipient.username,
          sender_fingerprint: sender_fpr,
          recipient_fingerprint: recipient.fingerprint,
          encrypted_envelope: envelope_json.to_slice,
          timestamp: envelope.timestamp,
          ephemeral: false
        )

        result = Mxriana::Models::Message.create(message)

        if result
          # Send real-time notification
          notification = {
            type:      "new_message",
            msg_id:    envelope.msg_id,
            from:      sender.email_address,
            timestamp: envelope.timestamp,
          }.to_json

          Mxriana::Services::PushDispatcher.notify_user(
            recipient.fingerprint,
            notification
          )

          env.response.status_code = 201
          {
            status:  "ok",
            msg_id:  envelope.msg_id,
            message: "Message sent successfully",
          }.to_json
        else
          error_response(env, "Failed to send message", 500)
        end
      rescue ex : JSON::ParseException
        error_response(env, "Invalid JSON", 400)
      rescue ex
        Log.error { "Send message error: #{ex.message}\n#{ex.backtrace.join("\n")}" }
        error_response(env, "Internal error", 500)
      end
    end

    # GET /api/inbox
    def self.inbox(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        user = Mxriana::Models::UserProfile.find_by_username(session.username)
        return error_response(env, "User not found", 404) unless user

        # Optional since parameter for pagination
        since = env.params.query["since"]?.try(&.to_i64)
        limit = env.params.query["limit"]?.try(&.to_i32) || 50

        # Retrieve messages
        messages = Mxriana::Models::Message.inbox_for(user.fingerprint, since, limit)

        # Return minimal metadata only (msg_id, timestamp, sender)
        inbox_items = messages.map do |msg|
          sender = Mxriana::Models::UserProfile.find_by_fingerprint(msg.sender_fingerprint)
          {
            msg_id:    msg.msg_id,
            from:      sender.try(&.email_address) || "unknown",
            timestamp: msg.timestamp,
            read:      msg.read,
            ephemeral: msg.ephemeral,
          }
        end

        {
          status:   "ok",
          count:    inbox_items.size,
          messages: inbox_items,
        }.to_json
      rescue ex
        Log.error { "Inbox retrieval error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # GET /api/message/:id
    def self.get_message(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        msg_id = env.params.url["id"]

        message = Mxriana::Models::Message.find_by_msg_id(msg_id)

        if message
          # Verify user has access to this message
          user = Mxriana::Models::UserProfile.find_by_username(session.username)
          unless user && (message.recipient_fingerprint == user.fingerprint || message.sender_fingerprint == user.fingerprint)
            return error_response(env, "Access denied", 403)
          end

          # Mark as read if recipient
          if message.recipient_fingerprint == user.fingerprint
            Mxriana::Models::Message.mark_read(msg_id)
          end

          # Return encrypted envelope
          env.response.content_type = "application/json"
          String.new(message.encrypted_envelope)
        else
          error_response(env, "Message not found", 404)
        end
      rescue ex
        Log.error { "Get message error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # POST /api/upload-chunk
    def self.upload_chunk(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        body = env.request.body
        return error_response(env, "Missing request body", 400) unless body

        # Read encrypted chunk data
        chunk_data = body.gets_to_end.to_slice

        # Validate size
        unless Mxriana::Services::AttachmentService.validate_chunk_size(chunk_data.size.to_i64)
          return error_response(env, "Chunk size exceeds limit", 413)
        end

        # Upload chunk
        content_hash = Mxriana::Services::AttachmentService.upload_chunk(chunk_data)

        if content_hash
          env.response.status_code = 201
          {
            status:       "ok",
            content_hash: content_hash,
            size:         chunk_data.size,
          }.to_json
        else
          error_response(env, "Failed to store chunk", 500)
        end
      rescue ex
        Log.error { "Upload chunk error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # GET /api/chunk/:hash
    def self.get_chunk(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        content_hash = env.params.url["hash"]

        chunk_data = Mxriana::Services::AttachmentService.get_chunk(content_hash)

        if chunk_data
          env.response.content_type = "application/octet-stream"
          chunk_data
        else
          error_response(env, "Chunk not found", 404)
        end
      rescue ex
        Log.error { "Get chunk error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # DELETE /api/message/:id
    def self.delete_message(env)
      begin
        session = authenticate(env)
        return error_response(env, "Unauthorized", 401) unless session

        msg_id = env.params.url["id"]

        message = Mxriana::Models::Message.find_by_msg_id(msg_id)
        return error_response(env, "Message not found", 404) unless message

        # Verify user owns the message
        user = Mxriana::Models::UserProfile.find_by_username(session.username)
        unless user && (message.recipient_fingerprint == user.fingerprint || message.sender_fingerprint == user.fingerprint)
          return error_response(env, "Access denied", 403)
        end

        deleted = Mxriana::Models::Message.delete(msg_id)

        if deleted
          {
            status:  "ok",
            message: "Message deleted",
          }.to_json
        else
          error_response(env, "Message not found", 404)
        end
      rescue ex
        Log.error { "Delete message error: #{ex.message}" }
        error_response(env, "Internal error", 500)
      end
    end

    # Helper methods
    private def self.authenticate(env) : Mxriana::Models::Session?
      token = env.request.headers["Authorization"]?.try(&.sub("Bearer ", ""))
      return nil unless token

      Mxriana::Models::Session.validate(token)
    end

    private def self.resolve_recipient(identifier : String) : Mxriana::Models::UserProfile?
      # Try as email first
      if identifier.includes?("@")
        Mxriana::Models::UserProfile.find_by_email(identifier)
      else
        # Try as fingerprint
        Mxriana::Models::UserProfile.find_by_fingerprint(identifier)
      end
    end

    private def self.valid_username?(username : String) : Bool
      # Username must be 3-32 characters, alphanumeric plus dots, hyphens, underscores
      return false if username.size < 3 || username.size > 32
      username.matches?(/^[a-z0-9][a-z0-9._-]*[a-z0-9]$/i)
    end

    private def self.error_response(env, message : String, status : Int32)
      env.response.status_code = status
      {error: message}.to_json
    end
  end
end
