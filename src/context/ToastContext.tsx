import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { ToastContainer } from '../components/Toast';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  category?: string;
  duration?: number; // duration in ms, default 4500, 0 = sticky
  action?: ToastAction;
  createdAt: number;
}

export interface ToastOptions {
  id?: string;
  type?: ToastType;
  title: string;
  message?: string;
  category?: string;
  duration?: number;
  action?: ToastAction;
}

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (options: ToastOptions) => string;
  dismissToast: (id: string) => void;
  clearAllToasts: () => void;
  toast: {
    success: (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) => string;
    error: (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) => string;
    warning: (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) => string;
    info: (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) => string;
    show: (options: ToastOptions) => string;
    dismiss: (id: string) => void;
    clearAll: () => void;
  };
}

const ToastContext = createContext<ToastContextValue | null>(null);

// Global bridge allows triggering toasts outside React tree if needed
let globalToastHandler: ((options: ToastOptions) => string) | null = null;
export const triggerGlobalToast = (options: ToastOptions): string | null => {
  if (globalToastHandler) {
    return globalToastHandler(options);
  }
  return null;
};

interface ToastProviderProps {
  children: React.ReactNode;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idCounter = useRef(0);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const showToast = useCallback((options: ToastOptions): string => {
    idCounter.current += 1;
    const id = options.id || `toast-${Date.now()}-${idCounter.current}`;
    const newToast: ToastItem = {
      id,
      type: options.type || 'info',
      title: options.title,
      message: options.message,
      category: options.category,
      duration: options.duration !== undefined ? options.duration : 4500,
      action: options.action,
      createdAt: Date.now(),
    };

    setToasts((prev) => {
      // Keep max 5 concurrent toasts to avoid viewport clutter
      const filtered = prev.filter((t) => t.id !== id);
      if (filtered.length >= 5) {
        return [...filtered.slice(filtered.length - 4), newToast];
      }
      return [...filtered, newToast];
    });

    return id;
  }, []);

  // Set global bridge handler
  globalToastHandler = showToast;

  const toastMethods = {
    success: useCallback(
      (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) =>
        showToast({ ...options, title, message, type: 'success' }),
      [showToast]
    ),
    error: useCallback(
      (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) =>
        showToast({ ...options, title, message, type: 'error' }),
      [showToast]
    ),
    warning: useCallback(
      (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) =>
        showToast({ ...options, title, message, type: 'warning' }),
      [showToast]
    ),
    info: useCallback(
      (title: string, message?: string, options?: Omit<ToastOptions, 'title' | 'message' | 'type'>) =>
        showToast({ ...options, title, message, type: 'info' }),
      [showToast]
    ),
    show: showToast,
    dismiss: dismissToast,
    clearAll: clearAllToasts,
  };

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        dismissToast,
        clearAllToasts,
        toast: toastMethods,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextValue['toast'] => {
  const context = useContext(ToastContext);
  if (!context) {
    // Graceful fallback with console notification in case of unmounted context
    return {
      success: (title, message) => {
        console.log('[Toast:success]', title, message);
        return triggerGlobalToast({ title, message, type: 'success' }) || '';
      },
      error: (title, message) => {
        console.error('[Toast:error]', title, message);
        return triggerGlobalToast({ title, message, type: 'error' }) || '';
      },
      warning: (title, message) => {
        console.warn('[Toast:warning]', title, message);
        return triggerGlobalToast({ title, message, type: 'warning' }) || '';
      },
      info: (title, message) => {
        console.info('[Toast:info]', title, message);
        return triggerGlobalToast({ title, message, type: 'info' }) || '';
      },
      show: (options) => triggerGlobalToast(options) || '',
      dismiss: () => {},
      clearAll: () => {},
    };
  }
  return context.toast;
};

export const useToastContext = (): ToastContextValue => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToastContext must be used within a ToastProvider');
  }
  return context;
};
