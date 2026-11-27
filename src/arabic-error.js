const translations = new Map(Object.entries({
  "Check the length and formatting of your fields.": "راجع طول الحقول وتنسيقها.",
  "Enter a valid web address (https://example.com).": "أدخل رابط ويب صالحًا مثل https://example.com.",
  "Enter a contact name.": "أدخل اسم جهة الاتصال.",
  "Add a phone number or an email.": "أضف رقم هاتف أو بريدًا إلكترونيًا.",
  "Enter a valid email address.": "أدخل بريدًا إلكترونيًا صالحًا.",
  "Enter a valid phone number.": "أدخل رقم هاتف صالحًا.",
  "Choose a PDF, JPG, PNG or WebP file.": "اختر ملف PDF أو JPG أو PNG أو WebP.",
  "Choose a QR destination.": "اختر وجهة الرمز.",
  "Use the editor to submit your QR code.": "أرسل الرمز من المحرّر.",
  "Upload a file up to 8 MB.": "ارفع ملفًا حجمه ٨ ميغابايت أو أقل.",
  "The submitted form could not be read. Try again.": "تعذّرت قراءة النموذج. أعد المحاولة.",
  "Enter a code name up to 80 characters.": "أدخل اسمًا للرمز من ٨٠ حرفًا أو أقل.",
  "Choose a file to share.": "اختر ملفًا للمشاركة.",
  "This code changed. Refresh and try again.": "تغيّر الرمز. حدّث الصفحة وأعد المحاولة.",
  "Your workspace holds up to 100 codes.": "مساحة العمل تتسع لـ١٠٠ رمز.",
  "Open or restore a workspace first.": "افتح مساحة عمل أو استعدها أولًا.",
  "Open this action from QR Everywhere.": "افتح هذا الإجراء من QR Everywhere.",
  "Too many changes. Try again in a minute.": "أُجريت تغييرات كثيرة. أعد المحاولة بعد دقيقة.",
  "Code not found in this workspace.": "الرمز غير موجود في مساحة العمل.",
  "Something went wrong. Please try again.": "حدث خطأ. أعد المحاولة.",
  "Use 3–30 letters, numbers, hyphens, or underscores.": "استخدم من ٣ إلى ٣٠ حرفًا إنجليزيًا أو رقمًا أو شرطة أو شرطة سفلية.",
  "That username is already taken.": "اسم المستخدم مستخدم بالفعل.",
  "Too many requests. Try again in a minute.": "أُرسلت طلبات كثيرة. أعد المحاولة بعد دقيقة.",
  "Start the passkey prompt again.": "ابدأ طلب مفتاح المرور من جديد.",
  "This passkey prompt expired. Try again.": "انتهت مهلة طلب مفتاح المرور. أعد المحاولة.",
  "Could not verify the new passkey.": "تعذّر التحقق من مفتاح المرور الجديد.",
  "Could not sign in with that passkey.": "تعذّر تسجيل الدخول بمفتاح المرور هذا.",
  "Could not verify this passkey. Try again.": "تعذّر التحقق من مفتاح المرور. أعد المحاولة."
}));

export function arabicError(message, fallback = 'حدث خطأ. أعد المحاولة.') {
  if (typeof message !== 'string') return fallback;
  return translations.get(message) ?? (/\p{Script=Arabic}/u.test(message) ? message : fallback);
}
