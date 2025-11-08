import { AuthManager } from '../auth';
import { ApiClient } from '../api';
import { MessageList, MessageItem } from '../components/message-list';
import { Modal } from '../components/modal';
import { CryptoManager } from '../crypto';
import { Keyring } from '../keyrings';

export class InboxPage {
    private container: HTMLElement;
    private auth: AuthManager;
    private api: ApiClient;
    private crypto: CryptoManager;
    private keyring: Keyring;
    private messageList: MessageList;
    private modal: Modal;

    constructor(
        container: HTMLElement,
        auth: AuthManager,
        api: ApiClient,
        crypto: CryptoManager,
        keyring: Keyring
    ) {
        this.container = container;
        this.auth = auth;
        this.api = api;
        this.crypto = crypto;
        this.keyring = keyring;
        this.modal = new Modal();

        const messageContainer = document.createElement('div');
        this.messageList = new MessageList(messageContainer, (msgId) => this.openMessage(msgId));
    }

    async render() {
        const user = this.auth.getUser();
        if (!user) return;

        this.container.innerHTML = `
      <div class="container mx-auto px-4 py-8">
        <div class="flex items-center justify-between mb-6">
          <div>
            <h1 class="text-3xl font-bold text-white mb-2">Inbox</h1>
            <p class="text-gray-400">${user.email}</p>
          </div>
          <div class="flex space-x-3">
            <button id="refresh-btn" class="px-4 py-2 bg-ocean-blue hover:bg-trench-blue rounded border border-gray-600 hover:border-blue-500 transition-colors flex items-center space-x-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path>
              </svg>
              <span>Refresh</span>
            </button>
            <a href="/compose" data-link class="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded transition-colors flex items-center space-x-2">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
              </svg>
              <span>Compose</span>
            </a>
          </div>
        </div>

        <div id="loading" class="text-center py-12">
          <div class="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-400"></div>
          <p class="text-gray-400 mt-4">Loading messages...</p>
        </div>

        <div id="message-container" class="hidden"></div>
      </div>
    `;

        const messageContainer = this.container.querySelector('#message-container') as HTMLElement;
        messageContainer.appendChild(this.messageList['container']);

        await this.loadMessages();

        // Attach refresh handler
        const refreshBtn = this.container.querySelector('#refresh-btn');
        refreshBtn?.addEventListener('click', () => this.loadMessages());
    }

    private async loadMessages() {
        const loading = this.container.querySelector('#loading') as HTMLElement;
        const messageContainer = this.container.querySelector('#message-container') as HTMLElement;

        loading.classList.remove('hidden');
        messageContainer.classList.add('hidden');

        try {
            const result = await this.api.getInbox();

            if (result.status === 'ok') {
                this.messageList.setMessages(result.messages);
            }

            loading.classList.add('hidden');
            messageContainer.classList.remove('hidden');
        } catch (error) {
            console.error('Failed to load inbox:', error);
            loading.innerHTML = `
        <div class="text-center py-12">
          <p class="text-red-400 mb-4">Failed to load messages</p>
          <button class="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded" onclick="location.reload()">
            Retry
          </button>
        </div>
      `;
        }
    }

    private async openMessage(msgId: string) {
        try {
            const encryptedEnvelope = await this.api.getMessage(msgId);
            const decrypted = await this.crypto.decryptMessageEnvelope(
                this.keyring,
                encryptedEnvelope
            );

            const content = `
        <div class="space-y-4">
          <div>
            <div class="text-sm font-semibold text-gray-400 mb-1">Subject</div>
            <div class="text-lg text-white">${this.escapeHtml(decrypted.subject || '(no subject)')}</div>
          </div>
          <div>
            <div class="text-sm font-semibold text-gray-400 mb-2">Message</div>
            <div class="bg-trench-blue rounded p-4 text-white whitespace-pre-wrap">${this.escapeHtml(decrypted.body)}</div>
          </div>
          ${decrypted.attachments && decrypted.attachments.length > 0 ? `
            <div>
              <div class="text-sm font-semibold text-gray-400 mb-2">Attachments</div>
              <div class="space-y-2">
                ${decrypted.attachments.map((att: any) => `
                  <div class="bg-trench-blue rounded p-3 flex items-center justify-between">
                    <span class="text-white">${this.escapeHtml(att.filename)}</span>
                    <span class="text-gray-400 text-sm">${this.formatBytes(att.size)}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;

            this.modal.show('Message', content, [
                {
                    label: 'Delete',
                    onClick: async () => {
                        await this.deleteMessage(msgId);
                        this.modal.close();
                    }
                },
                {
                    label: 'Close',
                    onClick: () => this.modal.close(),
                    primary: true
                }
            ]);

            // Refresh inbox after viewing
            await this.loadMessages();
        } catch (error) {
            this.modal.show('Error', `<p class="text-red-400">Failed to decrypt message: ${error}</p>`, [
                { label: 'Close', onClick: () => this.modal.close(), primary: true }
            ]);
        }
    }

    private async deleteMessage(msgId: string) {
        try {
            await this.api.deleteMessage(msgId);
            await this.loadMessages();
        } catch (error) {
            console.error('Failed to delete message:', error);
        }
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    private formatBytes(bytes: number): string {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
    }
}