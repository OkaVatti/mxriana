import { AuthManager } from '../auth';
import { ApiClient } from '../api';
import { CryptoManager } from '../crypto';
import { Keyring } from '../keyrings';
import { Router } from '../routes';

export class ComposePage {
    private container: HTMLElement;
    private auth: AuthManager;
    private api: ApiClient;
    private crypto: CryptoManager;
    private keyring: Keyring;
    private router: Router;

    constructor(
        container: HTMLElement,
        auth: AuthManager,
        api: ApiClient,
        crypto: CryptoManager,
        keyring: Keyring,
        router: Router
    ) {
        this.container = container;
        this.auth = auth;
        this.api = api;
        this.crypto = crypto;
        this.keyring = keyring;
        this.router = router;
    }

    render() {
        this.container.innerHTML = `
      <div class="container mx-auto px-4 py-8 max-w-4xl">
        <div class="mb-6">
          <h1 class="text-3xl font-bold text-white mb-2">Compose Message</h1>
          <p class="text-gray-400">Send an encrypted message</p>
        </div>

        <div class="bg-ocean-blue rounded-lg shadow-xl p-6">
          <form id="compose-form" class="space-y-6">
            <div>
              <label for="recipient" class="block text-sm font-medium text-gray-300 mb-2">
                To
              </label>
              <input
                type="text"
                id="recipient"
                name="recipient"
                required
                class="w-full px-4 py-3 bg-trench-blue rounded border border-gray-600 focus:border-blue-500 outline-none text-white"
                placeholder="username@mxriana.i2p or fingerprint"
              />
              <p class="mt-1 text-xs text-gray-500">Enter recipient's email address or fingerprint</p>
            </div>

            <div>
              <label for="subject" class="block text-sm font-medium text-gray-300 mb-2">
                Subject
              </label>
              <input
                type="text"
                id="subject"
                name="subject"
                class="w-full px-4 py-3 bg-trench-blue rounded border border-gray-600 focus:border-blue-500 outline-none text-white"
                placeholder="Subject (optional)"
              />
            </div>

            <div>
              <label for="body" class="block text-sm font-medium text-gray-300 mb-2">
                Message
              </label>
              <textarea
                id="body"
                name="body"
                rows="12"
                required
                class="w-full px-4 py-3 bg-trench-blue rounded border border-gray-600 focus:border-blue-500 outline-none text-white resize-y"
                placeholder="Type your message here..."
              ></textarea>
            </div>

            <div id="error-message" class="hidden p-3 bg-red-900 bg-opacity-50 border border-red-500 rounded text-red-200 text-sm">
            </div>

            <div id="success-message" class="hidden p-3 bg-green-900 bg-opacity-50 border border-green-500 rounded text-green-200 text-sm">
              Message sent successfully!
            </div>

            <div class="flex space-x-3">
              <button
                type="submit"
                id="send-btn"
                class="flex-1 py-3 bg-blue-600 hover:bg-blue-700 rounded font-semibold transition-colors flex items-center justify-center space-x-2"
              >
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
                </svg>
                <span>Send Message</span>
              </button>
              
                href="/inbox"
                data-link
                class="px-6 py-3 bg-gray-600 hover:bg-gray-700 rounded font-semibold transition-colors"
              >
                Cancel
              </a>
            </div>
          </form>

          <div class="mt-6 p-4 bg-trench-blue rounded border border-gray-700">
            <h3 class="text-sm font-semibold text-white mb-2">🔒 End-to-End Encryption</h3>
            <ul class="text-xs text-gray-400 space-y-1">
              <li>• Your message will be encrypted locally before sending</li>
              <li>• Only the recipient can decrypt and read it</li>
              <li>• The server never sees the plaintext content</li>
            </ul>
          </div>
        </div>
      </div>
    `;

        this.attachEventListeners();
    }

    private attachEventListeners() {
        const form = this.container.querySelector('#compose-form') as HTMLFormElement;
        const recipientInput = this.container.querySelector('#recipient') as HTMLInputElement;
        const subjectInput = this.container.querySelector('#subject') as HTMLInputElement;
        const bodyInput = this.container.querySelector('#body') as HTMLTextAreaElement;
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        const successMessage = this.container.querySelector('#success-message') as HTMLElement;
        const sendBtn = this.container.querySelector('#send-btn') as HTMLButtonElement;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const recipient = recipientInput.value.trim();
            const subject = subjectInput.value.trim();
            const body = bodyInput.value.trim();

            if (!recipient || !body) {
                this.showError('Recipient and message body are required');
                return;
            }

            sendBtn.disabled = true;
            sendBtn.innerHTML = `
        <svg class="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span>Sending...</span>
      `;
            errorMessage.classList.add('hidden');
            successMessage.classList.add('hidden');

            try {
                const envelope = await this.crypto.createMessageEnvelope(
                    this.keyring,
                    recipient,
                    { subject, body, attachments: [] }
                );

                const result = await this.api.sendMessage(envelope);

                if (result.status === 'ok') {
                    successMessage.classList.remove('hidden');

                    // Clear form
                    recipientInput.value = '';
                    subjectInput.value = '';
                    bodyInput.value = '';

                    // Redirect after delay
                    setTimeout(() => {
                        this.router.navigate('/inbox');
                    }, 1500);
                } else {
                    this.showError('Failed to send message');
                    sendBtn.disabled = false;
                    sendBtn.innerHTML = `
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
            </svg>
            <span>Send Message</span>
          `;
                }
            } catch (error) {
                this.showError('Error sending message: ' + error);
                sendBtn.disabled = false;
                sendBtn.innerHTML = `
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"></path>
          </svg>
          <span>Send Message</span>
        `;
            }
        });
    }

    private showError(message: string) {
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
    }
}