import { AuthManager, User } from '../auth';
import { ApiClient } from '../api';
import { Keyring } from '../keyrings';

export class SettingsPage {
    private container: HTMLElement;
    private auth: AuthManager;
    private api: ApiClient;
    private keyring: Keyring;

    constructor(
        container: HTMLElement,
        auth: AuthManager,
        api: ApiClient,
        keyring: Keyring
    ) {
        this.container = container;
        this.auth = auth;
        this.api = api;
        this.keyring = keyring;
    }

    render() {
        const user = this.auth.getUser();
        if (!user) return;

        this.container.innerHTML = `
      <div class="container mx-auto px-4 py-8 max-w-4xl">
        <div class="mb-6">
          <h1 class="text-3xl font-bold text-white mb-2">Settings</h1>
          <p class="text-gray-400">Manage your account and preferences</p>
        </div>

        <div class="space-y-6">
          <!-- Account Information -->
          <div class="bg-ocean-blue rounded-lg shadow-xl p-6">
            <h2 class="text-xl font-semibold text-white mb-4">Account Information</h2>
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-1">Username</label>
                <div class="text-white font-medium">${user.username}</div>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-1">Primary Email</label>
                <div class="text-white font-medium">${user.email}</div>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-1">Alternate Email</label>
                <div class="text-gray-300">${user.alternate_email}</div>
                <p class="text-xs text-gray-500 mt-1">Messages sent to this address will forward to your primary</p>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-1">Fingerprint</label>
                <div class="text-gray-300 font-mono text-sm break-all">${user.fingerprint}</div>
              </div>
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-1">Account Created</label>
                <div class="text-gray-300">${new Date(user.created_at * 1000).toLocaleString()}</div>
              </div>
            </div>
          </div>

          <!-- Email Preferences -->
          <div class="bg-ocean-blue rounded-lg shadow-xl p-6">
            <h2 class="text-xl font-semibold text-white mb-4">Email Preferences</h2>
            <form id="preferences-form">
              <div>
                <label class="block text-sm font-medium text-gray-300 mb-3">Primary Domain</label>
                <div class="space-y-2">
                  <label class="flex items-center p-3 bg-trench-blue rounded border border-gray-600 cursor-pointer hover:border-blue-500 transition-colors">
                    <input 
                      type="radio" 
                      name="domain" 
                      value="mxriana.i2p" 
                      ${user.email.endsWith('@mxriana.i2p') ? 'checked' : ''}
                      class="mr-3"
                    >
                    <div class="flex-1">
                      <div class="text-white font-medium">${user.username}@mxriana.i2p</div>
                    </div>
                  </label>
                  <label class="flex items-center p-3 bg-trench-blue rounded border border-gray-600 cursor-pointer hover:border-blue-500 transition-colors">
                    <input 
                      type="radio" 
                      name="domain" 
                      value="mx.i2p" 
                      ${user.email.endsWith('@mx.i2p') ? 'checked' : ''}
                      class="mr-3"
                    >
                    <div class="flex-1">
                      <div class="text-white font-medium">${user.username}@mx.i2p</div>
                    </div>
                  </label>
                </div>
              </div>

              <div id="preferences-message" class="hidden mt-4 p-3 rounded text-sm"></div>

              <button
                type="submit"
                id="save-preferences-btn"
                class="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded transition-colors"
              >
                Save Preferences
              </button>
            </form>
          </div>

          <!-- Security -->
          <div class="bg-ocean-blue rounded-lg shadow-xl p-6">
            <h2 class="text-xl font-semibold text-white mb-4">Security</h2>
            <div class="space-y-4">
              <div>
                <label class="block text-sm font-medium text-gray-400 mb-2">Public Keys</label>
                <div class="space-y-2">
                  <div class="bg-trench-blue rounded p-3">
                    <div class="text-xs text-gray-400 mb-1">Ed25519 (Signing)</div>
                    <div class="text-white font-mono text-xs break-all">${user.ed25519_public_key}</div>
                  </div>
                  <div class="bg-trench-blue rounded p-3">
                    <div class="text-xs text-gray-400 mb-1">X25519 (Encryption)</div>
                    <div class="text-white font-mono text-xs break-all">${user.x25519_public_key}</div>
                  </div>
                </div>
              </div>

              <div class="flex space-x-3">
                <button
                  id="export-keys-btn"
                  class="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors"
                >
                  Export Keys
                </button>
                <button
                  id="show-recovery-btn"
                  class="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors"
                >
                  Show Recovery Info
                </button>
              </div>
            </div>
          </div>

          <!-- Danger Zone -->
          <div class="bg-ocean-blue rounded-lg shadow-xl p-6 border-2 border-red-900">
            <h2 class="text-xl font-semibold text-red-400 mb-4">Danger Zone</h2>
            <div class="space-y-4">
              <div>
                <p class="text-gray-400 text-sm mb-3">
                  Clear all local data including your private keys. This action cannot be undone.
                  Make sure you have exported your keys before proceeding.
                </p>
                <button
                  id="clear-data-btn"
                  class="px-4 py-2 bg-red-600 hover:bg-red-700 rounded transition-colors"
                >
                  Clear Local Data
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

        this.attachEventListeners();
    }

    private attachEventListeners() {
        // Preferences form
        const preferencesForm = this.container.querySelector('#preferences-form') as HTMLFormElement;
        preferencesForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.savePreferences();
        });

        // Export keys button
        const exportBtn = this.container.querySelector('#export-keys-btn');
        exportBtn?.addEventListener('click', () => this.exportKeys());

        // Show recovery button
        const recoveryBtn = this.container.querySelector('#show-recovery-btn');
        recoveryBtn?.addEventListener('click', () => this.showRecoveryInfo());

        // Clear data button
        const clearBtn = this.container.querySelector('#clear-data-btn');
        clearBtn?.addEventListener('click', () => this.clearLocalData());

    }
    private async savePreferences() {
        const domainRadio = this.container.querySelector('input[name="domain"]:checked') as HTMLInputElement;
        const primaryDomain = domainRadio.value;
        const messageEl = this.container.querySelector('#preferences-message') as HTMLElement;
        const saveBtn = this.container.querySelector('#save-preferences-btn') as HTMLButtonElement;

        saveBtn.disabled = true;
        saveBtn.textContent = 'Saving...';
        messageEl.classList.add('hidden');

        try {
            const result = await this.api.updateSettings({ primary_domain: primaryDomain });

            if (result.status === 'ok') {
                messageEl.className = 'mt-4 p-3 rounded text-sm bg-green-900 bg-opacity-50 border border-green-500 text-green-200';
                messageEl.textContent = 'Preferences saved successfully';
                messageEl.classList.remove('hidden');

                // Update local user data
                const user = this.auth.getUser();
                if (user) {
                    user.email = `${user.username}@${primaryDomain}`;
                    user.alternate_email = `${user.username}@${primaryDomain === 'mxriana.i2p' ? 'mx.i2p' : 'mxriana.i2p'}`;
                    localStorage.setItem('mxriana_user', JSON.stringify(user));
                }
            } else {
                throw new Error('Failed to save preferences');
            }
        } catch (error) {
            messageEl.className = 'mt-4 p-3 rounded text-sm bg-red-900 bg-opacity-50 border border-red-500 text-red-200';
            messageEl.textContent = 'Failed to save preferences: ' + error;
            messageEl.classList.remove('hidden');
        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Preferences';
        }
    }
    private async exportKeys() {
        const passphrase = prompt('Enter a passphrase to encrypt your keys:');
        if (!passphrase) return;

        const confirmPassphrase = prompt('Confirm passphrase:');
        if (passphrase !== confirmPassphrase) {
            alert('Passphrases do not match');
            return;
        }

        try {
            const exported = await this.keyring.exportKeys(passphrase);

            // Create download
            const blob = new Blob([exported], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `mxriana-keys-${this.auth.getUser()?.username}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            alert('Keys exported successfully. Keep this file safe!');
        } catch (error) {
            alert('Failed to export keys: ' + error);
        }

