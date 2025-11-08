import { User } from '../auth';

export class Navbar {
    private container: HTMLElement;
    private user: User | null = null;

    constructor(container: HTMLElement) {
        this.container = container;
    }

    setUser(user: User | null) {
        this.user = user;
        this.render();
    }

    render() {
        if (!this.user) {
            this.container.innerHTML = `
        <nav class="bg-ocean-blue border-b border-gray-700">
          <div class="container mx-auto px-4 py-4">
            <div class="flex items-center justify-between">
              <div class="flex items-center space-x-2">
                <h1 class="text-2xl font-bold text-blue-400">mxriana</h1>
                <span class="text-xs text-gray-500 mt-1">E2E Encrypted Email for I2P</span>
              </div>
              <div class="flex space-x-4">
                <a href="/login" data-link class="text-gray-300 hover:text-white transition-colors">Login</a>
                <a href="/register" data-link class="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded transition-colors">Register</a>
              </div>
            </div>
          </div>
        </nav>
      `;
        } else {
            this.container.innerHTML = `
        <nav class="bg-ocean-blue border-b border-gray-700">
          <div class="container mx-auto px-4 py-4">
            <div class="flex items-center justify-between">
              <div class="flex items-center space-x-6">
                <div class="flex items-center space-x-2">
                  <h1 class="text-2xl font-bold text-blue-400">mxriana</h1>
                </div>
                <div class="flex space-x-4">
                  <a href="/inbox" data-link class="text-gray-300 hover:text-white transition-colors">Inbox</a>
                  <a href="/compose" data-link class="text-gray-300 hover:text-white transition-colors">Compose</a>
                </div>
              </div>
              <div class="flex items-center space-x-4">
                <div class="text-right">
                  <div class="text-sm font-medium text-white">${this.user.username}</div>
                  <div class="text-xs text-gray-400">${this.user.email}</div>
                </div>
                <a href="/settings" data-link class="text-gray-300 hover:text-white transition-colors">
                  <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                  </svg>
                </a>
                <button id="logout-btn" class="text-gray-300 hover:text-white transition-colors">
                  <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </nav>
      `;

            // Attach logout handler
            const logoutBtn = this.container.querySelector('#logout-btn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => {
                    const event = new CustomEvent('logout');
                    window.dispatchEvent(event);
                });
            }
        }
    }
}