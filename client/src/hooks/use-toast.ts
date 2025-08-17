// Simple fallback toast hook to prevent React hooks errors
type ToasterToast = {
  id: string
  title?: string
  description?: string
  action?: any
}

// Simple fallback implementation that properly formats messages
export function useToast() {
  return {
    toast: ({ title, description }: { title?: string; description?: string }) => {
      console.log('Toast:', title, description);
      // Format the message properly before showing alert
      const titleText = typeof title === 'string' ? title : '';
      const descriptionText = typeof description === 'string' ? description : '';
      
      if (titleText || descriptionText) {
        const message = titleText ? 
          (descriptionText ? `${titleText}\n${descriptionText}` : titleText) : 
          descriptionText;
        alert(message);
      }
    },
    toasts: [] as ToasterToast[],
    dismiss: () => {}
  };
}