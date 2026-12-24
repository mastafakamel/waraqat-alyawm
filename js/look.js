// look.js — شكل الورقة: «حجري» (hajari) أو «رحلة» (rihla). الاختيار للجهاز ده بس، والفاتح والغامق ماشيين مع الموبايل.
// index.html بيحط نفس الاختيار قبل أول رسمة، عشان الألوان ماتتقلبش قدامك.

const KEY = 'waraqa.look';
export const LOOKS = [['hajari', 'حجري', 'ورق دافي، من غير نقط.'], ['rihla', 'رحلة', 'طريق يومك، ونقط.']];
export const look = () => (document.documentElement.dataset.look === 'rihla' ? 'rihla' : 'hajari');
/** النقط والطريق في «رحلة» بس. */
export const isRihla = () => look() === 'rihla';
export function setLook(v) {
  if (!LOOKS.some(([k]) => k === v)) return;
  window.waraqaLook(v); // في index.html: الألوان، ولون شريط الموبايل
  try { localStorage.setItem(KEY, v); } catch { /* التخزين مقفول: الشكل بيفضل لحد ما تقفل التطبيق */ }
}
