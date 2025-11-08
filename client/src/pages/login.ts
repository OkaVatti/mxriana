import { AuthManager } from '../auth';
import { Router } from '../routes';

export class LoginPage {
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
            <h1 class="text-4xl font-bold text-blue-400 mb-2">Welcome Back</h1>
            <p class="text-gray-400">Login to your mxriana account</p>
          </div>

          <div class="bg-ocean-blue rounded-lg shadow-xl p-8">
            <form id="login-form" class="space-y-6">
              <div>
                <label for="username" class="block text-sm font-medium text-gray-300 mb-2">
                  Username or Email
                </label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  required
                  class="w-full px-4 py-3 bg-trench-blue rounded border border-gray-600 focus:border-blue-500 outline-none text-white"
                  placeholder="username or user@mxriana.i2p"
                />
              </div>

              <div id="error-message" class="hidden p-3 bg-red-900 bg-opacity-50 border border-red-500 rounded text-red-200 text-sm">
              </div>

              <button
                type="submit"
                id="login-btn"
                class="w-full py-3 bg-blue-600 hover:bg-blue-700 rounded font-semibold transition-colors"
              >
                Login
              </button>
            </form>

            <div class="mt-6 text-center">
              <p class="text-gray-400 text-sm">
                Don't have an account?
                <a href="/register" data-link class="text-blue-400 hover:text-blue-300">Register</a>
              </p>
            </div>

            <div class="mt-6 p-4 bg-trench-blue rounded border border-gray-700">
              <h3 class="text-sm font-semibold text-white mb-2">🔑 Passwordless Login</h3>
              <p class="text-xs text-gray-400">
                mxriana uses cryptographic keys stored in your browser. 
                Your private keys authenticate you without passwords.
              </p>
            </div>
          </div>
        </div>
      </div>
    `;

        this.attachEventListeners();
    }

    private attachEventListeners() {
        const form = this.container.querySelector('#login-form') as HTMLFormElement;
        const usernameInput = this.container.querySelector('#username') as HTMLInputElement;
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        const loginBtn = this.container.querySelector('#login-btn') as HTMLButtonElement;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            let username = usernameInput.value.trim();

            // Extract username from email if provided
            if (username.includes('@')) {
                username = username.split('@')[0];
            }

            if (!username) {
                this.showError('Please enter your username');
                return;
            }

            loginBtn.disabled = true;
            loginBtn.textContent = 'Logging in...';
            errorMessage.classList.add('hidden');

            try {
                const success = await this.auth.login(username);

                if (success) {
                    this.router.navigate('/inbox');
                } else {
                    this.showError('Login failed. Please check your username and ensure you have keys stored.');
                    loginBtn.disabled = false;
                    loginBtn.textContent = 'Login';
                }
            } catch (error) {
                this.showError('Login error: ' + error);
                loginBtn.disabled = false;
                loginBtn.textContent = 'Login';
            }
        });
    }

    private showError(message: string) {
        const errorMessage = this.container.querySelector('#error-message') as HTMLElement;
        errorMessage.textContent = message;
        errorMessage.classList.remove('hidden');
    }
}