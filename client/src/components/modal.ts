export class Modal {
    private overlay: HTMLElement | null = null;

    show(title: string, content: string, actions?: { label: string, onClick: () => void, primary?: boolean }[]) {
        this.close();

        this.overlay = document.createElement('div');
        this.overlay.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4';

        const actionsHtml = actions ? `
      <div class="flex justify-end space-x-2 mt-6">
        ${actions.map(action => `
          <button class="modal-action px-4 py-2 rounded ${action.primary ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-600 hover:bg-gray-700'} transition-colors">
            ${action.label}
          </button>
        `).join('')}
      </div>
    ` : '';

        this.overlay.innerHTML = `
      <div class="bg-ocean-blue rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div class="p-6">
          <div class="flex items-center justify-between mb-4">
            <h2 class="text-2xl font-bold text-white">${this.escapeHtml(title)}</h2>
            <button class="modal-close text-gray-400 hover:text-white transition-colors">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </button>
          </div>
          <div class="text-gray-300">
            ${content}
          </div>
          ${actionsHtml}
        </div>
      </div>
    `;

        document.body.appendChild(this.overlay);

        // Close button
        const closeBtn = this.overlay.querySelector('.modal-close');
        closeBtn?.addEventListener('click', () => this.close());

        // Click outside to close
        this.overlay.addEventListener('click', (e) => {
            if (e.target === this.overlay) {
                this.close();
            }
        });

        // Action buttons
        if (actions) {
            const actionButtons = this.overlay.querySelectorAll('.modal-action');
            actionButtons.forEach((btn, index) => {
                btn.addEventListener('click', () => {
                    actions[index].onClick();
                });
            });
        }
    }

    close() {
        if (this.overlay) {
            document.body.removeChild(this.overlay);
            this.overlay = null;
        }
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}