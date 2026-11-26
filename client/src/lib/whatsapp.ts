/** True on desktop browsers (Mac/Windows/Linux). Phones and tablets keep the native share sheet. */
export function isDesktopBrowser() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPod|Android/i.test(ua)) return false;
  // iPadOS reports itself as Macintosh; touch points tell them apart.
  if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return false;
  return true;
}

/** Mexican numbers without country code get 52 in front. Returns digits only, or '' if missing. */
export function whatsappNumber(phone?: string | null) {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `52${digits}`;
  return digits;
}

export function whatsappChatUrl(phone: string | null | undefined, text: string) {
  const number = whatsappNumber(phone);
  const query = `text=${encodeURIComponent(text)}`;
  return number ? `https://wa.me/${number}?${query}` : `https://wa.me/?${query}`;
}
