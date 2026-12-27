import { toast } from 'sonner';

export function showSuccess(message: string, description?: string) {
  return toast.success(message, {
    description,
    duration: 3000
  });
}

export function showError(message: string, description?: string) {
  return toast.error(message, {
    description,
    duration: 4000
  });
}

export function showInfo(message: string, description?: string) {
  return toast.info(message, {
    description,
    duration: 3000
  });
}

export function showLoading(message: string) {
  return toast.loading(message);
}

export function dismissToast(toastId: string | number) {
  toast.dismiss(toastId);
}
