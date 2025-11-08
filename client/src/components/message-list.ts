export interface MessageItem {
    msg_id: string;
    from: string;
    timestamp: number;
    read: boolean;
    ephemeral: boolean;
}

export class MessageList {
    private container: HTMLElement;
    private messages: MessageItem[] = [];
    private onMessageClick: (msgId: string) => void;

    constructor(container: HTMLElement, onMessageClick: (msgId: string) => void) {
        this.container = container;
        this.onMessageClick = onMessageClick;
    }

    setMessages(messages: MessageItem[]) {
        this.messages = messages;
        this.render();
    }

    render() {
        if (this.messages.length === 0) {
            this.container.innerHTML = `
        <div class="text-center py-12">
          <svg class="w-16 h-16 mx-auto text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
          </svg>
          <p class="text-gray-400 text-lg">Your inbox is empty</p>
          <p class="text-gray-500 text-sm mt-2">Messages you receive will appear here</p>
        </div>
      `;
            return;
        }

        this.container.innerHTML = `
      <div class="space-y-2">
        ${this.messages.map(msg => this.renderMessage(msg)).join('')}
      </div>
    `;

        // Attach click handlers
        this.messages.forEach(msg => {
            const element = this.container.querySelector(`[data-msg-id="${msg.msg_id}"]`);
            if (element) {
                element.addEventListener('click', () => this.onMessageClick(msg.msg_id));
            }
        });
    }

    private renderMessage(msg: MessageItem): string {
        const date = new Date(msg.timestamp * 1000);
        const isToday = date.toDateString() === new Date().toDateString();
        const timeStr = isToday ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : date.toLocaleDateString();

        return `
      <div 
        data-msg-id="${msg.msg_id}"
        class="p-4 bg-ocean-blue rounded-lg hover:bg-trench-blue cursor-pointer transition-colors border border-transparent hover:border-blue-500 ${!msg.read ? 'border-l-4 border-l-blue-500' : ''}"
      >
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center space-x-2">
            <span class="font-semibold text-white">${this.escapeHtml(msg.from)}</span>
            ${!msg.read ? '<span class="px-2 py-1 text-xs bg-blue-600 text-white rounded">New</span>' : ''}
            ${msg.ephemeral ? '<span class="px-2 py-1 text-xs bg-orange-600 text-white rounded">Ephemeral</span>' : ''}
          </div>
          <span class="text-sm text-gray-400">${timeStr}</span>
        </div>
        <div class="text-sm text-gray-400">
          ID: ${msg.msg_id.substring(0, 16)}...
        </div>
      </div>
    `;
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}