        try {
            const exported = await this.keyring.exportKeys(passphrase);

            // Create download
            const blob = new Blob([exported], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `mxriana-keys-${this.auth.getUser()?.username}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            alert('Keys exported successfully. Keep this file safe!');
        } catch (error) {
            alert('Failed to export keys: ' + error);
        }

    }
    private showRecoveryInfo() {
        const user = this.auth.getUser();
        if (!user) return;

        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4';
        modal.innerHTML = `
  <div class="bg-ocean-blue rounded-lg shadow-xl max-w-2xl w-full p-6">
    <div class="flex items-center justify-between mb-4">
      <h2 class="text-2xl font-bold text-white">Recovery Information</h2>
      <button class="close-modal text-gray-400 hover:text-white transition-colors">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
        </svg>
      </button>
    </div>
    
    <div class="space-y-4">
      <div class="p-4 bg-yellow-900 bg-opacity-50 border border-yellow-500 rounded">
        <p class="text-yellow-200 text-sm">
          <strong>Important:</strong> Write down this information and store it safely. 
          You will need it to recover your account if you lose access to this device.
        </p>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-400 mb-2">Username</label>
        <div class="bg-trench-blue rounded p-3 text-white font-mono">${user.username}</div>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-400 mb-2">Fingerprint</label>
        <div class="bg-trench-blue rounded p-3 text-white font-mono text-sm break-all">${user.fingerprint}</div>
      </div>

      <div>
        <label class="block text-sm font-medium text-gray-400 mb-2">Email Addresses</label>
        <div class="space-y-2">
          <div class="bg-trench-blue rounded p-3 text-white">${user.email}</div>
          <div class="bg-trench-blue rounded p-3 text-gray-300">${user.alternate_email}</div>
        </div>
      </div>

      <div class="flex justify-end space-x-2 mt-6">
        <button class="print-btn px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded transition-colors">
          Print
        </button>
        <button class="close-modal px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded transition-colors">
          Close
        </button>
      </div>
    </div>
  </div>
`;

        document.body.appendChild(modal);

        const closeButtons = modal.querySelectorAll('.close-modal');
        closeButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                document.body.removeChild(modal);
            });
        });

        const printBtn = modal.querySelector('.print-btn');
        printBtn?.addEventListener('click', () => {
            window.print();
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });

    }
    private clearLocalData() {
        const confirmed = confirm(
            'Are you sure you want to clear all local data?\n\n' +
            'This will delete:\n' +
            '- Your private keys\n' +
            '- All settings\n' +
            '- Session data\n\n' +
            'Make sure you have exported your keys before proceeding.\n\n' +
            'This action CANNOT be undone!'
        );

        if (!confirmed) return;

        const doubleConfirm = prompt('Type "DELETE" to confirm:');
        if (doubleConfirm !== 'DELETE') {
            alert('Cancelled');
            return;
        }

        // Clear everything
        localStorage.clear();
        sessionStorage.clear();

        // Clear IndexedDB
        indexedDB.deleteDatabase('mxriana');

        alert('All local data has been cleared. You will be redirected to the login page.');
        window.location.href = '/login';
    }
}