import Swal from 'sweetalert2';

export async function showSuccess(title: string, text?: string): Promise<void> {
  await Swal.fire({
    icon: 'success',
    title,
    text,
    confirmButtonText: 'Tutup',
    confirmButtonColor: '#134E4A',
    timer: 2600,
    timerProgressBar: true,
  });
}

export async function showError(title: string, text?: string): Promise<void> {
  await Swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonText: 'Mengerti',
    confirmButtonColor: '#134E4A',
  });
}

export async function confirmAction(
  title: string,
  text: string,
  confirmButtonText = 'Ya, Lanjutkan',
  isDanger = false
): Promise<boolean> {
  const result = await Swal.fire({
    icon: isDanger ? 'warning' : 'question',
    title,
    text,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Batal',
    confirmButtonColor: isDanger ? '#DC2626' : '#134E4A',
    cancelButtonColor: '#64748B',
    reverseButtons: true,
  });
  return result.isConfirmed;
}
