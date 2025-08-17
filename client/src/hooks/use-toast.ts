// Simple fallback toast hook to prevent React hooks errors
type ToasterToast = {
  id: string
  title?: string
  description?: string
  action?: any
}

// Simple fallback implementation
export function useToast() {
  return {
    toast: ({ title, description }: { title?: string; description?: string }) => {
      console.log('Toast:', title, description);
      // Use native alert as fallback
      if (title || description) {
        alert(`${title || ''}\n${description || ''}`);
      }
    },
    toasts: [] as ToasterToast[],
    dismiss: () => {}
  };
}