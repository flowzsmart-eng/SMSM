// Simple toast hook without React hooks to prevent order issues
type ToasterToast = {
  id: string
  title?: string
  description?: string
  variant?: 'default' | 'destructive' | 'success'
}

// Beautiful toast notification system
function showToast({ title, description, variant = 'default', duration = 4000 }: Omit<ToasterToast, 'id'> & { duration?: number }) {
  console.log('Toast:', title, description);
  
  // Create beautiful styled toast element
  const toastElement = document.createElement('div');
  toastElement.className = `
    fixed top-4 right-4 z-[9999] p-4 rounded-lg shadow-lg max-w-sm w-full 
    transform transition-all duration-300 ease-in-out translate-x-full pointer-events-auto
    ${variant === 'destructive' ? 'bg-red-500 text-white' : 
      variant === 'success' ? 'bg-green-500 text-white' : 
      'bg-white border border-gray-200 text-gray-900 shadow-xl'}
  `;
  
  toastElement.innerHTML = `
    <div class="flex items-start">
      <div class="flex-1">
        ${title ? `<div class="font-semibold text-sm">${title}</div>` : ''}
        ${description ? `<div class="text-sm ${title ? 'mt-1' : ''} opacity-90">${description}</div>` : ''}
      </div>
      <button class="ml-3 text-sm opacity-70 hover:opacity-100 cursor-pointer">✕</button>
    </div>
  `;

  document.body.appendChild(toastElement);

  // Animate in
  setTimeout(() => {
    toastElement.style.transform = 'translateX(0)';
  }, 10);

  // Auto remove after duration
  const removeToast = () => {
    toastElement.style.transform = 'translateX(100%)';
    setTimeout(() => {
      if (document.body.contains(toastElement)) {
        document.body.removeChild(toastElement);
      }
    }, 300);
  };

  // Add click to dismiss
  const closeBtn = toastElement.querySelector('button');
  if (closeBtn) {
    closeBtn.addEventListener('click', removeToast);
  }

  setTimeout(removeToast, duration);
}

export function useToast() {
  return {
    toast: showToast,
    toasts: [] as ToasterToast[],
    dismiss: () => {}
  };
}