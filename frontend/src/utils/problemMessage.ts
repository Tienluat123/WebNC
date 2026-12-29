/** The message shown when a request fails. */
export function problemMessage(status: number, detail?: string): string {
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  return detail ?? `Yêu cầu thất bại (${status}).`;
}
