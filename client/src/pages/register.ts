import { AuthManager } from '../auth';
import { Router } from '../routes';

export class RegisterPage {
    private container: HTMLElement;
    private auth: AuthManager;
    private router: Router;

    constructor(container: HTMLElement, auth: AuthManager, router: Router) {
        this.container = container;
        this.auth = auth;
        this.router = router;
    }

    render() {
        this.container.innerHTML = `
      <div class="min-h-screen flex items-center justify-center p-4">
        <div class="max-w-md w-full">
          <div class="text-center mb-8">
            <h1 class="text-4xl font-bold text-blue-400 mb-2">Create Account</h1>
            <p class="text-gray-400">Join mxriana - secure email for I2P</p>
          </div>

          <div class="bg-ocean-blue rounded-lg shadow-xl p-8">
            <form id="register-form" class="space-y-6">
              <div>
                <label for="username" class="block text-sm font-medium text-gray-300 mb-2">
                  Username
                </label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  required
                  pattern="[a-zA-Z0-9._-]{3,32}"
                  class="w-full px-4 py-3 bg-trench-blue rounded border border-gray-600 focus:border-blue-500 outline-none text-white"
                  placeholder="username"
                />
                <p class="mt-1 text-xs text-gray-500">3-32 characters, letters, numbers, dots, hyphens, underscores</p>
              </div>

              <div>
                <label class="block text-sm font-medium text-gray-300 mb-2">
                  Primary Email Domain
                </label>
                <div class="space-y-2">
                  <label class="flex items-center p-3 bg-trench-blue rounded border border-gray-600 cursor-pointer hover:border-blue-500 transition-colors">
                    <input type="radio" name="domain" value="mxriana.i2p" checked class="mr-3">
                    <div class="flex-1">
                      <div class="text-white font-medium">@mxriana.i2p</div>
                      <div class="text-xs text-gray-400">Full domain name</div>
                    </div>
                  </label>
                  <label class="flex items-center p-3 bg-trench-blue rounded border border-gray-600 cursor-pointer hover:border-blue-500 transition-colors">
                    <input type="radio" name="domain" value="mx.i2p" class="mr-3">
                    <div class="flex-1">
                      <div class="text-white font-medium">@mx.i2p</div>
                      <div class="text-xs text-gray-400">Short domain alias</div>
                    </div>
                  </label>
                </div>
                <p class="mt-2 text-xs text-gray-500">Both addresses will work, but this will be your primary</p>
              </div>

              <div id="preview-section" class="hidden">
                <div class="bg-trench-blue rounded p-4 border border-blue-500">
                  <p class="text-sm text-gray-400 mb-1">Your email addresses will be:</p>
                  <p class="text-white font-medium" id="primary-email"></p>
                  <p class="text-gray-400 text-sm" id="alternate-email"></p>
                </div>
              </div>

              <div id="error-message" class="hidden p-3 bg-red-900 bg-opacity-50 border border-red-500 rounded text-red-200 text-sm">
              </div>

              <button
                type="submit"
                id="register-btn"
                class="w-full py-3 bg-blue-600 hover:bg-blue-700 rounded font-semibold transition-colors flex items-center justify-center"
              >
                <span>Create Account</span>
              </button>
            </form>

            <div class="mt-6 text-center">
              <p class="text-gray-400 text-sm">
                Already have an account?
                <a href="/login" data-link class="text-blue-400 hover:text-blue-300">Login</a>
              </p>
            </div>

            <div class="mt-6 p-4 bg-trench-blue rounded border border-gray-700">
              <h3 class="text-sm font-semibold text-white mb-2">🔐 Security Notice</h3>
              <ul class="text-xs text-gray-400 space-y-1">
                <li>• Keys are generated locally in your browser</li>
                <li>• Your private keys never leave your device</li>
                <li>• Store your recovery phrase safely</li>
                <li>• Messages are end-to-end encrypted</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    `;

        this.attachEventListeners();
    }

    private attachEventListeners() {
        const form = this.container.querySelector('#register-form') as HTMLFormElement;
        const usernameInput = this.container.querySelector('#username') as HTMLInputElement;
        const domainRadios = this.container.querySelectorAll('input[name="domain"]');
        const previewSection = this.container.querySelector('#preview-section') as HTMLElement;
        const primaryEmailEl = this.container.querySelector('#primary-email') as HTMLElement;
        const alternateEmailEl = this.container.querySelector('#alternate-email') as HTMLElement;
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        const registerBtn = this.container.querySelector('#register-btn') as HTMLButtonElement;

        const updatePreview = () => {
            const username = usernameInput.value.trim();
            const domain = (this.container.querySelector('input[name="domain"]:checked') as HTMLInputElement)?.value || 'mxriana.i2p';

            if (username.length >= 3) {
                const alternateDomain = domain === 'mxriana.i2p' ? 'mx.i2p' : 'mxriana.i2p';
                primaryEmailEl.textContent = `${username}@${domain} (Primary)`;
                alternateEmailEl.textContent = `${username}@${alternateDomain} (Forwards to primary)`;
                previewSection.classList.remove('hidden');
            } else {
                previewSection.classList.add('hidden');
            }
        };

        usernameInput.addEventListener('input', updatePreview);
        domainRadios.forEach(radio => radio.addEventListener('change', updatePreview));

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const username = usernameInput.value.trim();
            const domain = (this.container.querySelector('input[name="domain"]:checked') as HTMLInputElement).value;

            if (username.length < 3) {
                this.showError('Username must be at least 3 characters');
                return;
            }

            registerBtn.disabled = true;
            registerBtn.innerHTML = '<span>Creating account...</span>';
            errorMessage.classList.add('hidden');

            try {
                const success = await this.auth.register(username, domain);

                if (success) {
                    this.router.navigate('/inbox');
                } else {
                    this.showError('Registration failed. Username may be taken.');
                    registerBtn.disabled = false;
                    registerBtn.innerHTML = '<span>Create Account</span>';
                }
            } catch (error) {
                this.showError('Registration error: ' + error);
                registerBtn.disabled = false;
                registerBtn.innerHTML = '<span>Create Account</span>';
            }
        });
    }

    private showError(message: string) {
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
    }
}